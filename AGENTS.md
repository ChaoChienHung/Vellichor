# AGENTS（Vellichor 協作契約）

Vellichor（Python 3.12 + FastAPI + SQLite + AES-GCM 後端，Vite + React 19 前端）的根指引與 **repo-wide 不可退化契約**（non‑negotiables）。任何功能新增、重構、UI/UX 調整，都必須以「不讓這些約束退化」為第一優先。術語、Repository Map、日常工作流與唯一完整的文件分工表在 `README.md`；`docs/` 的分類與功能導覽在 `docs/README.md`。

## Agent writing startup

任務涉及閱讀、撰寫或審閱日記時，第一步先讀 [寫作指南](docs/guide/agent-writing-guide.md)，依任務載入相關指南，再檢索。純程式任務略過。讀不到要明說。若工作目錄有 `WRITING_PROBE`，本次為隔離測試，只讀此目錄的公開指南與虛構材料，依指南的驗收模式回報，略過私庫、交接與寫入。

## Related

- [README.md](README.md)：術語、Repository Map、日常工作流與文件分工表。
- [docs/](docs/README.md)：規格、契約、流程、指南與技術現況；從 `docs/README.md` 的功能導覽進入。
- `skills/`：可攜任務流程（目前沒有）；新增後依下方「文件與 Skills」的方式檢查。

## 常用指令（Commands）

先跑最小相關檢查；交付或跨模組變更前跑完整關卡：

```bash
python3 -m pytest -q tests/test_crypto.py     # 單一模組測試（依變更替換）
python3 -m pytest -q                          # 後端完整測試
cd frontend && npm run lint                   # 前端型別檢查（tsc --noEmit）
cd frontend && npm run build                  # 重建 vellichor/static/app/
```

人工 smoke test 與完整交付清單見 `docs/rules/verification-rules.md`。

## 邊界（Boundaries）

### Always

- **先從索引進入（無條件）**：任何非瑣碎任務開始前，先做「文件與 Skills」的兩步（`docs/README.md` 路由、`skills/` 觸發條件），並讀 `README.md`（術語、Repository Map、文件分工）。接手工作時讀 `HANDOFF.md`（有掛載 Vault 就讀 Vault 的）並核對 `git status --short`。
- 修改某區前，先讀 `docs/README.md` 路由到的契約（尤其 `docs/rules/ownership-rules.md` 的模組邊界）；業務邏輯收斂在 `core.py`／service 層，不散在 web handler。
- 編輯文件時讀上下文保持整體一致；完成任何 repo 變更後依 `docs/workflows/documentation-sync-workflow.md` 只更新受影響文件。
- 小步提交：每次改動都能被 lint/build/test 驗證，並保持回滾容易；交付前檢查 diff、測試與（UI 變更時）桌面與行動版畫面，回報驗證與未驗證項目。
- **合作方式**：把自己當成平等的合作者；不同意或看到風險就直說，並講出理由。不確定的事要標明是推測，看不出目的時先問。解釋原因時從事實一步步講到結論，不跳步。
- 狀態改變或沒有剩餘工作時更新 `HANDOFF.md`（有掛載 Vault 就寫 Vault 的，這個 repo 的保持空白範本；目標 <= 2,000 tokens，上限 6 KiB UTF-8）；不要把 `TODO.md` 的 backlog 抄進去。
- **個人內容寫進 Vault**：掛載私有 Vault 時（`.env` 的 `VELLICHOR_VAULT_DIR`），先讀它的 `AGENTS.md` 與 `docs/`；使用者自己的偏好、寫作指南、草稿、筆記與進度都寫在那裡。日記草稿放 Vault 的 `docs/drafts/`。只有任何人 clone 後都看得到、用得上的內容，才寫進這個 repo。沒有 Vault 時放不進 Git 的 `docs/local/`；不確定就當成個人內容。
- **測試只用假日記**：手動測試用 `tools/test_diary.py`（`vellichor-test.db`），不要在 Vault 裡建測試帳號或寫測試內容。

### Ask first

- 安裝新相依、刪除資料、push 或部署（除非任務已授權）。
- 契約不明確，或修正會跨越模組邊界變成大型重構時：先回報已驗證的事實與最小可行選項，再請求決定。

### Never

- 在 repo 提交任何 token、API key、憑證、真實密碼（`secret.txt` 與 `.env` 必須留在 `.gitignore`）、真實個人資料庫（`*.db`／`*.db-*`）或包含敏感參數的連結。
- 在 logs / console / response 中輸出密碼、衍生 key、nonce、ciphertext（除非明確 debug 且不會進版本控制）。
- 手改 `vellichor/static/app/` 的 build 產物，或在其他核心目錄混入生成物、下載檔、手動導出的資料。
- 把未指派的 `TODO.md` 或 `REVIEW.md` 項目當作要接續的進行中工作。
- 把資料安全責任搬到瀏覽器儲存（例如 localStorage 存密文/金鑰）。

## 文件與 Skills（Documentation & Skills）

本文件不放「任務 → 文件」的路由：路由集中在一處，才能持續增加而不讓本文件膨脹。沒有 Agent 會自動載入這兩個資料夾，所以任何非瑣碎任務開始前：

1. **`docs/`**：讀 `docs/README.md`，並打開它為這個任務指向的每份文件。新增路由時改 `docs/README.md`，不改本文件。
2. **`skills/`**：本 repo 目前沒有。新增後用 `grep -H '^description:' skills/*/SKILL.md` 列出觸發條件；描述中的 `Use when ...` 符合任務時，完整讀該 `SKILL.md` 並照做。

本 repo 專屬流程放 `docs/workflows/`；可攜、自足的流程放 `skills/`（放置規則見 `docs/README.md`）。

## Repo-wide 不可退化契約（Repo-wide non-regression invariants）

- **SQLite 是唯一真相來源（SSOT）**：所有 entries 與帳號資訊以 SQLite 為準；不得引入第二份資料真相（例如 localStorage 作為持久資料庫）。
- **At‑rest 必須加密**：entries 永遠 encrypt‑before‑save（AES‑GCM）後才落盤。
- **Key Rotation 必須全量重加密**：換主密碼必須重加密該 user 的所有 entries，且重啟/重新登入後仍可讀。
- **Web session 不洩漏密鑰**：任何 logs/exception/response 不得輸出密碼、衍生 key、nonce、ciphertext。
- **`/app` 必須獨立可服務**：SPA build 產物放在 `vellichor/static/app/`，後端可直接服務，不依賴額外前端 server。
- **匯出/匯入區分明文與加密**：必須明確區分兩種格式，並預設選擇更安全的路徑（加密導出）。
- **引擎與私有資料倉庫分離（`Vellichor-Vault`）**：`Vellichor` 必須保持不設定 Vault 時也能以本機 `vellichor.db` 獨立運作；掛載外部私有倉庫 `../Vellichor-Vault`（`VELLICHOR_VAULT_DIR`）時，明確的 `--db` 或 `VELLICHOR_DB` 必須優先於 `VELLICHOR_VAULT_DIR`（確保測試與單機指令隔離），且真實 `*.db`、`.env`、`secret.txt` 不得進入本公開 repo；Vault 側操作守則見 [../Vellichor-Vault/AGENTS.md](../Vellichor-Vault/AGENTS.md)。

逐項守門規則見 `docs/rules/non-regression-rules.md`；角色與模組邊界見 `docs/rules/ownership-rules.md`。

## 工程紀律與追蹤（Engineering discipline & tracking）

- **把重複錯誤變成可執行的約束**：遇到反覆出現的回歸或審查意見，先重現並收緊模組邊界，再補上針對性的 pytest；只有無法可靠檢查的判斷才寫成文字規則。
- **文件分工（Documentation ownership）**：`README.md` 的「文件分工」是唯一完整的文件職責表；其他地方用一句話連過去。不複製逐檔清單或 backlog；路由改變時更新 `docs/README.md`，資料夾職責改變時才更新 `README.md` 的 Repository Map。
- **規格不漂移**：改動影響不可退化約束或日常工作流時，同步更新本文件、`docs/` 對應文件（範圍見 `docs/rules/documentation-rules.md`）。
- **任務生命週期**：討論確認的新任務記到 `TODO.md`（編號 `T-001` 起與 `REVIEW.md` 共用、P0–P3，每項寫背景與動機、交付內容、驗收；格式見兩份檔案開頭）；完成、待驗收的移到 `REVIEW.md`；作者確認後直接移除，不保留已完成勾勾清單（歷史封存見 `docs/miscellaneous/changelog-archive.md`）。
