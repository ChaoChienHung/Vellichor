from __future__ import annotations

import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from vellichor import cli, core


class TestDeleteEmptyUser(unittest.TestCase):
    def setUp(self) -> None:
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.db = Path(tmp.name) / "d.db"
        self.ctx = core.open_context(db_path=self.db)
        self.addCleanup(self.ctx.conn.close)
        for name in ("writer", "noter", "empty"):
            core.create_user(ctx=self.ctx, username=name, password="pw", pen_name=name)
        writer = core.authenticate_user(ctx=self.ctx, username="writer", password="pw")
        core.create_entry(self.ctx, user=writer, title="t", content="c")
        noter = core.authenticate_user(ctx=self.ctx, username="noter", password="pw")
        self.ctx.conn.execute(
            "INSERT INTO notes(id, user_id, created_at, updated_at, content_nonce, content_ciphertext) "
            "VALUES('n', ?, '', '', x'00', x'00')", (noter.user_id,))
        self.ctx.conn.commit()

    def run_cli(self, *args: str) -> int:
        return cli.main(["delete-empty-user", *args, "--db", str(self.db)])

    def test_removes_only_the_empty_account(self) -> None:
        self.assertEqual(self.run_cli("empty", "--confirm", "empty"), 0)
        self.assertEqual(sorted(core.list_usernames(self.ctx)), ["noter", "writer"])

    def test_refuses_accounts_with_data_unknown_names_and_no_confirmation(self) -> None:
        for args in (("writer", "--confirm", "writer"), ("noter", "--confirm", "noter"),
                     ("nobody", "--confirm", "nobody"), ("empty",), ("empty", "--confirm", "writer")):
            with self.subTest(args=args), self.assertRaises(SystemExit):
                self.run_cli(*args)
        self.assertEqual(len(core.list_usernames(self.ctx)), 3)
        self.assertEqual(self.ctx.conn.execute("SELECT COUNT(*) FROM entries").fetchone()[0], 1)


if __name__ == "__main__":
    unittest.main()
