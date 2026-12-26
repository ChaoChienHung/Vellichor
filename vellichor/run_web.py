from __future__ import annotations

import argparse
from pathlib import Path
from typing import Optional

import uvicorn

from . import config, core, web


def main(argv: Optional[list[str]] = None) -> int:
    p = argparse.ArgumentParser(prog="vellichor-web")
    p.add_argument(
        "--db",
        type=Path,
        default=None,
        help="SQLite database path (overrides VELLICHOR_DB and VELLICHOR_VAULT_DIR; defaults to vellichor.db)",
    )
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=8000)
    args = p.parse_args(argv)

    db_path = config.resolve_db_path(args.db)
    ctx = core.open_context(db_path=db_path)
    app = web.create_app(ctx=ctx, guides_dir=config.resolve_guides_dir(args.db))

    try:
        uvicorn.run(app, host=args.host, port=args.port, log_level="info")
    finally:
        ctx.conn.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
