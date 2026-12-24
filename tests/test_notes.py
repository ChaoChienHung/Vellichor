from __future__ import annotations

import json
import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from vellichor.infra.sqlite import conn as sqlite_conn

try:
    from vellichor import core, crypto, export_import
    from vellichor.app.services.notes import NotesService
    from vellichor.domain.errors import NoteNotFound
    from vellichor.infra.sqlite.repos import SqliteNoteRepo
except ModuleNotFoundError:  # pragma: no cover - cryptography not installed
    core = None  # type: ignore[assignment]


KEY_A = b"a" * 32
KEY_B = b"b" * 32


def _service(conn: sqlite3.Connection, *, user_id: str, key: bytes = KEY_A) -> "NotesService":
    return NotesService(repo=SqliteNoteRepo(conn), key=key, user_id=user_id)


@unittest.skipIf(core is None, "cryptography not installed")
class TestNoteRepoIsolation(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = TemporaryDirectory()
        self.conn = sqlite_conn.connect(Path(self._tmp.name) / "t.db")
        sqlite_conn.init_db(self.conn)

    def tearDown(self) -> None:
        self.conn.close()
        self._tmp.cleanup()

    def test_one_user_cannot_read_or_change_another_users_note(self) -> None:
        mine = _service(self.conn, user_id="me")
        theirs = _service(self.conn, user_id="you", key=KEY_B)
        note_id = mine.create_note(content="我的便箋")

        self.assertEqual([n.content for n in mine.list_pads()], ["我的便箋"])
        self.assertEqual(list(theirs.list_pads()), [])
        with self.assertRaises(NoteNotFound):
            theirs.get_note(note_id=note_id)
        with self.assertRaises(NoteNotFound):
            theirs.update_note(note_id=note_id, content="偷改")
        with self.assertRaises(NoteNotFound):
            theirs.delete_note(note_id=note_id)
        self.assertEqual(mine.get_note(note_id=note_id).content, "我的便箋")

    def test_content_is_encrypted_at_rest(self) -> None:
        _service(self.conn, user_id="me").create_note(content="這句話不該以明文落盤")
        row = self.conn.execute("SELECT content_ciphertext FROM notes").fetchone()
        self.assertNotIn("不該以明文落盤".encode("utf-8"), row["content_ciphertext"])


@unittest.skipIf(core is None, "cryptography not installed")
class TestPadsAndStickyNotes(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = TemporaryDirectory()
        self.conn = sqlite_conn.connect(Path(self._tmp.name) / "t.db")
        sqlite_conn.init_db(self.conn)
        self.svc = _service(self.conn, user_id="me")

    def tearDown(self) -> None:
        self.conn.close()
        self._tmp.cleanup()

    def test_entry_id_is_what_tells_them_apart(self) -> None:
        self.svc.create_note(content="便箋")
        self.svc.create_note(content="便條紙", entry_id="e1")
        self.assertEqual([n.content for n in self.svc.list_pads()], ["便箋"])
        self.assertEqual([n.content for n in self.svc.list_sticky_notes(entry_id="e1")], ["便條紙"])
        self.assertEqual(list(self.svc.list_sticky_notes(entry_id="e2")), [])

    def test_finished_items_drop_out_of_the_default_lists(self) -> None:
        pad = self.svc.create_note(content="收進去的便箋")
        mark = self.svc.create_note(content="勾掉的便條紙", entry_id="e1")
        self.svc.update_note(note_id=pad, consumed_entry_id="e1")
        self.svc.update_note(note_id=mark, done=True)

        self.assertEqual(list(self.svc.list_pads()), [])
        self.assertEqual(list(self.svc.list_sticky_notes(entry_id="e1")), [])
        self.assertEqual(len(list(self.svc.list_pads(include_finished=True))), 1)
        self.assertEqual(len(list(self.svc.list_sticky_notes(entry_id="e1", include_finished=True))), 1)

    def test_a_consumed_pad_keeps_its_entry_id_empty(self) -> None:
        """entry_id 和 consumed_entry_id 是兩件事：被收進去不會讓便箋變成便條紙。"""
        pad = self.svc.create_note(content="便箋")
        self.svc.update_note(note_id=pad, consumed_entry_id="e1")
        note = self.svc.get_note(note_id=pad)
        self.assertIsNone(note.entry_id)
        self.assertEqual(note.consumed_entry_id, "e1")
        self.svc.update_note(note_id=pad, clear_consumed=True)
        self.assertIsNone(self.svc.get_note(note_id=pad).consumed_entry_id)

    def test_pinned_notes_sort_first(self) -> None:
        self.svc.create_note(content="後來寫的")
        older = self.svc.create_note(content="釘住的檢查清單")
        self.svc.update_note(note_id=older, pinned=True)
        self.assertEqual([n.content for n in self.svc.list_pads()][0], "釘住的檢查清單")

    def test_update_leaves_the_fields_it_was_not_given(self) -> None:
        note_id = self.svc.create_note(content="原文", color="rouge")
        self.svc.update_note(note_id=note_id, pinned=True)
        note = self.svc.get_note(note_id=note_id)
        self.assertEqual(note.content, "原文")
        self.assertEqual(note.color, "rouge")
        self.assertTrue(note.pinned)
        self.svc.update_note(note_id=note_id, content="改過的")
        self.assertEqual(self.svc.get_note(note_id=note_id).content, "改過的")
        self.assertTrue(self.svc.get_note(note_id=note_id).pinned)

    def test_heading_is_the_first_real_line(self) -> None:
        note_id = self.svc.create_note(content="\n\n  第一行  \n第二行")
        self.assertEqual(self.svc.get_note(note_id=note_id).heading, "第一行")


@unittest.skipIf(core is None, "cryptography not installed")
class TestNotesAgainstEntries(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = TemporaryDirectory()
        self.ctx = core.open_context(db_path=Path(self._tmp.name) / "t.db")
        core.create_user(ctx=self.ctx, username="u", password="pw", pen_name="筆名")
        self.user = core.authenticate_user(ctx=self.ctx, username="u", password="pw")

    def tearDown(self) -> None:
        self.ctx.conn.close()
        self._tmp.cleanup()

    def test_deleting_an_entry_takes_its_sticky_notes_and_spares_the_pads(self) -> None:
        kept = core.create_entry(self.ctx, user=self.user, title="留著", content="b")
        doomed = core.create_entry(self.ctx, user=self.user, title="要刪", content="a")
        core.create_note(self.ctx, user=self.user, content="便箋")
        core.create_note(self.ctx, user=self.user, content="要跟著走的便條紙", entry_id=doomed)
        core.create_note(self.ctx, user=self.user, content="留下的便條紙", entry_id=kept)

        core.delete_entry(self.ctx, user=self.user, entry_id=doomed)
        left = sorted(n.content for n in core.list_all_notes(self.ctx, user=self.user))
        self.assertEqual(left, ["便箋", "留下的便條紙"])

    def test_rekey_keeps_the_notes_readable(self) -> None:
        entry_id = core.create_entry(self.ctx, user=self.user, title="一篇", content="正文")
        core.create_note(self.ctx, user=self.user, content="便箋內容")
        core.create_note(self.ctx, user=self.user, content="便條紙內容", entry_id=entry_id)

        core.rekey_user(ctx=self.ctx, user=self.user, old_password="pw", new_password="pw2")
        after = core.authenticate_user(ctx=self.ctx, username="u", password="pw2")
        self.assertEqual(
            sorted(n.content for n in core.list_all_notes(self.ctx, user=after)),
            sorted(["便箋內容", "便條紙內容"]),
        )
        self.assertEqual([e.preview for e in core.list_entries(self.ctx, user=after)], ["正文"])

    def test_a_note_cannot_outlive_the_rekey_as_ciphertext_only(self) -> None:
        """Re-key 漏掉 notes 的話，舊 key 的密文會留在表裡；這裡確認它真的換了。"""
        core.create_note(self.ctx, user=self.user, content="便箋內容")
        before = self.ctx.conn.execute("SELECT content_ciphertext FROM notes").fetchone()[0]
        core.rekey_user(ctx=self.ctx, user=self.user, old_password="pw", new_password="pw2")
        after = self.ctx.conn.execute("SELECT content_ciphertext FROM notes").fetchone()[0]
        self.assertNotEqual(before, after)


@unittest.skipIf(core is None, "cryptography not installed")
class TestNotesExportImport(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = TemporaryDirectory()
        self.root = Path(self._tmp.name)
        self.ctx = core.open_context(db_path=self.root / "source.db")
        core.create_user(ctx=self.ctx, username="u", password="pw", pen_name="筆名")
        self.user = core.authenticate_user(ctx=self.ctx, username="u", password="pw")

    def tearDown(self) -> None:
        self.ctx.conn.close()
        self._tmp.cleanup()

    def _payload(self) -> tuple[list[dict], list[dict]]:
        entries = [
            {
                "id": e.id,
                "title": e.title,
                "date": e.entry_date or "",
                "content": e.content,
                "mood": e.mood or "reflective",
                "moodNote": e.mood_note,
                "tags": [],
                "signature": e.signed_by_pen_name or "",
                "createdAt": e.created_at,
                "updatedAt": e.updated_at,
            }
            for e in [core.get_entry(self.ctx, user=self.user, entry_id=s.id)
                      for s in core.list_entries(self.ctx, user=self.user)]
        ]
        notes = [
            {
                "id": n.id,
                "entryId": n.entry_id,
                "content": n.content,
                "pinned": n.pinned,
                "done": n.done,
                "color": n.color,
                "consumedEntryId": n.consumed_entry_id,
                "createdAt": n.created_at,
                "updatedAt": n.updated_at,
            }
            for n in core.list_all_notes(self.ctx, user=self.user)
        ]
        return entries, notes

    def _restore(self, name: str, raw: bytes, *, password=None) -> "core.Context":
        target = core.open_context(db_path=self.root / name)
        core.create_user(ctx=target, username="u", password="pw", pen_name="筆名")
        user = core.authenticate_user(ctx=target, username="u", password="pw")
        entries = export_import.parse_import_payload(name + ".json", raw, password=password)
        notes = export_import.parse_import_notes(name + ".json", raw, password=password)
        result = core.import_entries(target, user=user, entries_data=entries)
        note_result = core.import_notes(
            target, user=user, notes_data=notes, id_map=result.get("id_map")
        )
        self._target_user = user
        self._note_result = note_result
        return target

    def test_json_round_trip_keeps_both_kinds_and_remaps_the_sticky_note(self) -> None:
        entry_id = core.create_entry(self.ctx, user=self.user, title="一篇", content="正文")
        pad = core.create_note(self.ctx, user=self.user, content="便箋內容")
        core.update_note(self.ctx, user=self.user, note_id=pad, pinned=True)
        core.create_note(self.ctx, user=self.user, content="便條紙內容", entry_id=entry_id)

        entries, notes = self._payload()
        raw = export_import.export_to_json(entries, user_info={"username": "u"}, notes=notes).encode("utf-8")

        target = self._restore("restored.db", raw)
        try:
            new_entry_ids = {e.id for e in core.list_entries(target, user=self._target_user)}
            # 依「是不是貼在某篇上」分，不依內容字序：改名會動到字序，分類不會。
            restored = sorted(
                core.list_all_notes(target, user=self._target_user), key=lambda n: n.entry_id is not None
            )
            self.assertEqual(
                sorted(n.content for n in restored), sorted(["便箋內容", "便條紙內容"])
            )
            pad_note, sticky = restored
            self.assertIsNone(pad_note.entry_id)
            self.assertTrue(pad_note.pinned)
            self.assertIn(sticky.entry_id, new_entry_ids)
            self.assertEqual(self._note_result["loosened"], 0)
        finally:
            target.conn.close()

    def test_encrypted_zip_round_trip(self) -> None:
        entry_id = core.create_entry(self.ctx, user=self.user, title="一篇", content="正文")
        core.create_note(self.ctx, user=self.user, content="便條紙內容", entry_id=entry_id)
        entries, notes = self._payload()
        raw = export_import.export_to_zip(
            entries, user_info={"username": "u"}, mode="encrypted", password="backup-pw", notes=notes
        )
        self.assertEqual(
            [n["content"] for n in export_import.parse_zip_notes(raw, password="backup-pw")],
            ["便條紙內容"],
        )

    def test_a_sticky_note_with_no_matching_entry_lands_as_a_pad(self) -> None:
        raw = json.dumps(
            {
                "entries": [{"title": "一篇", "content": "正文"}],
                "notes": [{"content": "孤兒便條紙", "entryId": "missing-entry"}],
            },
            ensure_ascii=False,
        ).encode("utf-8")
        target = self._restore("loosened.db", raw)
        try:
            notes = list(core.list_all_notes(target, user=self._target_user))
            self.assertEqual([n.content for n in notes], ["孤兒便條紙"])
            self.assertIsNone(notes[0].entry_id)
            self.assertEqual(self._note_result["loosened"], 1)
        finally:
            target.conn.close()


if __name__ == "__main__":
    unittest.main()
