# Architecture Spec

Vellichor 是 offline-first 的加密日記本：SQLite 是唯一真相來源（SSOT），所有 entry 內容在落盤前以 AES‑GCM 加密。

## Components

- **Frontend（SPA / `/app`）**
  - Source：`frontend/`
  - Build output：`vellichor/static/app/`
  - 職責：呈現、互動動畫、呼叫後端 API；不負責資料持久化與安全存放

- **Backend（FastAPI）**
  - 入口：`vellichor/web.py`
  - 職責：session、API、模板頁（`/desk`）、提供 `/app` 靜態檔與 fallback routing

- **Domain（核心邏輯）**
  - `vellichor/crypto.py`：KDF + AES‑GCM encrypt/decrypt
  - `vellichor/core.py`：entry 與 note 讀寫、re-key（主密碼輪替）、與跨層協調邏輯

- **Infra（SQLite repos）**
  - `vellichor/infra/sqlite/`：表存取與 repo

## Data Flow（寫入一篇 Diary）

1. SPA 呼叫後端 API（攜帶 session cookie）
2. Backend 在 handler 內取得 user 與 session key
3. Domain 將 plaintext 以 AES‑GCM 加密後寫入 SQLite
4. SQLite 只保存 nonce + ciphertext；明文只存在於記憶體
5. 心情札記是**另一組**加密欄位（`mood_note_nonce` / `mood_note_ciphertext`），與內文共用同一把 key，不混進內文字串；讀取相容舊格式，見 [../tech/database.md](../tech/database.md)
6. 筆記（筆記本與便條紙）走同一條路徑：`notes` 表、同一把 key、同樣只存 nonce + ciphertext。規格見 [notes-spec.md](notes-spec.md)

## 心緒與標籤統計

- `VintageCalendar` 在執筆與 Ledger 日期區間（起訖、含端點）共用，可直接輸入年份、選月份，再點選日期。
- Ledger 的「統計」頁按年、月、日呈現心緒篇數趨勢、心緒比重及熱門標籤；時間軸從第一篇到最後一篇連續排列，沒有隨筆的期間記為 0。
- `/api/entries/analytics` 經 session 驗證後，由 `core.list_entry_analytics` 讀取該使用者所有隨筆的日期、心緒及標籤；不讀取或回傳加密內文。前端只在開啟統計頁時請求資料，統計結果不寫入瀏覽器儲存。

## Key Rotation（主密碼輪替 / Re-key）

1. 使用者提供 old_password + new_password
2. 後端以 old_password 派生 old_key，驗證 pw_check
3. 產生新 salt，派生 new_key，更新 pw_check
4. 逐筆解密舊 entries → 用 new_key 重加密 → 交易提交；**每一筆的心情札記欄位與所有 notes 必須在同一個交易裡一起重加密**，否則輪替後那些資料解不開
5. 更新 session 內使用的 key（避免 re-login 才生效）

## Build / Release Contract

- `frontend` build 後產物必須能在後端直接服務（不依賴前端 dev server）
- `vellichor/static/app/` 是可再生生成物，但允許入版控以支援簡化部署
