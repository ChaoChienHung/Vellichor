from __future__ import annotations

import argparse
import json
import os
import sys
from collections import Counter
from getpass import getpass
from pathlib import Path
from typing import Optional

from . import config, core, crypto, export_import
from .app.services.entries import read_entry_row
from .infra.sqlite.repos import SqliteEntryRepo


def _open_ctx(args: argparse.Namespace) -> core.Context:
    return core.open_context(db_path=config.resolve_db_path(args.db))


def _read_stdin_text() -> str:
    return sys.stdin.read()


def _get_password(args: Optional[argparse.Namespace] = None, *, prompt: str = "Password: ") -> str:
    """Find the master password without ever printing it.

    Precedence: VELLICHOR_PASSWORD, then the secret file (``--password-file``,
    VELLICHOR_SECRET_FILE, or ``secret.txt``), then an interactive prompt.
    """
    pw = os.environ.get("VELLICHOR_PASSWORD")
    if pw:
        return pw
    secret_path = config.resolve_secret_path(getattr(args, "password_file", None) if args else None)
    secret = config.read_secret_file(secret_path)
    if secret:
        return secret
    try:
        return getpass(prompt)
    except Exception:
        return input(prompt)


def _username(args: argparse.Namespace) -> str:
    """Resolve the account name from --username or VELLICHOR_USERNAME."""
    name = config.resolve_username(getattr(args, "username", None))
    if not name:
        raise ValueError("需要帳號名稱：請給 --username，或在 .env 設定 VELLICHOR_USERNAME")
    return name


def _emit(args: argparse.Namespace, payload: object, lines: list[str]) -> None:
    """Print JSON when --json was given, otherwise the plain lines."""
    if getattr(args, "json", False):
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return
    for line in lines:
        print(line)


def cmd_init(args: argparse.Namespace) -> int:
    ctx = _open_ctx(args)
    try:
        core.create_user(ctx=ctx, username=_username(args), password=_get_password(args), pen_name=args.pen_name)
    finally:
        ctx.conn.close()
    return 0


def cmd_new(args: argparse.Namespace) -> int:
    ctx = _open_ctx(args)
    try:
        user = core.authenticate_user(ctx=ctx, username=_username(args), password=_get_password(args))
        content = args.content if args.content is not None else _read_stdin_text()
        entry_id = core.create_entry(
            ctx, user=user, title=args.title, content=content, mood_note=getattr(args, "mood_note", None) or ""
        )
        print(entry_id)
    finally:
        ctx.conn.close()
    return 0


def cmd_list(args: argparse.Namespace) -> int:
    ctx = _open_ctx(args)
    try:
        user = core.authenticate_user(ctx=ctx, username=_username(args), password=_get_password(args))
        entries = list(core.list_entries(ctx, user=user, limit=args.limit))
        _emit(
            args,
            [
                {"id": e.id, "createdAt": e.created_at, "title": e.title, "moodNote": e.mood_note}
                for e in entries
            ],
            [f"{e.created_at}\t{e.id}\t{e.title}" for e in entries],
        )
    finally:
        ctx.conn.close()
    return 0


def cmd_view(args: argparse.Namespace) -> int:
    ctx = _open_ctx(args)
    try:
        user = core.authenticate_user(ctx=ctx, username=_username(args), password=_get_password(args))
        e = core.get_entry(ctx, user=user, entry_id=args.id)
        lines = [e.title, f"created_at: {e.created_at}", f"updated_at: {e.updated_at}"]
        if e.mood_note:
            lines.append(f"mood_note: {e.mood_note}")
        lines.extend(["", e.content])
        _emit(
            args,
            {
                "id": e.id,
                "title": e.title,
                "createdAt": e.created_at,
                "updatedAt": e.updated_at,
                "moodNote": e.mood_note,
                "content": e.content,
            },
            lines,
        )
    finally:
        ctx.conn.close()
    return 0


def cmd_search(args: argparse.Namespace) -> int:
    ctx = _open_ctx(args)
    try:
        user = core.authenticate_user(ctx=ctx, username=_username(args), password=_get_password(args))
        hits = list(core.search_entries(ctx, user=user, query=args.query, limit=args.limit))
        _emit(
            args,
            [
                {
                    "id": e.id,
                    "createdAt": e.created_at,
                    "title": e.title,
                    "moodNote": e.mood_note,
                    "preview": e.preview,
                }
                for e in hits
            ],
            [f"{e.created_at}\t{e.id}\t{e.title}\t{e.preview}" for e in hits],
        )
    finally:
        ctx.conn.close()
    return 0


def cmd_edit(args: argparse.Namespace) -> int:
    ctx = _open_ctx(args)
    try:
        user = core.authenticate_user(ctx=ctx, username=_username(args), password=_get_password(args))
        content = args.content if args.content is not None else _read_stdin_text()
        core.update_entry(
            ctx, user=user, entry_id=args.id, title=args.title, content=content,
            mood_note=getattr(args, "mood_note", None),
        )
    finally:
        ctx.conn.close()
    return 0


def cmd_delete(args: argparse.Namespace) -> int:
    ctx = _open_ctx(args)
    try:
        user = core.authenticate_user(ctx=ctx, username=_username(args), password=_get_password(args))
        core.delete_entry(ctx, user=user, entry_id=args.id)
    finally:
        ctx.conn.close()
    return 0


def cmd_change_password(args: argparse.Namespace) -> int:
    raise SystemExit("not supported")


def cmd_migrate_mood_notes(args: argparse.Namespace) -> int:
    ctx = _open_ctx(args)
    try:
        user = core.authenticate_user(ctx=ctx, username=_username(args), password=_get_password(args))
        res = core.migrate_mood_notes(ctx, user=user)
        print(
            f"Scanned {res['scanned']} legacy entries: moved {res['moved']} mood notes "
            f"out of the content, marked {res['marked']} as having none."
        )
    finally:
        ctx.conn.close()
    return 0


def cmd_status(args: argparse.Namespace) -> int:
    """Report on the database file itself; needs no master password."""
    ctx = _open_ctx(args)
    try:
        st = core.database_status(ctx)
        _emit(
            args,
            {
                "dbPath": st.db_path,
                "dbBytes": st.db_bytes,
                "walBytes": st.wal_bytes,
                "users": st.users,
                "entries": st.entries,
                "legacyMoodNotes": st.legacy_mood_notes,
                "integrity": st.integrity,
            },
            [
                f"db: {st.db_path}",
                f"size: {st.db_bytes} bytes (wal {st.wal_bytes} bytes)",
                f"users: {st.users}",
                f"entries: {st.entries} (legacy mood notes: {st.legacy_mood_notes})",
                f"integrity: {st.integrity}",
            ],
        )
    finally:
        ctx.conn.close()
    return 0


def cmd_users(args: argparse.Namespace) -> int:
    """List the account names in this database; needs no master password."""
    ctx = _open_ctx(args)
    try:
        names = core.list_usernames(ctx)
        _emit(args, names, names)
    finally:
        ctx.conn.close()
    return 0


def cmd_delete_empty_user(args: argparse.Namespace) -> int:
    """Permanently remove an account that has no entries and no notes."""
    if args.confirm != args.name:
        raise SystemExit("刪除後無法復原。請用 --confirm 再寫一次同樣的帳號名稱。")
    ctx = _open_ctx(args)
    try:
        core.delete_empty_user(ctx, username=args.name)
        print(f"deleted: {args.name}")
    except ValueError as exc:
        raise SystemExit(str(exc))
    finally:
        ctx.conn.close()
    return 0


def cmd_checkpoint(args: argparse.Namespace) -> int:
    """Fold the WAL into the main file so the Vault can commit it; needs no master password."""
    ctx = _open_ctx(args)
    try:
        res = core.checkpoint_database(ctx)
        _emit(
            args,
            res,
            [
                f"busy: {res['busy']}",
                f"log pages left: {res['log_pages']}",
                f"checkpointed pages: {res['checkpointed_pages']}",
                f"integrity: {res['integrity']}",
            ],
        )
        if res["busy"] or res["integrity"] != "ok":
            return 1
    finally:
        ctx.conn.close()
    return 0


def cmd_stats(args: argparse.Namespace) -> int:
    """Summarise moods, tags and the date range without decrypting any content."""
    ctx = _open_ctx(args)
    try:
        user = core.authenticate_user(ctx=ctx, username=_username(args), password=_get_password(args))
        rows = core.list_entry_analytics(ctx=ctx, user=user)
        moods = Counter(row["mood"] for row in rows)
        tags: Counter = Counter()
        for row in rows:
            tags.update(row["tags"])
        dates = sorted(row["date"] for row in rows if row["date"])
        payload = {
            "entries": len(rows),
            "firstDate": dates[0] if dates else None,
            "lastDate": dates[-1] if dates else None,
            "moods": dict(moods.most_common()),
            "tags": dict(tags.most_common()),
        }
        lines = [
            f"entries: {payload['entries']}",
            f"range: {payload['firstDate'] or '-'} .. {payload['lastDate'] or '-'}",
            "moods: " + (", ".join(f"{m} {n}" for m, n in moods.most_common()) or "-"),
            "tags: " + (", ".join(f"{t} {n}" for t, n in tags.most_common()) or "-"),
        ]
        _emit(args, payload, lines)
    finally:
        ctx.conn.close()
    return 0


def _note_payload(note) -> dict:
    return {
        "id": note.id,
        "entryId": note.entry_id,
        "createdAt": note.created_at,
        "updatedAt": note.updated_at,
        "content": note.content,
        "pinned": note.pinned,
        "done": note.done,
        "color": note.color,
        "consumedEntryId": note.consumed_entry_id,
    }


def _note_line(note) -> str:
    marks = "".join(["*" if note.pinned else "", "x" if note.done else ""]) or "-"
    return f"{marks}\t{note.id}\t{note.heading}"


def cmd_note_list(args: argparse.Namespace) -> int:
    """List the pads, or the sticky notes stuck on one entry."""
    ctx = _open_ctx(args)
    try:
        user = core.authenticate_user(ctx=ctx, username=_username(args), password=_get_password(args))
        if args.entry:
            notes = list(
                core.list_sticky_notes(
                    ctx, user=user, entry_id=args.entry, include_finished=args.all, limit=args.limit
                )
            )
        else:
            notes = list(core.list_pads(ctx, user=user, include_finished=args.all, limit=args.limit))
        _emit(args, [_note_payload(n) for n in notes], [_note_line(n) for n in notes])
    finally:
        ctx.conn.close()
    return 0


def cmd_note_new(args: argparse.Namespace) -> int:
    """Write a pad, or a sticky note when --entry names one."""
    ctx = _open_ctx(args)
    try:
        user = core.authenticate_user(ctx=ctx, username=_username(args), password=_get_password(args))
        content = args.content if args.content is not None else _read_stdin_text()
        if not content.strip():
            raise ValueError("筆記內容不可為空")
        if args.entry:
            core.get_entry(ctx, user=user, entry_id=args.entry)
        note_id = core.create_note(
            ctx, user=user, content=content, entry_id=args.entry, color=args.color
        )
        print(note_id)
    finally:
        ctx.conn.close()
    return 0


def cmd_note_set(args: argparse.Namespace) -> int:
    """Change a note's content or its state; omitted flags leave a field alone."""
    ctx = _open_ctx(args)
    try:
        user = core.authenticate_user(ctx=ctx, username=_username(args), password=_get_password(args))
        pinned = True if args.pin else (False if args.unpin else None)
        done = True if args.done else (False if args.undone else None)
        core.update_note(
            ctx,
            user=user,
            note_id=args.id,
            content=args.content,
            pinned=pinned,
            done=done,
            color=args.color,
            consumed_entry_id=args.consumed,
            clear_consumed=bool(args.unconsume),
        )
    finally:
        ctx.conn.close()
    return 0


def cmd_note_rm(args: argparse.Namespace) -> int:
    ctx = _open_ctx(args)
    try:
        user = core.authenticate_user(ctx=ctx, username=_username(args), password=_get_password(args))
        core.delete_note(ctx, user=user, note_id=args.id)
    finally:
        ctx.conn.close()
    return 0


def cmd_export(args: argparse.Namespace) -> int:
    ctx = _open_ctx(args)
    try:
        user_pass = getattr(args, "password", None) or _get_password(args)
        user = core.authenticate_user(ctx=ctx, username=_username(args), password=user_pass)
        repo = SqliteEntryRepo(ctx.conn)
        if getattr(args, "id", None):
            row = repo.get_row(user_id=user.user_id, entry_id=args.id)
            rows = [row] if row else []
        else:
            rows = list(repo.list_rows(user_id=user.user_id, limit=10_000))
        entries_data = []
        for r in rows:
            mood_note, content = read_entry_row(r, key=user.key)
            tags_list = []
            if r.tags:
                try:
                    tags_list = json.loads(r.tags) if isinstance(r.tags, str) else list(r.tags)
                except Exception:
                    tags_list = [t.strip() for t in str(r.tags).split(",") if t.strip()]
            entries_data.append(
                {
                    "id": r.id,
                    "title": r.title,
                    "date": r.entry_date or (r.created_at[:10] if r.created_at else ""),
                    "content": content,
                    "mood": r.mood or "reflective",
                    "moodNote": mood_note,
                    "tags": tags_list,
                    "signature": r.signed_by_pen_name or user.pen_name,
                    "createdAt": r.created_at,
                    "updatedAt": r.updated_at,
                }
            )
        # 筆記和隨筆共用同一把 key，備份必須帶上它，否則還原後筆記全部消失。
        if getattr(args, "id", None):
            note_rows = core.list_sticky_notes(
                ctx, user=user, entry_id=args.id, include_finished=True, limit=10_000
            )
        else:
            note_rows = core.list_all_notes(ctx, user=user)
        notes_data = [_note_payload(n) for n in note_rows]

        user_info = {"username": user.username, "penName": user.pen_name}
        mode = getattr(args, "mode", "encrypted")
        fmt = (getattr(args, "format", "zip") or "zip").lower()
        enc_password = getattr(args, "password", None) or user.key

        # Directory-based export: each entry as an individual file
        if getattr(args, "dir", None):
            target_dir = Path(args.dir)
            exported_count = export_import.export_to_directory(
                entries_data,
                target_dir=target_dir,
                mode=mode,
                password=enc_password,
                format=fmt,
            )
            print(f"Exported {exported_count} entries to directory: {target_dir} ({mode} mode)")
            return 0

        if mode == "encrypted":
            if fmt == "json" or (args.output and args.output.endswith((".json", ".vellichor"))):
                if len(entries_data) == 1:
                    enc_data = export_import.encrypt_entry_data(entries_data[0], enc_password)
                    data = json.dumps(enc_data, ensure_ascii=False, indent=2)
                else:
                    enc_list = [export_import.encrypt_entry_data(e, enc_password) for e in entries_data]
                    data = json.dumps({"format": export_import.ENCRYPTED_BACKUP_TAG, "entries": enc_list}, ensure_ascii=False, indent=2)
                if args.output:
                    Path(args.output).write_text(data, encoding="utf-8")
                    print(f"Exported {len(entries_data)} encrypted entries to {args.output}")
                else:
                    print(data)
            else:
                zip_bytes = export_import.export_to_zip(
                    entries_data, user_info=user_info, mode="encrypted", password=enc_password, notes=notes_data
                )
                out_path = Path(args.output) if args.output else Path(f"vellichor-backup-{user.username}-encrypted.zip")
                out_path.write_bytes(zip_bytes)
                print(f"Exported {len(entries_data)} encrypted entries to {out_path}")
            return 0

        # Plaintext mode
        if fmt == "json":
            data = export_import.export_to_json(entries_data, user_info=user_info, notes=notes_data)
            if args.output:
                Path(args.output).write_text(data, encoding="utf-8")
                print(f"Exported {len(entries_data)} entries to {args.output}")
            else:
                print(data)
        elif fmt in ("md", "markdown") and not args.id and not (args.output or "").endswith((".md", ".markdown")):
            out_path = Path(args.output) if args.output else Path(f"vellichor-markdown-{user.username}.zip")
            out_path.write_bytes(export_import.export_to_markdown_zip(entries_data))
            print(f"Exported {len(entries_data)} entries to {out_path}, one .md file each")
        elif fmt in ("md", "markdown"):
            data = export_import.export_to_markdown(entries_data)
            if args.output:
                Path(args.output).write_text(data, encoding="utf-8")
                print(f"Exported {len(entries_data)} entries to {args.output}")
            else:
                print(data)
        else:
            zip_bytes = export_import.export_to_zip(
                entries_data, user_info=user_info, mode="plaintext", notes=notes_data
            )
            out_path = Path(args.output) if args.output else Path(f"vellichor-backup-{user.username}.zip")
            out_path.write_bytes(zip_bytes)
            print(f"Exported {len(entries_data)} entries to {out_path}")
        return 0
    finally:
        ctx.conn.close()


def _report_note_import(ctx, *, user, notes: list, id_map: Optional[dict] = None) -> None:
    """Restore the pads and sticky notes that came with a backup and say what happened."""
    if not notes:
        return
    res = core.import_notes(ctx, user=user, notes_data=notes, id_map=id_map)
    line = f"Imported {res['imported']} / {res['total']} notes."
    if res["loosened"]:
        line += f" {res['loosened']} sticky note(s) had no matching entry and became pads."
    print(line)
    for err in res["errors"]:
        print(f"  - {err}", file=sys.stderr)


def cmd_import(args: argparse.Namespace) -> int:
    ctx = _open_ctx(args)
    try:
        user_pass = getattr(args, "password", None) or _get_password(args)
        user = core.authenticate_user(ctx=ctx, username=_username(args), password=user_pass)
        password = getattr(args, "file_password", None) or getattr(args, "password", None) or user.key

        # Directory-based import: import all individual diary files in directory
        if getattr(args, "dir", None):
            target_dir = Path(args.dir)
            if not target_dir.is_dir():
                print(f"Not a directory: {target_dir}", file=sys.stderr)
                return 1
            entries = export_import.import_from_directory(target_dir, password=password)
            if not entries:
                print(f"No valid entries found in directory {target_dir}", file=sys.stderr)
                return 1
            res = core.import_entries(ctx, user=user, entries_data=entries)
            print(f"Imported {res['imported']} / {res['total']} entries from {target_dir} into database.")
            if res["errors"]:
                for err in res["errors"]:
                    print(f"  - {err}", file=sys.stderr)
            return 0

        if not getattr(args, "input", None):
            print("Error: must specify either --input <file> or --dir <directory>", file=sys.stderr)
            return 1

        in_path = Path(args.input)
        if not in_path.exists():
            print(f"File not found: {in_path}", file=sys.stderr)
            return 1
        raw = in_path.read_bytes()
        try:
            entries = export_import.parse_import_payload(in_path.name, raw, password=password)
            notes = export_import.parse_import_notes(in_path.name, raw, password=password)
        except ValueError as e:
            print(f"Decryption error: {e}", file=sys.stderr)
            return 1

        if not entries:
            print(f"No valid entries found in {in_path}", file=sys.stderr)
            return 1
        res = core.import_entries(ctx, user=user, entries_data=entries)
        print(f"Imported {res['imported']} / {res['total']} entries into database.")
        _report_note_import(ctx, user=user, notes=notes, id_map=res.get("id_map"))
        if res["errors"]:
            for err in res["errors"]:
                print(f"  - {err}", file=sys.stderr)
        return 0
    finally:
        ctx.conn.close()


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="vellichor")
    sub = p.add_subparsers(dest="cmd", required=True)
    db_only = argparse.ArgumentParser(add_help=False)
    db_only.add_argument("--db", type=Path, default=None, help="SQLite database path (overrides VELLICHOR_DB and VELLICHOR_VAULT_DIR)")

    as_json = argparse.ArgumentParser(add_help=False)
    as_json.add_argument("--json", action="store_true", help="Print the result as JSON")

    common = argparse.ArgumentParser(add_help=False, parents=[db_only])
    common.add_argument("--username", default=None, help="Account name (defaults to VELLICHOR_USERNAME)")
    common.add_argument(
        "--password-file",
        type=Path,
        default=None,
        help="File holding the master password (defaults to VELLICHOR_SECRET_FILE, then secret.txt)",
    )

    p_init = sub.add_parser("init", parents=[common])
    p_init.add_argument("--pen-name", required=True)
    p_init.set_defaults(func=cmd_init)

    p_new = sub.add_parser("new", parents=[common])
    p_new.add_argument("--title", required=True)
    p_new.add_argument("--content")
    p_new.add_argument("--mood-note", default=None, help="One plain sentence stored as the entry's mood note")
    p_new.set_defaults(func=cmd_new)

    p_list = sub.add_parser("list", parents=[common, as_json])
    p_list.add_argument("--limit", type=int, default=200)
    p_list.set_defaults(func=cmd_list)

    p_view = sub.add_parser("view", parents=[common, as_json])
    p_view.add_argument("id")
    p_view.set_defaults(func=cmd_view)

    p_search = sub.add_parser("search", parents=[common, as_json])
    p_search.add_argument("query")
    p_search.add_argument("--limit", type=int, default=200)
    p_search.set_defaults(func=cmd_search)

    p_edit = sub.add_parser("edit", parents=[common])
    p_edit.add_argument("id")
    p_edit.add_argument("--title", required=True)
    p_edit.add_argument("--content")
    p_edit.add_argument("--mood-note", default=None, help="Replace the mood note; omit to leave it unchanged")
    p_edit.set_defaults(func=cmd_edit)

    p_delete = sub.add_parser("delete", parents=[common])
    p_delete.add_argument("id")
    p_delete.set_defaults(func=cmd_delete)

    p_migrate = sub.add_parser(
        "migrate-mood-notes",
        parents=[common],
        help="Move legacy 【心情札記】 prefixes out of entry content into the encrypted mood-note column",
    )
    p_migrate.set_defaults(func=cmd_migrate_mood_notes)

    p_status = sub.add_parser(
        "status",
        parents=[db_only, as_json],
        help="Database path, size, pending WAL, row counts and integrity (no password needed)",
    )
    p_status.set_defaults(func=cmd_status)

    p_users = sub.add_parser(
        "users",
        parents=[db_only, as_json],
        help="Account names in this database (no password needed)",
    )
    p_users.set_defaults(func=cmd_users)

    p_del_user = sub.add_parser(
        "delete-empty-user",
        parents=[db_only],
        help="Permanently remove an account with no entries and no notes",
    )
    p_del_user.add_argument("name")
    p_del_user.add_argument("--confirm", default="", help="Repeat the account name; the deletion cannot be undone")
    p_del_user.set_defaults(func=cmd_delete_empty_user)

    p_checkpoint = sub.add_parser(
        "checkpoint",
        parents=[db_only, as_json],
        help="Fold the WAL into the main file before committing the Vault (no password needed)",
    )
    p_checkpoint.set_defaults(func=cmd_checkpoint)

    p_stats = sub.add_parser(
        "stats",
        parents=[common, as_json],
        help="Mood, tag and date-range summary, without decrypting any content",
    )
    p_stats.set_defaults(func=cmd_stats)

    p_note = sub.add_parser("note", help="筆記本與便條紙：筆記本放常要翻的頁面，便條紙貼在某一篇隨筆上")
    note_sub = p_note.add_subparsers(dest="note_cmd", required=True)

    p_note_list = note_sub.add_parser("list", parents=[common, as_json], help="列出筆記本頁，或某篇的便條紙")
    p_note_list.add_argument("--entry", default=None, help="列出貼在這篇隨筆上的便條紙；省略則列筆記本頁")
    p_note_list.add_argument("--all", action="store_true", help="連已結束的也列出來")
    p_note_list.add_argument("--limit", type=int, default=200)
    p_note_list.set_defaults(func=cmd_note_list)

    p_note_new = note_sub.add_parser("new", parents=[common], help="新增一頁筆記本或一張便條紙")
    p_note_new.add_argument("--content", default=None, help="內容；省略則讀 stdin")
    p_note_new.add_argument("--entry", default=None, help="貼在這篇隨筆上，成為便條紙")
    p_note_new.add_argument("--color", default=None, help="便利貼顏色，純視覺")
    p_note_new.set_defaults(func=cmd_note_new)

    p_note_set = note_sub.add_parser("set", parents=[common], help="改內文或狀態")
    p_note_set.add_argument("id")
    p_note_set.add_argument("--content", default=None)
    p_note_set.add_argument("--color", default=None)
    p_note_set.add_argument("--pin", action="store_true", help="釘在最前面")
    p_note_set.add_argument("--unpin", action="store_true")
    p_note_set.add_argument("--done", action="store_true", help="勾掉這張便條紙")
    p_note_set.add_argument("--undone", action="store_true")
    p_note_set.add_argument("--consumed", default=None, help="這一頁已經寫進哪一篇")
    p_note_set.add_argument("--unconsume", action="store_true", help="放回桌上")
    p_note_set.set_defaults(func=cmd_note_set)

    p_note_rm = note_sub.add_parser("rm", parents=[common], help="刪除一張筆記")
    p_note_rm.add_argument("id")
    p_note_rm.set_defaults(func=cmd_note_rm)

    p_cp = sub.add_parser("change-password", parents=[common])
    p_cp.set_defaults(func=cmd_change_password)

    p_export = sub.add_parser("export", parents=[common])
    p_export.add_argument("--mode", choices=["encrypted", "plaintext"], default="encrypted", help="Security mode: encrypted (default) or plaintext")
    p_export.add_argument(
        "--format", choices=["zip", "json", "markdown"], default="zip",
        help="markdown writes a ZIP with one .md per entry; give --output a .md name to merge them into one file",
    )
    p_export.add_argument("--id", help="Export a specific entry by ID")
    p_export.add_argument("--dir", help="Export each entry as an individual file into this directory")
    p_export.add_argument("--output", "-o", help="Destination file path")
    p_export.add_argument("--password", help="Encryption password (defaults to master key)")
    p_export.set_defaults(func=cmd_export)

    p_import = sub.add_parser("import", parents=[common])
    p_import.add_argument("--input", "-i", help="Input file path (.zip, .json, .md, .vellichor)")
    p_import.add_argument("--dir", help="Directory containing individual diary files to import")
    p_import.add_argument("--password", help="User account password (if not prompted)")
    p_import.add_argument("--file-password", "--decrypt-password", help="Decryption password if files are encrypted with another password")
    p_import.set_defaults(func=cmd_import)

    return p


def main(argv: Optional[list[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        return int(args.func(args))
    except ValueError as e:
        print(str(e), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
