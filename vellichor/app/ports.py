from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable, Optional, Protocol

from ..crypto import EncryptedBlob


@dataclass(frozen=True)
class EntryRow:
    id: str
    created_at: str
    updated_at: str
    entry_date: Optional[str]
    user_id: Optional[str]
    title: str
    encrypted: EncryptedBlob
    signed_by_pen_name: Optional[str]
    signed_at: Optional[str]
    tags: Optional[str] = None
    mood: Optional[str] = None
    # None 代表這筆還沒有加密的心情札記欄位（舊格式，札記仍混在 content 裡）。
    mood_note: Optional[EncryptedBlob] = None


@dataclass(frozen=True)
class EntryMetaRow:
    id: str
    created_at: str
    updated_at: str
    entry_date: Optional[str]
    user_id: Optional[str]
    title: str
    signed_by_pen_name: Optional[str]
    signed_at: Optional[str]
    tags: Optional[str] = None
    mood: Optional[str] = None


class EntryRepo(Protocol):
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
    ) -> str: ...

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
    ) -> None: ...

    def delete(self, *, entry_id: str) -> None: ...

    def list_rows(self, *, user_id: str, limit: int = 200) -> Iterable[EntryRow]: ...

    def get_row(self, *, user_id: str, entry_id: str) -> EntryRow: ...

    def count(self, *, user_id: str) -> int: ...

    def latest_meta(self, *, user_id: str) -> Optional[EntryMetaRow]: ...


class MetaRepo(Protocol):
    def get(self, key: str) -> Optional[bytes]: ...

    def set(self, key: str, value: bytes) -> None: ...


@dataclass(frozen=True)
class NoteRow:
    """A note as stored: `entry_id` is NULL for a pad, set for a sticky note on that entry."""

    id: str
    user_id: str
    entry_id: Optional[str]
    created_at: str
    updated_at: str
    encrypted: EncryptedBlob
    pinned: bool
    done: bool
    color: Optional[str]
    consumed_entry_id: Optional[str]


class NoteRepo(Protocol):
    def create(
        self,
        *,
        user_id: str,
        entry_id: Optional[str],
        encrypted: EncryptedBlob,
        color: Optional[str] = None,
    ) -> str: ...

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
    ) -> None: ...

    def delete(self, *, user_id: str, note_id: str) -> None: ...

    def get_row(self, *, user_id: str, note_id: str) -> NoteRow: ...

    def list_pads(self, *, user_id: str, include_finished: bool = False, limit: int = 200) -> Iterable[NoteRow]: ...

    def list_sticky_notes(
        self, *, user_id: str, entry_id: str, include_finished: bool = False, limit: int = 200
    ) -> Iterable[NoteRow]: ...

    def list_all(self, *, user_id: str) -> Iterable[NoteRow]: ...

    def delete_for_entry(self, *, user_id: str, entry_id: str) -> int: ...
