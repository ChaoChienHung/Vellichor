# Provenance & Failure Log（踩坑紀錄）

記錄反覆出現的 Agent 陷阱、失敗的嘗試，以及因此建立的長期護欄。本表只追加，不改寫舊列。

| Date | Workflow / Change | What was tried / failed | Durable fix / Guardrail |
| --- | --- | --- | --- |
| 2026-12-02 | 文件連結 | `README.md` 與 `tech/` 使用 `file:///Users/...` 絕對路徑連結，換機器或換使用者後全數失效 | 改用 repo 內相對連結；規則寫入 [rules/documentation-rules.md](../rules/documentation-rules.md) |
| 2026-12-02 | 文件索引 | `docs/doc-map.md`、`AGENTS.md`、`docs/guardrails.md` 各自維護一份文件清單與同步規則，容易彼此漂移 | 文件分工只在根目錄 `README.md`，`docs/` 分類只在 [docs/README.md](../README.md)，其他地方用連結 |

<!-- Append new rows above as workflows evolve. -->
