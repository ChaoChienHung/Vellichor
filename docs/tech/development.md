# 開發環境與測試指南 (Development & Testing)

本篇提供 Vellichor 本機開發環境搭建、CLI 初始化帳號、前端 Build 整合與 pytest 測試執行指南。

---

## 1. 系統環境需求

- **Python**：3.12 或更高版本
- **Node.js**：20.x 或 22.x LTS
- **npm**：10.x 或更高版本
- **OS**：macOS, Linux, 或 WSL2 on Windows

---

## 2. 快速啟動指南

### 2.1 後端環境建置

```bash
# 1. 建立並啟用 Python 虛擬環境
python3 -m venv .venv
source .venv/bin/activate

# 2. 安裝後端相依套件
pip install -r requirements.txt

# 3. 啟動 FastAPI 服務（預設監聽 127.0.0.1:8000）
python -m vellichor web --db vellichor.db --port 8000
```

### 2.2 前端開發與建置

```bash
cd frontend

# 1. 安裝相依套件
npm install

# 2. 開發模式（啟動 Vite HMR 開發伺服器，通常於 localhost:5173）
npm run dev

# 3. 生產打包（自動將產物寫入 ../vellichor/static/app/）
npm run build
```

> 💡 **提醒**：在生產環境或驗收模式下，直接運行 `npm run build` 後啟動後端，瀏覽器即可直接訪問 `http://127.0.0.1:8000/app`，不需要常駐前端 Vite dev server。

---

## 3. 本機測試帳號與 CLI 操作

本機開發或初次部署時，可透過 CLI 指令快速建立初始管理員/執筆人帳號：

```bash
# 預先設定環境變數密碼（或由終端機互動輸入）
export VELLICHOR_PASSWORD="YourSecurePasswordHere"

# 初始化資料庫與使用者
python -m vellichor cli init \
  --db vellichor.db \
  --username demo \
  --pen-name Demo
```

### 常用 CLI 子指令

根目錄的 `cli.py` 是同一份實作的入口，`python3 cli.py <指令>` 等同 `python -m vellichor cli <指令>`。

```bash
# 列出日記標題與 ID
python3 cli.py list --username <USERNAME>

# 新增一篇日記（心情札記存進自己的加密欄位）
python3 cli.py new \
  --username <USERNAME> \
  --title "本機測試篇章" \
  --mood-note "一句話的心情。" \
  --content "這是一篇透過命令列寫入的加密日記。"

# 查看特定日記內文（即時解密）
python3 cli.py view --username <USERNAME> <ENTRY_UUID>

# 搜尋（標題、心情札記與預覽）
python3 cli.py search --username <USERNAME> "關鍵字"
```

`list`、`view`、`search`、`status`、`users`、`checkpoint`、`stats` 都接受 `--json`，輸出可直接餵給腳本。

### 不需要主密碼的指令

這三個只讀 schema 與列數，不解密任何內容，所以不需要主密碼：

```bash
python3 cli.py status      # DB 路徑、檔案大小、待併入的 WAL、列數、integrity_check
python3 cli.py users       # 這個資料庫裡的帳號名稱
python3 cli.py delete-empty-user <NAME> --confirm <NAME>  # 永久刪除帳號；有日記或筆記就拒絕
python3 cli.py checkpoint  # 把 WAL 併回主檔，提交 Vault 前用
```

`stats` 需要登入，但只讀 `mood`、`tags` 與日期，不解密內文。

### 筆記本與便條紙

```bash
python3 cli.py note list --username <USERNAME>                      # 列出筆記本頁
python3 cli.py note list --username <USERNAME> --entry <ENTRY_UUID> # 列出某篇待辦的便條紙
python3 cli.py note new --username <USERNAME> --content "之後想改的事"
python3 cli.py note new --username <USERNAME> --entry <ENTRY_UUID> --content "第二段要重寫"
python3 cli.py note set --username <USERNAME> <NOTE_UUID> --done    # 勾掉；--pin 釘選，--unconsume 放回桌上
python3 cli.py note rm --username <USERNAME> <NOTE_UUID>
```

預設只列還沒結束的（筆記本頁沒被收進隨筆、便條紙沒被勾掉），加 `--all` 連已結束的也列。規格見 [../specs/notes-spec.md](../specs/notes-spec.md)。

### 密碼與帳號的來源

`--username` 可以省略，改在 `.env` 設 `VELLICHOR_USERNAME`。主密碼的優先序是：

1. `VELLICHOR_PASSWORD` 環境變數
2. 密碼檔：`--password-file`、`VELLICHOR_SECRET_FILE`，否則專案根目錄的 `secret.txt`（取第一行非空、非 `#` 開頭的內容）
3. 互動輸入

密碼檔與 `.env` 都在 `.gitignore`，內容不會被印出或寫進 log。放了密碼檔等於把主密碼以明文留在磁碟上——只有在你願意讓本機自動化直接讀寫日記時才建立它。

---

## 4. 自動化測試體系 (Testing)

所有自動化測試置於 `tests/` 目錄，採用 `pytest` 驅動：

```bash
pytest tests/ -v
```

### 目前測試套件覆蓋範疇

| 測試檔案 | 測試目標 | 驗證重點 |
|---------|---------|---------|
| `test_crypto.py` | 密碼學核心原語 | 1. `derive_key` 確定性（相同密碼+salt產出相同金鑰）與隨機性。<br>2. AES-256-GCM 加密與解密往返正確性。<br>3. 密文或驗證 Tag 被竄改時必定拋出 `InvalidTag`。 |
| `test_entries_service.py` | 應用服務層業務流程 | 1. 透過 `EntriesService` 寫入日記條目（含 `entry_date`）的加密完整性。<br>2. 取得單篇日記與日記清單時的解密正確性。 |
| `test_sqlite_repo.py` | SQLite 資料庫 Repository | 1. 驗證 `SqliteEntryRepo` 的 CRUD 運作。<br>2. 驗證資料表自動建表與刪除行為。 |
| `test_mood_note.py` | 心情札記欄位 | 1. 舊格式前綴的拆解與相容讀取。<br>2. 更新、搜尋與 re-key 都保住札記。<br>3. `migrate-mood-notes` 只搬有札記的那幾篇，且可重複執行。 |
| `test_cli_runtime.py` | CLI 執行環境 | 1. 密碼檔與 `VELLICHOR_USERNAME` 的解析優先序。<br>2. 有密碼檔時不會跳出互動提示。<br>3. `status`／`checkpoint`／`users` 的回報內容。 |

### 待補齊之測試規劃（見 TODO P2）
- `test_web_api.py`：測試 FastAPI 各路由（`/api/me`, `/api/entries`, `/api/rekey`）的狀態碼、Session Cookie 驗證與未登入拒絕。
- `test_rekey_integration.py`：端對端驗證 Key Rotation 交易成功後，舊密碼失效且新密碼可成功解密既有 entries。
