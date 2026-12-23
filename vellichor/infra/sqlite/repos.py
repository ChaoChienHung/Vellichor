from __future__ import annotations

import sqlite3
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Iterable, Optional

from ...crypto import EncryptedBlob
from ...app.ports import EntryMetaRow, EntryRepo, EntryRow, MetaRepo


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
