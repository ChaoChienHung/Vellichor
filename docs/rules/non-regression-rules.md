# Non-regression Rules（不可退化守則）

本文件把 [AGENTS.md](../../AGENTS.md) 的硬契約（Repo-wide non-regression invariants）落成更可操作的「守門規則」。任何功能新增、重構或 UI 調整，都必須滿足以下條件。

## Data & Crypto

- SQLite 是 SSOT：不得引入第二份資料真相（例如 localStorage 作為持久資料庫）。
- Entry 落盤前必須加密：DB 內不得出現 plaintext entry content。
- 任何 key/nonce/ciphertext 不得出現在 logs、trace、analytics、或任何會進版本控制的輸出。

## Auth & Session

- session cookie 只用於識別與授權，不在 cookie/前端落地存放金鑰材料。
- re-key 成功後必須更新 session key，且舊 entries 仍可讀。
- re-key 必須在同一個交易內重加密 entries 的**每一個**加密欄位，含心情札記（`mood_note_*`）；漏掉任何一個等同資料遺失。
- 心情札記是加密欄位，不得以明文存入 DB、匯出檔或 API 回應以外的任何地方；匯出與匯入必須帶上它。
- 密碼檔（`secret.txt`、`VELLICHOR_SECRET_FILE`）只被讀來解鎖，內容不得印出、寫進 log、回報或進版本控制；新增讀取它的程式碼時，連同這條一起檢查。
- 不需要主密碼的指令（`status`、`users`、`checkpoint`）不得解密任何欄位，也不得回報標題或內文。
- 筆記內文和隨筆同級加密：不得以明文存入 DB。re-key 必須在同一個交易內一起重加密筆記，匯出／匯入必須帶上筆記——漏掉任一項都是資料遺失等級。
- 筆記的每個查詢都要在 repo 的 `WHERE` 以 `user_id` 過濾，不能只靠 handler 檢查。
- 刪除隨筆時，貼在它上面的便條紙在同一個交易裡一併刪除；不留孤兒便條紙，也不因此擋住隨筆的刪除。
- 貼在隨筆上的待辦叫**便條紙**，不叫書籤：「書籤」在這個 repo 已經是書口那組標記讀到哪的絲帶（[../tech/frontend.md](../tech/frontend.md) §5.7）。程式碼、UI 文字與文件都不要用 `bookmark` 指便條紙。

## Import / Export

- 必須明確區分「明文」與「加密」兩種格式，且 UI/CLI 要避免誤操作（例如明文導出需二次確認）。
- 預設應偏向更安全路徑（例如加密導出），並清楚提示風險。
- 批次匯入/匯出要具備可恢復性：單檔失敗不應讓整批不可預期地半成功。

## Frontend / Build Artifacts

- 只允許 `vellichor/static/app/` 放可再生前端產物；其餘目錄不放 build output、匯出檔、下載檔。
- SPA 必須可由後端直接服務（`/app`），並在 refresh / deep link 時可正常回到 SPA router。

## Documentation Consistency

規格變更時需同步更新哪些文件，見 [documentation-rules.md](documentation-rules.md)。
