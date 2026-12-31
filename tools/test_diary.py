"""Open Vellichor on a test diary with made-up entries. It never opens the real diary.

    python tools/test_diary.py            # http://localhost:8011/app, account demo
    python tools/test_diary.py --reset    # throw the test diary away and start over

The database is always vellichor-test.db in this repo (gitignored); .env and the Vault are not used.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from vellichor import core, run_web  # noqa: E402

DB = ROOT / "vellichor-test.db"
USERNAME, PASSWORD = "demo", "demo-diary-only"  # public on purpose: it only opens made-up entries
ENTRIES = [
    ("2026-01-05", "池塘邊的早晨", "今天早上繞著池塘走了一圈，水面很平靜。\n\n看到三隻鴨子排成一列。", "很平靜。"),
    ("2026-02-14", "第一次做麵包", "麵團發得太久，烤出來有點酸，但外皮很脆。\n\n## 下次要改\n\n- 少放一點水\n- 早點進烤箱", "有點好笑。"),
    ("2026-03-20", "A rainy walk", "The path was muddy, and the umbrella turned inside out twice.", "Tired, but glad I went."),
    ("2026-06-30", "很長的一篇", "\n\n".join(f"第 {n} 段：這是用來測試翻頁與捲動的假內容。" * 3 for n in range(1, 31)), ""),
]


def create(db: Path = DB) -> None:
    ctx = core.open_context(db_path=db)
    try:
        core.create_user(ctx=ctx, username=USERNAME, password=PASSWORD, pen_name="Demo")
        user = core.authenticate_user(ctx=ctx, username=USERNAME, password=PASSWORD)
        for day, title, content, mood_note in ENTRIES:
            core.create_entry(ctx, user=user, title=title, content=content, entry_date=day, mood_note=mood_note)
    finally:
        ctx.conn.close()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--reset", action="store_true", help="start over with fresh test entries")
    parser.add_argument("--no-web", action="store_true", help="only create the test database")
    parser.add_argument("--port", type=int, default=8011)
    args = parser.parse_args()
    if args.reset:
        for path in (DB, Path(f"{DB}-wal"), Path(f"{DB}-shm")):
            path.unlink(missing_ok=True)
    if not DB.exists():
        create()
    print(f"Test diary: {DB}\nAccount: {USERNAME}   Password: {PASSWORD}")
    if args.no_web:
        return 0
    # localhost, not 127.0.0.1: a browser shares cookies between ports, so the same name would sign the real diary out.
    print(f"Open http://localhost:{args.port}/app")
    return run_web.main(["--db", str(DB), "--port", str(args.port)])


if __name__ == "__main__":
    raise SystemExit(main())
