from __future__ import annotations

import asyncio
import io
import re
import unittest
import zipfile
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import unquote

from starlette.datastructures import UploadFile

from vellichor import core, export_import, web

ENTRIES = [
    {"title": '他說 "好" --- 然後', "date": "2026-12-01", "content": "第一段\n\n---\n\n## 2026-01-01 內文裡的日期\n第二段",
     "moodNote": '第一行\n第二行 C:\\new "引號"', "tags": ['a "b"', "讀書"], "signature": "L"},
    {"title": "同名", "date": "2026-12-02", "content": "早上"},
    {"title": "同名", "date": "2026-12-02", "content": "晚上"},
    {"title": "README", "date": "2026-12-03", "content": "```\n---\ntitle: 範例\n---\n```"},
]


def seen(entries):
    return sorted((e["title"], e["date"], e["content"], e.get("moodNote") or "", tuple(e.get("tags") or [])) for e in entries)


class TestMarkdownFiles(unittest.TestCase):
    def test_zip_holds_one_file_per_entry_and_reads_back_unchanged(self):
        data = export_import.export_to_markdown_zip(ENTRIES)
        names = zipfile.ZipFile(io.BytesIO(data)).namelist()
        self.assertEqual(len(names), 4)
        self.assertTrue(all(n.endswith(".md") and "/" not in n for n in names))
        self.assertEqual(seen(export_import.parse_zip_entries(data)), seen(ENTRIES))

    def test_directory_keeps_entries_with_the_same_name(self):
        with TemporaryDirectory() as td:
            export_import.export_to_directory(ENTRIES, td, mode="plaintext")
            self.assertEqual(len(list(Path(td).iterdir())), 4)
            self.assertEqual(seen(export_import.import_from_directory(td)), seen(ENTRIES))

    def test_merged_file_with_boundaries(self):
        self.assertEqual(seen(export_import.parse_markdown_entries(export_import.export_to_markdown(ENTRIES))), seen(ENTRIES))

    def test_merged_file_of_frontmatter_blocks(self):
        merged = "\n".join(export_import.entry_to_frontmatter_markdown(e) for e in ENTRIES[:3])
        self.assertEqual(seen(export_import.parse_markdown_entries(merged)), seen(ENTRIES[:3]))

    def test_merged_file_of_date_headings(self):
        text = ("# 我的日記\n\n## 2026-12-01 第一天\n早上\n### 2026-11-30 補記\n昨天\n"
                "## 2026/12/2：第二天\n```\n## 2026-01-01 程式碼\n```\n## 2026年12月3日\n第三天\n")
        got = export_import.parse_markdown_entries(text)
        self.assertEqual([(e["date"], e["title"]) for e in got],
                         [("2026-12-01", "第一天"), ("2026-12-02", "第二天"), ("2026-12-03", "2026-12-03")])
        self.assertIn("補記", got[0]["content"])
        self.assertIn("程式碼", got[1]["content"])

    def test_the_filename_supplies_a_missing_date(self):
        got = export_import.parse_import_payload("2026-12-01-早晨.md", "# 早晨\n內文".encode())
        self.assertEqual(got[0]["date"], "2026-12-01")

    def test_an_article_that_mentions_dates_stays_whole(self):
        for text in ("# 旅行\n出發前的準備\n## 2026-12-01 第一站\n到了\n", "# 標題\n## 2026-13-45 不是日期\n內文\n"):
            self.assertEqual(len(export_import.parse_markdown_entries(text)), 1)


class TestApi(unittest.TestCase):
    def setUp(self):
        self.dir = TemporaryDirectory()
        ctx = core.open_context(db_path=Path(self.dir.name) / "t.db")
        self.app = web.create_app(ctx=ctx, guides_dir=None)
        core.create_user(ctx=ctx, username="alice", password="Password123!", pen_name="Alice")
        self.user = core.authenticate_user(ctx=ctx, username="alice", password="Password123!")
        self.app.state.sessions["s"] = self.user
        self.request = type("R", (), {"cookies": {"sid": "s"}, "app": self.app})()

    def tearDown(self):
        self.app.state.ctx.conn.close()
        self.dir.cleanup()

    def call(self, path, **kwargs):
        route = next(r for r in self.app.routes if getattr(r, "path", "") == path)
        return asyncio.run(route.endpoint(self.request, **kwargs))

    def upload(self, *files):
        return self.call("/api/entries/import", password=None,
                         file=[UploadFile(io.BytesIO(text.encode()), filename=name) for name, text in files])

    def count(self):
        return len(list(core.list_entries(self.app.state.ctx, user=self.user, limit=100)))

    def test_several_files_then_export(self):
        res = self.upload(("a.md", "## 2026-12-01 甲\n一\n## 2026-12-02 乙\n二"), ("b.md", "# 丙\n三"))
        self.assertEqual((res["imported"], self.count()), (3, 3))
        out = self.call("/api/entries/export", format="markdown", mode="plaintext", entry_id=None, password=None)
        self.assertEqual(len(zipfile.ZipFile(io.BytesIO(out.body)).namelist()), 3)

    def test_one_bad_file_imports_nothing(self):
        with self.assertRaises(web.HTTPException) as caught:
            self.upload(("a.md", "# 好\n內文"), ("b.json", "{"))
        self.assertIn("b.json", caught.exception.detail["message"])
        self.assertEqual(self.count(), 0)

    def test_single_entry_with_a_chinese_title(self):
        self.upload(("a.md", "# 日記\n內文"))
        entry = list(core.list_entries(self.app.state.ctx, user=self.user, limit=1))[0]
        out = self.call("/api/entries/export", format="markdown", mode="plaintext", entry_id=entry.id, password=None)
        name = unquote(re.search(r"filename\*=UTF-8''(.+)", out.headers["content-disposition"]).group(1))
        self.assertTrue(name.startswith("vellichor-日記-") and name.endswith(".md"))
