from __future__ import annotations


class VellichorError(Exception):
    pass


class EntryNotFound(VellichorError):
    def __init__(self, entry_id: str) -> None:
        super().__init__(entry_id)
        self.entry_id = entry_id


class NoteNotFound(VellichorError):
    def __init__(self, note_id: str) -> None:
        super().__init__(note_id)
        self.note_id = note_id
