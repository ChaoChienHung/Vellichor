# Documentation Rules（文件規則）

文件要像程式一樣不漂移。哪份文件負責什麼，見根目錄 [README.md](../../README.md) 的「文件分工（Documentation ownership）」；`docs/` 內的分類與放置規則見 [docs/README.md](../README.md)。

## 規格不漂移（Documentation Consistency）

若改動會影響不可退化約束或日常工作流，必須在同一次變更內同步更新受影響文件：

- 加密/解密流程、KDF 參數、資料格式：[specs/architecture-spec.md](../specs/architecture-spec.md) + [AGENTS.md](../../AGENTS.md)（必要時也更新 [tech/cryptography.md](../tech/cryptography.md)）
- 工作流（run/build/rekey/匯入匯出）：`docs/workflows/` 對應的 `-workflow.md`
- 不可退化約束新增/調整：[AGENTS.md](../../AGENTS.md) + [non-regression-rules.md](non-regression-rules.md) + [verification-rules.md](verification-rules.md)
- HTTP 路由或 API 格式：[specs/api-spec.md](../specs/api-spec.md)
- 文件新增/遷移/更名/職責變更：[docs/README.md](../README.md)（路由與分類）；資料夾職責改變時另更新根目錄 `README.md` 的 Repository Map

## 寫作與連結

- 一個事實只有一個家；其他文件用相對連結指過去，不複製內容。
- 文件內連結一律用 repo 內相對路徑，不用 `file:///Users/...` 這類只在單一機器有效的絕對路徑。
- 編輯任何文件前先讀上下文，避免與周邊段落矛盾或重複。
- 檔名 kebab-case 並帶類別後綴（規則見 [docs/README.md](../README.md) 的 Maintenance）。

## Security（安全基線）

- 文件與範例中不得出現 token、API key、憑證、真實密碼或含敏感參數的連結；本機測試密碼只放 `secret.txt`（已被 `.gitignore` 忽略）。
