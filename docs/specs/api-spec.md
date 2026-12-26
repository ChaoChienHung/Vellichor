# API 規格與端點參考 (API Reference)

本篇列出 Vellichor 後端提供的所有 HTTP 路由、伺服端渲染頁面（SSR）、靜態資源掛載與 RESTful API 端點規範。

所有 API 實作位於 [vellichor/web.py](../../vellichor/web.py)。

---

## 1. 頁面與靜態資源路由

| 方法 | 路徑 | 認證 | 格式 | 說明 |
|------|------|------|------|------|
| `GET` | `/` | 否 | Redirect | 依據是否有登入 Session，轉址至 `/app` 或 `/login` |
| `GET` | `/login` | 否 | HTML | 伺服端渲染之登入頁面（Jinja2） |
| `POST` | `/login` | 否 | Form | 接收 `username` 與 `password` 表單，建立 Session |
| `GET` | `/signup` | 否 | HTML | 伺服端渲染之註冊帳號頁面（Jinja2） |
| `POST` | `/signup` | 否 | Form | 接收 `username`, `pen_name`, `password` 建立使用者 |
| `GET` | `/logout` | Cookie | Redirect | 清除 Session 狀態並轉址至 `/login` |
| `GET` | `/app` | 否 | HTML/SPA | 載入前端 SPA 單頁應用程式 |
| `GET` | `/app/{path:path}` | 否 | Static / Fallback | 載入 SPA 靜態資產；非靜態檔案則回傳 `index.html` 達成客戶端路由 |

---

## 2. 前端 SPA 專用身分驗證 API (`/api/auth/*`)

提供 SPA 內嵌擬物解鎖彈窗使用，無須跳出至外部 SSR 頁面：

| 方法 | 路徑 | 認證 | 格式 | 說明 |
|------|------|------|------|------|
| `GET` | `/api/auth/suggested-user` | 否 | JSON | 獲取本機最新活躍帳號（用於快速預填帳號） |
| `POST` | `/api/auth/login` | 否 | JSON | 接收 `username`, `password`，驗證並寫入 30 天持久化 `sid` Cookie |
| `POST` | `/api/auth/signup` | 否 | JSON | 接收 `username`, `password`, `pen_name` 建立新使用者並自動登入；若帳號已存在則回傳 `409 Conflict` 以保護原帳號日記資料 |
| `POST` | `/api/auth/logout` | Cookie | JSON | 清除 Session 狀態與 Cookie |

---

## 3. 帳號與個人資料 API (`/api/me`)

### 2.1 取得當前使用者資訊
- **Method**: `GET`
- **Path**: `/api/me`
- **Auth**: 需要 Session Cookie (`sid`)
- **Response** (`200 OK`):
```json
{
  "id": "e9b20b22-86ee-4b77-a7eb-6d0c9f13e711",
  "username": "ludwigchao",
  "pen_name": "Ludwig"
}
```

### 2.2 更新筆名
- **Method**: `PATCH`
- **Path**: `/api/me`
- **Auth**: 需要 Session Cookie (`sid`)
- **Request Body**:
```json
{
  "pen_name": "New Ludwig"
}
```
- **Response** (`200 OK`):
```json
{
  "id": "e9b20b22-86ee-4b77-a7eb-6d0c9f13e711",
  "username": "ludwigchao",
  "pen_name": "New Ludwig"
}
```

---

## 3. 日記條目 API (`/api/entries`)

### 3.1 取得日記列表（Summary Only）
- **Method**: `GET`
- **Path**: `/api/entries`
- **Auth**: 需要 Session Cookie (`sid`)
- **說明**：僅回傳明文中繼資料與標題，不進行耗資源的內文解密，用於快速目錄展示與總覽。
- **Response** (`200 OK`):
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "初春的夜雨",
    "entry_date": "2026-03-15",
    "created_at": "2026-03-15T22:30:00Z",
    "updated_at": "2026-03-15T22:30:00Z",
    "is_encrypted": true,
    "signed_by_pen_name": "Ludwig",
    "signed_at": "2026-03-15T22:30:00Z"
  }
]
```

### 3.2 取得全量日記列表（含解密內文）
- **Method**: `GET`
- **Path**: `/api/entries/full`
- **Auth**: 需要 Session Cookie (`sid`)
- **說明**：後端利用 Session 內的金鑰全量解密該使用者之日記內文，提供 SPA Ledger 翻閱與內文即時檢索。`content` 只含正文，心情札記在獨立的 `moodNote` 欄位；舊格式的資料由後端在讀取時拆開，前端不再自行解析。
- **Response** (`200 OK`):
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "初春的夜雨",
    "content": "窗外的雨滴敲打著窗櫺，墨水在紙上緩緩渲染開來...",
    "moodNote": "下雨天讓我比較靜得下來。",
    "entry_date": "2026-03-15",
    "created_at": "2026-03-15T22:30:00Z",
    "updated_at": "2026-03-15T22:30:00Z",
    "is_encrypted": true,
    "signed_by_pen_name": "Ludwig",
    "signed_at": "2026-03-15T22:30:00Z"
  }
]
```
> ⚠️ **安全性提醒**：目前此端點需修正避免將原始 `ciphertext` / `nonce` 同時回傳前端（見 [TODO.md](../../TODO.md) P0）。

### 3.3 取得心緒與標籤統計資料
- **Method**: `GET`
- **Path**: `/api/entries/analytics`
- **Auth**: 需要 Session Cookie (`sid`)
- **說明**：回傳目前使用者所有隨筆的日期、心緒、標籤，不受 `/api/entries/full` 的 200 篇限制；不包含標題、內文或加密材料。SPA 依週、月、年在記憶體中彙整。
- **Response** (`200 OK`): `{"entries": [{"date": "2026-10-04", "mood": "peaceful", "tags": ["閱讀"]}]}`

### 3.4 新增日記條目
- **Method**: `POST`
- **Path**: `/api/entries`
- **Auth**: 需要 Session Cookie (`sid`)
- **Request Body**:
```json
{
  "title": "深夜手記",
  "content": "今夜讀完了《時間的皺摺》，心有所感...",
  "moodNote": "讀完之後想起小時候。",
  "entry_date": "2026-03-16"
}
```
`moodNote` 選填：新增時省略等於沒有札記。更新（`PUT /api/entries/{entry_id}`）時省略代表**維持原值**，傳空字串代表清掉，與 `mood`、`tags` 的慣例一致。
- **Response** (`200 OK`):
```json
{
  "id": "c1f72782-b7e6-4fa2-938d-8a58572bcf81",
  "title": "深夜手記",
  "entry_date": "2026-03-16",
  "created_at": "2026-03-16T01:15:00Z",
  "updated_at": "2026-03-16T01:15:00Z",
  "is_encrypted": true,
  "signed_by_pen_name": "Ludwig",
  "signed_at": "2026-03-16T01:15:00Z"
}
```

### 3.5 刪除日記條目
- **Method**: `DELETE`
- **Path**: `/api/entries/{entry_id}`
- **Auth**: 需要 Session Cookie (`sid`)
- **Response** (`200 OK`):
```json
{
  "ok": true
}
```

### 3.6 刪除的連帶影響

刪除一篇隨筆時，貼在它上面的便條紙在同一個交易裡一併刪除，不留孤兒；筆記本頁不受影響（規格見 [notes-spec.md](notes-spec.md)）。

---

## 3b. 筆記 API (`/api/notes`)

筆記本與便條紙共用同一張表，差別只在 `entryId` 是否為 `null`。內文以使用者主金鑰 AES-GCM 加密，與隨筆同級；每個端點都在 repo 的 `WHERE` 以 `user_id` 過濾。

### 3b.1 列出筆記
- **Method**: `GET`
- **Path**: `/api/notes`
- **Auth**: 需要 Session Cookie (`sid`)
- **Query Parameters**:
  - `entry_id`: (可選) 給了就回傳貼在該篇上的便條紙；省略則回傳筆記本頁
  - `include_finished`: (可選，預設 `false`) 連已結束的也回傳。筆記本頁的「結束」是 `consumedEntryId` 有值，便條紙的是 `done` 為真
  - `limit`: (可選，預設 200)
- **Response** (`200 OK`)：`pinned` 的排最前面，其餘依 `updatedAt` 由新到舊。
```json
{
  "notes": [
    {
      "id": "3f2a...",
      "entryId": null,
      "createdAt": "2026-12-23T07:21:00+00:00",
      "updatedAt": "2026-12-23T07:21:00+00:00",
      "content": "封面的字再大一點",
      "heading": "封面的字再大一點",
      "pinned": true,
      "done": false,
      "color": "parchment",
      "consumedEntryId": null
    }
  ]
}
```
`heading` 是內文第一行非空的那一行：筆記沒有標題欄位，顯示時用它代替。

### 3b.2 新增筆記
- **Method**: `POST`
- **Path**: `/api/notes`
- **Request Body**：只有 `content` 是必填。
```json
{
  "content": "第二段要重寫",
  "entryId": "014c6746-983e-4dee-97a1-2de0e6daf965",
  "color": "rouge"
}
```
- **Response** (`200 OK`): `{"note_id": "..."}`
- **Error Responses**:
  - `400 Bad Request`: 內文為空
  - `404 Not Found`: `entryId` 指的隨筆不存在或不屬於這個使用者

### 3b.3 更新筆記
- **Method**: `PATCH`
- **Path**: `/api/notes/{note_id}`
- **Request Body**：**只有出現在 body 裡的欄位會被改**，其餘維持原值。可給 `content`、`pinned`、`done`、`color`、`consumedEntryId`；`consumedEntryId` 給 `null` 或空字串代表把這一頁放回筆記本。
```json
{ "done": true }
```
- **Response** (`200 OK`): `{"ok": true, "note_id": "..."}`
- **Error Responses**：`400`（內文為空）、`404`（筆記不存在或不屬於這個使用者）

### 3b.4 刪除筆記
- **Method**: `DELETE`
- **Path**: `/api/notes/{note_id}`
- **Response** (`200 OK`): `{"ok": true}`

### 3b.5 列出指南
- **Method**: `GET`
- **Path**: `/api/guides`
- **Auth**: 需要 Session Cookie (`sid`)
- **Response** (`200 OK`): `{"guides": [{"name": "diary-writing-guide.md", "content": "# ..."}]}`，依檔名排序。唯讀，來源是 `<VELLICHOR_VAULT_DIR>/docs/guide/*-guide.md`；沒有掛載 Vault、沒有指南，或以 `--db`／`VELLICHOR_DB` 指定資料庫時回傳空陣列。

---

## 4. 主密碼輪替 API (`/api/rekey`)

### 4.1 執行主金鑰輪替 (Key Rotation)
- **Method**: `POST`
- **Path**: `/api/rekey`
- **Auth**: 需要 Session Cookie (`sid`)
- **Request Body**:
```json
{
  "old_password": "current_secret_password",
  "new_password": "super_secure_new_password"
}
```
輪替會在同一個交易裡重加密隨筆內文、心情札記與**所有筆記**；漏掉任何一項等同資料遺失。
- **Response** (`200 OK`):
```json
{
  "ok": true,
  "rekeyed_count": 42
}
```
- **Error Responses**:
  - `400 Bad Request`: `{"detail": "invalid old password"}`
  - `401 Unauthorized`: 未登入

---

## 5. 匯出與匯入 API (`/api/entries/export`, `/api/entries/import`)

### 5.1 匯出隨筆 (Export)
- **Method**: `GET`
- **Path**: `/api/entries/export`
- **Auth**: 需要 Session Cookie (`sid`)
- **Query Parameters**:
  - `mode`: `encrypted` (預設，高安全 AES-GCM 獨立加密檔案) | `plaintext` (明文輸出)
  - `format`: `zip` (預設，ZIP 封裝包) | `json` | `markdown`
  - `entry_id`: (可選) 匯出單篇日記 ID；未提供時預設匯出該使用者之全部日記
  - `password`: (可選) 加密模式之專用保護密碼；若未指定則自動採用使用者派生金鑰
- **Response**:
  - `format=zip`: `application/zip` 二進位下載串流（若為 `encrypted` 模式，內含 `entries/*.vellichor` 獨立加密檔；若為 `plaintext` 模式，內含 `entries/*.md` 獨立檔案）
  - `format=json`: `application/json` 結構化資料或單篇 `.vellichor` 封包
  - `format=markdown`: 每篇一個 `.md`。未提供 `entry_id` 時回傳 ZIP，裡面只有 `YYYY-MM-DD-標題.md`（同日同名時加上編號）；提供時直接回傳那一篇的 `text/markdown; charset=utf-8`
  - 下載檔名放在 `Content-Disposition` 的 `filename*`（RFC 5987），中文標題才能使用
- **筆記**：`zip` 與 `json` 會帶上筆記本與便條紙——明文模式放在 `vellichor-backup.json` 的頂層 `notes`，加密模式放在 ZIP 內的 `notes.vellichor`（整份筆記一個信封，與隨筆同一把密碼）。給了 `entry_id` 時只帶那一篇的便條紙。`markdown` 與單篇 `.vellichor` **不帶筆記**：那兩種是給人讀的單篇格式，沒有地方放。

### 5.2 匯入隨筆 (Import)
- **Method**: `POST`
- **Path**: `/api/entries/import`
- **Auth**: 需要 Session Cookie (`sid`)
- **Request**:
  - 支援 Multipart 檔案上傳 (`file`: `.zip`, `.vellichor`, `.json`, 或 `.md`)，`file` 可以重複，一次上傳多個檔案。全部檔案都讀得懂才開始寫入；有一個讀不懂就整批不匯入，並在訊息中指出是哪一個
  - 一個 `.md` 可以是一篇，也可以是多篇合併。依序用這三種方式分篇：匯出檔的分隔註解、連續的 frontmatter、以日期開頭的標題（`## 2026-12-26 標題`，也接受 `2026/12/26` 與 `2026年12月26日`）。日期標題只看第一個出現的層級；第一個日期標題之前若有內文，視為一篇提到日期的文章，不拆開
  - 只有一篇且沒有寫日期時，採用檔名開頭的 `YYYY-MM-DD`
  - 可附帶 `password` 表單欄位用於解密 `.vellichor` 或加密 ZIP 包
  - 或傳送 JSON 結構酬載 (`{"entries": [...]}`)
- **Response** (`200 OK`):
```json
{
  "imported": 5,
  "total": 5,
  "errors": [],
  "notes": { "imported": 3, "total": 3, "loosened": 1, "errors": [] }
}
```
所有匯入之隨筆與筆記在落盤 SQLite 前均自動由後端以當前使用者主金鑰完成 AES-GCM-256 加密。

便條紙記的是**來源資料庫**的 entry id，匯入時換成這次剛寫入的新 id。找不到對應隨筆的便條紙會變成筆記本頁而不是被丟掉——內文一定保住，`notes.loosened` 就是這樣被鬆開的張數。
