# Vellichor

Offline-first 日記（本機 SQLite + 內容 AES-256 加密）：local-first diary with encrypt-before-save。FastAPI 後端同時服務 Vite + React SPA（`/app`）與 CLI，SQLite 是唯一真相來源。

## 快速開始（Quick start）

1. 安裝 Python 3（建議 3.12）與 Node.js（只在需要重建前端時）。
2. 建立環境並啟動：

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   python -m vellichor web --db vellichor.db --port 8000
   ```

3. 打開 `http://127.0.0.1:8000/`（導向 `/app`）。

完整步驟（前端 build、重啟時機、測試）見 [docs/workflows/local-development-workflow.md](docs/workflows/local-development-workflow.md)。

## 專案術語（Terminology）

- **Entry（隨筆／日記）**：一篇日記；內文以 AES-GCM 加密後才寫入 SQLite（`content_nonce` + `content_ciphertext`），明文只存在於記憶體。
- **主密碼（Master Password）**：使用者密碼；與 DB 內 salt 以 PBKDF2-HMAC-SHA256 衍生出加密 key。
- **Re-key（主密碼輪替）**：換主密碼時，把該使用者所有 entries 解密後用新 key 全量重加密；流程見 [docs/workflows/rekey-workflow.md](docs/workflows/rekey-workflow.md)。
- **`/app`**：前端 SPA 的 build 產物（`vellichor/static/app/`），由後端直接服務。
- **`/desk`**：舊版 Jinja 桌面（保留）。
- **心緒（Mood）／標籤（Tags）**：隨筆的 metadata，供 Ledger 統計頁與篩選使用。
- **執筆人證**：SPA 內的帳號／安全設定入口（筆名、re-key）。

## Repository Map（程式庫導覽）

```text
Vellichor/
├── vellichor/                 # Python backend（FastAPI + SQLite + AES-GCM）
│   ├── crypto.py              # PBKDF2 key derivation + AES-GCM encrypt/decrypt
│   ├── core.py                # Domain API（create/update/list/get/search + re-key）
│   ├── domain/ app/           # 領域模型與應用服務（ports & services）
│   ├── infra/sqlite/          # SQLite schema（conn.py）與 repositories（repos.py）
│   ├── web.py / cli.py        # FastAPI app（服務 /app SPA + 舊 Jinja 頁）與 CLI 入口
│   ├── templates/             # 舊版 Jinja 模板
│   └── static/app/            # SPA build 產物（由 `npm run build` 產生，入版控）
├── frontend/                  # Vite + React SPA source
├── docs/                      # specs/、rules/、workflows/、tech/、agents/、miscellaneous/
│   ├── agents/                # 可攜 Agent 套組：guardrails、provenance、Evals、workflows
│   └── README.md              # docs/ 分類、放置規則與功能導覽
├── tests/                     # pytest 測試（`python3 -m pytest -q`）
├── scratch/                   # 手動匯出／備份測試資料（非核心目錄）
├── AGENTS.md                  # Agent 指引與 repo-wide 不可退化契約
├── HANDOFF.md                 # 最近停點
├── TODO.md                    # 未完成與長期待辦
├── REVIEW.md                  # 已完成、待驗收
└── README.md                  # 專案入口
```

## 日常工作流（Everyday workflow）

1. 修改 `vellichor/` 或 `frontend/src/`。
2. 前端有改動時：`cd frontend && npm run build`（產物寫入 `vellichor/static/app/`）。
3. 跑 `python3 -m pytest -q`，前端另跑 `npm run lint`。
4. 後端有改動時重啟 web server，在 `/app` 驗證受影響流程；交付清單見 [docs/rules/verification-rules.md](docs/rules/verification-rules.md)。

### 常用指令（Common commands）

```bash
python -m vellichor web --db vellichor.db --port 8000      # 本機 Web
python3 -m pytest -q                                       # 後端測試
cd frontend && npm run lint && npm run build               # 前端型別檢查與建置
python -m vellichor cli init --db vellichor.db             # 初始化 DB
python -m vellichor cli list --db vellichor.db             # 列出 entries
python -m vellichor cli search 日記 --db vellichor.db      # 搜尋
```

新增一篇：

```bash
python -m vellichor cli new --title "2026-05-30" --db vellichor.db <<'EOF'
今天開始寫日記。
EOF
```

### 測試帳號（本機）

- username: ludwigchao
- 筆名: Ludwig
- Password: 請放在 `secret.txt`（已被 `.gitignore` 忽略，避免被 commit）

```bash
export VELLICHOR_PASSWORD="$(cat secret.txt)"
python -m vellichor cli init --db vellichor.db --username ludwigchao --pen-name Ludwig
```

## 資料與安全（Data & security）

- 內容只存密文：DB 裡的 `content_ciphertext/content_nonce` 是 AES-GCM 產物。
- 金鑰由主密碼 + DB 內 salt 衍生（PBKDF2-HMAC-SHA256）；細節見 [docs/tech/cryptography.md](docs/tech/cryptography.md)。
- 這是 MVP：目前搜尋會用「解密後的預覽」做本機過濾，之後可升級成 FTS/索引。
- 修改主密碼（re-key）見 [docs/workflows/rekey-workflow.md](docs/workflows/rekey-workflow.md)。

## 文件分工（Documentation ownership）

這是全 repo 唯一完整的文件分工表；其他文件只用一句話指向這裡，不另寫一份。`docs/` 內部的分類與放置規則見 [docs/README.md](docs/README.md)。

- **專案與文件入口**
  - `README.md`：共用的專案入口，包含術語、地圖、快速開始與常用指令。
  - [docs/README.md](docs/README.md)：文件分類，以及按任務查找規格、規則與實作資料夾。
  - 本 repo 目前沒有可攜 skills（無 `skills/`）；本 repo 專屬流程在 `docs/workflows/`。

- **Agent 指引與詳細文件**
  - [AGENTS.md](AGENTS.md)：Agent 必要指引、repo-wide 不可退化契約與文件入口。
  - 子系統契約：[docs/rules/non-regression-rules.md](docs/rules/non-regression-rules.md)、[docs/rules/ownership-rules.md](docs/rules/ownership-rules.md)。
  - `docs/agents/`：工具無關的 Agent 工作流、護欄、Provenance 與 Eval 規範。
  - `docs/specs/`、`docs/rules/`、`docs/workflows/`、`docs/tech/`、`docs/miscellaneous/`：分別承接精確規格、必須遵守的規則、依序執行的流程、技術現況與封存紀錄；分類與放置規則見 [docs/README.md](docs/README.md)。

- **工作追蹤**
  - [HANDOFF.md](HANDOFF.md)：最近停點。
  - [TODO.md](TODO.md)：未完成與長期待辦。
  - [REVIEW.md](REVIEW.md)：已完成、待作者驗收的工作。
