# REVIEW

已完成、等待作者驗收的工作集中在此。頂層 `[ ]` 表示尚待審閱；項目內的 `[x]` 仍表示已完成的實作步驟。驗收後移除該項；若發現新工作，另立 `TODO.md` task。只記可核對的成果與 Review 重點，不把未開始的待辦搬進來。

## Related

- `TODO.md`：後續與未完成的工作。
- `HANDOFF.md`：上一位 Agent 的停點。
- `AGENTS.md`：任務生命週期規則。

## 待作者驗收（Awaiting review）

- [ ] 2026-12-23 筆記規格：便箋與書籤（`docs/specs/notes-spec.md`）
  - [x] 定義兩種筆記共用一張 `notes` 表，差別在 `entry_id` 是否為 NULL：便箋自由漂浮（浮動、非 modal、快捷鍵叫出），書籤貼在某一篇上標記還沒做完的事（側邊欄、可勾掉）。
  - [x] Schema、加密契約（與隨筆共用同一把 key）、API 四個端點、前端兩個介面與存檔節流。
  - [x] 記下兩條會造成資料遺失的硬傷：re-key 與匯出／匯入都必須涵蓋 notes。實作子項已進 `TODO.md`。
  - [x] 順手修正 `TODO.md` 一條過時項目：`mood`／`tags` 其實已是 `entries` 的欄位且讀寫完整，真正還混在 content 字串裡的只剩心情札記。
  - Review 重點：便箋與書籤的命名；書籤刻意不做頁內位置（字元偏移量會在隨筆被編輯時錯位）這個取捨；尚未實作，所以 `AGENTS.md`、`rules/non-regression-rules.md`、`rules/verification-rules.md` 與 `api-spec.md` 都還沒動。

- [ ] 2026-12-19 前端十項修正（見 `docs/tech/frontend.md` §6）
  - [x] Ledger 卡片固定大小；頁碼可輸入跳頁；「撰寫新篇」改為「撰寫」。書本頁面加高（`min(640–660px,82vh)`），768px 高視窗也能放 4 張卡片。
  - [x] 鋼筆改為精緻 SVG；「執筆人證」改名「設定」，配色改柔和（tokens：`paper`、`parchment`、`sepia`、`rouge`）。
  - [x] 設定內切換介面語言（繁中／英文），介面單一語言、日記內容不翻譯。
  - [x] 日期篩選改為起訖區間；統計時間軸連續並提供年／月／日。
  - [x] Ctrl／Cmd + F 搜尋並高亮日記文字。
  - Review 重點：英文介面用語；固定卡片高度下長標題與多標籤的截斷；統計日檢視在多年資料時的寬度。
