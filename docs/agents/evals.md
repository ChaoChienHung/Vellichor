# Agent Evals（驗收標準）

Agent 驅動的修改與自動化工作流在 Vellichor 的明確驗收標準與回歸關卡。

## Baseline Engineering Gates

逐項指令見 [AGENTS.md](../../AGENTS.md) 的 `Commands`；完整交付清單見 [rules/verification-rules.md](../rules/verification-rules.md)。

- `python3 -m pytest -q` — 全部後端測試通過，不放寬斷言。
- `cd frontend && npm run lint` — 零型別錯誤（`tsc --noEmit`）。
- `cd frontend && npm run build` — `vellichor/static/app/` 可從 source 乾淨重建（允許既有 CSS `@import` warning，不可新增 error）。

## Workflow Eval Criteria

1. **Correctness / Crypto contract**：entries 落盤前仍經 AES-GCM 加密；re-key 後舊資料可讀、重新登入可用新密碼。
2. **Boundary safety**：diff 只落在允許的 source 與文件；不觸碰本機 DB、`secret.txt` 或手改 build 產物；業務邏輯不散進 `web.py`。
3. **Degradation & Reviewability**：失敗要明確回報（不吞例外、不半成功）；交付時列出跑過與沒跑的檢查，待驗收工作記到 `REVIEW.md`。
