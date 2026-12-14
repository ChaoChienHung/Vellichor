# Handoff

## Snapshot

- Updated: 2026-12-14. Branch: `main`.
- Stopping point: 新增可選私有資料倉庫掛載支援（`vellichor/config.py` 解析 `--db` > `VELLICHOR_DB` > `VELLICHOR_VAULT_DIR` > `vellichor.db`，支援根目錄 `.env`；整合至 `run_web.py`、`cli.py`、`infra/sqlite/conn.py` 與 `tests/test_config.py`），建立並初始化相鄰私有倉庫 `../Vellichor-Vault`（含 `vellichor.db` 備份與雙向 `README.md`／`AGENTS.md` 連動）；`.venv/bin/python -m pytest -q` 全數通過。沒有未完成的程式工作。
- Working tree: 沒有需要保留的本機變更。以 `git status --short` 為準；本 handoff 可能過時。

## In-progress work

None
