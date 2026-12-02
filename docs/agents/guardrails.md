# Agent Guardrails（Agent 護欄規範）

本文件補充 [AGENTS.md](../../AGENTS.md)，說明跨工具通用（Antigravity、Claude Code、Codex、Cursor 皆適用）的軟硬護欄分層。產品、資料與安全的不可退化清單在 [rules/non-regression-rules.md](../rules/non-regression-rules.md)；本文件只聚焦 Agent 協作與自動化的邊界。

## 軟規則 vs. 硬護欄（Soft Rules vs. Hard Guardrails）

能可靠判定的要求寫成確定性檢查；只有需要判斷的偏好才留在文字規範。

| 層級 | 適用內容 | 在 Vellichor 的落點 |
| --- | --- | --- |
| **軟規則（文字規範）** | 模組邊界取捨、文件同步、交付前人工 smoke test、擬物化 UI 判斷 | `AGENTS.md`、[rules/ownership-rules.md](../rules/ownership-rules.md)、[rules/verification-rules.md](../rules/verification-rules.md)、[tech/frontend.md](../tech/frontend.md) |
| **硬護欄（確定性檢查）** | 加解密往返、SQLite repo、entries service、匯出/匯入、統計 API 的回歸；前端 lint 與 build | `python3 -m pytest -q`（`tests/`）、`cd frontend && npm run lint && npm run build` |

## 不可退化邊界（Non-Negotiable Boundaries）

全 repo 不可退化條件見 [AGENTS.md](../../AGENTS.md) 的 `Repo-wide non-regression invariants`，逐項守門見 [rules/non-regression-rules.md](../rules/non-regression-rules.md)；這裡只補 Agent 自動化專屬的邊界：

- **本機資料隔離**：不讀取、不修改、不提交 `vellichor.db`、`*.db`、`secret.txt` 等被 `.gitignore` 忽略的本機資料與憑證；測試用資料庫只建在暫存路徑。
- **生成物只經 build 產生**：`vellichor/static/app/` 只能由 `npm run build` 重建，不手改。
- **不輸出密鑰材料**：除錯輸出、測試快照與回報中不得出現密碼、衍生 key、nonce、ciphertext。
