# Handoff

## Related

- `TODO.md`：未完成與長期待辦。`REVIEW.md`：待作者驗收。`AGENTS.md`：接手與更新本檔的規則。

## Snapshot

- Updated: 2026-12-23. Branch: `main`.
- Stopping point: 心情札記從 content 字串改成 `entries` 的加密欄位（`mood_note_*`），re-key、匯出匯入、CLI 與前端都接上了，讀取仍相容舊格式。pytest 31 項通過、lint 與 build 通過、check_docs 0 問題，並在瀏覽器以暫存 DB 驗過新舊資料。`vellichor.db` 沒有跑遷移（`cli migrate-mood-notes` 是選用的）。待作者驗收見 `REVIEW.md`。
- Working tree: 沒有需要保留的本機變更。以 `git status --short` 為準；本 handoff 可能過時。

## In-progress work

None
