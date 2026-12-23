from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable, Optional

from ... import crypto
from ...domain.errors import EntryNotFound
from ...domain.models import EntryDetail, EntrySummary
from ...domain.mood_note import split_legacy
from ..ports import EntryRepo


def read_entry_row(row, *, key: bytes) -> tuple[str, str]:
    """回傳 (心情札記, 正文)。

    新資料的札記在自己的加密欄位裡；舊資料沒有那個欄位，札記仍以
    `【心情札記】` 前綴混在內文中，所以這裡拆一次。兩種都讀得到，
    不需要先做資料遷移。這是唯一一份實作，web handler 也用它。
    """
    content = crypto.decrypt(row.encrypted, key=key)
    if row.mood_note is not None:
        return crypto.decrypt(row.mood_note, key=key), content
    return split_legacy(content)


def _preview(text: str, *, limit: int = 120) -> str:
    s = " ".join(text.split())
    if len(s) <= limit:
        return s
    return s[: limit - 1] + "…"


@dataclass(frozen=True)
class EntriesService:
    repo: EntryRepo
    key: bytes
    user_id: str
    pen_name: str

    def _read(self, row) -> tuple[str, str]:
        return read_entry_row(row, key=self.key)

    def list_entries(self, *, limit: int = 200) -> Iterable[EntrySummary]:
        for r in self.repo.list_rows(user_id=self.user_id, limit=limit):
            mood_note, body = self._read(r)
            yield EntrySummary(
                id=r.id,
                created_at=r.created_at,
                updated_at=r.updated_at,
                entry_date=r.entry_date,
                user_id=r.user_id,
                title=r.title,
                preview=_preview(body),
                signed_by_pen_name=r.signed_by_pen_name,
                signed_at=r.signed_at,
                tags=r.tags,
                mood=r.mood,
                mood_note=mood_note,
            )

    def get_entry(self, *, entry_id: str) -> EntryDetail:
        try:
            r = self.repo.get_row(user_id=self.user_id, entry_id=entry_id)
        except KeyError as e:
            raise EntryNotFound(entry_id) from e
        mood_note, body = self._read(r)
        return EntryDetail(
            id=r.id,
            created_at=r.created_at,
            updated_at=r.updated_at,
            entry_date=r.entry_date,
            user_id=r.user_id,
            title=r.title,
            content=body,
            signed_by_pen_name=r.signed_by_pen_name,
            signed_at=r.signed_at,
            tags=r.tags,
            mood=r.mood,
            mood_note=mood_note,
        )

    def create_entry(
        self,
        *,
        title: str,
        content: str,
        entry_date: Optional[str],
        tags: Optional[str] = None,
        mood: Optional[str] = None,
        mood_note: Optional[str] = None,
    ) -> str:
        encrypted = crypto.encrypt(content, key=self.key)
        return self.repo.create(
            user_id=self.user_id,
            title=title,
            entry_date=entry_date,
            encrypted=encrypted,
            signed_by_pen_name=self.pen_name,
            tags=tags,
            mood=mood,
            mood_note=crypto.encrypt(mood_note, key=self.key) if mood_note is not None else None,
        )

    def update_entry(
        self,
        *,
        entry_id: str,
        title: str,
        content: str,
        entry_date: Optional[str],
        tags: Optional[str] = None,
        mood: Optional[str] = None,
        mood_note: Optional[str] = None,
    ) -> None:
        # Verify ownership: ensures entry belongs to user_id
        self.get_entry(entry_id=entry_id)
        encrypted = crypto.encrypt(content, key=self.key)
        try:
            self.repo.update(
                entry_id=entry_id,
                title=title,
                entry_date=entry_date,
                encrypted=encrypted,
                signed_by_pen_name=self.pen_name,
                tags=tags,
                mood=mood,
                mood_note=crypto.encrypt(mood_note, key=self.key) if mood_note is not None else None,
            )
        except KeyError as e:
            raise EntryNotFound(entry_id) from e

    def delete_entry(self, *, entry_id: str) -> None:
        # Verify ownership: ensures entry belongs to user_id
        self.get_entry(entry_id=entry_id)
        self.repo.delete(entry_id=entry_id)

    def search_entries(self, *, query: str, limit: int = 200) -> Iterable[EntrySummary]:
        q = query.strip().lower()
        if not q:
            yield from self.list_entries(limit=limit)
            return
        for s in self.list_entries(limit=limit):
            hay = f"{s.title}\n{s.mood_note}\n{s.preview}".lower()
            if q in hay:
                yield s
