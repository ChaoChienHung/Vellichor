from __future__ import annotations

import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from vellichor.domain.mood_note import split_legacy
from vellichor.infra.sqlite import conn as sqlite_conn

try:
    from vellichor import core, crypto
    from vellichor.app.services.entries import EntriesService
    from vellichor.infra.sqlite.repos import SqliteEntryRepo
except ModuleNotFoundError:  # pragma: no cover - cryptography not installed
    core = None  # type: ignore[assignment]


KEY = b"k" * 32


class TestSplitLegacy(unittest.TestCase):
    def test_bracket_form(self) -> None:
        note, body = split_legacy("【心情札記】今天很平靜。\n\n這是正文。")
        self.assertEqual(note, "今天很平靜。")
        self.assertEqual(body, "這是正文。")

    def test_colon_form(self) -> None:
        note, body = split_legacy("心情札記：今天很平靜。\n內容：這是正文。")
        self.assertEqual(note, "今天很平靜。")
        self.assertEqual(body, "這是正文。")

    def test_plain_content_is_untouched(self) -> None:
        note, body = split_legacy("沒有札記的一篇。\n\n第二段。")
        self.assertEqual(note, "")
        self.assertEqual(body, "沒有札記的一篇。\n\n第二段。")

    def test_explicit_note_strips_the_duplicate_prefix(self) -> None:
        note, body = split_legacy("【心情札記】舊的一句\n\n這是正文。", "新的一句")
        self.assertEqual(note, "新的一句")
        self.assertEqual(body, "這是正文。")


@unittest.skipIf(core is None, "cryptography dependency not installed")
class TestMoodNoteStorage(unittest.TestCase):
    def _service(self, conn) -> EntriesService:
        return EntriesService(repo=SqliteEntryRepo(conn), key=KEY, user_id="u1", pen_name="Ludwig")

    def test_round_trip_and_content_has_no_prefix(self) -> None:
        with TemporaryDirectory() as td:
            conn = sqlite_conn.connect(Path(td) / "v.db")
            sqlite_conn.init_db(conn)
            try:
                svc = self._service(conn)
                entry_id = svc.create_entry(
                    title="t", content="正文在這裡。", entry_date=None, mood_note="一句白話版。"
                )
                e = svc.get_entry(entry_id=entry_id)
                self.assertEqual(e.mood_note, "一句白話版。")
                self.assertEqual(e.content, "正文在這裡。")

                # The stored content must not carry the legacy prefix any more.
                row = SqliteEntryRepo(conn).get_row(user_id="u1", entry_id=entry_id)
                stored = crypto.decrypt(row.encrypted, key=KEY)
                self.assertNotIn("心情札記", stored)
                self.assertIsNotNone(row.mood_note)
            finally:
                conn.close()

    def test_legacy_row_is_still_readable(self) -> None:
        """A row written before the column existed keeps working, unmigrated."""
        with TemporaryDirectory() as td:
            conn = sqlite_conn.connect(Path(td) / "v.db")
            sqlite_conn.init_db(conn)
            try:
                repo = SqliteEntryRepo(conn)
                entry_id = repo.create(
                    user_id="u1",
                    title="t",
                    entry_date=None,
                    encrypted=crypto.encrypt("【心情札記】舊的一句。\n\n舊的正文。", key=KEY),
                    signed_by_pen_name="Ludwig",
                )
                e = self._service(conn).get_entry(entry_id=entry_id)
                self.assertEqual(e.mood_note, "舊的一句。")
                self.assertEqual(e.content, "舊的正文。")
            finally:
                conn.close()

    def test_update_keeps_the_note_when_it_is_omitted(self) -> None:
        with TemporaryDirectory() as td:
            conn = sqlite_conn.connect(Path(td) / "v.db")
            sqlite_conn.init_db(conn)
            try:
                svc = self._service(conn)
                entry_id = svc.create_entry(title="t", content="a", entry_date=None, mood_note="保留我")
                svc.update_entry(entry_id=entry_id, title="t2", content="b", entry_date=None)
                self.assertEqual(svc.get_entry(entry_id=entry_id).mood_note, "保留我")

                svc.update_entry(entry_id=entry_id, title="t3", content="c", entry_date=None, mood_note="")
                self.assertEqual(svc.get_entry(entry_id=entry_id).mood_note, "")
            finally:
                conn.close()

    def test_search_matches_the_mood_note(self) -> None:
        with TemporaryDirectory() as td:
            conn = sqlite_conn.connect(Path(td) / "v.db")
            sqlite_conn.init_db(conn)
            try:
                svc = self._service(conn)
                svc.create_entry(title="t", content="正文", entry_date=None, mood_note="獨特詞彙")
                hits = list(svc.search_entries(query="獨特詞彙"))
                self.assertEqual(len(hits), 1)
            finally:
                conn.close()

    def test_rekey_re_encrypts_the_mood_note(self) -> None:
        with TemporaryDirectory() as td:
            ctx = core.open_context(db_path=Path(td) / "v.db")
            try:
                core.create_user(ctx=ctx, username="u", password="old-password", pen_name="Ludwig")
                user = core.authenticate_user(ctx=ctx, username="u", password="old-password")
                entry_id = core.create_entry(
                    ctx, user=user, title="t", content="正文", mood_note="輪替前的一句。"
                )
                core.rekey_user(ctx=ctx, user=user, old_password="old-password", new_password="new-password")

                after = core.authenticate_user(ctx=ctx, username="u", password="new-password")
                e = core.get_entry(ctx, user=after, entry_id=entry_id)
                self.assertEqual(e.mood_note, "輪替前的一句。")
                self.assertEqual(e.content, "正文")
            finally:
                ctx.conn.close()

    def test_migration_moves_legacy_notes_out_of_content(self) -> None:
        with TemporaryDirectory() as td:
            ctx = core.open_context(db_path=Path(td) / "v.db")
            try:
                core.create_user(ctx=ctx, username="u", password="pw", pen_name="Ludwig")
                user = core.authenticate_user(ctx=ctx, username="u", password="pw")
                repo = SqliteEntryRepo(ctx.conn)
                legacy = repo.create(
                    user_id=user.user_id,
                    title="legacy",
                    entry_date=None,
                    encrypted=crypto.encrypt("【心情札記】舊的一句。\n\n舊的正文。", key=user.key),
                    signed_by_pen_name="Ludwig",
                )
                plain = repo.create(
                    user_id=user.user_id,
                    title="plain",
                    entry_date=None,
                    encrypted=crypto.encrypt("沒有札記。", key=user.key),
                    signed_by_pen_name="Ludwig",
                )

                res = core.migrate_mood_notes(ctx, user=user)
                self.assertEqual(res, {"scanned": 2, "moved": 1, "marked": 1})

                row = repo.get_row(user_id=user.user_id, entry_id=legacy)
                self.assertNotIn("心情札記", crypto.decrypt(row.encrypted, key=user.key))
                e = core.get_entry(ctx, user=user, entry_id=legacy)
                self.assertEqual(e.mood_note, "舊的一句。")
                self.assertEqual(e.content, "舊的正文。")

                # The entry without a note keeps its content byte for byte.
                untouched = repo.get_row(user_id=user.user_id, entry_id=plain)
                self.assertEqual(crypto.decrypt(untouched.encrypted, key=user.key), "沒有札記。")

                # Running it again finds nothing left to do.
                self.assertEqual(
                    core.migrate_mood_notes(ctx, user=user), {"scanned": 0, "moved": 0, "marked": 0}
                )
            finally:
                ctx.conn.close()


if __name__ == "__main__":
    unittest.main()
