# Notes Spec（筆記本與便條紙）

本篇定義 Vellichor 的「筆記」能力：放在隨筆之外、會反覆翻看或還沒做完的內容。它和隨筆（Entry）是不同的東西——隨筆是**已完成、已簽署**的作品；筆記是寫隨筆時的**參考與待辦**。兩者不共用資料表，理由見下方「為什麼不放進 entries」。

本篇是規格（以它為準）；端點格式見 [api-spec.md](api-spec.md) 的 `3b. 筆記 API`，系統元件與資料流見 [architecture-spec.md](architecture-spec.md)。已實作。

## Related

- [architecture-spec.md](architecture-spec.md)：系統元件、寫入資料流與 re-key。
- [../rules/non-regression-rules.md](../rules/non-regression-rules.md)：不可退化約束。
- [../rules/ownership-rules.md](../rules/ownership-rules.md)：業務邏輯收斂在 `core.py`，不散在 web handler。
- [../tech/cryptography.md](../tech/cryptography.md)：AES-GCM 與 key 衍生。

## 兩種筆記，一張表

同一張 `notes` 表，差別只在「有沒有貼在某一篇隨筆上」：

| | 筆記本頁（Notebook page） | 便條紙（Sticky note） |
| --- | --- | --- |
| `entry_id` | `NULL` | 指向某篇隨筆 |
| 放在哪 | 桌上的小筆記本，打開後是直式單頁的口袋本，浮在日記上 | 該篇隨筆旁的側邊欄，書口露出一角 |
| 用來記什麼 | 常要翻的長內容：寫作指南、審閱清單、反覆用到的參考 | 這一篇還有什麼沒做：主旨和整理對不上、某段要重寫、某個數字要查證 |
| 怎麼結束 | 不需要結束；不要了就刪掉 | 勾掉 `done` |

這樣分的理由：筆記本裡的內容不屬於任何一篇，而且需要空間讀，所以打開來是專心看的一頁；便條紙是在審閱或改寫某一篇時用的，必須一直在旁邊看得到，所以是側邊欄。兩者讀寫同一張表，不是兩個功能。

筆記本頁原名「便箋（Pad）」，是一個小浮動視窗；2026-12-24 改為筆記本。程式碼與 CLI 裡的 `pad`（如 `list_pads`）指的就是筆記本頁，既有便箋直接成為筆記本的頁面，schema 沒有改動。

便條紙這一半正好承接 [../guide/diary-reviewing-guide.md](../guide/diary-reviewing-guide.md) 的「審閱順序」第 2、3 步：列出問題、逐項修正。審閱時列出的每一項就是一張貼在該篇上的便條紙。

## Schema

```sql
CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    entry_id TEXT,                   -- NULL = 筆記本頁；非 NULL = 貼在該篇的便條紙
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    content_nonce BLOB NOT NULL,
    content_ciphertext BLOB NOT NULL,
    pinned INTEGER NOT NULL DEFAULT 0,
    done INTEGER NOT NULL DEFAULT 0,
    color TEXT,                      -- 純視覺；筆記本不使用
    consumed_entry_id TEXT           -- 被收進哪一篇；NULL = 還在桌上
);

CREATE INDEX IF NOT EXISTS idx_notes_user_updated ON notes(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_notes_entry ON notes(entry_id);
```

欄位的刻意決定：

- **沒有 title、沒有 mood、沒有 tags。** 標題由內文第一行代替顯示（去掉 Markdown 的 `#`），多一個標題欄位只會多一件要維護的事。
- **`entry_id` 和 `consumed_entry_id` 是兩個不同的欄位。** 「貼在第 12 篇上提醒我改那一段」和「這一頁的內容被我寫進第 12 篇了」不是同一件事：前者還活著，後者已經結束。合併成一欄會讓「貼著的待辦」在被收進去的瞬間消失。
- **`done` 只對便條紙有意義**，但放在同一張表比拆兩張表簡單；筆記本頁用刪除來結束（`consumed_entry_id` 保留給 CLI 與 API）。
- **預設清單只顯示還沒結束的**：筆記本頁是 `entry_id IS NULL AND consumed_entry_id IS NULL`，便條紙是 `entry_id = ? AND done = 0`。`pinned` 的永遠排最前面，用來長期釘住像寫作檢查清單這類反覆要看的東西。
- **沒有頁內位置（字元偏移量）。** 便條紙貼在「這一篇」，不貼在「第 3 段第 2 句」。偏移量在隨筆被編輯的當下就失效，而便條紙存在的理由正好就是「這一篇要改」——標記的東西一改，錨點就錯位。需要指出位置時，把那句話引在筆記內文裡，壞掉時至少還讀得懂。

## 加密與一致性

筆記內文**照隨筆的規格加密**：AES-GCM，和隨筆共用同一把由主密碼衍生的 key，明文只存在於記憶體。不因為「只是筆記」就存明文——那會在 repo 的安全契約上開一個例外。

由此得出兩條實作時必須一起做到的事，兩者都是會造成資料遺失的硬傷：

- **Re-key 必須涵蓋 notes。** [`core.rekey_user`](../../vellichor/core.py) 目前只重加密 `entries`。notes 要在**同一個交易內**一起重加密，否則輪替主密碼之後筆記永久解不開。流程文件見 [../workflows/rekey-workflow.md](../workflows/rekey-workflow.md)。
- **匯出／匯入必須涵蓋 notes。** 否則備份還原後筆記全部消失，使用者不會察覺。明文備份把筆記放在 JSON 的頂層 `notes`，加密備份放在 ZIP 內的 `notes.vellichor`（整份一個信封，與隨筆同一把密碼）。Markdown 與單篇 `.vellichor` 是給人讀的單篇格式，沒有地方放筆記，所以只還原隨筆——這一點要在文件裡講明，不能讓使用者以為備份是完整的。
- **便條紙的 `entry_id` 在匯入時必須重新對應。** 它記的是來源庫的 id，直接照抄會指向不存在的隨筆。對不到的便條紙變成筆記本頁，不丟掉內文。

## 刪除與隨筆的關係

刪除一篇隨筆時，貼在它上面的便條紙跟著刪除（`ON DELETE CASCADE` 或在 service 層同交易處理）。不要留下孤兒便條紙，也不要因此擋住隨筆的刪除。

## API

四個端點，業務邏輯收斂在 service 層，不在 `web.py` 直接呼叫 repo 與 `crypto.decrypt`（邊界見 [../rules/ownership-rules.md](../rules/ownership-rules.md)）：

| 方法 | 路徑 | 說明 |
| --- | --- | --- |
| `GET` | `/api/notes` | 列出筆記；`entry_id` 參數篩出某篇的便條紙，省略則回傳筆記本頁 |
| `POST` | `/api/notes` | 新增；body 只有 `content`，以及選填的 `entry_id`、`color` |
| `PATCH` | `/api/notes/{note_id}` | 改內文或狀態（`pinned`、`done`、`consumed_entry_id`） |
| `DELETE` | `/api/notes/{note_id}` | 刪除 |

每個端點都要以 `user_id` 過濾，寫在 repo 的 `WHERE` 條件裡，不只靠 handler 檢查。

## 前端

- **筆記本**：點桌面右側的筆記本，或按 Ctrl／Cmd + J（再按一次收起）。以彈出動畫開成直式的口袋筆記本，比闔上的日記小一圈，手機上則接近滿版；一次一頁，在目錄與內容頁之間翻動，各種螢幕寬度都一樣。再次打開時回到上次那一頁。內容是 Markdown，平常以排版後的樣子閱讀，按「編輯」才改；新頁直接進入編輯。
- **開著時不影響底下的狀態**：寫到一半的隨筆留在原處，收起後接著寫。Esc 先結束編輯，再按一次收起；輸入法選字中的 Esc 不算。
- **沒存成功就不離開**：換頁與收起前都會先寫入；失敗時停在原頁並顯示錯誤，文字不丟。空白頁不寫入，刪除要按兩次確認。
- **加入指南**：目錄底部可以把 `docs/guide/` 的寫作指南與審閱指南加成一頁（建置時內嵌，SSOT 仍在 `docs/guide/`）。加入後是使用者自己的副本，可以任意改，不會跟著原檔更新；標題相同的已存在時不再提供。
- **便條紙面板**：在隨筆的閱讀與執筆視圖中各掛一個；點開顯示該篇的便條紙清單，可勾掉。面板往右展開而不是往左——書頁本身會裁掉溢出的內容，靠右錨定會讓面板被切掉一半。執筆視圖只在改寫既有的一篇時出現，新的一篇還沒有 id 可以貼。
- **存檔節流**：每次輸入都寫入會讓 WAL 快速長大，掛在 Vellichor-Vault 時還會更常撞到 single-writer 流程。前端 debounce 約 1–2 秒存一次。
- 釘選只影響排序，不影響資料語意。便條紙固定是便利貼黃（`postit`），卡片整張上色而不只是邊條——便條紙就該看起來像便條紙。

## 為什麼不叫「書籤」

這個 repo 的「書籤」已經有主：書口那組絲帶標籤，用來標記讀到哪、在篇章間回頭跳轉（見 [../tech/frontend.md](../tech/frontend.md) §5.7）。

而且語意本來就不同——書籤標的是**位置**，貼在隨筆上的是**還沒做完的事**。程式碼、UI 文字與文件一律用「便條紙／sticky note」，不要用 `bookmark` 指這個東西。

## 為什麼不放進 entries

不在 `entries` 加一個 `kind` 欄位共用同一張表，理由是 `entries` 帶有「簽署」的語意（`signed_by_pen_name`、`signed_at`），而且 Ledger 的篇數統計、心緒分佈與搜尋都建立在「一筆 entry = 一篇已完成的隨筆」上。把草稿片段混進去，上面那些數字會全部被汙染，而且每個查詢都得記得加 `WHERE kind = 'entry'`，漏一個就出錯。

## 和心情札記的區別

[心情札記](../guide/diary-writing-guide.md) 是隨筆自己的一句話欄位，一篇一個，是成品的一部分。筆記是自由漂浮的草稿片段，可以沒有歸屬。兩者不合併。心情札記本身已經是 `entries` 的加密欄位（`mood_note_*`，見 [../tech/database.md](../tech/database.md)），不再塞在 `content` 字串裡。
