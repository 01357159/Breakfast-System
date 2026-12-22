# 🍳 北寧路早餐店點餐與管理系統 (Breakfast Ordering & Management System)

本專案是一個專為校園周邊早餐店設計的輕量級點餐與營運管理系統，採用前後端分離的概念，並針對行動端與桌面端進行最佳化響應式設計。後端採用 Supabase（BaaS），商業邏輯主要放在 PostgreSQL 函式（RPC）中。

---

## 👥 雙核心介面設計 (Dual-Role Architecture)

本系統區分為兩個主要操作視圖，以滿足不同場景的需求：

1. **📱 顧客手機版 (Customer App)**
   - **情境**：顧客掃描桌上 QR Code 進入。
   - **特性**：採用手機優先（Mobile-First）的直覺式介面、置中行動裝置外框、流暢的菜單瀏覽與購物車互動。
2. **💻 老闆電腦版後台 (Owner App)**
   - **情境**：店內櫃台電腦或平板使用。
   - **特性**：寬螢幕滿版設計、即時接單列表、營業數據統計與菜單管理大表格。

---

## 🛠️ 技術堆疊 (Tech Stack)

* **前端框架**：React 19 + React Router 7 + Vite 8
* **樣式工具**：純 CSS（沒有 Tailwind），Mobile-First／響應式設計
* **後端 / 資料庫**：Supabase — PostgreSQL（PostgREST + RPC）、Auth、Storage
* **開發環境**：Node.js / npm

> 設計演進：早期文件曾提到 Python／MySQL 後端與 Tailwind CSS，實際實作已改為 Supabase 與純 CSS，本 README 以現況為準。

---

## 🚀 快速開始指南 (Local Development & Setup)

如果這是妳第一次把專案抓回本機，請依照以下步驟快速建立開發環境：

### 1. 複製專案
```bash
git clone https://github.com/01357159/Breakfast-System.git
cd Breakfast-System/frontend
```

### 2. 安裝依賴
```bash
npm install
```

### 3. 設定環境變數
將 `.env.example` 複製為 `.env`，再填入自己的 Supabase 專案值：

```bash
# Windows (PowerShell)
copy .env.example .env
# macOS / Linux
cp .env.example .env
```

### 4. 啟動開發伺服器
```bash
npm run dev
```

> **未設定 Supabase 環境變數時**，程式會自動以本機 `localStorage` 展示模式運作：可瀏覽菜單與大多數操作流程，但不會讀寫線上資料庫。需要完整功能（下單、狀態同步、評論、後台等）請先完成 `.env` 與下方資料庫／Auth 設定。

### 5. 可用指令（Scripts）

| 指令 | 說明 |
|------|------|
| `npm run dev` | 啟動 Vite 開發伺服器 |
| `npm run build` | 建置正式檔到 `dist/` |
| `npm run lint` | 執行 ESLint 檢查 |
| `npm test` | 執行單元測試與 PGlite 整合測試 |
| `node --test tests/order-integration.test.js` | [只測訂單服務與 SQL](../docs/order-integration.md)，不需設定正式環境金鑰 |
| `npm run preview` | 預覽建置後的 `dist/` |

---

## 🗺️ 路由與功能概況

| 路由 | 說明 |
|------|------|
| `/` | 導向 `/customer` |
| `/customer` | 顧客端首頁（取餐方式、最近訂單、訂單狀態） |
| `/t/:tableId` | 桌邊 QR Code 進入，帶入桌號 |
| `/takeout` | 外帶 QR Code 進入，導向 `/customer?mode=takeout` |
| `/customer/menu` | 菜單／我的最愛／評論摘要 |
| `/customer/reviews` | 評論列表與撰寫 |
| `/admin/dashboard` | 店家後台（店家白名單登入） |
| `/login`、`/signup`、`/forgot-password` | 登入、註冊與重設密碼 |

### 顧客端（已完成）

* QR 碼掃描進入、內用／外帶分流，外帶填寫取餐人姓名叫號。
* 菜單瀏覽、搜尋與分類跳轉；**我的最愛**、餐點**標籤**（例如招牌／素食）與**今日售完**標示。
* **套餐組合**顯示（內含品項、原價刪除線、優惠價），可加入購物車結帳。
* 單品**備註／客製化口味**（如加蛋、去冰）與整筆訂單備註；店家端同步顯示。
* 取餐時間：盡快／預約時段；尖峰**排隊過長時推薦替代時段**並一鍵改為預約。
* **狀態主動通知**（Web Notification）與**提示音**；訂單狀態 5 秒輪詢同步。
* **多筆進行中訂單頁籤**切換（如內用／外帶子單）、**預估取餐倒數**、付款狀態（未付款／已付款）。
* **訂單記錄**可切換訂單、取消待接單訂單，或在獨立草稿修改餐點及備註。儲存時呼叫 `update_guest_order`，保留原單。最近訂單仍可使用「再點一次」。
* **網路提示**涵蓋顧客頁與店家後台。離線時停用顧客送單與儲存修改，購物車仍可編輯。
* 評論：**1–5 星**、上限 1000 字；**篩選／排序**、**按讚與讚數**、店家回覆。
* **身分登入／認領**：使用電子郵件、Google、Facebook 或 GitHub 登入後可跨裝置查詢自己的訂單紀錄。

### 店家端（已完成）

* 店家白名單登入，後台即時接單。帳號分類可依角色及登入方式篩選。
* 訂單狀態（接受／婉拒／完成等）與**付款狀態切換**。
* 菜單管理：新增／修改／下架、圖片上傳（Storage）、標籤與今日售完設定；評論回覆。
* QR 連結列表、複製與列印。

### 後續待辦（尚未完成，請勿視為已交付）

* **月度統計**（月營收／訂單數／熱門餐點，MAN-03；目前僅有今日營收）。
* **店家建立／編輯套餐**（MAN-04；目前僅顧客端顯示與結帳）。
* **QR 圖像產生與桌號管理**（MAN-06；目前為短網址列表／複製／列印）。
* **Supabase 登入供應商與 Redirect URL 設定**需由具備專案管理權限的人員完成（見下方章節）。

---

## 📱 顧客端點餐流程

1. 掃描 QR Code 進入 `/customer?seat=A-01`（或 `/t/:tableId`、`/takeout`）。
2. 在首頁選擇 **內用** 或 **外帶**：
   - 內用：直接沿用 QR Code 帶入的桌號。
   - 外帶：需填寫取餐人姓名，餐點完成時依姓名叫號。
3. 進入菜單可搜尋餐點、依分類快速跳轉；購物車會依「取餐方式 + 桌號」暫存在瀏覽器。
4. 購物車可填寫品項／整筆備註、選擇盡快或預約取餐時間，確認後送出，成功畫面可直接查看訂單狀態、通知與倒數。
5. 老闆端訂單列表會標示內用／外帶，並可依取餐方式篩選，更新狀態與付款狀態。

---

## 🗄️ Database Setup（Supabase）

### 全新安裝

直接執行 `supabase/schema.sql`。它會建立完整 schema、函式與 RLS，並在 Supabase 上一併建立 `menu-images` public bucket 與對應 policy（店家限定寫入、所有人可讀）。

### 既有專案（套用 migrations）

請依檔名順序執行 `supabase/migrations/` 全部 SQL：

1. `20261117_add_order_type.sql`
2. `20261118_qr_modes_and_takeout_queue.sql`
3. `20261118_queue_includes_dine_in.sql`
4. `20261216_order_notes.sql`
5. `20261217_guest_cancel_modify.sql`
6. `20261218_guest_orders_batch.sql`
7. `20261218_menu_storage.sql`
8. `20261219_customer_features.sql`

各檔皆使用 `create or replace`／`if not exists`，可重複套用。部署後請確認 Supabase Storage 有 `menu-images` public bucket 與店家限定的寫入 policy（`20261218_menu_storage.sql` 會建立）。

> 請核對線上 migration 紀錄，依檔名套用尚未執行的檔案，包含 `20261222_roles_and_accounts.sql`。

---

## 🔑 環境變數（Env vars）

在 `frontend/.env` 設定（**不要**提交真實值；`.env` 已在 `.gitignore`）：

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

* 兩者皆為 **Vite 公開變數**（`VITE_` 前綴），只會放 PUBLISHABLE / anon key。
* **絕對不要把 service_role key 或資料庫密碼放進前端或提交到 Git。**

---

## 🔐 Supabase Auth

1. 在 **Authentication → Providers** 啟用 Email、Google、Facebook、GitHub。各社群平台的 OAuth 應用程式需使用 Supabase 顯示的 Callback URL，並將憑證填入 Supabase。
2. 在 **Authentication → URL Configuration** 設定 Site URL 為 `https://breakfast-system-red.vercel.app`，並加入 Redirect URLs `https://breakfast-system-red.vercel.app/**` 和 `http://localhost:5173/**`。其他部署網域需另外加入。
3. 建議啟用 Email 信箱驗證並設定正式寄信服務。驗證與密碼重設連結需在發起操作的瀏覽器開啟。
4. 先套用資料庫 migration，再部署前端。店家權限由 `private.owners` 白名單決定，其他支援的登入身分預設為顧客。詳細查詢與授權方式請見 [Supabase 維運說明](../supabase/README.md)。

---

## ▲ Vercel 部署

* Root Directory：`frontend`
* Framework Preset：Vite
* Build Command：`npm run build`
* Output Directory：`dist`
* 環境變數：加入上面的 `VITE_SUPABASE_URL` 與 `VITE_SUPABASE_PUBLISHABLE_KEY`。
* `frontend/vercel.json` 已設定 SPA rewrite（所有路徑導向 `/index.html`），不需另外調整。
* push 到 `main` 即自動部署。
* 網站網址：`https://breakfast-system-red.vercel.app/`

---

## 💾 資料保留與備份（NF-03 / NF-04）

依需求文件 NF-03／NF-04，菜單、銷售記錄、評分與評論需**至少保留 2 個月**，且不得遺失已保存資料。

**現況**：Supabase 免費方案目前 Dashboard 顯示無自動備份（No backups），因此需以人工方式備份：

1. **定期匯出**（建議每月一次）：在 SQL Editor 查詢並匯出 CSV，或使用 Supabase Table Editor 的匯出功能，涵蓋 `orders`、`reviews`、`replies`、`owners`、`menu_document`、`likes`（必要時含 `auth.users` 中使用的帳號資訊）。
2. **或者**使用 `pg_dump` 搭配 DB connection string（連線字串/密碼只放在本機環境變數，不要寫入檔案或貼到回報中）：

```bash
pg_dump "$DATABASE_URL" -Fc -f breakfast_backup_YYYYMM.dump
```

3. 備份檔存到雲端或本機安全位置，並**記錄備份日期**，以便驗證 2 個月保留。
4. 正式上線建議升級 Supabase 方案並啟用 **PITR**（時間點還原）與自動備份，降低人為遺漏風險。

> `private._bak_20261217_*` 為先前留下的臨時備份表，確認資料已妥善保存後可於日後移除（請先與團隊確認現況）。
