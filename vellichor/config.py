from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Optional

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB_FILENAME = "vellichor.db"
DEFAULT_SECRET_FILENAME = "secret.txt"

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


def _dotenv_for(env_file: Optional[Path], project_root: Path) -> dict[str, str]:
    """Load the dotenv values a resolver should consult (``_UNSET`` means the default one)."""
    resolved = project_root / ".env" if env_file is _UNSET else env_file
    return load_dotenv_file(resolved) if resolved else {}


def _resolve_path_setting(
    key: str,
    dotenv_values: dict[str, str],
    *,
    project_root: Path,
) -> Optional[Path]:
    """Read a path setting; a relative value from .env is taken against the project root."""
    raw, from_dotenv = _lookup_setting(key, dotenv_values)
    if raw is None:
        return None
    expanded = Path(os.path.expanduser(raw))
    if expanded.is_absolute():
        return expanded.resolve()
    if from_dotenv:
        return (project_root / expanded).resolve()
    return expanded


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

    dotenv_values = _dotenv_for(env_file, project_root)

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


def resolve_guides_dir(
    explicit_db: Optional[Path] = None,
    *,
    env_file: Optional[Path] = _UNSET,
    project_root: Path = PROJECT_ROOT,
) -> Optional[Path]:
    """Resolve the folder of the user's own guides: <VAULT_DIR>/docs/guide.

    None when no Vault is mounted, or when --db / VELLICHOR_DB picks another
    database: those runs stay isolated from the Vault.
    """
    if explicit_db is not None:
        return None
    dotenv_values = _dotenv_for(env_file, project_root)
    if _lookup_setting("VELLICHOR_DB", dotenv_values)[0] is not None:
        return None
    if _lookup_setting("VELLICHOR_VAULT_DIR", dotenv_values)[0] is None:
        return None
    vault_db = resolve_db_path(env_file=env_file, project_root=project_root)
    return vault_db.parent / "docs" / "guide"


def resolve_secret_path(
    explicit_secret: Optional[Path] = None,
    *,
    env_file: Optional[Path] = _UNSET,
    project_root: Path = PROJECT_ROOT,
) -> Path:
    """Resolve the file that holds the master password, for unattended CLI runs.

    Precedence (highest to lowest):
      1. explicit_secret (--password-file argument)
      2. VELLICHOR_SECRET_FILE (process env, then .env)
      3. <project_root>/secret.txt

    The file is gitignored and its contents are never printed or logged.
    """
    if explicit_secret is not None:
        return Path(os.path.expanduser(str(explicit_secret)))

    dotenv_values = _dotenv_for(env_file, project_root)
    found = _resolve_path_setting("VELLICHOR_SECRET_FILE", dotenv_values, project_root=project_root)
    if found is not None:
        return found
    return project_root / DEFAULT_SECRET_FILENAME


def read_secret_file(secret_path: Path) -> Optional[str]:
    """Return the first non-empty line of the secret file, or None when there is none."""
    if not secret_path.is_file():
        return None
    for raw_line in secret_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if line and not line.startswith("#"):
            return line
    return None


def resolve_username(
    explicit_username: Optional[str] = None,
    *,
    env_file: Optional[Path] = _UNSET,
    project_root: Path = PROJECT_ROOT,
) -> Optional[str]:
    """Resolve the account name: --username, then VELLICHOR_USERNAME (process env, then .env)."""
    if explicit_username:
        return explicit_username.strip()
    dotenv_values = _dotenv_for(env_file, project_root)
    value, _ = _lookup_setting("VELLICHOR_USERNAME", dotenv_values)
    return value
