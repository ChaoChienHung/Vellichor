from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Optional

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB_FILENAME = "vellichor.db"

_UNSET: Any = object()


def load_dotenv_file(env_file: Path) -> dict[str, str]:
    """Parse key=value pairs from a dotenv file without touching process env or logging."""
    if not env_file.is_file():
        return {}

    values: dict[str, str] = {}
    for raw_line in env_file.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[len("export ") :].strip()
        if "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip()
        if not key:
            continue
        if len(val) >= 2 and val[0] == val[-1] and val[0] in ('"', "'"):
            val = val[1:-1]
        values[key] = val
    return values


def _lookup_setting(
    key: str,
    dotenv_values: dict[str, str],
) -> tuple[Optional[str], bool]:
    """Return (value, from_dotenv), preferring process environment variables."""
    env_val = os.environ.get(key)
    if env_val is not None and env_val.strip():
        return env_val.strip(), False
    file_val = dotenv_values.get(key)
    if file_val is not None and file_val.strip():
        return file_val.strip(), True
    return None, False


def resolve_db_path(
    explicit_db: Optional[Path] = None,
    *,
    env_file: Optional[Path] = _UNSET,
    project_root: Path = PROJECT_ROOT,
) -> Path:
    """Resolve the SQLite database path.

    Precedence (highest to lowest):
      1. explicit_db (--db argument)
      2. VELLICHOR_DB (process env, then .env)
      3. VELLICHOR_VAULT_DIR (process env, then .env) -> <VAULT_DIR>/vellichor.db
      4. Default standalone path: <project_root>/vellichor.db
    """
    if explicit_db is not None:
        return Path(os.path.expanduser(str(explicit_db)))

    resolved_env_file = (
        project_root / ".env" if env_file is _UNSET else env_file
    )
    dotenv_values = load_dotenv_file(resolved_env_file) if resolved_env_file else {}

    raw_db, db_from_dotenv = _lookup_setting("VELLICHOR_DB", dotenv_values)
    if raw_db is not None:
        expanded = Path(os.path.expanduser(raw_db))
        if expanded.is_absolute():
            return expanded.resolve()
        if db_from_dotenv:
            return (project_root / expanded).resolve()
        return expanded

    raw_vault, _ = _lookup_setting("VELLICHOR_VAULT_DIR", dotenv_values)
    if raw_vault is not None:
        expanded = Path(os.path.expanduser(raw_vault))
        vault_dir = (
            expanded.resolve()
            if expanded.is_absolute()
            else (project_root / expanded).resolve()
        )
        return vault_dir / DEFAULT_DB_FILENAME

    return project_root / DEFAULT_DB_FILENAME
