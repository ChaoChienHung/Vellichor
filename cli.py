#!/usr/bin/env python3
"""Root entry point for the Vellichor CLI.

``python3 cli.py <command>`` is the same as ``python3 -m vellichor cli <command>``;
all the commands live in :mod:`vellichor.cli` so there is only one implementation.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from vellichor.cli import main  # noqa: E402

if __name__ == "__main__":
    raise SystemExit(main())
