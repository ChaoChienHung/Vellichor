"""The user's own guides, kept as Markdown in the mounted Vault. Read-only and optional."""

from __future__ import annotations

from pathlib import Path
from typing import Optional


def load_guides(guides_dir: Optional[Path]) -> list[dict[str, str]]:
    """Return every ``*-guide.md`` in the folder, or an empty list when there is none.

    Read on each call, so an edited guide shows up without a rebuild or restart.
    A file that cannot be read is skipped: guides must never break the app.
    """
    if guides_dir is None or not guides_dir.is_dir():
        return []
    guides = []
    for path in sorted(guides_dir.glob("*-guide.md")):
        try:
            content = path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        if content.strip():
            guides.append({"name": path.name, "content": content})
    return guides
