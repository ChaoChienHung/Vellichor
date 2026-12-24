from __future__ import annotations

import sqlite3
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Iterable, Optional

from ...crypto import EncryptedBlob
from ...app.ports import EntryMetaRow, EntryRepo, EntryRow, MetaRepo, NoteRepo, NoteRow


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def _mood_note_blob(row: sqlite3.Row) -> Optional[EncryptedBlob]:
    """讀出加密的心情札記；NULL 代表這筆還是舊格式（札記混在 content 裡）。"""
    keys = row.keys()
    if "mood_note_nonce" not in keys or "mood_note_ciphertext" not in keys:
        return None
    nonce, ciphertext = row["mood_note_nonce"], row["mood_note_ciphertext"]
    if nonce is None or ciphertext is None:
        return None
    return EncryptedBlob(nonce=nonce, ciphertext=ciphertext)


@dataclass(frozen=True)
class SqliteMetaRepo(MetaRepo):
    conn: sqlite3.Connection

    def get(self, key: str) -> Optional[bytes]:
        row = self.conn.execute("SELECT value FROM meta WHERE key = ?", (key,)).fetchone()
        if row is None:
            return None
        return row["value"]

    def set(self, key: str, value: bytes) -> None:
        self.conn.execute(
            "INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, value),
        )
        self.conn.commit()


@dataclass(frozen=True)
class SqliteEntryRepo(EntryRepo):
    conn: sqlite3.Connection

    def create(
        self,
        *,
        user_id: str,
        title: str,
        entry_date: Optional[str],
        encrypted: EncryptedBlob,
        signed_by_pen_name: str,
        tags: Optional[str] = None,
        mood: Optional[str] = None,
        mood_note: Optional[EncryptedBlob] = None,
    ) -> str:
        entry_id = str(uuid.uuid4())
        now = utc_now_iso()
        self.conn.execute(
            """
            INSERT INTO entries(
                id, created_at, updated_at, entry_date, title,
                content_nonce, content_ciphertext, is_encrypted,
                user_id, signed_by_pen_name, signed_at, tags, mood,
                mood_note_nonce, mood_note_ciphertext
            )
            VALUES(?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                entry_id, now, now, entry_date, title,
                encrypted.nonce, encrypted.ciphertext,
                user_id, signed_by_pen_name, now, tags, mood,
                mood_note.nonce if mood_note else None,
                mood_note.ciphertext if mood_note else None,
            ),
        )
        self.conn.commit()
        return entry_id

    def update(
        self,
        *,
        entry_id: str,
        title: str,
        entry_date: Optional[str],
        encrypted: EncryptedBlob,
        signed_by_pen_name: str,
        tags: Optional[str] = None,
        mood: Optional[str] = None,
        mood_note: Optional[EncryptedBlob] = None,
    ) -> None:
        now = utc_now_iso()
        cur = self.conn.execute(
            """
            UPDATE entries
            SET updated_at = ?, entry_date = ?, title = ?, content_nonce = ?, content_ciphertext = ?, is_encrypted = 1,
                signed_by_pen_name = ?, signed_at = ?, tags = COALESCE(?, tags), mood = COALESCE(?, mood),
                mood_note_nonce = COALESCE(?, mood_note_nonce),
                mood_note_ciphertext = COALESCE(?, mood_note_ciphertext)
            WHERE id = ?
            """,
            (
                now, entry_date, title, encrypted.nonce, encrypted.ciphertext,
                signed_by_pen_name, now, tags, mood,
                mood_note.nonce if mood_note else None,
                mood_note.ciphertext if mood_note else None,
                entry_id,
            ),
        )
        if cur.rowcount == 0:
            raise KeyError(entry_id)
        self.conn.commit()

    def delete(self, *, entry_id: str) -> None:
        self.conn.execute("DELETE FROM entries WHERE id = ?", (entry_id,))
        self.conn.commit()

    def list_rows(self, *, user_id: str, limit: int = 200) -> Iterable[EntryRow]:
        rows = self.conn.execute(
            """
            SELECT id, created_at, updated_at, entry_date, user_id, title, content_nonce, content_ciphertext, signed_by_pen_name, signed_at, tags, mood,
                   mood_note_nonce, mood_note_ciphertext
            FROM entries
            WHERE user_id = ?
            ORDER BY COALESCE(entry_date, substr(created_at, 1, 10)) DESC, created_at DESC
            LIMIT ?
            """,
            (user_id, limit),
        ).fetchall()
        for r in rows:
            yield EntryRow(
                id=r["id"],
                created_at=r["created_at"],
                updated_at=r["updated_at"],
                entry_date=r["entry_date"],
                user_id=r["user_id"],
                title=r["title"],
                encrypted=EncryptedBlob(nonce=r["content_nonce"], ciphertext=r["content_ciphertext"]),
                signed_by_pen_name=r["signed_by_pen_name"],
                signed_at=r["signed_at"],
                tags=r["tags"] if "tags" in r.keys() else None,
                mood=r["mood"] if "mood" in r.keys() else None,
                mood_note=_mood_note_blob(r),
            )

    def get_row(self, *, user_id: str, entry_id: str) -> EntryRow:
        r = self.conn.execute(
            """
            SELECT id, created_at, updated_at, entry_date, user_id, title, content_nonce, content_ciphertext, signed_by_pen_name, signed_at, tags, mood,
                   mood_note_nonce, mood_note_ciphertext
            FROM entries
            WHERE user_id = ? AND id = ?
            """,
            (user_id, entry_id),
        ).fetchone()
        if r is None:
            raise KeyError(entry_id)
        return EntryRow(
            id=r["id"],
            created_at=r["created_at"],
            updated_at=r["updated_at"],
            entry_date=r["entry_date"],
            user_id=r["user_id"],
            title=r["title"],
            encrypted=EncryptedBlob(nonce=r["content_nonce"], ciphertext=r["content_ciphertext"]),
            signed_by_pen_name=r["signed_by_pen_name"],
            signed_at=r["signed_at"],
            tags=r["tags"] if "tags" in r.keys() else None,
            mood=r["mood"] if "mood" in r.keys() else None,
            mood_note=_mood_note_blob(r),
        )

    def count(self, *, user_id: str) -> int:
        r = self.conn.execute("SELECT COUNT(1) AS c FROM entries WHERE user_id = ?", (user_id,)).fetchone()
        return int(r["c"])

    def latest_meta(self, *, user_id: str) -> Optional[EntryMetaRow]:
        r = self.conn.execute(
            """
            SELECT id, created_at, updated_at, entry_date, user_id, title, signed_by_pen_name, signed_at, tags, mood
            FROM entries
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT 1
            """
        ,
            (user_id,),
        ).fetchone()
        if r is None:
            return None
        return EntryMetaRow(
            id=r["id"],
            created_at=r["created_at"],
            updated_at=r["updated_at"],
            entry_date=r["entry_date"],
            user_id=r["user_id"],
            title=r["title"],
            signed_by_pen_name=r["signed_by_pen_name"],
            signed_at=r["signed_at"],
            tags=r["tags"] if "tags" in r.keys() else None,
            mood=r["mood"] if "mood" in r.keys() else None,
        )


_NOTE_COLUMNS = """
    id, user_id, entry_id, created_at, updated_at,
    content_nonce, content_ciphertext, pinned, done, color, consumed_entry_id
"""


def _note_row(r: sqlite3.Row) -> NoteRow:
    return NoteRow(
        id=r["id"],
        user_id=r["user_id"],
        entry_id=r["entry_id"],
        created_at=r["created_at"],
        updated_at=r["updated_at"],
        encrypted=EncryptedBlob(nonce=r["content_nonce"], ciphertext=r["content_ciphertext"]),
        pinned=bool(r["pinned"]),
        done=bool(r["done"]),
        color=r["color"],
        consumed_entry_id=r["consumed_entry_id"],
    )


@dataclass(frozen=True)
class SqliteNoteRepo(NoteRepo):
    """Every statement filters on user_id in its own WHERE clause, not in the caller."""

    conn: sqlite3.Connection

    def create(
        self,
        *,
        user_id: str,
        entry_id: Optional[str],
        encrypted: EncryptedBlob,
        color: Optional[str] = None,
    ) -> str:
        note_id = str(uuid.uuid4())
        now = utc_now_iso()
        self.conn.execute(
            """
            INSERT INTO notes(
                id, user_id, entry_id, created_at, updated_at,
                content_nonce, content_ciphertext, pinned, done, color, consumed_entry_id
            )
            VALUES(?, ?, ?, ?, ?, ?, ?, 0, 0, ?, NULL)
            """,
            (note_id, user_id, entry_id, now, now, encrypted.nonce, encrypted.ciphertext, color),
        )
        self.conn.commit()
        return note_id

    def update(
        self,
        *,
        user_id: str,
        note_id: str,
        encrypted: Optional[EncryptedBlob] = None,
        pinned: Optional[bool] = None,
        done: Optional[bool] = None,
        color: Optional[str] = None,
        consumed_entry_id: Optional[str] = None,
        clear_consumed: bool = False,
    ) -> None:
        """Only the fields given are written; `clear_consumed` puts the note back on the desk."""
        sets = ["updated_at = ?"]
        params: list = [utc_now_iso()]
        if encrypted is not None:
            sets.extend(["content_nonce = ?", "content_ciphertext = ?"])
            params.extend([encrypted.nonce, encrypted.ciphertext])
        if pinned is not None:
            sets.append("pinned = ?")
            params.append(1 if pinned else 0)
        if done is not None:
            sets.append("done = ?")
            params.append(1 if done else 0)
        if color is not None:
            sets.append("color = ?")
            params.append(color)
        if clear_consumed:
            sets.append("consumed_entry_id = NULL")
        elif consumed_entry_id is not None:
            sets.append("consumed_entry_id = ?")
            params.append(consumed_entry_id)
        params.extend([user_id, note_id])
        cur = self.conn.execute(
            f"UPDATE notes SET {', '.join(sets)} WHERE user_id = ? AND id = ?",
            tuple(params),
        )
        if cur.rowcount == 0:
            raise KeyError(note_id)
        self.conn.commit()

    def delete(self, *, user_id: str, note_id: str) -> None:
        cur = self.conn.execute("DELETE FROM notes WHERE user_id = ? AND id = ?", (user_id, note_id))
        if cur.rowcount == 0:
            raise KeyError(note_id)
        self.conn.commit()

    def get_row(self, *, user_id: str, note_id: str) -> NoteRow:
        r = self.conn.execute(
            f"SELECT {_NOTE_COLUMNS} FROM notes WHERE user_id = ? AND id = ?",
            (user_id, note_id),
        ).fetchone()
        if r is None:
            raise KeyError(note_id)
        return _note_row(r)

    def list_pads(self, *, user_id: str, include_finished: bool = False, limit: int = 200) -> Iterable[NoteRow]:
        clause = "" if include_finished else " AND consumed_entry_id IS NULL"
        rows = self.conn.execute(
            f"""
            SELECT {_NOTE_COLUMNS} FROM notes
            WHERE user_id = ? AND entry_id IS NULL{clause}
            ORDER BY pinned DESC, updated_at DESC
            LIMIT ?
            """,
            (user_id, limit),
        ).fetchall()
        for r in rows:
            yield _note_row(r)

    def list_sticky_notes(
        self, *, user_id: str, entry_id: str, include_finished: bool = False, limit: int = 200
    ) -> Iterable[NoteRow]:
        clause = "" if include_finished else " AND done = 0"
        rows = self.conn.execute(
            f"""
            SELECT {_NOTE_COLUMNS} FROM notes
            WHERE user_id = ? AND entry_id = ?{clause}
            ORDER BY pinned DESC, updated_at DESC
            LIMIT ?
            """,
            (user_id, entry_id, limit),
        ).fetchall()
        for r in rows:
            yield _note_row(r)

    def list_all(self, *, user_id: str) -> Iterable[NoteRow]:
        """Every note, finished ones included: for re-key and export."""
        rows = self.conn.execute(
            f"SELECT {_NOTE_COLUMNS} FROM notes WHERE user_id = ? ORDER BY created_at",
            (user_id,),
        ).fetchall()
        for r in rows:
            yield _note_row(r)

    def delete_for_entry(self, *, user_id: str, entry_id: str) -> int:
        """Drop the sticky notes stuck on an entry; returns how many went."""
        cur = self.conn.execute(
            "DELETE FROM notes WHERE user_id = ? AND entry_id = ?", (user_id, entry_id)
        )
        return int(cur.rowcount)
