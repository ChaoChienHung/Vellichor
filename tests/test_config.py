from __future__ import annotations

from pathlib import Path

from vellichor import cli
from vellichor.config import PROJECT_ROOT, load_dotenv_file, resolve_db_path


def test_resolve_db_path_default_standalone(monkeypatch, tmp_path):
    monkeypatch.delenv("VELLICHOR_DB", raising=False)
    monkeypatch.delenv("VELLICHOR_VAULT_DIR", raising=False)

    assert resolve_db_path(env_file=None, project_root=tmp_path) == tmp_path / "vellichor.db"
    assert resolve_db_path(env_file=tmp_path / "missing.env") == PROJECT_ROOT / "vellichor.db"


def test_resolve_db_path_relative_vault_dir(monkeypatch):
    monkeypatch.delenv("VELLICHOR_DB", raising=False)
    monkeypatch.setenv("VELLICHOR_VAULT_DIR", "../Vellichor-Vault")

    resolved = resolve_db_path(env_file=None)
    assert resolved == (PROJECT_ROOT / "../Vellichor-Vault").resolve() / "vellichor.db"


def test_resolve_db_path_absolute_vault_dir(monkeypatch, tmp_path):
    monkeypatch.delenv("VELLICHOR_DB", raising=False)
    monkeypatch.setenv("VELLICHOR_VAULT_DIR", str(tmp_path))

    resolved = resolve_db_path(env_file=None)
    assert resolved == tmp_path.resolve() / "vellichor.db"


def test_resolve_db_path_dotenv_and_env_override(monkeypatch, tmp_path):
    env_file = tmp_path / ".env"
    env_file.write_text(
        "\n".join(
            [
                "# comment",
                "",
                'export VELLICHOR_VAULT_DIR="../MyVault"',
                "IGNORED_LINE_WITHOUT_EQUALS",
            ]
        )
        + "\n",
        encoding="utf-8",
    )

    parsed = load_dotenv_file(env_file)
    assert parsed == {"VELLICHOR_VAULT_DIR": "../MyVault"}

    monkeypatch.delenv("VELLICHOR_DB", raising=False)
    monkeypatch.delenv("VELLICHOR_VAULT_DIR", raising=False)
    assert resolve_db_path(env_file=env_file, project_root=tmp_path) == (
        (tmp_path / "../MyVault").resolve() / "vellichor.db"
    )

    # Process environment overrides .env
    env_vault = tmp_path / "env_vault"
    monkeypatch.setenv("VELLICHOR_VAULT_DIR", str(env_vault))
    assert resolve_db_path(env_file=env_file, project_root=tmp_path) == (
        env_vault.resolve() / "vellichor.db"
    )


def test_resolve_db_path_vellichor_db_overrides_vault_dir(monkeypatch, tmp_path):
    env_file = tmp_path / ".env"
    env_file.write_text("VELLICHOR_VAULT_DIR='../FromEnvFile'\n", encoding="utf-8")

    monkeypatch.setenv("VELLICHOR_VAULT_DIR", "../Vellichor-Vault")
    override_db = tmp_path / "custom.db"
    monkeypatch.setenv("VELLICHOR_DB", str(override_db))

    assert resolve_db_path(env_file=env_file, project_root=tmp_path) == override_db.resolve()


def test_resolve_db_path_explicit_db_overrides_everything(monkeypatch, tmp_path):
    env_file = tmp_path / ".env"
    env_file.write_text(
        f"VELLICHOR_DB={tmp_path / 'from_dotenv.db'}\nVELLICHOR_VAULT_DIR=../FromEnvFile\n",
        encoding="utf-8",
    )
    monkeypatch.setenv("VELLICHOR_DB", str(tmp_path / "from_env.db"))
    monkeypatch.setenv("VELLICHOR_VAULT_DIR", "../Vellichor-Vault")

    explicit = tmp_path / "cli_flag.db"
    assert resolve_db_path(explicit, env_file=env_file, project_root=tmp_path) == explicit


def test_cli_parser_db_flag_optional():
    parser = cli.build_parser()

    args_omitted = parser.parse_args(["list", "--username", "ludwigchao"])
    assert args_omitted.db is None

    args_explicit = parser.parse_args(["list", "--username", "ludwigchao", "--db", "custom.db"])
    assert args_explicit.db == Path("custom.db")
