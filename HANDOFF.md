# Handoff

## Snapshot

- Updated: 2026-12-15. Branch: `main`.
- Stopping point: 新增 Markdown 多層巢狀清單支援（`frontend/src/utils/markdownList.ts` 相對縮排解析，支援無序／有序／待辦混排與全形空格/Tab；整合至 `MarkdownRenderer.tsx` 維持 `2.2rem` 格線與多層符號 `•`/`◦`/`▪`，上限 4 層視覺縮排）與 `DiaryWriter.tsx` 的 `Tab` / `Shift+Tab` 縮排編輯；重建 `vellichor/static/app/` 並通過 `npm run lint`、`npm run build`、`npx tsx` 驗證及 `.venv/bin/python -m pytest -q`。沒有未完成的程式工作。
- Working tree: 沒有需要保留的本機變更。以 `git status --short` 為準；本 handoff 可能過時。

## In-progress work

None
