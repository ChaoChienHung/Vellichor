from __future__ import annotations

from dataclasses import dataclass
from typing import Optional


@dataclass(frozen=True)
class EntrySummary:
    id: str
    created_at: str
    updated_at: str
    entry_date: Optional[str]
    user_id: Optional[str]
    title: str
    preview: str
    signed_by_pen_name: Optional[str]
    signed_at: Optional[str]
    tags: Optional[str] = None
    mood: Optional[str] = None
    mood_note: str = ""


@dataclass(frozen=True)
class EntryDetail:
    id: str
    created_at: str
    updated_at: str
    entry_date: Optional[str]
    user_id: Optional[str]
    title: str
    content: str
    signed_by_pen_name: Optional[str]
    signed_at: Optional[str]
    tags: Optional[str] = None
    mood: Optional[str] = None
    mood_note: str = ""


@dataclass(frozen=True)
class Note:
    """A note with its content decrypted.

    `entry_id` is None for a pad (free-floating) and set for a sticky note stuck
    on that entry. `consumed_entry_id` records which entry a pad was written into;
    `done` only means anything for a sticky note.
    """

    id: str
    entry_id: Optional[str]
    created_at: str
    updated_at: str
    content: str
    pinned: bool
    done: bool
    color: Optional[str]
    consumed_entry_id: Optional[str]

    @property
    def is_sticky_note(self) -> bool:
        return self.entry_id is not None

    @property
    def heading(self) -> str:
        """Notes have no title; the first line of the content stands in for one."""
        for line in self.content.splitlines():
            stripped = line.strip()
            if stripped:
                return stripped
        return ""
