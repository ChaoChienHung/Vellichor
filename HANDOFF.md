# Handoff

## Related

- `TODO.md`：未完成與長期待辦。`REVIEW.md`：待作者驗收。`AGENTS.md`：接手與更新本檔的規則。

## Snapshot

- Updated: 2026-12-23. Branch: `main`.
- Stopping point: 心情札記已改成 `entries` 的加密欄位（`mood_note_*`），Vault 的 `vellichor.db` 也跑完遷移（57 筆、0 筆舊格式、integrity ok、WAL 已 checkpoint，提交在 `Vellichor-Vault` 的 `79f5f0b`）。CLI 接上非互動密碼來源與 `status`／`users`／`checkpoint`／`stats` 四個指令，讀取類指令都有 `--json`。pytest 45 項通過、check_docs 0 問題。待作者驗收見 `REVIEW.md`。
- Working tree: 沒有需要保留的本機變更。以 `git status --short` 為準；本 handoff 可能過時。

## In-progress work

None
