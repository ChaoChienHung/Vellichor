from __future__ import annotations

import importlib.util
import os
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]


class TestTestDiary(unittest.TestCase):
    def load(self):
        spec = importlib.util.spec_from_file_location("test_diary", ROOT / "tools/test_diary.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module

    def test_never_opens_the_real_diary(self) -> None:
        with TemporaryDirectory() as tmp:
            vault = Path(tmp, "vault")
            vault.mkdir()
            env = {"VELLICHOR_VAULT_DIR": str(vault), "VELLICHOR_DB": str(vault / "vellichor.db")}
            tool = self.load()
            with mock.patch.dict(os.environ, env), mock.patch.object(tool, "DB", Path(tmp, "test.db")), \
                    mock.patch.object(tool.run_web, "main", return_value=0) as web, mock.patch("sys.argv", ["test_diary.py"]), \
                    mock.patch("builtins.print"):
                tool.create(tool.DB)
                self.assertEqual(tool.main(), 0)
            self.assertEqual(web.call_args.args[0][:2], ["--db", str(Path(tmp, "test.db"))])
            self.assertEqual(list(vault.iterdir()), [])
            ctx = tool.core.open_context(db_path=Path(tmp, "test.db"))
            try:
                user = tool.core.authenticate_user(ctx=ctx, username=tool.USERNAME, password=tool.PASSWORD)
                self.assertEqual(len(list(tool.core.list_entries(ctx, user=user))), len(tool.ENTRIES))
            finally:
                ctx.conn.close()


if __name__ == "__main__":
    unittest.main()
