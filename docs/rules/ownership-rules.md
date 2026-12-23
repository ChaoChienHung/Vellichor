# Ownership Rules（角色與模組邊界）

Vellichor 預設是小團隊/個人也能維運的結構，但仍需要清楚的「誰負責什麼」與「程式放在哪一層」來避免規格漂移。系統元件與資料流的描述見 [specs/architecture-spec.md](../specs/architecture-spec.md)；分層細節見 [tech/backend.md](../tech/backend.md)。

## Roles & Ownership（角色）

- **Core Contract Owner**：維護 [AGENTS.md](../../AGENTS.md) 與 [non-regression-rules.md](non-regression-rules.md)，對不可退化約束負責。
- **Backend Owner**：負責 DB schema、加密/解密契約、登入/session、key rotation、import/export、CLI 相容性。
- **Frontend Owner**：負責 `/app` 體驗、交互動畫、可用性與跑版修正；不得引入與安全契約衝突的本地儲存策略。
- **Release/Build Owner**：負責 frontend build → `vellichor/static/app/` 的產物一致性，避免「本機可跑、部署不可跑」。
- **Security Reviewer（可兼任）**：新增任何與密碼、金鑰、匯出/匯入、檔案 IO 相關能力時，做一次「最小安全審視」。

## Module Boundaries（模組邊界）

- **Domain（核心規格）**
  - `vellichor/crypto.py`：加密原語（derive/encrypt/decrypt）是所有資料安全的底座。
  - `vellichor/core.py`：業務層（entries、re-key、讀寫策略）應在此收斂，而非散在 web handler。
- **Infra（落地實作）**
  - `vellichor/infra/sqlite/`：SQLite 連線、repo、資料存取細節。
- **Interface（入口）**
  - `vellichor/web.py`：HTTP/Session/SPA routing；不在此放業務核心邏輯。
  - `vellichor/cli.py`：CLI 入口；作為本機自動化/批次操作第一公民（匯出/匯入也應納入）。根目錄的 `cli.py` 只是轉呼叫它的薄殼，不得在那裡放任何邏輯。
- **Frontend（呈現層）**
  - `frontend/src/`：UI、動畫與 API client；不得把資料安全責任搬到瀏覽器儲存（例如 localStorage 存密文/金鑰）。
- **Build Artifacts（生成物）**
  - 只允許在 `vellichor/static/app/`（SPA build）出現可再生的前端產物。
  - 其他核心目錄不應混入生成物、下載檔、或手動導出的資料。
