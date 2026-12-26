# REVIEW

已完成、等待作者驗收的工作集中在此。頂層 `[ ]` 表示尚待審閱；項目內的 `[x]` 仍表示已完成的實作步驟。驗收後移除該項；若發現新工作，另立 `TODO.md` task。只記可核對的成果與 Review 重點，不把未開始的待辦搬進來。

## Related

- `TODO.md`：後續與未完成的工作。
- `HANDOFF.md`：交接用的空白範本；有掛載 Vault 時，真實進度在 Vault。
- `AGENTS.md`：任務生命週期規則。

## 待作者驗收（Awaiting review）

- [ ] 2026-12-26 明文匯出改成每篇一個 `.md`，匯入接受多檔與合併檔
  - [x] 匯出全部隨筆選 Markdown 時下載 ZIP，裡面只有每篇一個 `.md`；CLI 的 `--format markdown` 相同，`--output` 給 `.md` 檔名才會合併成一個檔案。
  - [x] 匯入可多選檔案；合併成一個 `.md` 時依分隔註解、連續 frontmatter 或日期標題分篇。有一個檔案讀不懂就整批不匯入。
  - [x] 順帶修正：中文標題的單篇匯出會失敗；標題含引號或 `---`、札記有換行時讀回來會變樣；匯出到資料夾時同日同名的隨筆互相覆蓋。
  - [x] `tests/test_one_file_per_entry.py`，並以暫存資料庫在瀏覽器操作過匯出與多檔匯入。
  - Review 重點：解開匯出的 ZIP，看檔名與內容是否符合使用習慣。

- [ ] 2026-12-26 個人指南移到 Vellichor-Vault
  - [x] 日記寫作與審閱指南移到 Vault 的 `docs/guide/`，日記草稿移到 Vault 的 `docs/drafts/`。
  - [x] 新增 `GET /api/guides`（`vellichor/guides.py`、`config.resolve_guides_dir`）；筆記本打開時讀取，不再於 build 時內嵌。指南直接列在目錄底部、只供閱讀，不存進資料庫。沒有 Vault 時不顯示。
  - [x] `tests/test_guides.py`：沒有 Vault、有 Vault、改檔即時生效、改用其他資料庫時不讀 Vault、未登入 401。
  - Review 重點：重啟後端後，筆記本目錄裡的指南是否如預期。

- [ ] 2026-12-23 心情札記改成 `entries` 自己的加密欄位
  - [x] Schema 加 `mood_note_nonce` / `mood_note_ciphertext`（AES-GCM，與內文共用同一把 key），repo、service、`core.py`、`/api/entries`（`moodNote` 欄位）與 CLI 全線接上。
  - [x] **re-key 一併重加密札記**，在同一個交易裡；`migrate_mood_notes` 之外也加了 `python -m vellichor cli migrate-mood-notes`（選用，沒跑也能用）。
  - [x] 讀取相容舊格式：`mood_note_*` 為 NULL 的 row 仍以 `【心情札記】` 前綴拆出來，唯一一份實作在 `app/services/entries.read_entry_row`。存一次就會自動轉成新格式。
  - [x] 匯出／匯入不再把札記併回內文字串；CLI 匯出原本寫死的 `mood="reflective"`、`tags=[]` 改成讀真實欄位。
  - [x] 前端 `entryParser.ts` 的解析／打包函式移除，檔案更名為 `moods.ts`（只剩心緒與標籤工具），改用 API 的 `moodNote`。
  - [x] 新增 `tests/test_mood_note.py` 共 10 項：拆解規則、往返、舊資料相容、更新時省略即保留、搜尋命中札記、re-key 後仍可解密、遷移只動有札記的那幾筆且可重複執行。
  - [x] 2026-12-23 已對 Vault 的 `vellichor.db` 跑完 `migrate-mood-notes`：57 筆全部搬進新欄位、0 筆仍為舊格式、`integrity_check` = ok，WAL 已 checkpoint 並提交（`Vellichor-Vault` 的 `79f5f0b`）。
  - Review 重點：寫作頁與 Ledger 的札記顯示（已在瀏覽器用暫存 DB 驗過新舊兩種資料）。

- [ ] 2026-12-24 桌面一頁高、文具 hover、文案與字級（`docs/tech/frontend.md` §5.4、§5.6、§6）
  - [x] `lg` 以上整頁剛好一個畫面高，外層不捲動；矮於 600px 才恢復捲動。頁尾移除。
  - [x] 便箋、封蠟印章、墨水瓶：加上靜態判定層，影子留在桌面並與本體同步，不再互相切穿或閃爍。
  - [x] 中英文文案精簡，刪除重複資訊：頁首徽章與歡迎詞、撰寫頁的加密狀態框與提示、開啟頁面的提示訊息、文末識別碼（標題列已有）。
  - [x] 封蠟印章改為開啟「簽名」：名字從設定移過來，並有六種樣式（花體、鋼筆、毛筆、朱印、封蠟、打字）。
  - [x] 墨水字型重選為六種，中文都由網頁字型提供；原本「行草筆墨」會退回宋體，「復古打字機」的中文會變成系統字型。編輯器的毛筆字與舊日記裡的同一種標記一併修正。
  - [x] 介面最小 12px，內文 17px；墨水設定的「字級」原本只影響預覽，現在會套用到本文。
  - [x] 闔上時兩側器具靠近封面，翻開時同時往外退（§5.6）。
  - [x] 目錄每頁放四篇，卡片依書頁高度平分空間；摘要不再露出連結的識別碼（§6.2）。
  - [x] 墨水瓶重畫成一張 SVG，瓶身與墨水的形狀對得起來；標籤是品牌包裝，不隨語言切換。
  - [x] 便箋改為**筆記本**（`docs/specs/notes-spec.md`）：桌上是一本小巧的靛藍色隨身本，打開後是蓋住整本日記的大開本，左頁目錄、右頁 Markdown 內容；可加入 Vault 裡的指南。取代下方 2026-12-23 兩項裡的浮動便箋與便箋塊；schema 與 API 沒變，舊便箋直接成為頁面。
  - [x] Markdown 排版支援清單裡縮排的程式碼區塊。
  - Review 重點：刪掉的說明有沒有哪一句其實想留；器具移動的速度與距離；六種墨水字型與簽名樣式的風格。

- [ ] 2026-12-23 便條紙改名與桌面便箋塊（接在上一項之後的調整）
  - [x] 貼在隨筆上的待辦從「書籤」改名為「便條紙」。這個 repo 的「書籤」已經是書口那組標記讀到哪的絲帶（`frontend.md` §5.7），而且語意本來就不同：書籤標位置，便條紙標還沒做完的事。程式碼、UI、文件一致：`list_bookmarks` → `list_sticky_notes`、`BookmarkRibbon.tsx` → `EntryStickyNotes.tsx`、i18n `notes.bookmark*` → `notes.slip*`。絲帶那組一個字沒動。
  - [x] 預設顏色改成便利貼黃（`--color-postit`，`#e8d58b`），卡片整張上色而不只是左邊一條。
  - [x] 便箋的入口從頁首按鈕改成桌面右側文具那排的一疊便條紙（`NotePadBlock3D`，和封蠟印章、墨水瓶同一組樣式與銅牌）。Ctrl／Cmd + J 保留。
  - [x] 兩條測試的排序斷言改成依「是不是貼在某篇上」分，不依內容字序——改名會動到字序，分類不會。
  - Review 重點：便條紙這個詞；黃色在這套懷舊色票裡會不會太跳；便箋塊放在桌上（手機上會掉到書本下方那一排）。

- [ ] 2026-12-23 便箋與便條紙（`docs/specs/notes-spec.md` 的實作）
  - [x] `notes` 表與 `SqliteNoteRepo`：每個查詢都在自己的 `WHERE` 以 `user_id` 過濾；`NotesService` 是唯一解密筆記的地方，內文與隨筆共用同一把 key。
  - [x] **re-key 涵蓋筆記**：和隨筆、心情札記在同一個交易裡重加密。
  - [x] **匯出／匯入涵蓋筆記**：明文備份放 JSON 頂層 `notes`，加密備份放 ZIP 內的 `notes.vellichor`。便條紙的 `entry_id` 匯入時重新對應到新寫入的隨筆；對不到的變成便箋而不是被丟掉（回報的 `loosened` 就是張數）。Markdown 與單篇 `.vellichor` 不帶筆記，已寫進 api-spec。
  - [x] 刪除隨筆時在同一個交易裡刪掉它的便條紙，便箋不受影響。
  - [x] `/api/notes` 四個端點（`GET`／`POST`／`PATCH`／`DELETE`），PATCH 只改 body 裡出現的欄位；業務邏輯留在 service 層。
  - [x] CLI `note list`／`new`／`set`／`rm`，匯出匯入一併帶上筆記。
  - [x] 前端：`FloatingNotePad`（Ctrl／Cmd + J、非 modal、可拖動、Esc 收起、1.2 秒 debounce）與 `EntryStickyNotes`（閱讀與執筆視圖，可勾掉）。頁首另加便箋按鈕，因為手機沒有鍵盤。
  - [x] `tests/test_notes.py` 共 14 項：`user_id` 隔離、內文不以明文落盤、便箋與便條紙的分辨與預設過濾、釘選排序、更新不動沒給的欄位、刪隨筆連帶便條紙、re-key 後仍可解密且密文確實換過、JSON 與加密 ZIP 來回、孤兒便條紙變便箋。
  - Review 重點：Ctrl／Cmd + J 這個快捷鍵；便條紙面板掛在工具列（而不是真的從書口露出一角）；對不到隨筆的便條紙變成便箋這個取捨。

- [ ] 2026-12-23 CLI 補上免密碼指令與非互動執行
  - [x] 密碼來源：`VELLICHOR_PASSWORD` > 密碼檔（`--password-file`、`VELLICHOR_SECRET_FILE`，預設 gitignored 的 `secret.txt`，取第一行非空非註解）> 互動輸入。`--username` 可改用 `.env` 的 `VELLICHOR_USERNAME`。
  - [x] 三個不需要主密碼、也不解密任何欄位的指令：`status`（路徑、檔案大小、待併入的 WAL、列數、`integrity_check`）、`users`、`checkpoint`（WAL TRUNCATE + 再驗一次 integrity，提交 Vault 前用）。`stats` 需登入但只讀 `mood`／`tags`／日期。
  - [x] `list`／`view`／`search`／`status`／`users`／`checkpoint`／`stats` 都接受 `--json`。
  - [x] 查詢放在 `infra/sqlite/conn.py`，`core.py` 只做包裝；根目錄 `cli.py` 是轉呼叫 `vellichor.cli` 的薄殼，沒有自己的邏輯。
  - [x] `tests/test_cli_runtime.py` 共 14 項：密碼檔與帳號的解析優先序、有密碼檔時不跳互動提示、環境變數壓過密碼檔、缺帳號時的錯誤訊息、`status`／`checkpoint`／`users` 的回報。
  - Review 重點：要不要真的建立 `secret.txt`（等於把主密碼以明文留在磁碟上）；`status` 回報絕對路徑是否可接受。

- [ ] 2026-12-23 筆記規格：便箋與便條紙（`docs/specs/notes-spec.md`）
  - [x] 定義兩種筆記共用一張 `notes` 表，差別在 `entry_id` 是否為 NULL：便箋自由漂浮（浮動、非 modal、快捷鍵叫出），便條紙貼在某一篇上標記還沒做完的事（側邊欄、可勾掉）。
  - [x] Schema、加密契約（與隨筆共用同一把 key）、API 四個端點、前端兩個介面與存檔節流。
  - [x] 記下兩條會造成資料遺失的硬傷：re-key 與匯出／匯入都必須涵蓋 notes。實作子項已進 `TODO.md`。
  - [x] 順手修正 `TODO.md` 一條過時項目：`mood`／`tags` 其實已是 `entries` 的欄位且讀寫完整，真正還混在 content 字串裡的只剩心情札記。
  - Review 重點：便箋與便條紙的命名；便條紙刻意不做頁內位置（字元偏移量會在隨筆被編輯時錯位）這個取捨；尚未實作，所以 `AGENTS.md`、`rules/non-regression-rules.md`、`rules/verification-rules.md` 與 `api-spec.md` 都還沒動。

- [ ] 2026-12-19 前端十項修正（見 `docs/tech/frontend.md` §6）
  - [x] Ledger 卡片固定大小；頁碼可輸入跳頁；「撰寫新篇」改為「撰寫」。書本頁面加高（`min(640–660px,82vh)`），768px 高視窗也能放 4 張卡片。
  - [x] 鋼筆改為精緻 SVG；「執筆人證」改名「設定」，配色改柔和（tokens：`paper`、`parchment`、`sepia`、`rouge`）。
  - [x] 設定內切換介面語言（繁中／英文），介面單一語言、日記內容不翻譯。
  - [x] 日期篩選改為起訖區間；統計時間軸連續並提供年／月／日。
  - [x] Ctrl／Cmd + F 搜尋並高亮日記文字。
  - Review 重點：英文介面用語；固定卡片高度下長標題與多標籤的截斷；統計日檢視在多年資料時的寬度。
