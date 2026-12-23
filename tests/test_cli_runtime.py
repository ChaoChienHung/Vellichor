from __future__ import annotations

import argparse
import os
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import mock

from vellichor import config

try:
    from vellichor import cli, core
except ModuleNotFoundError:  # pragma: no cover - cryptography not installed
    cli = None  # type: ignore[assignment]
    core = None  # type: ignore[assignment]


class TestSecretFileResolution(unittest.TestCase):
    def test_explicit_path_wins(self) -> None:
        with TemporaryDirectory() as tmp:
            explicit = Path(tmp) / "elsewhere.txt"
            resolved = config.resolve_secret_path(explicit, env_file=None, project_root=Path(tmp))
            self.assertEqual(resolved, explicit)

    def test_dotenv_relative_path_is_taken_against_the_project_root(self) -> None:
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / ".env").write_text("VELLICHOR_SECRET_FILE=private/pw.txt\n", encoding="utf-8")
            resolved = config.resolve_secret_path(project_root=root)
            self.assertEqual(resolved, (root / "private" / "pw.txt").resolve())

    def test_default_is_secret_txt_in_the_project_root(self) -> None:
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            resolved = config.resolve_secret_path(env_file=None, project_root=root)
            self.assertEqual(resolved, root / "secret.txt")

    def test_read_secret_file_takes_the_first_real_line(self) -> None:
        with TemporaryDirectory() as tmp:
            secret = Path(tmp) / "secret.txt"
            secret.write_text("# a comment\n\n  the-password  \nignored\n", encoding="utf-8")
            self.assertEqual(config.read_secret_file(secret), "the-password")

    def test_read_secret_file_returns_none_when_absent_or_empty(self) -> None:
        with TemporaryDirectory() as tmp:
            missing = Path(tmp) / "nope.txt"
            self.assertIsNone(config.read_secret_file(missing))
            blank = Path(tmp) / "blank.txt"
            blank.write_text("\n# only a comment\n", encoding="utf-8")
            self.assertIsNone(config.read_secret_file(blank))


class TestUsernameResolution(unittest.TestCase):
    def test_explicit_username_wins(self) -> None:
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / ".env").write_text("VELLICHOR_USERNAME=from-dotenv\n", encoding="utf-8")
            self.assertEqual(config.resolve_username("explicit", project_root=root), "explicit")

    def test_falls_back_to_dotenv(self) -> None:
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / ".env").write_text("VELLICHOR_USERNAME=from-dotenv\n", encoding="utf-8")
            with mock.patch.dict(os.environ, {}, clear=False):
                os.environ.pop("VELLICHOR_USERNAME", None)
                self.assertEqual(config.resolve_username(project_root=root), "from-dotenv")

    def test_none_when_nothing_is_set(self) -> None:
        with TemporaryDirectory() as tmp:
            with mock.patch.dict(os.environ, {}, clear=False):
                os.environ.pop("VELLICHOR_USERNAME", None)
                self.assertIsNone(config.resolve_username(env_file=None, project_root=Path(tmp)))


@unittest.skipIf(cli is None, "cryptography not installed")
class TestCliHelpers(unittest.TestCase):
    def test_password_comes_from_the_secret_file_without_prompting(self) -> None:
        with TemporaryDirectory() as tmp:
            secret = Path(tmp) / "secret.txt"
            secret.write_text("file-password\n", encoding="utf-8")
            args = argparse.Namespace(password_file=secret)
            with mock.patch.dict(os.environ, {}, clear=False):
                os.environ.pop("VELLICHOR_PASSWORD", None)
                with mock.patch("vellichor.cli.getpass", side_effect=AssertionError("should not prompt")):
                    self.assertEqual(cli._get_password(args), "file-password")

    def test_environment_password_beats_the_secret_file(self) -> None:
        with TemporaryDirectory() as tmp:
            secret = Path(tmp) / "secret.txt"
            secret.write_text("file-password\n", encoding="utf-8")
            args = argparse.Namespace(password_file=secret)
            with mock.patch.dict(os.environ, {"VELLICHOR_PASSWORD": "env-password"}):
                self.assertEqual(cli._get_password(args), "env-password")

    def test_missing_username_is_a_readable_error(self) -> None:
        with mock.patch("vellichor.cli.config.resolve_username", return_value=None):
            with self.assertRaises(ValueError):
                cli._username(argparse.Namespace(username=None))


@unittest.skipIf(core is None, "cryptography not installed")
class TestDatabaseMaintenance(unittest.TestCase):
    def _ctx(self, tmp: str) -> "core.Context":
        return core.open_context(db_path=Path(tmp) / "t.db")

    def test_status_reports_counts_and_integrity(self) -> None:
        with TemporaryDirectory() as tmp:
            ctx = self._ctx(tmp)
            try:
                core.create_user(ctx=ctx, username="tester", password="pw", pen_name="筆名")
                user = core.authenticate_user(ctx=ctx, username="tester", password="pw")
                core.create_entry(ctx, user=user, title="標題", content="正文", mood_note="一句話")
                st = core.database_status(ctx)
                self.assertEqual(st.users, 1)
                self.assertEqual(st.entries, 1)
                self.assertEqual(st.legacy_mood_notes, 0)
                self.assertEqual(st.integrity, "ok")
                self.assertGreater(st.db_bytes, 0)
            finally:
                ctx.conn.close()

    def test_checkpoint_leaves_an_empty_log_and_an_ok_database(self) -> None:
        with TemporaryDirectory() as tmp:
            ctx = self._ctx(tmp)
            try:
                core.create_user(ctx=ctx, username="tester", password="pw", pen_name="筆名")
                res = core.checkpoint_database(ctx)
                self.assertEqual(res["busy"], 0)
                self.assertEqual(res["integrity"], "ok")
            finally:
                ctx.conn.close()

    def test_list_usernames_is_sorted(self) -> None:
        with TemporaryDirectory() as tmp:
            ctx = self._ctx(tmp)
            try:
                core.create_user(ctx=ctx, username="bravo", password="pw", pen_name="B")
                core.create_user(ctx=ctx, username="alpha", password="pw", pen_name="A")
                self.assertEqual(core.list_usernames(ctx), ["alpha", "bravo"])
            finally:
                ctx.conn.close()


if __name__ == "__main__":
    unittest.main()
