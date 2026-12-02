# Agent Workflows（Agent 工作流）

Vellichor 中設計、評分與排程重複性 Agent 任務的工具無關生命週期（`Scope → Build → Eval → Schedule`）。

## Scope → Build → Eval → Schedule

1. **Scope**：定義最小 v0 邊界——輸入、允許寫入的路徑、唯讀來源（本機 DB、`secret.txt`）與明確的非目標。
2. **Build**：重用既有的 `core.py`／service／repo 與 CLI，而不是另寫臨時腳本。
3. **Eval**：先依 [evals.md](evals.md) 人工驗證，再談自動化。
4. **Schedule**：人工執行穩定通過 Eval 後，才掛上排程或批次節奏，並把摘要輸出到可審閱的位置。

## Candidate Workflows & Next Directions

- **TODO 安全項目逐條修補**：輸入 `TODO.md` 的 P0 安全項；每項附回歸測試；Eval 為 `python3 -m pytest -q` 全綠並把成果移到 `REVIEW.md`。
- **文件同步檢查**：變更後依 [workflows/documentation-sync-workflow.md](../workflows/documentation-sync-workflow.md) 找出受影響文件；Eval 為連結無失效、無重複事實。
- **Next Directions**：目前沒有排程中的 Agent 工作流；穩定後可補 web API（FastAPI TestClient）與前端 API 層的 golden 測試作為 Eval 夾具。
