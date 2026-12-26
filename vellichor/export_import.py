from __future__ import annotations

import base64
import io
import json
import os
import re
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional, Union

from . import crypto
from .domain.mood_note import split_legacy

SCHEMA_VERSION = "1.0"
SCHEMA_URI = "https://vellichor.local/schemas/diary-backup-v1.json"
ENCRYPTED_FORMAT_TAG = "vellichor-encrypted-entry-v1"
ENCRYPTED_BACKUP_TAG = "vellichor-encrypted-backup-v1"
ENCRYPTED_NOTES_TAG = "vellichor-encrypted-notes-v1"
NOTES_ARCHIVE_MEMBER = "notes.vellichor"


def _sanitize_filename(name: str) -> str:
    """Sanitize title for safe cross-platform file naming."""
    s = re.sub(r'[\\/*?:"<>|]', "_", name).strip()
    return s[:60] if s else "untitled"


def extract_mood_note_and_body(content: str, explicit_note: Optional[str] = None) -> tuple[str, str]:
    """Extract (mood_note, body) from content; see `vellichor.domain.mood_note`."""
    return split_legacy(content, explicit_note)


def _entry_filename(entry: dict[str, Any], ext: str, used: set[str]) -> str:
    """Name one entry's file `YYYY-MM-DD-title`, numbered when that name is taken.

    Names are compared without case, because macOS and Windows would otherwise let
    one entry overwrite another.
    """
    date_str = str(entry.get("date") or entry.get("createdAt") or "undated")[:10]
    base = f"{date_str}-{_sanitize_filename(entry.get('title') or 'entry')}"
    name = f"{base}{ext}"
    counter = 1
    while name.lower() in used:
        name = f"{base}-{counter}{ext}"
        counter += 1
    used.add(name.lower())
    return name


def _quote(value: str) -> str:
    """Write a frontmatter value on one line, so any title or note reads back unchanged."""
    escaped = value.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n")
    return f'"{escaped}"'


def _unquote(value: str) -> str:
    v = value.strip()
    if len(v) >= 2 and v[0] == v[-1] == '"':
        return re.sub(
            r'\\([\\"n])', lambda m: "\n" if m.group(1) == "n" else m.group(1), v[1:-1]
        )
    return v.strip("'\"")


def entry_to_frontmatter_markdown(entry: dict[str, Any]) -> str:
    """Convert an entry dict to Markdown with YAML frontmatter."""
    title = str(entry.get("title") or "Untitled")
    date = str(entry.get("date") or "")
    mood = str(entry.get("mood") or "reflective")
    tags = entry.get("tags") or []
    signature = str(entry.get("signature") or "")
    created_at = str(entry.get("createdAt") or "")
    updated_at = str(entry.get("updatedAt") or "")
    entry_id = str(entry.get("id") or "")
    raw_content = str(entry.get("content") or "")
    raw_note = entry.get("moodNote") or entry.get("mood_note") or ""

    mood_note, body = extract_mood_note_and_body(raw_content, raw_note)

    lines = [
        "---",
        f"title: {_quote(title)}",
        f'date: "{date}"',
        f'mood: "{mood}"',
    ]
    if mood_note:
        lines.append(f"moodNote: {_quote(mood_note)}")
    if signature:
        lines.append(f"signature: {_quote(signature)}")
    if created_at:
        lines.append(f'createdAt: "{created_at}"')
    if updated_at:
        lines.append(f'updatedAt: "{updated_at}"')
    if entry_id:
        lines.append(f'id: "{entry_id}"')

    if tags:
        lines.append("tags:")
        for t in tags:
            lines.append(f"  - {_quote(str(t))}")
    else:
        lines.append("tags: []")

    lines.append("---")
    lines.append("")
    lines.append(body)
    lines.append("")
    return "\n".join(lines)


# ==============================================================================
# Encrypted Entry Primitives (AES-GCM-256)
# ==============================================================================

def encrypt_entry_data(entry: dict[str, Any], password_or_key: Union[str, bytes]) -> dict[str, Any]:
    """Encrypt an entry into a portable encrypted envelope."""
    raw_note = entry.get("moodNote") or entry.get("mood_note") or ""
    mood_note, body = extract_mood_note_and_body(str(entry.get("content") or ""), raw_note)
    clean_entry = {
        "id": entry.get("id", ""),
        "title": entry.get("title", ""),
        "date": entry.get("date", ""),
        "mood": entry.get("mood", "reflective"),
        "moodNote": mood_note,
        "tags": entry.get("tags", []),
        "content": body,
        "signature": entry.get("signature", ""),
        "createdAt": entry.get("createdAt", ""),
        "updatedAt": entry.get("updatedAt", ""),
    }
    plaintext = json.dumps(clean_entry, ensure_ascii=False)
    salt = crypto.new_salt()

    if isinstance(password_or_key, str):
        key = crypto.derive_key(password_or_key, salt=salt)
    else:
        # If raw 32-byte key is given, derive a unique key with salt to prevent nonce/key reuse
        kdf_salt = salt
        key = crypto.derive_key(password_or_key.hex(), salt=kdf_salt)

    blob = crypto.encrypt(plaintext, key=key)
    return {
        "format": ENCRYPTED_FORMAT_TAG,
        "version": SCHEMA_VERSION,
        "id": clean_entry["id"],
        "date": clean_entry["date"],
        "salt": base64.b64encode(salt).decode("ascii"),
        "nonce": base64.b64encode(blob.nonce).decode("ascii"),
        "ciphertext": base64.b64encode(blob.ciphertext).decode("ascii"),
    }


def decrypt_entry_data(payload: dict[str, Any], password_or_key: Union[str, bytes]) -> dict[str, Any]:
    """Decrypt a portable encrypted envelope back to entry dictionary."""
    if payload.get("format") != ENCRYPTED_FORMAT_TAG:
        raise ValueError("Invalid encrypted entry format")

    salt = base64.b64decode(payload["salt"])
    nonce = base64.b64decode(payload["nonce"])
    ciphertext = base64.b64decode(payload["ciphertext"])

    if isinstance(password_or_key, str):
        key = crypto.derive_key(password_or_key, salt=salt)
    else:
        key = crypto.derive_key(password_or_key.hex(), salt=salt)

    blob = crypto.EncryptedBlob(nonce=nonce, ciphertext=ciphertext)
    try:
        plaintext = crypto.decrypt(blob, key=key)
        data = json.loads(plaintext)
        # 心情札記保持獨立欄位，不再併回內文：儲存端已經有自己的加密欄位。
        data["moodNote"] = data.get("moodNote") or data.get("mood_note") or ""
        data["content"] = data.get("content") or ""
        return data
    except Exception as err:
        raise ValueError("Invalid decryption password or corrupted entry payload") from err


# ==============================================================================
# Notes (pads & sticky notes)
# ==============================================================================

def clean_note_data(note: dict[str, Any]) -> dict[str, Any]:
    """Normalise one note into the portable shape used by every export format."""
    entry_id = note.get("entryId") or note.get("entry_id") or None
    consumed = note.get("consumedEntryId") or note.get("consumed_entry_id") or None
    return {
        "id": str(note.get("id") or ""),
        "entryId": str(entry_id) if entry_id else None,
        "content": str(note.get("content") or ""),
        "pinned": bool(note.get("pinned")),
        "done": bool(note.get("done")),
        "color": note.get("color") or None,
        "consumedEntryId": str(consumed) if consumed else None,
        "createdAt": str(note.get("createdAt") or note.get("created_at") or ""),
        "updatedAt": str(note.get("updatedAt") or note.get("updated_at") or ""),
    }


def encrypt_notes_data(notes: list[dict[str, Any]], password_or_key: Union[str, bytes]) -> dict[str, Any]:
    """Encrypt the whole note list into one portable envelope.

    Notes are short, so they travel as a single member rather than one file each;
    the envelope matches the per-entry one so the same password unlocks both.
    """
    plaintext = json.dumps([clean_note_data(n) for n in notes], ensure_ascii=False)
    salt = crypto.new_salt()
    if isinstance(password_or_key, str):
        key = crypto.derive_key(password_or_key, salt=salt)
    else:
        key = crypto.derive_key(password_or_key.hex(), salt=salt)
    blob = crypto.encrypt(plaintext, key=key)
    return {
        "format": ENCRYPTED_NOTES_TAG,
        "version": SCHEMA_VERSION,
        "count": len(notes),
        "salt": base64.b64encode(salt).decode("ascii"),
        "nonce": base64.b64encode(blob.nonce).decode("ascii"),
        "ciphertext": base64.b64encode(blob.ciphertext).decode("ascii"),
    }


def decrypt_notes_data(payload: dict[str, Any], password_or_key: Union[str, bytes]) -> list[dict[str, Any]]:
    """Decrypt a note envelope back into a list of notes."""
    if payload.get("format") != ENCRYPTED_NOTES_TAG:
        raise ValueError("Invalid encrypted notes format")
    salt = base64.b64decode(payload["salt"])
    nonce = base64.b64decode(payload["nonce"])
    ciphertext = base64.b64decode(payload["ciphertext"])
    if isinstance(password_or_key, str):
        key = crypto.derive_key(password_or_key, salt=salt)
    else:
        key = crypto.derive_key(password_or_key.hex(), salt=salt)
    try:
        plaintext = crypto.decrypt(crypto.EncryptedBlob(nonce=nonce, ciphertext=ciphertext), key=key)
        data = json.loads(plaintext)
    except Exception as err:
        raise ValueError("Invalid decryption password or corrupted notes payload") from err
    if not isinstance(data, list):
        raise ValueError("Invalid notes payload (expected a list)")
    return [clean_note_data(n) for n in data if isinstance(n, dict)]


def parse_json_notes(text: str) -> list[dict[str, Any]]:
    """Read the top-level `notes` list out of a Vellichor JSON backup."""
    try:
        data = json.loads(text)
    except Exception:
        return []
    if not isinstance(data, dict):
        return []
    raw = data.get("notes")
    if not isinstance(raw, list):
        return []
    return [clean_note_data(n) for n in raw if isinstance(n, dict) and str(n.get("content") or "").strip()]


# ==============================================================================
# Plaintext Exporters
# ==============================================================================

def export_to_json(
    entries: list[dict[str, Any]],
    user_info: Optional[dict[str, Any]] = None,
    notes: Optional[list[dict[str, Any]]] = None,
) -> str:
    """Export entries to standard Vellichor JSON format, notes included."""
    now_iso = datetime.now(timezone.utc).isoformat()
    clean_entries = []
    for e in entries:
        raw_note = e.get("moodNote") or e.get("mood_note") or ""
        mood_note, body = extract_mood_note_and_body(str(e.get("content") or ""), raw_note)
        clean_entries.append({
            "id": e.get("id", ""),
            "title": e.get("title", ""),
            "date": e.get("date", ""),
            "mood": e.get("mood", "reflective"),
            "moodNote": mood_note,
            "tags": e.get("tags", []),
            "content": body,
            "signature": e.get("signature", ""),
            "createdAt": e.get("createdAt", ""),
            "updatedAt": e.get("updatedAt", ""),
        })

    data = {
        "$schema": SCHEMA_URI,
        "version": SCHEMA_VERSION,
        "generator": "Vellichor Diary System",
        "exportedAt": now_iso,
        "user": user_info or {},
        "count": len(clean_entries),
        "entries": clean_entries,
        "noteCount": len(notes or []),
        "notes": [clean_note_data(n) for n in (notes or [])],
    }
    return json.dumps(data, ensure_ascii=False, indent=2)


def export_to_markdown(entries: list[dict[str, Any]]) -> str:
    """Export one or multiple entries as Markdown."""
    if len(entries) == 1:
        return entry_to_frontmatter_markdown(entries[0])

    blocks = []
    for idx, e in enumerate(entries, 1):
        md = entry_to_frontmatter_markdown(e)
        blocks.append(md.strip())

    return "\n\n<!-- vellichor:entry:boundary -->\n\n".join(blocks) + "\n"


def export_to_markdown_zip(entries: list[dict[str, Any]]) -> bytes:
    """Export every entry as its own .md file, with nothing else in the archive."""
    buf = io.BytesIO()
    used: set[str] = set()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for e in entries:
            zf.writestr(_entry_filename(e, ".md", used), entry_to_frontmatter_markdown(e).encode("utf-8"))
    return buf.getvalue()


def export_to_zip(
    entries: list[dict[str, Any]],
    user_info: Optional[dict[str, Any]] = None,
    mode: str = "plaintext",
    password: Optional[Union[str, bytes]] = None,
    notes: Optional[list[dict[str, Any]]] = None,
) -> bytes:
    """
    Package entries as a compressed ZIP backup archive.
    - If mode == "encrypted": Each file in entries/ is an individual .vellichor encrypted file.
    - If mode == "plaintext": Each file in entries/ is an individual .md file.
    """
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        now_iso = datetime.now(timezone.utc).isoformat()
        is_encrypted = (mode == "encrypted")

        # 1. Manifest
        manifest_data = {
            "format": ENCRYPTED_BACKUP_TAG if is_encrypted else "vellichor-plaintext-backup-v1",
            "version": SCHEMA_VERSION,
            "generator": "Vellichor Diary System",
            "exportedAt": now_iso,
            "isEncrypted": is_encrypted,
            "user": user_info or {},
            "count": len(entries),
            "noteCount": len(notes or []),
        }
        zf.writestr("manifest.json", json.dumps(manifest_data, ensure_ascii=False, indent=2).encode("utf-8"))

        if not is_encrypted:
            json_content = export_to_json(entries, user_info=user_info, notes=notes)
            zf.writestr("vellichor-backup.json", json_content.encode("utf-8"))
        elif notes:
            # 筆記和隨筆共用同一把 key，所以備份也必須帶上它，否則還原後筆記全部消失。
            if not password:
                raise ValueError("Password is required for encrypted export")
            zf.writestr(
                NOTES_ARCHIVE_MEMBER,
                json.dumps(encrypt_notes_data(notes, password), ensure_ascii=False, indent=2).encode("utf-8"),
            )

        # 2. README guide
        readme_lines = [
            "# Vellichor Diary Backup Archive",
            "",
            f"Exported At: {now_iso}",
            f"Total Entries: {len(entries)}",
            f"Security Mode: {'Encrypted (AES-GCM-256)' if is_encrypted else 'Plaintext'}",
            f"User: {(user_info or {}).get('penName', 'Anonymous')} ({(user_info or {}).get('username', '')})",
            "",
            "## Contents",
        ]
        if is_encrypted:
            readme_lines.extend([
                "- `manifest.json`: Backup metadata.",
                "- `entries/*.vellichor`: Individual encrypted entries (AES-256-GCM).",
                f"- `{NOTES_ARCHIVE_MEMBER}`: Pads and sticky notes, encrypted the same way.",
                "",
                "## How to Restore",
                "Use Vellichor Web '隨筆匯入' or CLI `python -m vellichor cli import --input <archive.zip>`",
                "Enter your decryption password to import into your encrypted journal.",
            ])
        else:
            readme_lines.extend([
                "- `vellichor-backup.json`: Structured backup manifest, with pads and sticky notes under `notes`.",
                "- `entries/*.md`: Individual Markdown entries with YAML frontmatter.",
                "",
                "## How to Restore",
                "In Vellichor, select '隨筆匯入' and upload this archive or any individual .md file.",
            ])
        zf.writestr("README.md", "\n".join(readme_lines).encode("utf-8"))

        # 3. Individual files in entries/ folder
        used_names: set[str] = set()
        for e in entries:
            ext = ".vellichor" if is_encrypted else ".md"
            filename = f"entries/{_entry_filename(e, ext, used_names)}"

            if is_encrypted:
                if not password:
                    raise ValueError("Password is required for encrypted export")
                enc_data = encrypt_entry_data(e, password)
                zf.writestr(filename, json.dumps(enc_data, ensure_ascii=False, indent=2).encode("utf-8"))
            else:
                md_content = entry_to_frontmatter_markdown(e)
                zf.writestr(filename, md_content.encode("utf-8"))

    buf.seek(0)
    return buf.getvalue()


# ==============================================================================
# Directory-Based Export / Import (One File Per Diary)
# ==============================================================================

def export_to_directory(
    entries: list[dict[str, Any]],
    target_dir: Union[str, Path],
    mode: str = "encrypted",
    password: Optional[Union[str, bytes]] = None,
    format: str = "markdown",
) -> int:
    """Export each entry as an individual file into target_dir."""
    p = Path(target_dir)
    p.mkdir(parents=True, exist_ok=True)
    is_encrypted = (mode == "encrypted")

    count = 0
    used_names: set[str] = set()
    for e in entries:
        if is_encrypted:
            if not password:
                raise ValueError("Password is required for encrypted export")
            enc_data = encrypt_entry_data(e, password)
            filename = p / _entry_filename(e, ".vellichor", used_names)
            filename.write_text(json.dumps(enc_data, ensure_ascii=False, indent=2), encoding="utf-8")
        else:
            if format == "json":
                filename = p / _entry_filename(e, ".json", used_names)
                filename.write_text(json.dumps(e, ensure_ascii=False, indent=2), encoding="utf-8")
            else:
                filename = p / _entry_filename(e, ".md", used_names)
                filename.write_text(entry_to_frontmatter_markdown(e), encoding="utf-8")
        count += 1
    return count


def import_from_directory(
    source_dir: Union[str, Path],
    password: Optional[Union[str, bytes]] = None,
) -> list[dict[str, Any]]:
    """Scan and import all individual diary files from a directory."""
    p = Path(source_dir)
    if not p.is_dir():
        raise ValueError(f"Not a directory: {source_dir}")

    results: list[dict[str, Any]] = []
    # Collect all candidate files
    files = sorted([f for f in p.glob("*") if f.is_file()])
    for f in files:
        if f.name.startswith("."):
            continue
        lower_name = f.name.lower()
        if lower_name.endswith((".md", ".markdown", ".txt", ".json", ".vellichor")):
            try:
                raw_bytes = f.read_bytes()
                parsed = parse_import_payload(f.name, raw_bytes, password=password)
                results.extend(parsed)
            except Exception:
                continue
    return results


# ==============================================================================
# Parsers & Deserializers
# ==============================================================================

def parse_frontmatter_markdown(text: str) -> dict[str, Any]:
    """Parse a single Markdown string containing YAML frontmatter."""
    text = text.replace("\r\n", "\n")
    if not text.startswith("---"):
        lines = text.strip().split("\n")
        title = lines[0].strip("# \t") if lines else "Untitled"
        content = "\n".join(lines[1:]).strip() if len(lines) > 1 else ""
        return {"title": title, "content": content, "tags": [], "mood": "reflective"}

    # 以整行的 `---` 分界，標題或札記裡的 `---` 才不會被當成結尾。
    parts = re.split(r"^---[ \t]*$", text, maxsplit=2, flags=re.M)
    if len(parts) < 3:
        return {"title": "Untitled", "content": text.strip(), "tags": [], "mood": "reflective"}

    fm_raw = parts[1]
    content = parts[2].strip()

    meta: dict[str, Any] = {}
    tags: list[str] = []
    in_tags = False

    for raw_line in fm_raw.split("\n"):
        line = raw_line.strip()
        if not line:
            continue

        if line.startswith("tags:"):
            in_tags = True
            tag_val = line[len("tags:"):].strip()
            if tag_val.startswith("[") and tag_val.endswith("]"):
                clean = tag_val[1:-1].strip()
                if clean:
                    tags = [t.strip().strip("'\"") for t in clean.split(",") if t.strip()]
                in_tags = False
            continue

        if in_tags:
            if line.startswith("- "):
                tag_item = _unquote(line[2:])
                if tag_item:
                    tags.append(tag_item)
                continue
            else:
                in_tags = False

        if ":" in line:
            k, v = line.split(":", 1)
            k = k.strip()
            meta[k] = _unquote(v)

    meta["tags"] = tags
    declared_note = meta.get("moodNote") or meta.get("mood_note") or ""
    mood_note, body = extract_mood_note_and_body(content, declared_note or None)
    meta["moodNote"] = mood_note
    meta["content"] = body

    if not meta.get("title"):
        meta["title"] = "Untitled"
    return meta


_BOUNDARY = "<!-- vellichor:entry:boundary -->"
_FENCE = re.compile(r"^\s*(```|~~~)")
_DATE_HEADING = re.compile(
    r"^(#{1,6})[ \t]+(\d{4})(?:[-/.]|[ \t]*年[ \t]*)(\d{1,2})(?:[-/.]|[ \t]*月[ \t]*)(\d{1,2})(?!\d)(?:[ \t]*日)?(.*)$"
)
_FRONTMATTER_START = re.compile(r"^---[ \t]*\n(?=(?:title|date):)", re.M)


def _split_by_date_headings(text: str) -> Optional[list[dict[str, Any]]]:
    """Split a merged document whose entries each start with a heading such as `## 2026-12-26 Title`.

    Returns None when the text is not such a document. Only the level of the first date
    heading counts, so a deeper dated heading stays inside its entry. Prose before that
    heading means an ordinary article that merely mentions dates, so it is left whole.
    """
    lines = text.split("\n")
    level = 0
    in_fence = False
    results: list[dict[str, Any]] = []
    body: list[str] = []
    for line in lines:
        if _FENCE.match(line):
            in_fence = not in_fence
        m = None if in_fence else _DATE_HEADING.match(line)
        if m and (not level or len(m.group(1)) == level):
            try:
                date = datetime(int(m.group(2)), int(m.group(3)), int(m.group(4))).strftime("%Y-%m-%d")
            except ValueError:
                m = None
        else:
            m = None
        if m:
            level = len(m.group(1))
            title = m.group(5).strip().strip("#").strip(" \t:：|｜-–—") or date
            body = []
            results.append({"title": title, "date": date, "tags": [], "mood": "reflective", "_body": body})
        elif results:
            body.append(line)
        elif line.strip() and not line.startswith("#"):
            return None
    for entry in results:
        entry["moodNote"], entry["content"] = extract_mood_note_and_body("\n".join(entry.pop("_body")).strip())
    return results or None


def parse_markdown_entries(text: str) -> list[dict[str, Any]]:
    """Parse a Markdown document that holds one entry, or many merged into one file.

    Merged entries are told apart by, in order: Vellichor's boundary comment, one
    frontmatter block after another, or a heading that starts with a date.
    """
    text = text.lstrip("\ufeff").replace("\r\n", "\n")
    if _BOUNDARY in text:
        chunks = text.split(_BOUNDARY)
    elif text.lstrip().startswith("---"):
        text = text.lstrip()
        # 程式碼區塊裡引用的 frontmatter 不算；每一段也要有自己的結尾 `---` 才算一篇。
        starts = [0] + [
            m.start() for m in _FRONTMATTER_START.finditer(text)
            if m.start()
            and sum(1 for line in text[:m.start()].split("\n") if _FENCE.match(line)) % 2 == 0
            and re.search(r"^---[ \t]*$", text[m.end():], re.M)
        ]
        chunks = [text[a:b] for a, b in zip(starts, starts[1:] + [len(text)])]
    else:
        dated = _split_by_date_headings(text)
        if dated:
            return dated
        chunks = [text]

    results: list[dict[str, Any]] = []
    for chunk in chunks:
        c = chunk.strip()
        if not c:
            continue
        entry = parse_frontmatter_markdown(c)
        if entry.get("title") or entry.get("content"):
            results.append(entry)
    if not results:
        raise ValueError("Markdown 隨筆格式無效：未包含任何有效標題或內容")
    return results


def parse_json_entries(text: str) -> list[dict[str, Any]]:
    """Parse entries from JSON string with strict schema checks."""
    try:
        data = json.loads(text)
    except Exception as e:
        raise ValueError("JSON 格式損毀或語法無效，無法解析") from e

    entries: list[Any] = []
    if isinstance(data, list):
        entries = data
    elif isinstance(data, dict):
        if "entries" in data and isinstance(data["entries"], list):
            entries = data["entries"]
        elif "title" in data or "content" in data:
            entries = [data]
        else:
            raise ValueError("JSON 檔案不符合 Vellichor 隨筆規格（缺少 entries 列表或 title/content 欄位）")
    else:
        raise ValueError("JSON 結構無效（需為隨筆陣列或物件）")

    valid_entries: list[dict[str, Any]] = []
    for item in entries:
        if isinstance(item, dict):
            title = str(item.get("title") or "").strip()
            content = str(item.get("content") or "").strip()
            raw_note = item.get("moodNote") or item.get("mood_note") or ""
            mood_note, body = extract_mood_note_and_body(content, raw_note)
            if title or content or mood_note:
                clean_item = dict(item)
                clean_item["title"] = title or "Untitled"
                clean_item["moodNote"] = mood_note
                clean_item["content"] = body
                valid_entries.append(clean_item)

    if not valid_entries:
        raise ValueError("檔案中未找到任何符合格式的有效隨筆（標題與內容皆為空）")
    return valid_entries


def parse_zip_entries(zip_bytes: bytes, password: Optional[Union[str, bytes]] = None) -> list[dict[str, Any]]:
    """Extract and parse entries from a ZIP backup archive (supports both plaintext and encrypted)."""
    try:
        buf = io.BytesIO(zip_bytes)
        zf = zipfile.ZipFile(buf, "r")
    except Exception as e:
        raise ValueError("ZIP 壓縮檔案已損毀或無法開啟") from e

    with zf:
        names = zf.namelist()

        # 1. Parse any .vellichor encrypted entry files
        encrypted_files = [n for n in names if n.lower().endswith(".vellichor")]
        if encrypted_files:
            if not password:
                raise ValueError("此備份壓縮包為加密格式，請輸入解密密碼以還原隨筆")
            results: list[dict[str, Any]] = []
            for n in encrypted_files:
                try:
                    raw_json = json.loads(zf.read(n).decode("utf-8", errors="replace"))
                    decrypted = decrypt_entry_data(raw_json, password)
                    results.append(decrypted)
                except Exception as e:
                    raise ValueError(f"隨筆條目解密失敗（{n}）：密碼錯誤或密文損毀") from e
            if results:
                return results
            raise ValueError("加密壓縮包中未包含任何可還原之隨筆")

        # 2. Check for manifest / backup JSON
        manifest_name = next((n for n in names if n.endswith("vellichor-backup.json")), None)
        if manifest_name:
            try:
                manifest_text = zf.read(manifest_name).decode("utf-8", errors="replace")
                entries = parse_json_entries(manifest_text)
                if entries:
                    return entries
            except Exception as e:
                raise ValueError(f"壓縮包內的備份 JSON 不符合規格：{e}") from e

        # 3. Parse all .md files in the archive
        results = []
        for n in names:
            base = n.rsplit("/", 1)[-1].lower()
            if base.endswith(".md") and base != "readme.md" and not n.startswith("__MACOSX"):
                try:
                    results.extend(parse_markdown_entries(zf.read(n).decode("utf-8", errors="replace")))
                except Exception:
                    continue

        if results:
            return results

        # 4. Fallback check any .json files
        for n in names:
            if n.lower().endswith(".json") and not n.startswith("__MACOSX"):
                try:
                    json_str = zf.read(n).decode("utf-8", errors="replace")
                    parsed_json = parse_json_entries(json_str)
                    if parsed_json:
                        return parsed_json
                except Exception:
                    continue

    raise ValueError("ZIP 壓縮檔案中未包含任何符合 Vellichor 規格的隨筆檔案（需含 .vellichor、.md 或 vellichor-backup.json）")


def parse_import_payload(
    filename: str,
    raw_bytes: bytes,
    password: Optional[Union[str, bytes]] = None,
) -> list[dict[str, Any]]:
    """Automatically detect format by filename and content and return parsed entry dictionaries."""
    if not raw_bytes or len(raw_bytes.strip()) == 0:
        raise ValueError("上傳的檔案為空檔案，無法處理")

    lower_name = filename.lower()
    if lower_name.endswith(".zip"):
        return parse_zip_entries(raw_bytes, password=password)

    try:
        text = raw_bytes.decode("utf-8")
    except UnicodeDecodeError:
        raise ValueError("檔案格式無效：僅支援 UTF-8 編碼之文字檔（.md, .json, .vellichor）或 ZIP 壓縮包")

    # If it is a .vellichor file or contains encrypted JSON format tag
    if lower_name.endswith(".vellichor") or '"format": "vellichor-encrypted-entry-v1"' in text:
        if not password:
            raise ValueError("此檔案為 Vellichor 獨立加密隨筆，需要輸入解密密碼")
        try:
            payload = json.loads(text)
        except Exception:
            raise ValueError("加密檔案內容損毀，無法解析 JSON 結構")
        decrypted = decrypt_entry_data(payload, password)
        if not isinstance(decrypted, dict) or (not decrypted.get("title") and not decrypted.get("content")):
            raise ValueError("解密後的隨筆內容不符合格式規格")
        return [decrypted]

    if lower_name.endswith(".json"):
        return parse_json_entries(text)

    if lower_name.endswith((".md", ".markdown", ".txt")):
        parsed = parse_markdown_entries(text)
        named = re.match(r"\d{4}-\d{2}-\d{2}(?!\d)", filename)
        if len(parsed) == 1 and named and not parsed[0].get("date"):
            parsed[0]["date"] = named.group(0)
        return parsed

    # Unknown extension: try encrypted JSON first, then JSON, then Markdown
    try:
        data = json.loads(text)
        if isinstance(data, dict) and data.get("format") == ENCRYPTED_FORMAT_TAG:
            if not password:
                raise ValueError("此檔案為加密隨筆，需要解密密碼")
            return [decrypt_entry_data(data, password)]
        return parse_json_entries(text)
    except Exception:
        return parse_markdown_entries(text)


def parse_zip_notes(
    zip_bytes: bytes,
    password: Optional[Union[str, bytes]] = None,
) -> list[dict[str, Any]]:
    """Pull the pads and sticky notes out of a ZIP backup, plaintext or encrypted."""
    try:
        zf = zipfile.ZipFile(io.BytesIO(zip_bytes), "r")
    except Exception:
        return []
    names = set(zf.namelist())
    if NOTES_ARCHIVE_MEMBER in names:
        if not password:
            raise ValueError("此備份含有加密的筆記本與便條紙，需要輸入解密密碼")
        payload = json.loads(zf.read(NOTES_ARCHIVE_MEMBER).decode("utf-8"))
        return decrypt_notes_data(payload, password)
    if "vellichor-backup.json" in names:
        return parse_json_notes(zf.read("vellichor-backup.json").decode("utf-8"))
    return []


def parse_import_notes(
    filename: str,
    raw_bytes: bytes,
    password: Optional[Union[str, bytes]] = None,
) -> list[dict[str, Any]]:
    """Find the notes in an import payload; returns an empty list when it carries none.

    Markdown carries no notes: it is a human format with no place to put them, so a
    Markdown-only backup restores the entries and nothing else.
    """
    if not raw_bytes:
        return []
    if filename.lower().endswith(".zip"):
        return parse_zip_notes(raw_bytes, password=password)
    try:
        text = raw_bytes.decode("utf-8")
    except UnicodeDecodeError:
        return []
    try:
        data = json.loads(text)
    except Exception:
        return []
    if isinstance(data, dict) and data.get("format") == ENCRYPTED_NOTES_TAG:
        if not password:
            raise ValueError("此檔案為加密的筆記本與便條紙，需要輸入解密密碼")
        return decrypt_notes_data(data, password)
    return parse_json_notes(text)
