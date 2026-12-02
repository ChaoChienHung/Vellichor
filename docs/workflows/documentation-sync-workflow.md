# Documentation Sync Workflow（文件更新流程）

目標是降低協作成本：完成 feature/refactor/任何 repo 變更之後，不必每次把所有文檔全量重讀，而是以 [docs/README.md](../README.md) 的功能導覽與分類為索引，僅更新「受影響」的文檔並保持一致性。必須同步的範圍見 [rules/documentation-rules.md](../rules/documentation-rules.md)。

## 觸發時機

- 完成任何 repo 變更（feature/refactor/bugfix/文檔調整）後，主動評估是否要同步更新文檔。
- 使用者提出「請協助更新項目的相關文檔」類需求時，依下列流程處理。

## 流程

1. **變更盤點**：先看此次變更影響到哪些面向（CLI、HTTP API、DB schema、加密/KDF、匯出/匯入格式、前端 build 產物、操作流程、目錄結構/檔名）。
2. **定位最小文件集合**：依 [docs/README.md](../README.md) 的功能導覽與分類規則，找出需要更新的文件；根文件職責見根目錄 `README.md` 的「文件分工」。
3. **分段交付**：允許分多輪完成，不要求一次性調整完所有文檔。
4. **索引同步**：文檔新增/遷移/更名/職責變更時，同步更新 [docs/README.md](../README.md)；資料夾職責改變時，另更新根目錄 `README.md` 的 Repository Map 與「文件分工」。
