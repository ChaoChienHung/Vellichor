# Local Development Workflow（本機啟動、建置與測試）

本文件是 Vellichor 本機跑站、前端 build 與測試的唯一操作流程。主密碼輪替見 [rekey-workflow.md](rekey-workflow.md)；環境需求與測試覆蓋範圍見 [tech/development.md](../tech/development.md)。

## 1. 建立 Python 環境

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## 2. Run Web（本機啟動）

```bash
python -m vellichor web --port 8000
# 或明確指定 DB（覆蓋 VELLICHOR_DB 與 VELLICHOR_VAULT_DIR）
python -m vellichor web --db vellichor.db --port 8000
# 或
python3 -m vellichor.run_web --port 8000
```

DB 路徑解析優先序為 `--db` > `VELLICHOR_DB` > `VELLICHOR_VAULT_DIR`（讀取環境變數或根目錄 `.env`）> 預設 `vellichor.db`。若要掛載私有資料倉庫 `../Vellichor-Vault`，請見根目錄 [README.md](../../README.md#私有資料倉庫vellichor-vault)。

打開：

- `http://127.0.0.1:8000/`：導向 `/app`
- `/app`：新前端 SPA
- `/desk`：舊 Jinja 桌面（保留）

## 3. Frontend Build（產出 `/app` 靜態檔）

```bash
cd frontend
npm install
npm run build
```

- 產物輸出到 `vellichor/static/app/`，由後端在 `/app` 服務。
- `frontend/vite.config.ts` 設定 `base: "/app/"` 與 `outDir: "vellichor/static/app"`。
- 後端服務 SPA 於 `/app`，並在 client routing 時 fallback 到 `index.html`。
- 若此次更新包含 Python 後端或新增 API，build 後還須停止並重新啟動後端；目前啟動指令不會自動重新載入 Python 程式碼。重啟會清除記憶體 session，需重新登入。

## 4. Tests

```bash
python3 -m pytest -q
```

```bash
cd frontend
npm run lint
npm run build
```

交付前完整檢查清單見 [rules/verification-rules.md](../rules/verification-rules.md)。
