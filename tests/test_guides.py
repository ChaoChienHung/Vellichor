from __future__ import annotations

import asyncio

import pytest

from vellichor.config import resolve_guides_dir
from vellichor.guides import load_guides


@pytest.fixture(autouse=True)
def _no_settings(monkeypatch):
    monkeypatch.delenv("VELLICHOR_DB", raising=False)
    monkeypatch.delenv("VELLICHOR_VAULT_DIR", raising=False)


def test_no_vault_means_no_guides(tmp_path):
    assert resolve_guides_dir(env_file=None, project_root=tmp_path) is None
    assert load_guides(None) == []


def test_vault_guides_are_found_and_read_fresh(monkeypatch, tmp_path):
    monkeypatch.setenv("VELLICHOR_VAULT_DIR", str(tmp_path))
    guides_dir = resolve_guides_dir(env_file=None)
    assert guides_dir == tmp_path.resolve() / "docs" / "guide"
    assert load_guides(guides_dir) == []  # a Vault without guides

    guides_dir.mkdir(parents=True)
    guide = guides_dir / "diary-writing-guide.md"
    guide.write_text("# 寫作指南", encoding="utf-8")
    (guides_dir / "README.md").write_text("# not a guide", encoding="utf-8")
    (guides_dir / "broken-guide.md").write_bytes(b"\xff\xfe\xff")
    assert load_guides(guides_dir) == [{"name": "diary-writing-guide.md", "content": "# 寫作指南"}]

    guide.write_text("# 改過了", encoding="utf-8")
    assert load_guides(guides_dir)[0]["content"] == "# 改過了"


def test_another_database_does_not_mount_the_vault_guides(monkeypatch, tmp_path):
    monkeypatch.setenv("VELLICHOR_VAULT_DIR", str(tmp_path))
    assert resolve_guides_dir(tmp_path / "other.db", env_file=None) is None
    monkeypatch.setenv("VELLICHOR_DB", str(tmp_path / "other.db"))
    assert resolve_guides_dir(env_file=None) is None


def test_guides_endpoint_needs_login_and_works_without_a_vault(tmp_path):
    pytest.importorskip("fastapi")
    from fastapi import HTTPException, Request

    from vellichor import core, web

    guides_dir = tmp_path / "docs" / "guide"
    guides_dir.mkdir(parents=True)
    (guides_dir / "a-guide.md").write_text("# A", encoding="utf-8")
    ctx = core.open_context(db_path=tmp_path / "t.db")
    try:
        for folder, expected in ((None, []), (guides_dir, [{"name": "a-guide.md", "content": "# A"}])):
            app = web.create_app(ctx=ctx, guides_dir=folder)
            endpoint = next(r.endpoint for r in app.routes if getattr(r, "path", None) == "/api/guides")

            with pytest.raises(HTTPException) as denied:
                asyncio.run(endpoint(Request({"type": "http", "headers": []})))
            assert denied.value.status_code == 401

            app.state.sessions["test"] = object()
            signed_in = Request({"type": "http", "headers": [(b"cookie", b"sid=test")]})
            assert asyncio.run(endpoint(signed_in)) == {"guides": expected}
    finally:
        ctx.conn.close()
