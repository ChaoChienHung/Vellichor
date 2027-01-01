# Docs（功能與文件導覽）

這裡按功能指出「先讀什麼」與「實作大致在哪裡」。術語、資料夾責任與各份根文件（`AGENTS.md`、`HANDOFF.md`、`TODO.md`、`REVIEW.md` 等）負責什麼，見根目錄 [README.md](../README.md) 的「專案術語」「Repository Map」與「文件分工」。本頁只管 `docs/` 內部的分類與功能導覽，不是逐檔清單。

- 閱讀、撰寫或審閱日記及驗證啟動 → [Agent 寫作指南](guide/agent-writing-guide.md)。

## Related

- [../README.md](../README.md)：術語、Repository Map 與唯一完整的文件分工表。
- [../AGENTS.md](../AGENTS.md)：Agent 必要指引與 repo-wide 不可退化契約。
- `../skills/`：可攜 skills（目前沒有）。

## 依任務查找（Find by task）

- 修改專案文件前：讀 [rules/documentation-rules.md](rules/documentation-rules.md)，並閱讀受影響文件的上下文。
- 完成涉及行為、介面、資料、工作流程或文件的變更時：依 [workflows/documentation-sync-workflow.md](workflows/documentation-sync-workflow.md) 檢查需要同步的文件。
- 新加入或要理解規格：[tech/README.md](tech/README.md) → [specs/architecture-spec.md](specs/architecture-spec.md) → [rules/non-regression-rules.md](rules/non-regression-rules.md)。
- 要改功能前確認不會退化：[rules/non-regression-rules.md](rules/non-regression-rules.md) → [rules/verification-rules.md](rules/verification-rules.md)。
- 寫新日記或審閱舊日記：先看有沒有掛載 Vault（`.env` 的 `VELLICHOR_VAULT_DIR`）。有就讀 `<VAULT_DIR>/docs/guide/` 裡作者自己的指南；沒有就照使用者當下的要求，本 repo 不規定日記怎麼寫。
- 要動到筆記（筆記本、貼在某篇上的便條紙）：[specs/notes-spec.md](specs/notes-spec.md)。
- 修改功能或子系統前：依下方功能導覽閱讀對應契約與相鄰程式碼；模組邊界見 [rules/ownership-rules.md](rules/ownership-rules.md)。
- 執行本 repo 的固定流程（本機啟動、build、re-key、文件同步）：讀對應的 `workflows/*-workflow.md`，逐步照做。
- 交接、任務追蹤、自動化、批次工作與驗收：讀 `agents/`（[guardrails.md](agents/guardrails.md)、[workflows.md](agents/workflows.md)、[evals.md](agents/evals.md)、[provenance.md](agents/provenance.md)：過去踩過的坑）。
- 要跑起來 / build / 測試：[workflows/local-development-workflow.md](workflows/local-development-workflow.md)。本 repo 目前沒有可攜 skills，操作流程都在 `workflows/`。

## 功能導覽（Feature navigation）

| 功能／工作範圍 | 主要資料夾 | 從這裡開始讀 |
| --- | --- | --- |
| 加密、金鑰與主密碼輪替 | `vellichor/`（`crypto.py`、`core.py`） | [tech/cryptography.md](tech/cryptography.md)、[workflows/rekey-workflow.md](workflows/rekey-workflow.md)、[rules/non-regression-rules.md](rules/non-regression-rules.md) |
| 資料庫與 schema | `vellichor/infra/sqlite/` | [tech/database.md](tech/database.md)、[specs/architecture-spec.md](specs/architecture-spec.md) |
| 後端分層、Web 與 CLI | `vellichor/` | [rules/ownership-rules.md](rules/ownership-rules.md)、[tech/backend.md](tech/backend.md)、[specs/api-spec.md](specs/api-spec.md) |
| 登入、Session 與安全邊界 | `vellichor/`（`web.py`） | [tech/auth-session.md](tech/auth-session.md)、[rules/non-regression-rules.md](rules/non-regression-rules.md) |
| 筆記本與便條紙（筆記） | `vellichor/`、`frontend/` | [specs/notes-spec.md](specs/notes-spec.md)、[rules/ownership-rules.md](rules/ownership-rules.md) |
| 匯出／匯入 | `vellichor/`（`export_import.py`、`cli.py`） | [rules/non-regression-rules.md](rules/non-regression-rules.md) 的 Import / Export、[specs/api-spec.md](specs/api-spec.md) |
| 前端 SPA（`/app`）、擬物化與動畫、心緒統計 | `frontend/`、`vellichor/static/app/` | [tech/frontend.md](tech/frontend.md)、[specs/architecture-spec.md](specs/architecture-spec.md)、[workflows/local-development-workflow.md](workflows/local-development-workflow.md) |
| 建置、測試與交付 | `tests/`、`frontend/` | [tech/development.md](tech/development.md)、[rules/verification-rules.md](rules/verification-rules.md) |
| Agent 工作交接、任務追蹤與自動化規範 | repo root、`docs/agents/` | 根文件分工見 `README.md`「文件分工」；`docs/agents/`（[guardrails.md](agents/guardrails.md)、[provenance.md](agents/provenance.md)、[evals.md](agents/evals.md)、[workflows.md](agents/workflows.md)） |
| 日記內容寫法與審閱（個人偏好，選用） | — | `<VAULT_DIR>/docs/guide/`；app 怎麼讀取見 [specs/notes-spec.md](specs/notes-spec.md) 的「指南」 |
| 歷史已完成項目 | — | [miscellaneous/changelog-archive.md](miscellaneous/changelog-archive.md) |

## 文件分類與放置規則（Classification & placement rules）

`docs/` 依「這份文件回答什麼問題」與「讀者是否必須遵守」分類，不依作者或讀者身分分類。目前只建立有內容的資料夾；需要新類別時再依下表新增。

| 資料夾 | 回答的問題 | 約束力 | 例子 |
| --- | --- | --- | --- |
| `specs/` | 系統精確怎麼運作：架構、schema、資料流與行為 | 描述，以它為準 | 架構與資料流、API 規格、筆記本與便條紙 |
| `rules/` | 什麼不能退化、交付前要檢查什麼 | 必須遵守 | 不可退化守則、驗收清單、角色與模組邊界、文件規則 |
| `workflows/` | 本 repo 的一件事從頭到尾依序怎麼做 | 照步驟執行 | 本機啟動與 build、re-key、文件同步 |
| `guide/` | 做判斷需要的知識：原則、影響範圍、維護與排查要點 | 照原則判斷 | [Agent 寫作指南](guide/agent-writing-guide.md)，個人日記指南放私有 Vault |
| `templates/` | 本 repo 自己用的填寫範本 | 選用，結果仍須符合契約 | （尚無） |
| `design/` | 為什麼這樣設計：理念、取捨、決策與演進 | 解釋，不直接約束 | （尚無；選型理由目前寫在 `tech/` 各專題） |
| `tech/` | 用了什麼技術、目前怎麼實作 | 描述現況 | 資料庫、加密、後端、前端、Session、開發與測試 |
| `agents/` | 跨專案可攜的 Agent 護欄、驗收、工作流與踩坑紀錄 | 依各檔用途 | 唯一例外目錄，見下方說明 |
| `miscellaneous/` | 暫時不屬於以上類別的參考資料 | 不約束 | 變更紀錄封存 |
| `local/` | 只留在這台電腦的私人筆記與草稿 | 不約束；不進 Git，正式文件不連到這裡 | — |

放置判斷：

- **流程 vs 知識 vs 條件**：一件事從開始到驗收的固定順序 → `workflows/`；判斷原則與影響範圍 → `guide/`；結果必須符合的條件 → `specs/` 或 `rules/`。workflow 和 guide 連到 spec，不抄寫 schema。
- **spec vs rules**：定義只寫在 `specs/`；`rules/` 每條寫「什麼不能退化」，需要細節時連到 spec 的章節。
- **workflow vs skill**：看能不能帶到其他 repo 用。可攜、可單獨觸發的任務 → 根目錄 `skills/`（目前沒有）；只在本 repo 有意義的流程 → `workflows/`。同一個流程只有一個家。
- **專案文件 vs 個人偏好**：別人 clone 後也需要的留在這裡；只關於作者自己怎麼寫、怎麼用的，放私有的 Vellichor-Vault（`docs/guide/`、`docs/drafts/`）。
- **要求 vs 由來**：要求本身留在 `rules/` 或 `guide/`；由來與演進放 `design/`，以連結互指。
- **範本放哪**：`templates/` 只放本 repo 自己用的範本；跨 repo 的文件範本不放在這裡。
- **`agents/` 例外**：它對應可攜的 `docs/agents/` 範本套組，內容跨專案通用，所以保留為獨立目錄。包內各檔仍各自對應用途：`guardrails.md` 屬規則、`workflows.md` 屬流程、`evals.md` 屬驗收標準、`provenance.md` 屬紀錄；與 `AGENTS.md`、`rules/` 重複的內容以連結代替。

## 維護方式（Maintenance）

- 只更新實際受影響的文件；不維護完整逐檔索引（`tech/README.md` 只是技術專題的入口）。
- 文件責任、任務入口或功能的主要歸屬改變時，更新本頁；資料夾責任改變時，同步更新根目錄 `README.md` 的 Repository Map。
- 檔名使用 kebab-case，並帶類別後綴（`README.md` 除外）：`specs/` 用 `-spec.md`、`rules/` 用 `-rules.md`、`workflows/` 用 `-workflow.md`、`guide/` 用 `-guide.md`、`templates/` 用 `-templates.md`、`design/` 用 `-design.md`（跨主題的設計文件可用 `design-` 開頭）。`tech/`、`miscellaneous/` 不設後綴；`agents/` 的檔名跟隨範本套組。
