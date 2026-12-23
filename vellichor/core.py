from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Iterable, Optional

import json
import sqlite3
import uuid

from . import crypto, storage
from .app.services.entries import EntriesService
from .domain.models import EntryDetail, EntrySummary
from .domain.mood_note import split_legacy
from .infra.sqlite import conn as sqlite_conn
from .infra.sqlite.repos import SqliteEntryRepo


PW_CHECK_PLAINTEXT = "vellichor_pw_check_v1"


@dataclass(frozen=True)
class Context:
    db_path: Path
    conn: sqlite3.Connection


def open_context(*, db_path: Path) -> Context:
    conn = storage.connect(db_path)
    storage.init_db(conn)
    return Context(db_path=db_path, conn=conn)


@dataclass(frozen=True)
class AuthenticatedUser:
    user_id: str
    username: str
    pen_name: str
    key: bytes


def list_entry_analytics(*, ctx: Context, user: AuthenticatedUser) -> list[dict]:
    """Return metadata for every entry owned by the user, without decrypting content."""
    rows = ctx.conn.execute(
        """
        SELECT COALESCE(entry_date, substr(created_at, 1, 10)) AS date, mood, tags
        FROM entries WHERE user_id = ? ORDER BY date
        """,
        (user.user_id,),
    ).fetchall()
    result = []
    for row in rows:
        try:
            tags = json.loads(row["tags"] or "[]")
        except (TypeError, ValueError):
            tags = []
        result.append({
            "date": row["date"],
            "mood": row["mood"] or "reflective",
            "tags": [tag for tag in tags if isinstance(tag, str)] if isinstance(tags, list) else [],
        })
    return result


@dataclass(frozen=True)
class DatabaseStatus:
    """Facts about the database file that need no master password."""

    db_path: str
    db_bytes: int
    wal_bytes: int
    users: int
    entries: int
    legacy_mood_notes: int
    integrity: str


def database_status(ctx: Context) -> DatabaseStatus:
    """Describe the database file: size, pending WAL, row counts and integrity."""
    db_file = Path(ctx.db_path)
    wal_file = db_file.with_name(db_file.name + "-wal")
    counts = sqlite_conn.table_counts(ctx.conn)
    return DatabaseStatus(
        db_path=str(db_file),
        db_bytes=db_file.stat().st_size if db_file.is_file() else 0,
        wal_bytes=wal_file.stat().st_size if wal_file.is_file() else 0,
        users=counts["users"],
        entries=counts["entries"],
        legacy_mood_notes=counts["legacy_mood_notes"],
        integrity=sqlite_conn.integrity_check(ctx.conn),
    )


def checkpoint_database(ctx: Context) -> dict:
    """Fold the WAL into the main file and re-check integrity, ready for a Vault commit."""
    result: dict = dict(sqlite_conn.checkpoint_wal(ctx.conn))
    result["integrity"] = sqlite_conn.integrity_check(ctx.conn)
    return result


def list_usernames(ctx: Context) -> list[str]:
    """Account names in this database, so a CLI run can find the one to authenticate as."""
    rows = ctx.conn.execute("SELECT username FROM users ORDER BY username").fetchall()
    return [str(row["username"]) for row in rows]


def create_user(*, ctx: Context, username: str, password: str, pen_name: str) -> str:
    clean_username = username.strip()
    if not clean_username:
        raise ValueError("帳號名稱不可為空")
    if not password:
        raise ValueError("主密碼不可為空")

    # Protection: check if an existing user already holds this username (case-insensitive)
    row = ctx.conn.execute("SELECT id FROM users WHERE LOWER(username) = LOWER(?)", (clean_username,)).fetchone()
    if row is not None:
        raise ValueError(f"帳號「{clean_username}」已經存在。為保護已有帳號之隨筆資料，系統拒絕重複註冊。請直接解鎖登入或更換帳號。")

    now = storage.utc_now_iso()
    user_id = str(uuid.uuid4())
    salt = crypto.new_salt()
    key = crypto.derive_key(password, salt=salt)
    check = crypto.encrypt(PW_CHECK_PLAINTEXT, key=key)

    try:
        ctx.conn.execute(
            """
            INSERT INTO users(
                id, username, pen_name,
                kdf_salt, pw_check_nonce, pw_check_ciphertext,
                created_at, updated_at
            )
            VALUES(?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (user_id, clean_username, pen_name.strip() or clean_username, salt, check.nonce, check.ciphertext, now, now),
        )
        ctx.conn.commit()
    except sqlite3.IntegrityError:
        raise ValueError(f"帳號「{clean_username}」已經存在。為保護已有帳號之隨筆資料，系統拒絕重複註冊。請直接解鎖登入或更換帳號。")
    return user_id


def authenticate_user(*, ctx: Context, username: str, password: str) -> AuthenticatedUser:
    r = ctx.conn.execute(
        """
        SELECT id, username, pen_name, kdf_salt, pw_check_nonce, pw_check_ciphertext
        FROM users
        WHERE username = ?
        """,
        (username,),
    ).fetchone()
    if r is None:
        raise ValueError("Invalid username or password")

    key = crypto.derive_key(password, salt=r["kdf_salt"])
    blob = crypto.EncryptedBlob(nonce=r["pw_check_nonce"], ciphertext=r["pw_check_ciphertext"])
    try:
        check = crypto.decrypt(blob, key=key)
    except Exception as e:
        raise ValueError("Invalid username or password") from e
    if check != PW_CHECK_PLAINTEXT:
        raise ValueError("Invalid username or password")

    return AuthenticatedUser(user_id=r["id"], username=r["username"], pen_name=r["pen_name"], key=key)


def update_pen_name(*, ctx: Context, user_id: str, pen_name: str) -> None:
    now = storage.utc_now_iso()
    cur = ctx.conn.execute(
        "UPDATE users SET pen_name = ?, updated_at = ? WHERE id = ?",
        (pen_name, now, user_id),
    )
    if cur.rowcount == 0:
        raise KeyError(user_id)
    ctx.conn.commit()


def rekey_user(*, ctx: Context, user: AuthenticatedUser, old_password: str, new_password: str) -> bytes:
    r = ctx.conn.execute(
        """
        SELECT kdf_salt, pw_check_nonce, pw_check_ciphertext
        FROM users
        WHERE id = ?
        """,
        (user.user_id,),
    ).fetchone()
    if r is None:
        raise KeyError(user.user_id)

    old_key = crypto.derive_key(old_password, salt=r["kdf_salt"])
    blob = crypto.EncryptedBlob(nonce=r["pw_check_nonce"], ciphertext=r["pw_check_ciphertext"])
    try:
        check = crypto.decrypt(blob, key=old_key)
    except Exception as e:
        raise ValueError("Invalid master password") from e
    if check != PW_CHECK_PLAINTEXT:
        raise ValueError("Invalid master password")

    new_salt = crypto.new_salt()
    new_key = crypto.derive_key(new_password, salt=new_salt)
    new_check = crypto.encrypt(PW_CHECK_PLAINTEXT, key=new_key)

    repo = SqliteEntryRepo(ctx.conn)
    rows = list(repo.list_rows(user_id=user.user_id, limit=10_000))

    now = storage.utc_now_iso()
    try:
        ctx.conn.execute("BEGIN")
        ctx.conn.execute(
            "UPDATE users SET kdf_salt = ?, pw_check_nonce = ?, pw_check_ciphertext = ?, updated_at = ? WHERE id = ?",
            (new_salt, new_check.nonce, new_check.ciphertext, now, user.user_id),
        )
        for row in rows:
            plaintext = crypto.decrypt(row.encrypted, key=old_key)
            enc = crypto.encrypt(plaintext, key=new_key)
            # 心情札記是另一個加密欄位，必須在同一個交易裡一起重加密，
            # 否則輪替之後札記就永遠解不開了。舊格式的 row 沒有這個欄位，跳過。
            note_enc = None
            if row.mood_note is not None:
                note_plain = crypto.decrypt(row.mood_note, key=old_key)
                note_enc = crypto.encrypt(note_plain, key=new_key)
            ctx.conn.execute(
                """
                UPDATE entries
                SET content_nonce = ?, content_ciphertext = ?, updated_at = ?,
                    mood_note_nonce = COALESCE(?, mood_note_nonce),
                    mood_note_ciphertext = COALESCE(?, mood_note_ciphertext)
                WHERE user_id = ? AND id = ?
                """,
                (
                    enc.nonce, enc.ciphertext, now,
                    note_enc.nonce if note_enc else None,
                    note_enc.ciphertext if note_enc else None,
                    user.user_id, row.id,
                ),
            )
        ctx.conn.commit()
    except Exception:
        ctx.conn.rollback()
        raise

    return new_key


def migrate_mood_notes(ctx: Context, *, user: AuthenticatedUser) -> dict:
    """把舊格式的心情札記從內文搬進自己的加密欄位。

    讀取本來就相容兩種格式（見 `app/services/entries.read_entry_row`），所以這個
    遷移是選用的；跑過之後 `【心情札記】` 前綴就不再留在內文裡。只處理
    `mood_note_ciphertext IS NULL` 的 row，重複執行不會有副作用。
    """
    repo = SqliteEntryRepo(ctx.conn)
    rows = [r for r in repo.list_rows(user_id=user.user_id, limit=100_000) if r.mood_note is None]
    now = storage.utc_now_iso()
    split = 0
    try:
        ctx.conn.execute("BEGIN")
        for row in rows:
            content = crypto.decrypt(row.encrypted, key=user.key)
            note, body = split_legacy(content)
            note_enc = crypto.encrypt(note, key=user.key)
            if note:
                body_enc = crypto.encrypt(body, key=user.key)
                ctx.conn.execute(
                    """
                    UPDATE entries
                    SET content_nonce = ?, content_ciphertext = ?,
                        mood_note_nonce = ?, mood_note_ciphertext = ?, updated_at = ?
                    WHERE user_id = ? AND id = ?
                    """,
                    (
                        body_enc.nonce, body_enc.ciphertext,
                        note_enc.nonce, note_enc.ciphertext, now,
                        user.user_id, row.id,
                    ),
                )
                split += 1
            else:
                # 沒有札記的 row 只標記成新格式，內文一個 byte 都不動。
                ctx.conn.execute(
                    """
                    UPDATE entries
                    SET mood_note_nonce = ?, mood_note_ciphertext = ?
                    WHERE user_id = ? AND id = ?
                    """,
                    (note_enc.nonce, note_enc.ciphertext, user.user_id, row.id),
                )
        ctx.conn.commit()
    except Exception:
        ctx.conn.rollback()
        raise
    return {"scanned": len(rows), "moved": split, "marked": len(rows) - split}


def _entries_service(*, ctx: Context, user: AuthenticatedUser) -> EntriesService:
    return EntriesService(repo=SqliteEntryRepo(ctx.conn), key=user.key, user_id=user.user_id, pen_name=user.pen_name)


def list_entries(ctx: Context, *, user: AuthenticatedUser, limit: int = 200) -> Iterable[EntrySummary]:
    yield from _entries_service(ctx=ctx, user=user).list_entries(limit=limit)


def count_entries(ctx: Context, *, user: AuthenticatedUser) -> int:
    return SqliteEntryRepo(ctx.conn).count(user_id=user.user_id)


@dataclass(frozen=True)
class LatestEntry:
    id: str
    created_at: str
    updated_at: str
    entry_date: Optional[str]
    user_id: Optional[str]
    title: str
    signed_by_pen_name: Optional[str]
    signed_at: Optional[str]


def latest_entry(ctx: Context, *, user: AuthenticatedUser) -> Optional[LatestEntry]:
    m = SqliteEntryRepo(ctx.conn).latest_meta(user_id=user.user_id)
    if m is None:
        return None
    return LatestEntry(
        id=m.id,
        created_at=m.created_at,
        updated_at=m.updated_at,
        entry_date=m.entry_date,
        user_id=m.user_id,
        title=m.title,
        signed_by_pen_name=m.signed_by_pen_name,
        signed_at=m.signed_at,
    )


def get_entry(ctx: Context, *, user: AuthenticatedUser, entry_id: str) -> EntryDetail:
    return _entries_service(ctx=ctx, user=user).get_entry(entry_id=entry_id)


def create_entry(
    ctx: Context,
    *,
    user: AuthenticatedUser,
    title: str,
    content: str,
    entry_date: Optional[str] = None,
    tags: Optional[str] = None,
    mood: Optional[str] = None,
    mood_note: Optional[str] = None,
) -> str:
    return _entries_service(ctx=ctx, user=user).create_entry(
        title=title, content=content, entry_date=entry_date, tags=tags, mood=mood, mood_note=mood_note
    )


def update_entry(
    ctx: Context,
    *,
    user: AuthenticatedUser,
    entry_id: str,
    title: str,
    content: str,
    entry_date: Optional[str] = None,
    tags: Optional[str] = None,
    mood: Optional[str] = None,
    mood_note: Optional[str] = None,
) -> None:
    _entries_service(ctx=ctx, user=user).update_entry(
        entry_id=entry_id, title=title, content=content, entry_date=entry_date, tags=tags, mood=mood,
        mood_note=mood_note,
    )


def delete_entry(ctx: Context, *, user: AuthenticatedUser, entry_id: str) -> None:
    _entries_service(ctx=ctx, user=user).delete_entry(entry_id=entry_id)


def search_entries(ctx: Context, *, user: AuthenticatedUser, query: str, limit: int = 200) -> Iterable[EntrySummary]:
    yield from _entries_service(ctx=ctx, user=user).search_entries(query=query, limit=limit)


def import_entries(ctx: Context, *, user: AuthenticatedUser, entries_data: list[dict]) -> dict:
    import json
    svc = _entries_service(ctx=ctx, user=user)
    imported = 0
    errors: list[str] = []
    for idx, item in enumerate(entries_data):
        title = str(item.get("title") or "").strip() or "Untitled"
        content = str(item.get("content") or "").strip()
        date_val = item.get("date") or item.get("createdAt") or None
        if date_val and len(str(date_val)) >= 10:
            date_val = str(date_val)[:10]
        else:
            date_val = None
        raw_tags = item.get("tags")
        if isinstance(raw_tags, list):
            tags_str = json.dumps([str(t).strip() for t in raw_tags if str(t).strip()], ensure_ascii=False)
        else:
            tags_str = "[]"
        mood = str(item.get("mood") or "reflective").strip()
        # 匯入檔的心情札記可能在 moodNote 欄位，也可能還混在內文的前綴裡。
        mood_note, content = split_legacy(content, item.get("moodNote") or item.get("mood_note") or None)
        try:
            svc.create_entry(
                title=title, content=content, entry_date=date_val, tags=tags_str, mood=mood, mood_note=mood_note
            )
            imported += 1
        except Exception as e:
            errors.append(f"Entry {idx + 1} ('{title}'): {e}")
    return {"total": len(entries_data), "imported": imported, "errors": errors}
