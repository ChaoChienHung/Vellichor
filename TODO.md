# TODO

尚未完成的工作。做完、等作者驗收的移到 [REVIEW.md](REVIEW.md)，作者確認後直接移除，避免 backlog 漂移；已完成紀錄封存於 `docs/miscellaneous/changelog-archive.md`。交接見 `HANDOFF.md`（這裡是空白範本；有掛載 Vault 時，真實進度在 Vault），生命週期規則見 `AGENTS.md`。

- **開始前**：一個 checkbox 一項工作，寫好背景與動機、交付內容和驗收；範圍與依賴只在影響實作時記錄。長期想法留在這裡，直到被接受、否決或完成。
- **編號**：`T-001` 起，和 `REVIEW.md` 共用一組，移過去時不變，不重複使用。
- **優先順序**：描述重要性與影響，不是實作成本。P0：會影響使用／明顯跑版／資料正確性／安全問題；P1：核心體驗（書本／寫作／搜索／帳號）；P2：視覺精緻化、可選配偏好、次要體驗；P3：研究與探索。
- **分類**：`Agent-friendly` 規則與驗收清楚，可少量確認後完成；`Author-driven` 取決於作者的判斷、品味、命名、方向或寫作意圖。核心是「做出來」偏前者，「決定它應該是什麼」偏後者；高優先不代表 Author-driven。
- **子項**：大方向底下可縮排兩格列子項（`  - [ ]`）；子項是朝父項推進的步驟時驗收寫在父項，各自交付時寫在子項。子項全部勾選或刪除後才勾父項；`python3 tools/check_docs.py` 會標出「父項已勾、子項未勾」。

## Agent-friendly

### P0. 安全與資料正確性

- [ ] T-001 P0 `/api/entries/full` 不再回傳 ciphertext 與 nonce
  - **背景與動機：** 前端密文展示功能把真實 ciphertext 與 nonce 以 base64 明文傳回瀏覽器。沒有 key 雖然無法解密，但這違反 AGENTS.md「Web session 不洩漏密鑰」的精神，不應將密文原文暴露於 HTTP response。
  - **驗收：** HTTP response 裡不再出現密文原文與 nonce。
  - **交付內容：**
    - [ ] 改為只回傳一段不可逆的摘要（如 `AES-GCM::SHA256(ciphertext)[:16]`）

- [ ] T-002 P0 Session 加上過期機制
  - **背景與動機：** Session 儲存在 `app.state.sessions` 記憶體 dict；server 重啟即失效（可接受），但沒有過期機制，長時間不操作的 session 會讓 key 長期留存記憶體。
  - **驗收：** 超過 TTL 未操作的 session 自動清除。
  - **交付內容：**
    - [ ] Session TTL（建議 24h）自動清除

- [ ] T-003 P0 Signup 區分帳號重複與其他錯誤
  - **背景與動機：** `web.py` signup handler 用裸 `except Exception` 攔截所有錯誤，一律顯示 "Username already exists"；DB 問題或 schema 不一致會被靜默吞掉。
  - **驗收：** 只有 `IntegrityError`（username 重複）顯示帳號已存在，其他意外錯誤不被吞掉。
  - **交付內容：**
    - [ ] 至少區分 `IntegrityError` 與其他錯誤

- [ ] T-004 P0 `delete_entry` 在 repo 層驗證 `user_id`
  - **背景與動機：** `SqliteEntryRepo.delete()` 只用 `entry_id` 作 WHERE 條件，理論上可以刪除其他使用者的 entry（若 entry_id 已知）。
  - **驗收：** 無法刪除其他使用者的 entry。
  - **交付內容：**
    - [ ] 改成 `WHERE id = ? AND user_id = ?`

- [ ] T-005 P0 CLI `cmd_change_password` 接上 rekey
  - **背景與動機：** `cmd_change_password` 直接 `raise SystemExit("not supported")`，使用者會困惑。rekey 邏輯在 `core.py` 已完整實作，CLI 只需接上。
  - **驗收：** 子指令可以改密碼，或至少移除此子指令。
  - **交付內容：**
    - [ ] 實作完成，或至少移除此子指令

- [ ] T-006 P0 Cookie 加上 `secure` flag
  - **背景與動機：** `set_cookie("sid", sid, httponly=True, samesite="lax")` 沒有設 `secure=True`。在任何非 localhost 的 HTTP 連線下，session cookie 會以明文傳輸，可被中間人竊取。
  - **驗收：** 部署時 cookie 帶 `secure=True`。
  - **交付內容：**
    - [ ] 加 `secure=True`（或偵測環境自動開啟）

- [ ] T-007 P0 CSRF 防護
  - **背景與動機：** 所有 POST 表單（`/login`、`/signup`、`/entry/new`、`/entry/{id}/edit`、`/entry/{id}/delete`、`/settings`）沒有 CSRF token。`samesite=lax` 可阻擋跨站 POST，但不防 top-level navigation POST（如 `<form>` 表單自動提交）。
  - **驗收：** 上列表單都受到 CSRF 防護。
  - **交付內容：**
    - [ ] 加上 CSRF token，或改用 `samesite=strict`

- [ ] T-008 P0 Login／Signup 速率限制
  - **背景與動機：** `authenticate_user` 使用 PBKDF2 390k 迭代，本身有一定計算成本，但沒有任何 IP／帳號層級的暴力破解防護，惡意攻擊者可持續猜測密碼。
  - **驗收：** `/login`、`/signup`、`/api/rekey` 有速率限制。
  - **交付內容：**
    - [ ] 速率限制（如 `slowapi` 或自行實作 token bucket）

- [ ] T-009 P0 消除帳號存在性的 timing oracle
  - **背景與動機：** `authenticate_user` 在 `username` 不存在時立即回傳 `ValueError`，不走 PBKDF2；username 存在時會跑一次 390k 迭代的 KDF。攻擊者可透過回應時間差異判斷帳號是否存在。
  - **驗收：** 帳號存在與否的回應時間一致。
  - **交付內容：**
    - [ ] username 不存在時也執行一次等長的 dummy KDF

- [ ] T-010 P0 安全回應標頭
  - **背景與動機：** 所有 HTTP response 缺少 `X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy`、`Content-Security-Policy` 等基本安全標頭。
  - **驗收：** 所有 response 都帶上述標頭。
  - **交付內容：**
    - [ ] FastAPI middleware 統一注入

- [ ] T-011 P0 補完 SPA path traversal 防護
  - **背景與動機：** `/app/{path:path}` 用 `spa_dir in p.parents` 檢查，但 `p` 可能 resolve 到 symlink 外的位置，且條件邏輯在 `p == spa_dir` 時（`spa_dir` 本身不在自己的 parents 裡）會 fall through。
  - **驗收：** 無法經由 `/app/` 讀到 `spa_dir` 以外的檔案。
  - **交付內容：**
    - [ ] 改用 `p.resolve().is_relative_to(spa_dir)`（Python 3.9+）

- [ ] T-012 P0 Signup／Rekey 檢查密碼強度
  - **背景與動機：** 目前允許空字串或單字元密碼；`create_user` 與 `rekey_user` 都不驗證 `len(password)`。
  - **驗收：** 極弱密碼被拒絕。
  - **交付內容：**
    - [ ] 最低長度要求（如 8 字元）

### P1. 搜尋、檢索與篩選

- [ ] T-013 P1 心情標籤篩選（Mood Filter）
  - **背景與動機：** 隨筆檢索／閱讀頁（`DiarySearch`）還不能依心情篩選。
  - **驗收：** 能精準過濾特定心情（如：寧靜、沉思、喜悅等）之隨筆，並與日期、關鍵字及標籤協同運作。
  - **交付內容：**
    - [ ] 點選隨筆的心情徽章或從篩選器選取心緒即可篩選

### P1. 後端架構改進

- [ ] T-014 P1 移除 `storage.py` 與 repo 重疊的函式
  - **背景與動機：** `storage.py` 的 `create_entry`、`update_entry`、`delete_entry`、`list_entry_rows`、`get_entry_row` 等函式與 `infra/sqlite/repos.py` 的 `SqliteEntryRepo` 做同樣的事，但缺少 `user_id` 過濾。
  - **驗收：** `storage.py` 僅保留 `connect`、`init_db`、`utc_now_iso` 等基礎工具。
  - **交付內容：**
    - [ ] 移除已被 repo 取代的重複函式

- [ ] T-015 P1 `utc_now_iso()` 只定義一次
  - **背景與動機：** `utc_now_iso()` 重複定義在 `storage.py` 與 `repos.py`。
  - **驗收：** 只剩一份定義，repos 引用之。
  - **交付內容：**
    - [ ] 統一放 `storage.py` 或獨立 `vellichor/utils.py`

- [ ] T-016 P1 統一 `LatestEntry` 與 `EntryMetaRow`
  - **背景與動機：** `core.py` 的 `LatestEntry` dataclass 與 `domain/models.py` 的 `EntryMetaRow` 幾乎相同。
  - **驗收：** 統一領域模型，減少重複映射。
  - **交付內容：**
    - [ ] 單一領域模型

- [ ] T-017 P1 `/api/entries/full` 改經 `EntriesService`
  - **背景與動機：** `web.py` 的 `/api/entries/full` handler 直接呼叫 `SqliteEntryRepo` 與 `crypto.decrypt`，繞過 `EntriesService`，違反模組邊界契約（AGENTS.md 要求業務邏輯收斂在 core/service 層）。
  - **驗收：** handler 不再直接使用 repo 與 crypto。
  - **交付內容：**
    - [ ] service 層的 full-detail list 方法

- [ ] T-018 P1 `package.json` 改名
  - **背景與動機：** `package.json` 的 `name` 仍為 `"react-example"`。
  - **驗收：** 名稱為 `"vellichor-frontend"` 或 `"vellichor"`。
  - **交付內容：**
    - [ ] 改過的 `name`

- [ ] T-019 P1 移除不需要的前端 dependencies
  - **背景與動機：** `package.json` 包含 `@google/genai`、`express`、`dotenv`，似乎是專案 scaffold 殘留，未被使用。
  - **驗收：** 未使用的套件移除，以減小 bundle。
  - **交付內容：**
    - [ ] 移除上述套件

- [ ] T-020 P1 `DiarySearch` 改用後端分頁與搜尋
  - **背景與動機：** 搜尋是純前端 filter（在已載入的全量 entries 上做 `.includes`），entry 數量增加後效能會成問題。短期可接受。
  - **驗收：** 中期支援後端分頁與搜尋。
  - **交付內容：**
    - [ ] 後端分頁 + 搜尋 API

- [ ] T-021 P1 `highlightText` escape 正則特殊字元
  - **背景與動機：** `DiaryWriter` 中 `highlightText` 使用 `new RegExp(highlight, 'gi')` 但未 escape，搜尋詞含正則特殊字元（如 `(`, `[`, `*`）會拋錯。
  - **驗收：** 含特殊字元的搜尋詞不拋錯。
  - **交付內容：**
    - [ ] `escapeRegex` 處理

- [ ] T-022 P1 操作中的 401 導向登入
  - **背景與動機：** 前端 API error handling 只用 `catch(() => toast(...))`；401 只在初始載入時導向 `/login`，操作中的 401 不會跳轉。
  - **驗收：** 任何時候收到 401 都自動導向 `/login`。
  - **交付內容：**
    - [ ] 統一的 401 處理

- [ ] T-023 P1 處理永遠為空的安全審計日誌
  - **背景與動機：** `UserAccountModal` 的安全審計日誌池永遠為空（`securityLogs` 從未被寫入任何資料）。
  - **驗收：** 移除此區塊，或顯示真實的審計事件。
  - **交付內容：**
    - [ ] 移除，或串接 login、rekey、delete 等紀錄

### P2. 測試覆蓋與開發體驗

- [ ] T-024 P2 `rekey_user` 整合測試
  - **背景與動機：** re-key 目前沒有整合測試。
  - **驗收：** 確認 re-key 後舊 key 無法解密、新 key 可以解密所有 entries。
  - **交付內容：**
    - [ ] `rekey_user` 整合測試

- [ ] T-025 P2 `web.py` API handler 基本測試
  - **背景與動機：** API handler 沒有測試。
  - **驗收：** 至少覆蓋 auth、CRUD、rekey 路徑。
  - **交付內容：**
    - [ ] 用 FastAPI TestClient 的測試

- [ ] T-026 P2 `search_entries` 測試
  - **背景與動機：** 搜尋沒有測試。
  - **驗收：** 尤其驗證全量解密 + filter 的正確性。
  - **交付內容：**
    - [ ] `search_entries` 測試

- [ ] T-027 P2 前端 API 層測試
  - **背景與動機：** `frontend/` 沒有任何測試。
  - **驗收：** 至少核心 API 呼叫層有測試。
  - **交付內容：**
    - [ ] `utils/api.ts` 的 mock test

### P2. 程式碼衛生

- [ ] T-028 P2 清理 `vellichor/webapp/` 與 `vellichor/cliapp/`
  - **背景與動機：** 這兩個目錄疑似死碼，只是 re-export。
  - **驗收：** 如果沒有外部使用者，整合進主入口或移除。
  - **交付內容：**
    - [ ] 整合或移除

- [ ] T-029 P2 清理舊版 Jinja2 模板
  - **背景與動機：** `vellichor/templates/` 中的舊版模板（`index.html`、`book.html`、`desk.html` 等）；SPA 已成為主要 `/app` 入口。
  - **驗收：** SSR 模板若已不再使用，標記 deprecated 或移除，以減少維護負擔。
  - **交付內容：**
    - [ ] 標記 deprecated 或移除

- [ ] T-030 P2 全域 design token 收進 CSS 變數
  - **背景與動機：** `frontend/src/index.css` 極為精簡（僅 body 設定），多數樣式都 inline 在 TSX 裡用 Tailwind。
  - **驗收：** 全域 design token（字體、色票）收進 CSS 變數，不散落在各 component。
  - **交付內容：**
    - [ ] CSS 變數

- [ ] T-031 P2 拆分 `SkeuomorphicDesk.tsx`
  - **背景與動機：** `SkeuomorphicDesk.tsx`（595 行）太大。
  - **驗收：** 提升可讀性與可測試性。
  - **交付內容：**
    - [ ] 抽出 `DeskHeader`、`PenTray`、`InkBottleAndSeal`、`ToastOverlay` 等子元件

- [ ] T-032 P2 SVG `<defs>` id 不再是全域
  - **背景與動機：** `<defs>` 中的 `id`（如 `goldGrad`、`woodGrad`）是全域的，未來同頁面出現多個同元件實例會衝突。
  - **驗收：** 多個實例不互相衝突。
  - **交付內容：**
    - [ ] 改用 `useId()` 或加 prefix

## Author-driven

### P0. 品質與跑版修正

- [ ] T-033 P0 上方 navbar 視覺加大
  - **背景與動機：** navbar 的 logo、字級、高度、間距與「執筆人證」按鈕尺寸需要加大。
  - **需要決定：** 未記錄。
  - **驗收：** 不同寬度下仍易讀、易點。

### P1. 書本與翻頁

- [ ] T-034 P1 點擊便條紙後的 filtering top bar
  - **背景與動機：** 點擊便條紙後，左頁上方出現 filtering top bar（小型半透明 navbar，含 date + 關鍵字輸入）；未點便條紙時不顯示。
  - **需要決定：** 未記錄。
  - **驗收：** 未記錄。

- [ ] T-035 P1 執筆時的便條紙與 metadata sidebar
  - **背景與動機：** 執筆（Draft）時便條紙放左側；點開後提供 sidebar 顯示 metadata（日期、心緒、標籤、札記等）。
  - **需要決定：** 未記錄。
  - **驗收：** 未記錄。

- [ ] T-036 P1 寫入完成動畫
  - **背景與動機：** 此頁簽署完成 → 翻回目錄（Ledger）展開檢視最新隨筆頁面。
  - **需要決定：** 未記錄。
  - **驗收：** 未記錄。

- [ ] T-037 P1 更新「執筆」進場／闔書動畫
  - **背景與動機：** 希望更流暢、更像真實翻頁／落筆。
  - **需要決定：** 未記錄。
  - **驗收：** 未記錄。

### P2. 偏好設定與介面適配

- [ ] T-038 P2 左右撇子偏好
  - **背景與動機：** home 的鋼筆／墨水／印章區塊可切換置左／置右，並影響書本展開位移方向。
  - **需要決定：** 未記錄。
  - **驗收：** 未記錄。

- [ ] T-039 P2 行動裝置（Mobile／手機）專屬排版與字體規格
  - **背景與動機：** 目前桌面版各螢幕尺寸之字級（書封、隨筆正文、歷史編目、工具標籤）與相對比例已固定且舒適；未來支援手機端時需要另訂。
  - **需要決定：** 針對小螢幕直式特別定義字體大小（Title/Body/Labels）、書本單頁滑動／分頁模式，以及行動版工具列配置。
  - **驗收：** 未記錄。

### P2. 手機連線

- [ ] T-040 P2 用 Tailscale 在手機上使用 Vellichor
  - **背景與動機：** 2026-12-31 作者提出，先記錄、未動工。Mentorion 與 Noema 已經這樣用：`tailscale serve` 給手機一個只有自己裝置連得到的 HTTPS 網址，電腦要開著。做法參考 Mentorion repo 的 `docs/specs/phone-access-spec.md`。
  - **依賴：** 好不好用取決於上面的「行動裝置專屬排版」（T-039）。
  - **驗收：** 各子項各自驗收。
  - [ ] 手機連線：後端已經自己提供 `/app/`，只要把它的連接埠轉給 `tailscale serve`，並加上可安裝到主畫面的設定。不用 `tailscale funnel`（那是公開的），HTTPS 連接埠避開作者其他 App。
    - 依賴：先完成上面 P0 的 Cookie `secure`（T-006）、session 過期（T-002）與登入速率限制（T-008）；日記內容經過網路，這三項不能省。`secure` 要能同時適用本機的 `http://localhost`。
    - 驗收：電腦開著時，手機能登入、閱讀與寫一篇；tailnet 以外打不開；桌面用法不變。
  - [ ] 決定要不要離線（作者決定）：金鑰現在只在伺服器記憶體裡，離線就得把密文和解密能力放到手機上，安全邊界會改變。建議先不做離線閱讀；如果需要，只做離線草稿：手機先存、連上後送出，並先決定草稿在手機上怎麼加密。
    - 驗收：決定與理由寫進 `docs/specs/architecture-spec.md`；要做的話，未送出的草稿不會遺失或重複。

### P3. Research

- [ ] T-041 P3 研究 vector database
  - **背景與動機：** 用於語意搜尋／相似日記。
  - **需要決定：** 本機可行性、加密／脫敏、索引更新策略。
  - **驗收：** 未記錄。

- [ ] T-042 P3 研究 DB migration 機制
  - **背景與動機：** 目前 schema 升級用 `init_db` 裡的 `PRAGMA table_info` + 手動 ALTER TABLE，隨欄位增加會越來越脆弱。
  - **需要決定：** 是否引入輕量 migration tool（如 `alembic` 或自寫版本號機制）。
  - **驗收：** 未記錄。

- [ ] T-043 P3 研究 session 持久化方案
  - **背景與動機：** 目前 in-memory dict 在多 worker／重啟時丟失。
  - **需要決定：** signed cookie（JWT）或 Redis-backed session；需平衡安全性——key 不能進 JWT payload。
  - **驗收：** 未記錄。

## Discussion

None
