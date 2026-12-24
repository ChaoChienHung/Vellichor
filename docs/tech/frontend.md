# 前端架構與擬物化設計 (Frontend Architecture & Skeuomorphism)

本篇說明 Vellichor 前端的技術選型、擬物化（Skeuomorphic）視覺哲學、Motion 動效狀態機、元件樹階層與建置整合流程。

相關原始碼位於 [frontend/src/](../../frontend/src/)，建置產物輸出至 [vellichor/static/app/](../../vellichor/static/app/)。

---

## 1. 前端技術棧選型

| 函式庫 / 工具 | 版本 | 核心用途 | 選型理由 |
|--------------|------|---------|---------|
| **React** | 19.0.1 | UI 視圖渲染 | 現代組件化開發標準，具備優異的生態系與 TypeScript 適配性。 |
| **TypeScript** | ~5.8 | 靜態型別系統 | 定義清晰的領域資料型別（如 `DiaryEntry`、`BookViewMode`），杜絕執行期屬性拼寫錯誤。 |
| **Vite** | 6.2.3 | 建置工具與本機伺服器 | 現代前端極速標準；基於原生 ESM 的熱模組替換（HMR），毫秒級反饋。 |
| **Tailwind CSS** | 4.1.14 | 樣式引擎 | 採用最新的 v4 架構，透過 `@tailwindcss/vite` 原生編譯，不再需要額外配置 `postcss.config.js`，建置速度倍增。 |
| **Motion** (`framer-motion`) | 12.23.24 | 物理與動效引擎 | 實現書本開闔、書籤抽屜滑動、頁面翻轉、擬物化陰影微動畫的核心骨幹。 |
| **Lucide React** | 0.546.0 | 圖標系統 | 向量圖標設計純粹、支援 Tree-shaking，風格與古典/現代融合介面高度協調。 |

---

## 2. 擬物化（Skeuomorphic）視覺與互動哲學

與多數採用扁平化（Flat Design）的現代筆記軟體不同，Vellichor 追求的是「**在數位世界重現深夜書桌前，手握鋼筆、翻開皮質日記本的儀式感**」：

1. **材質與觸感**：
   - 羊皮紙質感（Aged Parchment）的頁面底色與纖維紋理。
   - 深棕色與墨水黑（Deep Walnut & Calligraphy Ink）的文字色階，拒絕冷硬的純黑 `#000000`。
   - 裁紙刀（Paper Knife）、胡桃木筆架（Pen Tray）、墨水瓶（Ink Bottle）與火漆印章（Wax Seal）等周邊道具。
2. **物理反饋**：
   - 點擊「書本」時產生立體厚度的旋轉與展開效果。
   - 點擊「執筆完成」時觸發筆尖手寫簽署動畫（`PenScribbleAnimation`）。
   - 抽屜與書籤具有符合重力與阻尼（Spring Physics）的滑動反饋。
3. **柔和輪廓**：
   - UI 控制項避免銳利方角：按鈕、輸入框與卡片用 `rounded-lg`，小型標籤／行內 chip 用 `rounded-md`，彈出面板與彈窗用 `rounded-2xl` 以上；邊框用低透明度（約 `/10`～`/15`）細線，不用粗框。
   - 書本、紙張、筆架等實體道具保留其物理輪廓，不套用上述規則。
   - 不使用原生 `<select>`（系統選單無法對齊風格），改用 `VintageSelect`。

---

## 3. 元件階層與架構

```
frontend/src/
├── main.tsx                    # ReactDOM 掛載點
├── App.tsx                     # 根元件（狀態初始化、載入 SkeuomorphicDesk）
├── index.css                   # 全域樣式（字體引入、Tailwind `@theme` design tokens、搜尋高亮 ::highlight）
├── types.ts                    # 核心介面定義 (DiaryEntry, Note, UserProfile, BookViewMode)
├── i18n/
│   ├── index.tsx               # LanguageProvider、useI18n()、translate()（非 React 模組用）
│   └── messages.ts             # 介面文字：zh-TW 為來源，en 以 Record<MessageKey,string> 強制補齊
├── utils/
│   ├── api.ts                  # Fetch API 封裝（處理 Cookie、錯誤彈窗等）
│   ├── moods.ts                # 心緒清單、圖示與顯示名稱；建議標籤
│   ├── webFonts.ts             # 墨水與簽名用的網頁字型（首次繪製後才載入）
│   ├── signatureStyle.ts       # 簽名樣式清單與偏好
│   ├── imageCompressor.ts      # 客戶端圖片等比規格化壓縮（保障 AES 加密容量與畫質）
│   └── markdownList.ts         # 多層巢狀 Markdown 清單解析與縮排樹狀建模（無序／有序／待辦混排）
└── components/
    ├── SkeuomorphicDesk.tsx     # 書桌主場景（書桌材質、頂部 Navbar、文具擺設）
    ├── VellichorBook.tsx        # 日記本主體（封面閉合 / 內頁展開狀態機）
    ├── DiaryWriter.tsx          # 執筆介面：Markdown 工具列、Tab/Shift+Tab 清單縮排、自訂心緒與圖示選擇器、寫作/預覽分頁、拖曳與剪貼簿貼圖
    ├── DiarySearch.tsx          # 歷史 Ledger：左頁目錄索引（固定高度卡片、頁碼輸入、日期區間、全文搜尋）+ 右頁詳情閱覽
    ├── DiaryAnalytics.tsx       # 心緒與標籤統計（年／月／日，連續時間軸）
    ├── Stationery3D.tsx         # 桌面文具：SVG 鋼筆、火漆印章、水晶墨水瓶
    ├── InkStudioModal.tsx       # 墨水顏色與字體設定
    ├── SignatureModal.tsx       # 「簽名」視窗：名字與樣式（由封蠟印章開啟）
    ├── Signature.tsx            # 依樣式畫出簽名（寫作頁、Ledger 與簽名視窗共用）
    ├── ImportExportModal.tsx    # 匯入／匯出
    ├── MarkdownRenderer.tsx     # 古典手帳風 Markdown 解析與拍立得相框（支援多層巢狀清單、燈箱放大）
    ├── DeskUnlockModal.tsx      # 擬物火漆印章解鎖/註冊彈窗（含帳號重疊保護引導）
    ├── UserAccountModal.tsx     # 「設定」視窗：介面語言、帳號、主密碼輪替（Re-key）、安全紀錄
    ├── PenScribbleAnimation.tsx # 落款簽名時的手寫動效回饋
    ├── VintageCalendar.tsx      # 紙質日期選擇器（執筆與日期篩選共用）
    └── VintageSelect.tsx        # 取代原生 <select> 的紙質下拉選單（listbox 鍵盤操作）
```

### 書本視圖模式 (BookViewMode)

在 [types.ts](../../frontend/src/types.ts) 中，核心狀態機透過 `BookViewMode` 控制書本展開形式：

```typescript
export type BookViewMode = 
  | 'closed'  // 書本闔上，展示皮革封面與燙金書名
  | 'write'   // 開啟至空白草稿頁，進入即時執筆模式
  | 'ledger'; // 開啟至編年史目錄，進入搜尋與翻閱模式
```

---

## 4. 建置管線與後端整合 (Build Pipeline)

前端專案經過建置後，直接成為 Python FastAPI 伺服器靜態目錄的一部分，實現自給自足的發布流程：

### 關鍵建置配置 (`vite.config.ts`)

```typescript
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/app/',                      // 靜態資源 URL 前綴對齊 FastAPI 路由
  build: {
    outDir: '../vellichor/static/app', // 直接產出至 Python 後端靜態目錄
    emptyOutDir: true,                 // 每次 build 自動清除舊產物
  }
})
```

### 後端靜態資源託管與 SPA Fallback

在 [vellichor/web.py](../../vellichor/web.py) 中，FastAPI 配置了對應的靜態檔案服務：
- 當使用者訪問 `/app` 或 `/app/{path:path}` 時，若檔案存在則返回靜態檔案；若為路由路徑，則回傳 `index.html`（HTML5 Client-side Routing Fallback）。

---

---

## 5. 3D 空間動效與物理微互動工程 (3D Motion & Physics Engineering)

在 Vellichor 的擬物書桌介面中，3D 動畫與物理反饋是打造沉浸式儀式感的靈魂。以下記錄在開發與除錯過程中所歸納的核心工程架構與避坑守則：

### 5.1 空間舞台穩定性與消滅 230px 橫移閃跳 (Constant Stage Width & Non-FLIP Architecture)

- **痛點（Anti-Pattern）**：
  在早期實作中，桌面列與物件包裹層使用了 Framer Motion 的 `layout="position"`，且書本外容器依狀態切換寬度：
  ```tsx
  // 錯誤示範：FLIP 矩陣衝突與寬度動態切換
  <motion.div layout="position" className="flex items-center justify-center">
    <motion.div layout="position"><PenTray3D /></motion.div>
    <motion.div layout="position" className={isClosed ? "max-w-[580px]" : "max-w-[1040px]"}>
      <VellichorBook />
    </motion.div>
    <motion.div layout="position"><InkwellAndSeal /></motion.div>
  </motion.div>
  ```
  這會帶來兩大致命視覺破綻：
  1. **3D Perspective 扁平化崩潰**：Framer Motion 在進行 FLIP 補間時，每一幀會在外層節點注入 2D `matrix(...)` 或 `translate3d(...)`，導致 Chromium 與 WebKit 引擎將子層的 3D 透視上下文（`perspective: 2400` + `preserve-3d`）直接拍平成 2D 平面，造成 3D 幀率瞬斷白閃（「打開時會閃掉然後動畫不見」）。
  2. **幾何中心瞬移 230px**：外層從 580px 驟增為 1040px 時，Grid 單元中心座標在第 0 毫秒從 290px 瞬移到 520px，導致封面還沒開始翻轉就先向右跳躍 230px；闔書時外層瞬間被壓回 580px，導致 1040px 內頁瞬間被排版截斷（「闔起來則基本沒動畫」）。
  3. **桌中文具滑動**：兩側的鋼筆架與墨水瓶會隨書本開合在桌面上產生 230px 的非自然左右橫移滑動。

- **解決方案（桌面實體錨定 + 恆定舞台寬度）**：
  ```tsx
  // 正確架構：靜態桌面座標 + 恆定舞台容器
  <div className="relative w-full flex items-center justify-center gap-8 my-2">
    {/* 鋼筆托盤：穩定錨定於左側 */}
    <div className="shrink-0 pointer-events-auto">
      <PenTray3D onDraftClick={handlePenClick} />
    </div>

    {/* 書本舞台：恆定 max-w-[1060px]，開書與闔書幾何中心 100% 重合 */}
    <div className="relative flex-1 flex justify-center items-center w-full max-w-[1060px] min-h-[640px]">
      <VellichorBook ... />
    </div>

    {/* 墨水瓶與封泥：穩定錨定於右側 */}
    <div className="shrink-0 pointer-events-auto">
      <WaxSeal3D ... />
      <CrystalInkwell3D ... />
    </div>
  </div>
  ```
  - **移除 FLIP 干擾**：全面移除外層容器的 `layout="position"`，保護 3D 硬體加速管線。
  - **恆定舞台（Constant Stage）**：書本舞台始終維持 `max-w-[1060px]`，520px 闔書與 1040px 開書在同一個 `grid-cols-1 grid-rows-1 place-items-center` 中完全同心，消滅位移跳躍與邊界溢位。

---

### 5.2 序列化物理階段動態（Sequenced Stage Transition: 消滅雙頁提前穿幫）

- **痛點（Concurrent Mode Leakage）**：
  若使用 Framer Motion 預設的並行 `<AnimatePresence initial={false}>`：
  當使用者點擊開書時，退場中的「闔書封面（520px）」與進場中的「展開雙頁（1040px）」會在第 0 毫秒同時渲染。
  因為展開雙頁寬度（1040px）遠大於封面（520px），在封面剛開始旋轉的前 100~200ms，展開頁的左右兩翼就已經從封面後方穿幫露出，導致「開書動畫還沒加載完畢就已經有開啟的狀態」。

- **解決方案（`mode="wait"` 序列化時間軸）**：
  ```tsx
  <AnimatePresence mode="wait" initial={false}>
    {isClosed ? (
      <motion.div
        key="closed-book"
        initial={{ rotateY: -100, x: -30, opacity: 0, scale: 0.98 }}
        animate={{ rotateY: 0, x: 0, opacity: 1, scale: 1 }}
        exit={{ 
          rotateY: -100, 
          x: -30, 
          opacity: 0, 
          scale: 0.98,
          transition: { duration: 0.32, ease: [0.32, 0, 0.67, 0] } 
        }}
        transition={{ type: 'spring', stiffness: 160, damping: 20, mass: 1 }}
        style={{ transformOrigin: 'left center', transformStyle: 'preserve-3d', willChange: 'transform, opacity' }}
        className="col-start-1 row-start-1 relative select-none z-20"
      >
        <ClosedBookCover />
      </motion.div>
    ) : (
      <motion.div
        key="opened-book"
        initial={{ scale: 0.96, y: 10, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ 
          scale: 0.97, 
          y: 8, 
          opacity: 0,
          transition: { duration: 0.22, ease: [0.32, 0, 0.67, 0] } 
        }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        style={{ transformOrigin: 'center center', width: "min(1040px, 96vw)", transformStyle: 'preserve-3d', willChange: 'transform, opacity' }}
        className="col-start-1 row-start-1 relative z-10"
      >
        <OpenedLedgerSpread />
      </motion.div>
    )}
  </AnimatePresence>
  ```
  - **開書物理時間軸**：
    - `0ms ~ 320ms`：封面單獨以左書脊為軸（`transformOrigin: 'left center'`）翻開（`0 -> -100deg`），展開雙頁完全不進 DOM，零穿幫、零偷跑。
    - `320ms ~ 640ms`：封面退場完成後，雙頁 Ledger 掛載並以 `scale: 0.96 -> 1` 平滑微升展開就位。
  - **闔書物理時間軸**：
    - `0ms ~ 220ms`：展開雙頁快速收縮退場。
    - `220ms ~ 540ms`：封面從左側覆蓋甩回（`rotateY: -100deg -> 0`），透過調校阻尼彈簧（`stiffness: 160, damping: 20`）沉穩闔上，模擬真實皮革封皮的入位重量感。

---

### 5.3 擬物文具 3D 向量對齊與純淨 Z 軸抬升 (Vector Alignment & Pure Z-Axis Lift)

- **痛點（Anti-Pattern）**：
  擬物自來水鋼筆若存在座標軸顛倒、複合 CSS 轉場與 3D 傾角穿透，會產生破圖：
  1. **筆尖向量倒掛**：若 SVG 筆尖點座標尖端在上方 `(10, 0)`，裝配在筆桿下端會變成尖端朝筆身倒插。
  2. **CSS 與 Motion 變換矩陣競爭**：在 Motion 元件上同時使用 Tailwind `group-hover:scale-105 transition-transform`，會導致 CSS 轉場覆蓋 Motion 的 Spring 矩陣，造成筆尖在 Hover 時脫節拉扯。
  3. **傾角穿透底板**：在已經具有 `rotateX(14deg)` 的胡桃木筆架中，若 Hover 額外疊加 `rotateX: -8, rotateZ: -2`，筆尖或筆尾會切入木槽底板造成破面。

- **解決方案（結構化裝配 + 純淨 Z 軸浮升）**：
  1. **幾何裝配與筆尖路徑對齊**：
     筆身結構由上至下嚴格對齊：頂冠（Finial）→ 筆蓋（Cap + Clip）→ 筆身（Barrel）→ 握位（Section）→ 筆圈（Collar）→ 14k 金筆尖（Nib）。
     筆尖 SVG 座標規範：基底 `y = 0` 與握位金屬圈縫合，兩側展肩於 `y = 9`，向下收攏於尖端 `(10, 27)`，中縫直線與氣孔垂直向下貫通。
  2. **純淨 Z 軸抬升物理**：
     移除旋轉傾角，Hover 時僅進行平行垂直抬升：
     ```tsx
     <motion.div
       animate={isHovered ? { y: -8, scale: 1.03 } : { y: 0, scale: 1 }}
       transition={{ type: 'spring', stiffness: 280, damping: 22 }}
       style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
     >
       <FountainPenAssembly />
     </motion.div>
     ```
  鋼筆本體現為單一 SVG（`Stationery3D.tsx` 的 `FountainPen`）：頂冠、漆面筆蓋與錐形筆夾、金屬環、筆身、內凹握位、雙色鍍金筆尖（含刻紋、氣孔、中縫與銥粒），漸層 id 由 `useId` 產生。
  3. **動態接觸柔陰影**：底層投影在 Hover 時擴散淡化（`scale: 1.15, opacity: 0.35, blur: 7px`），靜止時聚攏銳化（`scale: 1, opacity: 0.75, blur: 2.5px`），呈現真實桌面光學倒影。

---

### 5.4 靜態錨定 Hitbox 防護（消滅 Hover 震盪死循環 Flicker Loop）

- **痛點（Anti-Pattern）**：
  若將 Hover 事件直接綁定在位移本體（如升起的鋼筆）：
  滑鼠碰觸鋼筆 → 鋼筆觸發 `y: -8px` 上移 → 邊界脫離滑鼠 → 觸發 `onMouseLeave` 落下 → 鋼筆再次碰觸滑鼠 → 觸發 `onMouseEnter` 上移。
  如此產生 **60 FPS 高頻閃爍死循環（Flicker Loop）**。

- **解決方案（Stationary Hitbox Pattern）**：
  ```tsx
  <div
    onClick={onDraftClick}
    onMouseEnter={() => setIsHovered(true)}
    onMouseLeave={() => setIsHovered(false)}
    className="relative cursor-pointer flex flex-col items-center justify-center w-full h-full"
  >
    {/* 靜態不可見判定層：擴展邊界，本體位移時此層不動 */}
    <div className="absolute -inset-4 z-30 pointer-events-auto" />

    {/* 動態光學陰影 */}
    <motion.div animate={isHovered ? { opacity: 0.35, y: 12, filter: 'blur(7px)' } : { opacity: 0.75, y: 2 }} />

    {/* 純視覺懸浮本體（關閉事件判定） */}
    <motion.div
      className="pointer-events-none"
      animate={isHovered ? { y: -8, scale: 1.03 } : { y: 0, scale: 1 }}
    >
      <FountainPenMesh />
    </motion.div>
  </div>
  ```
  透過靜態判定層與視覺位移層解耦，無論鋼筆如何懸浮位移，事件判定始終恆定平穩。

- **筆記本、封蠟印章與墨水瓶**：同一套結構，並遵守三條規則（都在 `Stationery3D.tsx`）：
  - 影子用共用的 `ContactShadow`，放在位移本體**外面**，與本體共用 `LIFT_SPRING`；本體自己的 `boxShadow` 只留貼邊的薄影。影子若跟著本體旋轉，光源方向會跟著跑。
  - 並排的物件只做平面傾斜（`rotate`），不用 `rotateX`／`rotateY` 加 `preserve-3d`：立體傾斜會讓印章柄切進旁邊的封蠟。
  - 由 `motion` 驅動的元素不加 `transition-all`，否則 CSS 過渡會和彈簧搶同一個 `transform`。

---

### 5.5 GPU 硬體加速與 3D 渲染優化守則

1. **GPU 圖層提升**：在參與 3D 旋轉變形的父層全面加入 `will-change: transform, opacity` 與 `transformStyle: 'preserve-3d'`。
2. **消滅 3D 穿模閃爍（Z-Fighting）**：
   - 避免在同一個平面（Z = 0）重疊多個帶有模糊陰影（`drop-shadow`）的複雜 SVG。
   - 明確賦予各層次立體景深（如 `transform: translateZ(4px)`、印章冠頂 `translateZ(2px)`）。
3. **自然物理曲線**：書本翻動使用 `cubic-bezier(0.16, 1, 0.3, 1)`（初速度高、末端溫和靠攏），擬物文具使用 React Motion 彈簧物理（`stiffness: 160~280, damping: 20~22`），避免機械式的線性運動。

---

### 5.6 書桌與書籍文具自適應佈局與相對大小契約 (Responsive Desk & Relative Sizing)

為保證書本翻開（Double-page Spread）時，左右側擬物文具（左側胡桃木筆架 `PenTray3D`、右側火漆印章 `WaxSeal3D` 與水晶墨水瓶 `CrystalInkwell3D`）不會因不同螢幕解析度或視窗縮放而與書頁產生穿模、遮擋或擠壓，遵循以下相對大小契約：

1. **空間邊界與寬度解耦（Flexbox Isolation）**：
   - 移除書本運動外框上強制的 `96vw` 視窗絕對寬度，改用 `w-full max-w-[880px] 2xl:max-w-[960px]` 配合父層 `flex-1 min-w-0`。
   - 書桌主容器上限提升至 `max-w-[1560px]`，在 1280px ~ 1600px+ 螢幕上提供充裕兩側呼吸邊界（至少 140px~300px 以上安全淨空）。
2. **文具相對大小（Relative Responsive Scale）**：
   - 左右文具採用漸進縮放階梯：`scale-80 sm:scale-85 md:scale-90 xl:scale-95 2xl:scale-100 origin-center`，在高解析度呈現莊嚴大氣、在標準筆電呈現精緻緊緻。
   - 右側印章與墨水瓶垂直間隙由原本的 `gap-10 lg:gap-12` 收斂為 `gap-2.5 sm:gap-3.5 xl:gap-5`，適應高度較低（如 768px/771px）之螢幕環境，避免垂直爆版擠壓。
3. **桌面版剛好一個畫面高**（`lg` 以上）：
   - 書桌固定 `100dvh`，外層不捲動；書頁高度為 `clamp(412px, 100dvh − 188px, 660px)`，188px 是頁首、桌面留白與皮革外框的總和，**改動其中任何一項都要一起調整**（封面同理，扣 150px）。長內容只在書頁內捲動。
   - 視窗矮於 600px 時才恢復外層捲動，避免按鈕被裁掉。
4. **器具隨書開合**（`lg` 以上）：
   - 闔上時兩側器具靠在封面旁，翻開時同時往外退到書頁兩側。只動 `transform`（`useToolRestOffset` 由舞台寬度算出位移），舞台與欄距在開、闔兩態保持不變，書本不會跟著位移。
   - 翻開 0.4 秒、先快後慢，在展開的書頁出現前就讓開；闔上延遲 0.2 秒，等書頁淡出才靠回。載入與改變視窗大小時直接定位，不播動畫；系統設定減少動態效果時亦同。
   - 封面寬度改動時，要一起改 `SkeuomorphicDesk.tsx` 的 `CLOSED_BOOK_WIDTH`。
5. **行動/小平板垂直收納（Stacking Fallback）**：
   - 在窄螢幕寬度下自動切換為 `flex-col`，文具水平橫向排列於上下外側，永不覆蓋書面閱讀與書寫工作區。

---

### 5.7 雙向篇章跳轉與書籤棧狀態機 (Bidirectional Navigation & Ribbon Bookmark Stack Flow)

為支援隨筆內文間透過內部超連結（`[篇章標題](entry:id)`）相互參照，並在書頁側緣產生兼具擬物美感與清晰路徑回溯的「實體絲帶書籤（Ribbon Bookmarks / Index Tabs）」，實作了一套基於樹狀回溯鏈的導覽狀態機：

#### 1. 核心契約：祖先回溯鏈模型（Ancestor Breadcrumb Chain）

- 當前閱讀中的隨筆記為 `activeEntry`。
- `navStack` 儲存的是當前篇章的**祖先節點鏈** `[E_0, E_1, ..., E_{k-1}]`，其中：
  - $E_0$ 為最初從目錄展開的根篇章（Root Entry）。
  - $E_{i}$ 為開啟 $E_{i+1}$ 時的父節點（Parent Entry）。
  - $E_{k-1}$ 為當前 `activeEntry` 的直接父節點。
- **有 parentId 才有書籤，否則一併 pop 掉**：
  - 只有當 `activeEntry` 存在父節點鏈時，書本右側內緣才會呈現對應的書籤標籤。
  - 當 `navStack` 為空（$k = 0$）時，表示當前處於目錄根篇章，書籤全量收回隱藏，右頁自動回歸全寬安全排版。

#### 2. 原始直覺邏輯的潛在陷阱（Trap Analysis & Proof）

若採用直覺的「每次跳轉尋找當前 parentId，並一直 pop 直到 top 為 parentId，否則 pop 到底再 push parentId」會產生以下邊界缺陷：

| 邊界場景 | 直覺邏輯的缺陷 | 影響後果 | 改進方案的處置 |
| :--- | :--- | :--- | :--- |
| **線性深度前向跳轉**<br>（A → B → C） | 在 B 點擊連往 C 的連結時，當前棧為 `[A]`，而 parentId 為 B。因為 B 尚未入棧，直覺尋找會認定 B 不在棧中，誤將 `A` 徹底 pop 掉並只 push `B`。 | **多層歷史被無故抹除**，書籤棧深度永遠卡在 1，無法形成 `A → B → C` 的階梯鏈條。 | **明確區分當前閱讀節點**：當前頁面 B 即為 C 的父節點，直接將 B push 入棧成為 `[A, B]`，Top 嚴格等於 C 的 parentId。 |
| **環狀引用 / 回訪祖先**<br>（A → B → C → A） | 若在 C 點擊連回 A 的連結，盲目 push 會造成 `[A, B, C, A]`，隨點擊無窮增長。 | 書籤重複出現，邏輯環狀死鎖，失去路徑回溯價值。 | **祖先在棧檢索**：檢測到目標 A 已存在於棧中（Index 0），立即將 A 及其後續所有子書籤一併 pop 掉（`slice(0, 0)`），乾淨回到根狀態。 |
| **同層分叉跳轉**<br>（A → B，抽回 A，再 A → D） | 使用者退回 A 後點擊另一條連結 D。 | 容易殘留已廢棄分支 B 的子書籤。 | 抽回 A 時已執行 `slice(0, 0)` 清空，從 A 連到 D 時乾淨生成 `[A]`。 |

#### 3. 狀態轉移演算法（State Transitions）

在 [frontend/src/components/DiarySearch.tsx](../../frontend/src/components/DiarySearch.tsx) 中，統一依據三種跳轉觸發源進行精準狀態轉移：

```typescript
// (A) 目錄選取（Catalog Jump）：根層級，無父節點
const handleSelectFromCatalog = (targetId: string) => {
  setNavStack([]); // 全部 pop 到底清空
  setSelectedEntryId(targetId);
};

// (B) 點擊第 k 層書籤（Bookmark Tab Click）：回溯至目標祖先
const handleJumpToBookmark = (targetIndex: number) => {
  const targetItem = navStack[targetIndex];
  setNavStack(prev => prev.slice(0, targetIndex)); // pop 掉該層及其後所有書籤
  setSelectedEntryId(targetItem.id);
};

// (C) 點擊內文超連結（Internal Link Jump）：雙向智慧判定
const handleInternalLinkSelect = (targetId: string) => {
  const targetEntry = findEntry(targetId);
  const parentId = selectedEntryId; // 當前正閱讀的篇章即為父節點

  setNavStack(prevStack => {
    let stack = [...prevStack];

    // 1. 目標已存在於歷史棧（回訪祖先篇章）
    const targetIdx = stack.findIndex(item => item.id === targetEntry.id);
    if (targetIdx !== -1) {
      return stack.slice(0, targetIdx); // pop 掉目標與後續所有子書籤，Top 即為目標的 parentId
    }

    // 2. 目標為新深入篇章（向前探索）
    const parentIdx = stack.findIndex(item => item.id === parentId);
    if (parentIdx !== -1) {
      stack = stack.slice(0, parentIdx + 1); // 剪除同層多餘分支
    } else {
      const currentEntry = findEntry(parentId);
      if (currentEntry) {
        stack.push({ ...currentEntry, parentId: stack.length > 0 ? stack[stack.length - 1].id : null });
      }
    }
    return stack;
  });

  setSelectedEntryId(targetEntry.id);
};
```

#### 4. UI 擬物化與抗裁切工程考量 (Anti-Clipping UI Architecture)

- **內緣貼齊（Clamped to Right Inner Edge）**：
  書籤標籤緊貼右頁右側內緣（`right-0.5 top-8 sm:top-12`），右側帶有黃銅書夾固定線（Brass clip accent），懸停時微向左浮起（`-translate-x-1.5`）。
- **徹底杜絕容器裁切**：
  避免了若往書本外伸展時，會被外層書本的 `overflow: hidden` 或滾動視圖 `overflow-y: auto` 截斷的問題，並防止在小螢幕時產生非預期的瀏覽器橫向滾動軸。
- **動態安全邊距**：
  當 `navStack.length > 0` 時，右頁主內容容器自動啟用 `pr-9 sm:pr-11` 動態內縮安全間距，保證文字與標籤完全互不重疊干擾。

---

## 6. 介面語言與 Ledger 互動

### 6.1 介面語言（i18n）

- 支援繁體中文（`zh-TW`，預設）與英文（`en`），在「設定」視窗切換；偏好存在 `localStorage` 的 `vellichor_ui_language`（只是介面偏好，不是日記資料），並同步 `<html lang>`。
- 所有介面文字都經 `t(key)`／`translate(key)` 取得；`messages.ts` 的英文表型別為 `Record<MessageKey, string>`，漏翻會在 `npm run lint` 失敗。`{name}` 為插值；`<key>.one` 在 `count === 1` 時取代單數形式。
- 介面只用一種語言：中文介面不附英文、英文介面不夾中文。日記內容（標題、內文、心情札記、使用者自訂標籤）不翻譯。
- **文案**：短而明確。畫面已經看得出來的事不再寫一次（例如開啟頁面的提示、已選項目的「目前：…」）；安全提醒可以縮短，但意思要完整。
- **字級**：`index.css` 的 `--text-xs`／`--text-sm`／`--text-base` 為 13／15／17px，介面文字最小 12px（墨水瓶標籤屬裝飾，除外）。墨水設定的「字級」由 `inkTextSize()` 覆寫 `--text-base`，套用到閱讀、撰寫與預覽的本文。
- **墨水字型**（`utils/inkSettings.ts`）：每一種的中文字都要由網頁字型自己提供，不能靠系統字型。`KaiTi` 或 `Courier New` 在沒有安裝、或沒有中文字的電腦上，會變成別種字型，或同一句混兩種字。日文字型缺「內、另、吃、吵」等常用字，不能用在本文。儲存的 `fontName` 決定選了哪一種，所以改名會讓使用者的選擇失效；要改顯示名稱就改 i18n 的 `ink.font.*`。
- **簽名**：封蠟印章開啟「簽名」視窗，可改名字與樣式（花體、鋼筆、毛筆、朱印、封蠟、打字）。名字存在帳號，只用於之後簽的日記；樣式和墨水一樣是這個瀏覽器的顯示偏好（`localStorage` 的 `vellichor_signature_style`），套用到所有日記的簽名。朱印與封蠟對英文名字只刻字首。
- 日期與時間依 `localeOf(lang)` 格式化；API 錯誤以錯誤碼（如 `username_taken`）判斷，不比對中文字串。

### 6.2 Ledger

- **每頁四篇**：同一頁的卡片等高。左頁以 `ResizeObserver` 量出清單高度，由卡片平分（74–106px），目標至少四篇；放不下四張兩行摘要的卡片時，摘要縮成一行（有札記顯示札記，搜尋命中內文時顯示內文）。視窗矮於約 700px 時會少於四篇。窄螢幕固定四張 106px。書頁本身固定高度，不隨內容伸縮。摘要裡的連結只顯示文字。
- **頁碼輸入**：頁碼為可輸入欄位，Enter／失焦跳頁，超出範圍自動夾回 1～總頁數，Esc 還原。
- **日期區間**：起、訖兩個 `VintageCalendar`（各自可留空為不限），含端點；起日晚於訖日時自動對調。
- **全文搜尋**：Ctrl／Cmd + F 開啟 Ledger 並聚焦搜尋框（寫作中與彈窗開啟時不攔截瀏覽器原生搜尋）。比對標題、內文與標籤；目前隨筆的命中以 CSS Custom Highlight API（`::highlight(vellichor-search)`）標示，不改動 DOM；Enter／Shift+Enter 在命中間切換，只有命中在畫面外才捲動。
- **窄螢幕**：左右頁改為上下堆疊、不壓縮高度，整本書內部捲動。

### 6.3 筆記本與便條紙

規格見 [../specs/notes-spec.md](../specs/notes-spec.md)；兩者都用 `/api/notes`，差別只在 `entryId`。

**不要叫書籤。** 這個 repo 的「書籤」已經是上面 §5.7 那組從書口露出的絲帶，用來標記讀到哪、回頭跳轉。貼在隨筆上的待辦是另一回事，所以叫便條紙；元件名也不用 `Bookmark`。

- **筆記本（`Notebook.tsx`）**：桌面右側的布面筆記本（`Notebook3D`）或 Ctrl／Cmd + J 開啟，蓋住整本日記；左頁目錄、右頁內容，窄螢幕一次顯示一邊。行為規格見 notes-spec 的「前端」。
  - 存檔以 1.2 秒 debounce、失焦、換頁與收起時送出，全部經過同一個 `save()` 依序執行，新頁因此只會建立一次；失敗時保留文字並停在原頁。每個鍵都寫會讓 WAL 快速長大，掛在 Vellichor-Vault 時還會更常撞到 single-writer 流程。
  - 指南以 Vite 的 `?raw` 從 `docs/guide/` 內嵌，**改了指南要重新建置**前端才會更新；dev server 的 `fs.allow` 只多開放這個資料夾。
- **便條紙（`EntryStickyNotes.tsx`）**：在 Ledger 閱讀視圖的工具列與執筆視圖的標題列各掛一個，點開列出該篇待辦的便條紙並可勾掉。面板往**右**展開：書頁本身會裁掉溢出的內容，靠右錨定會讓面板被切掉一半。執筆視圖只在改寫既有的一篇時顯示，新的一篇還沒有 id 可以貼。
- **顏色**：便條紙固定是便利貼黃（`--color-postit`，`#e8d58b`），卡片整張上色，不只是左邊一條。
- 勾掉的便條紙會從預設清單消失——清單是「還沒做完的事」，不是歷史。

---

## 7. 前端重構與優化藍圖 (Refactoring Roadmap)

1. **拆分 `SkeuomorphicDesk.tsx`**：
   - 當前元件負擔較重，可進一步拆出獨立之文具裝飾與燈光控制子元件。
2. **SVG 全域 ID 衝突消除**：
   - 桌面與書本使用之 SVG 漸層（Gradient）與濾鏡（Filter）目前有全域重複的 `id="wood-grain"` 等，易造成不同元件渲染互相覆蓋，需改為隨機 prefix 或模組化定義（鋼筆 `FountainPen` 已改用 `useId`）。
3. **頁面翻轉手勢與箭頭動畫**：
   - 書本展開後，左右頁需補齊翻頁微動畫與左右翻頁箭頭引導（見 TODO P0）。



