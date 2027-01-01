# Vellichor

Offline-first 日記（本機 SQLite + 內容 AES-256 加密）：local-first diary with encrypt-before-save。FastAPI 後端同時服務 Vite + React SPA（`/app`）與 CLI，SQLite 是唯一真相來源。

## Related

- [AGENTS.md](AGENTS.md)：Agent 必要指引與 repo-wide 不可退化契約。
- [docs/](docs/README.md)：規格、規則、流程、指南與技術現況；從 `docs/README.md` 進入。
- `skills/`：可攜 skills（目前沒有）。

## 快速開始（Quick start）

1. 安裝 Python 3（建議 3.12）與 Node.js（只在需要重建前端時）。
2. 建立環境並啟動：

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   python -m vellichor web --port 8000
   ```

3. 打開 `http://127.0.0.1:8000/`（導向 `/app`）。

**私有資料倉庫（可選）：** `Vellichor` 預設使用本機 `vellichor.db`（已被 `.gitignore` 忽略）獨立運作；也可以在 `.env` 設定 `VELLICHOR_VAULT_DIR=../Vellichor-Vault` 掛載獨立的 **Private** 資料倉庫 [Vellichor-Vault](https://github.com/ChaoChienHung/Vellichor-Vault)，在不污染本公開 repo 的前提下用 Git 備份與跨機同步 `vellichor.db`。詳見下方 [私有資料倉庫（Vellichor-Vault）](#私有資料倉庫vellichor-vault)。

完整步驟（前端 build、重啟時機、測試）見 [docs/workflows/local-development-workflow.md](docs/workflows/local-development-workflow.md)。

## 專案術語（Terminology）

- **Entry（隨筆／日記）**：一篇日記；內文以 AES-GCM 加密後才寫入 SQLite（`content_nonce` + `content_ciphertext`），明文只存在於記憶體。
- **主密碼（Master Password）**：使用者密碼；與 DB 內 salt 以 PBKDF2-HMAC-SHA256 衍生出加密 key。
- **Re-key（主密碼輪替）**：換主密碼時，把該使用者所有 entries 解密後用新 key 全量重加密；流程見 [docs/workflows/rekey-workflow.md](docs/workflows/rekey-workflow.md)。
- **`/app`**：前端 SPA 的 build 產物（`vellichor/static/app/`），由後端直接服務。
- **`/desk`**：舊版 Jinja 桌面（保留）。
- **心緒（Mood）／標籤（Tags）**：隨筆的 metadata，明文儲存，供 Ledger 統計頁與篩選使用。
- **心情札記（Mood note）**：隨筆的一句話白話版，一篇一個。屬敏感內容，存在自己的加密欄位（`mood_note_nonce` / `mood_note_ciphertext`），和心緒、標籤不同。寫一句不讀正文也看得懂的白話。
- **筆記本（Notebook）／便條紙（Sticky note）**：筆記的兩種形態；筆記本放寫作指南、審閱清單等常要翻的頁面，便條紙貼在某一篇隨筆上標記還沒做完的事。定義見 [docs/specs/notes-spec.md](docs/specs/notes-spec.md)。
- **設定**：SPA 右上角的設定視窗（介面語言、筆名、re-key、安全紀錄）；舊稱「執筆人證」。

## Repository Map（程式庫導覽）

```text
Vellichor/
├── vellichor/                 # Python backend（FastAPI + SQLite + AES-GCM）
│   ├── config.py              # DB 路徑解析（--db > VELLICHOR_DB > VELLICHOR_VAULT_DIR > vellichor.db）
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
├── .env.example               # 本機設定範本（複製為 .env 掛載 Vellichor-Vault；.env 已 gitignore）
├── AGENTS.md                  # Agent 指引與 repo-wide 不可退化契約
├── HANDOFF.md                 # 交接用的空白範本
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

省略 `--db` 時會依序讀取 `VELLICHOR_DB`、`VELLICHOR_VAULT_DIR`（環境變數或根目錄 `.env`），否則回退到本機 `vellichor.db`：

```bash
python -m vellichor web --port 8000                          # 本機 Web（自動解析 DB 路徑）
python -m vellichor web --db vellichor.db --port 8000      # 明確指定 DB 路徑（覆蓋 .env / Vault）
python3 -m pytest -q                                       # 後端測試
cd frontend && npm run lint && npm run build               # 前端型別檢查與建置
python3 cli.py init --db vellichor.db                      # 初始化 DB
python3 cli.py list --username <USERNAME>                  # 列出 entries（走預設／Vault DB）
python3 cli.py search 日記 --db vellichor.db               # 搜尋指定 DB
python3 cli.py status                                      # 檔案大小、待併入的 WAL、列數、integrity（免密碼）
python3 cli.py users                                       # 這個 DB 裡的帳號（免密碼）
python3 cli.py delete-empty-user <NAME> --confirm <NAME>   # 永久刪除沒有任何資料的帳號
python3 cli.py checkpoint                                  # 把 WAL 併回主檔，提交 Vault 前用（免密碼）
python3 cli.py stats --username <USERNAME>                 # 心情、標籤與日期範圍（不解密內文）
python3 cli.py note list --username <USERNAME>             # 筆記本頁；加 --entry <ID> 看某篇的便條紙
python3 cli.py migrate-mood-notes --username <USERNAME>    # 把舊格式的心情札記搬進自己的加密欄位（選用）
```

新增一篇：

```bash
python3 cli.py new --title "2026-05-30" --db vellichor.db <<'EOF'
今天開始寫日記。
EOF
```

`python3 cli.py` 與 `python -m vellichor cli` 是同一份實作。讀取類指令都接受 `--json`；`--username` 可改用 `.env` 的 `VELLICHOR_USERNAME`，主密碼可放在 gitignored 的密碼檔（`--password-file`、`VELLICHOR_SECRET_FILE`，預設 `secret.txt`）讓本機自動化免互動執行。細節見 [docs/tech/development.md](docs/tech/development.md)。

### 測試用的日記

測試一律用假日記，不要打開真的那份：

```bash
.venv/bin/python tools/test_diary.py           # 打開 http://localhost:8011/app
.venv/bin/python tools/test_diary.py --reset   # 丟掉測試資料，重新開始
```

- 資料放在這個 repo 的 `vellichor-test.db`（已 gitignore），不讀 `.env`，也不碰 Vault。
- 帳號 `demo` 與密碼會印在終端機；密碼是公開的，不要拿來寫真的日記。
- 真的日記只放在 `Vellichor-Vault`，裡面不建測試帳號。

## 私有資料倉庫（Vellichor-Vault）

### `Vellichor` 與 `Vellichor-Vault` 的關係

- **`Vellichor`（本公開引擎倉庫）** 負責後端、前端 SPA、加密演算法、CLI 與規格文件。`.gitignore` 忽略 `*.db`、`*.db-*`、`.env` 與 `secret.txt`，確保真實日記與密碼永遠不進入公開歷史。
- **`Vellichor-Vault`（可選私有倉庫，並列目錄 `../Vellichor-Vault`）** 專門追蹤加密後的 `vellichor.db`（僅忽略 `.DS_Store`、`*.db-shm`、`*.db-wal`、`*.db-journal`、`secret.txt`、`.env`），提供私有 Git 版本歷史與跨機備份（見 [../Vellichor-Vault/README.md](../Vellichor-Vault/README.md) 與 [../Vellichor-Vault/AGENTS.md](../Vellichor-Vault/AGENTS.md)）。
- **路徑優先序與可選性**：未設定時仍以本機 `./vellichor.db` 獨立運作；完整解析順序為 `--db` > `VELLICHOR_DB` > `VELLICHOR_VAULT_DIR`（`<VAULT_DIR>/vellichor.db`，可寫在環境變數或根目錄 `.env`）> `./vellichor.db`。
- **個人指南（選用）**：Vault 的 `docs/guide/*-guide.md` 會直接列在筆記本的目錄裡。沒有 Vault、Vault 沒有指南，或改用 `--db`／`VELLICHOR_DB` 時，這個區塊不顯示，其他功能不受影響。

### 建立與掛載步驟

1. 在 GitHub 建立一個 **Private** repository（例如 `Vellichor-Vault`）。
2. 在 `Vellichor` 旁建立並列目錄 `../Vellichor-Vault` 並配置 `.gitignore`：

   ```bash
   mkdir -p ../Vellichor-Vault
   cp HANDOFF.md ../Vellichor-Vault/HANDOFF.md   # 真實的交接紀錄寫在 Vault 這份
   printf ".DS_Store\n*.db-shm\n*.db-wal\n*.db-journal\nsecret.txt\n.env\n" > ../Vellichor-Vault/.gitignore
   ```

3. 匯入既有的本機資料庫（或略過此步，啟動時會自動建新 DB）：

   ```bash
   sqlite3 vellichor.db ".backup '../Vellichor-Vault/vellichor.db'"
   sqlite3 ../Vellichor-Vault/vellichor.db "PRAGMA wal_checkpoint(TRUNCATE);"
   ```

4. 初始化並推送私有倉庫：

   ```bash
   cd ../Vellichor-Vault
   git init -b main
   git add .gitignore vellichor.db README.md AGENTS.md HANDOFF.md
   git commit -m "chore: initialize Vellichor-Vault private diary vault"
   git remote add origin https://github.com/ChaoChienHung/Vellichor-Vault.git
   git push -u origin main
   ```

5. 在 `Vellichor/.env`（複製自 [`.env.example`](.env.example)，已 gitignore）設定掛載路徑：

   ```env
   VELLICHOR_VAULT_DIR=../Vellichor-Vault
   ```

6. 重啟 Web 或執行 CLI（省略 `--db`）即會自動讀寫 `../Vellichor-Vault/vellichor.db`。因 SQLite 採用 WAL 模式且二進位檔無法 merge，請遵守單一寫入者（single-writer）流程：開寫前先在 `../Vellichor-Vault` 執行 `git pull`，備份前先停掉 Web server 並確認 `PRAGMA wal_checkpoint(TRUNCATE);` 與 `PRAGMA integrity_check;` 通過後再 commit／push。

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
  - [HANDOFF.md](HANDOFF.md)：交接用的空白範本；有掛載 Vault 時，真實進度在 Vault。
  - [TODO.md](TODO.md)：未完成與長期待辦。
  - [REVIEW.md](REVIEW.md)：已完成、待作者驗收的工作。

## Agent 寫作與驗證

閱讀、撰寫或審閱日記時，從[寫作指南](docs/guide/agent-writing-guide.md)開始。人可指定「直接」「核對」「分節」。未知能力預設核對，模型名不作門檻。長材料或曾漏掉理由時選分節。手動使用請把指南的單次提示與授權材料一起貼給模型。

驗證時先依指南的驗收模式建立隔離目錄。先查啟動收據與查找紀錄，再讀成品。負例可分別換掉收據、刪除雨天理由、把分鐘數改錯、貼回整段原文。每次只改一項，對應檢查應失敗。另用只列關鍵詞的版本做盲答對照。問句也能表達不確定，程式無法判斷反問或察覺虛構經歷，仍要逐句對來源。
