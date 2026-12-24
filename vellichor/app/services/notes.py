from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable, Optional

from ... import crypto
from ...domain.errors import NoteNotFound
from ...domain.models import Note
from ..ports import NoteRepo, NoteRow


def read_note_row(row: NoteRow, *, key: bytes) -> Note:
    """Decrypt one stored note. The only place a note's content is decrypted."""
    return Note(
        id=row.id,
        entry_id=row.entry_id,
        created_at=row.created_at,
        updated_at=row.updated_at,
        content=crypto.decrypt(row.encrypted, key=key),
        pinned=row.pinned,
        done=row.done,
        color=row.color,
        consumed_entry_id=row.consumed_entry_id,
    )


@dataclass(frozen=True)
class NotesService:
    """Pads and sticky notes: the same table, told apart by whether entry_id is set.

    Note content is encrypted with the same key as entry content, so a note is no
    weaker than the diary it belongs to.
    """

    repo: NoteRepo
    key: bytes
    user_id: str

    def _read(self, row: NoteRow) -> Note:
        return read_note_row(row, key=self.key)

    def create_note(
        self,
        *,
        content: str,
        entry_id: Optional[str] = None,
        color: Optional[str] = None,
    ) -> str:
        """Write a pad (entry_id None) or a sticky note stuck on an entry."""
        return self.repo.create(
            user_id=self.user_id,
            entry_id=entry_id,
            encrypted=crypto.encrypt(content, key=self.key),
            color=color,
        )

    def get_note(self, *, note_id: str) -> Note:
        try:
            row = self.repo.get_row(user_id=self.user_id, note_id=note_id)
        except KeyError as e:
            raise NoteNotFound(note_id) from e
        return self._read(row)

    def list_pads(self, *, include_finished: bool = False, limit: int = 200) -> Iterable[Note]:
        """Free-floating notes; finished ones (written into an entry) are hidden by default."""
        for row in self.repo.list_pads(user_id=self.user_id, include_finished=include_finished, limit=limit):
            yield self._read(row)

    def list_sticky_notes(
        self, *, entry_id: str, include_finished: bool = False, limit: int = 200
    ) -> Iterable[Note]:
        """Sticky notes on one entry; ticked-off ones are hidden by default."""
        for row in self.repo.list_sticky_notes(
            user_id=self.user_id, entry_id=entry_id, include_finished=include_finished, limit=limit
        ):
            yield self._read(row)

    def list_all(self) -> Iterable[Note]:
        """Every note, finished ones included: for export."""
        for row in self.repo.list_all(user_id=self.user_id):
            yield self._read(row)

    def update_note(
        self,
        *,
        note_id: str,
        content: Optional[str] = None,
        pinned: Optional[bool] = None,
        done: Optional[bool] = None,
        color: Optional[str] = None,
        consumed_entry_id: Optional[str] = None,
        clear_consumed: bool = False,
    ) -> None:
        """Change the content or the state; omitted fields are left as they are."""
        try:
            self.repo.update(
                user_id=self.user_id,
                note_id=note_id,
                encrypted=crypto.encrypt(content, key=self.key) if content is not None else None,
                pinned=pinned,
                done=done,
                color=color,
                consumed_entry_id=consumed_entry_id,
                clear_consumed=clear_consumed,
            )
        except KeyError as e:
            raise NoteNotFound(note_id) from e

    def delete_note(self, *, note_id: str) -> None:
        try:
            self.repo.delete(user_id=self.user_id, note_id=note_id)
        except KeyError as e:
            raise NoteNotFound(note_id) from e

    def delete_sticky_notes_for_entry(self, *, entry_id: str) -> int:
        """Drop an entry's sticky notes. Does not commit: the caller keeps it in one transaction."""
        return self.repo.delete_for_entry(user_id=self.user_id, entry_id=entry_id)
