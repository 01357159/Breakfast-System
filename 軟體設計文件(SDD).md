# 軟體設計文件 (SDD)

| 項目 | 內容 |
| --- | --- |
| 專案名稱 | 北寧路早餐店系統（Breakfast Ordering & Management System） |
| 撰寫日期 | 2026/11/18 |
| 發展者 | 林澤曦、黃騰慶、黃顔富、莊全桔、林顥軒 |
| 文件版本 | 1.3 |
| 對應需求文件 | [軟體需求文件 (SRD) v0.4](https://hackmd.io/Gl7Z_V16RlenLNzEcprtvA) |
| 程式碼倉庫 | [github.com/01357159/Breakfast-System](https://github.com/01357159/Breakfast-System) |

---

## 版次變更記錄

| 版次 | 變更項目 | 變更日期 |
| --- | --- | --- |
| 0.1 | 初版：系統架構、C4 模型與核心介面設計 | 2026/11/10 |
| 0.2 | 補齊流程設計、畫面設計、資料庫 Schema 與類別圖 | 2026/11/12 |
| 1.0 | 依現有 React + Supabase 實作定稿，新增設計議題與需求追溯 | 2026/11/14 |
| 1.1 | 與 SRD 0.3 對齊：補記評論字數與評分層級的決策（議題 9），並標示待補 wireframe | 2026/11/18 |
| 1.2 | 依 SDD 修訂規格書更新：對齊 get_menu／save_menu 與 making／cancelled 狀態、統一價格計算敘述、補第 8 章節次編號與目錄錨點、更新 wireframe 說明；對齊 SRD 0.4 | 2026/12/18 |
| 1.3 | 對齊 SRD 0.4：補顧客端延伸功能（MEN-08～MEN-14、STA-03～STA-06、REV-03～REV-04）、新 RPC/資料表/權限矩陣、流程與前端模組、附錄 A 需求追溯 | 2026/12/18 |

---

## 目錄

1. [系統模型與架構 (System Model / System Architecture)](#sdd1)
2. [介面需求與設計 (Interface Requirement and Design)](#sdd2)
3. [流程設計 (Process Design)](#sdd3)
4. [使用者畫面設計 (User Interface Design)](#sdd4)
5. [資料設計 (Data Design)](#sdd5)
6. [類別圖設計 (Class Diagram)](#sdd6)
7. [實作方案 (Implementation Languages and Platforms)](#sdd7)
8. [設計議題 (Design Issue)](#sdd8)
- [附錄 A：需求追溯表](#sdda)
- [附錄 B：測試對照表](#sddb)

---

## <span id="sdd1">1. 系統模型與架構 (System Model / System Architecture)</span>

### 1.1 設計概念

「北寧路早餐店系統」解決傳統早餐店在尖峰時段「現場點餐混亂、人工抄單易出錯、顧客無法掌握候餐狀態」的問題。系統讓顧客以手機掃描桌邊 QR Code 或外帶 QR Code，直接瀏覽菜單、加入購物車、選擇取餐時間並送出訂單；店家則在電腦或平板的後台即時接單、更新出餐狀態、維護菜單與回覆評論。

本系統的架構選擇如下：

- **前後端分離的 SPA 架構**：顧客端與店家端都是 React 單頁應用（SPA），由 Vite 建置成靜態檔案，可部署在任何靜態網站託管服務。
- **BaaS 取代自建後端**：後端不另外維運 Node.js／Express 或 Spring Boot 伺服器，而是直接使用 Supabase 提供的 PostgreSQL、PostgREST、Auth 與 Storage。商業邏輯寫成 PostgreSQL 的 PL/pgSQL 函式，前端以 RPC 呼叫。
- **資料庫即權限邊界**：所有業務資料放在 `private` schema，前端角色（`anon`、`authenticated`）不得直接讀寫資料表；只能呼叫 `public` schema 中經過授權的 RPC 包裝函式。這可避免前端繞過商業規則直接改資料。
- **低摩擦訪客點餐**：顧客不需要註冊即可點餐；系統以「裝置收據（receipt）」作為訂單查詢與後續認領的憑證。評論功能才要求 Google 登入，以確保評論來自真實用餐者。
- **單一廚房佇列**：內用與外帶共用同一條製作佇列，取餐預估時間與排隊警示都以「所有進行中訂單」計算，符合早餐店只有一個廚房的事實。
- **漸進式擴充**：金流、LINE 通知、電子發票等外部服務目前列為選配，架構上以獨立介面預留，不影響核心點餐流程。

> **架構演進**：SRD 原先規劃 Python 後端，架構設計報告則以 Node.js／Express 為示例；實作階段評估後改採 Supabase BaaS。理由是專案規模小、團隊人力有限，BaaS 可同時提供驗證、資料庫、RPC 與檔案儲存，減少自建伺服器與部署維運成本；商業邏輯仍完整保留在 PostgreSQL 函式中，未來若需要自建 API，也可沿用同一組資料表與函式。

### 1.2 系統關聯圖（C4 Context Diagram）

```mermaid
flowchart LR
    customer["👤 顧客<br/>（學生／來店顧客）"]
    staff["👤 店家老闆／店員"]
    system["🍳 北寧路早餐店系統<br/>[Software System]"]
    auth["🔐 Supabase Auth<br/>Google OAuth 2.0"]
    notify["🔔 通知服務<br/>（未來擴充）"]
    pay["💳 第三方金流<br/>（選配）"]

    customer -->|"掃 QR Code、點餐、查訂單狀態"| system
    staff -->|"登入後台、接單、管理菜單與評論"| system
    system -->|"驗證身分"| auth
    system -.->|"餐點完成通知"| notify
    system -.->|"線上付款"| pay
```

**說明**

- 顧客與店家都是系統的人員（Person）。顧客以匿名訪客身分即可完成點餐；店家必須使用被列入 `private.owners` 的 Google 帳號登入。
- Supabase Auth 是外部身分提供者，透過 Google OAuth 2.0 完成驗證。
- 通知服務與金流服務目前尚未實作，圖中以虛線表示未來擴充。

### 1.3 容器圖（C4 Container Diagram）

```mermaid
flowchart TB
    subgraph clients["Client Tier"]
        phone["顧客手機瀏覽器<br/>Mobile Web"]
        desk["店家電腦／平板瀏覽器<br/>Desktop Web"]
    end

    subgraph frontend["Presentation Tier：React SPA（Vite 建置、靜態託管）"]
        cust["Customer App<br/>/customer/*"]
        owner["Owner App<br/>/admin/dashboard"]
        proto["Owner Prototype<br/>/admin/*（展示用）"]
    end

    subgraph supa["Supabase Cloud（BaaS）"]
        auth["Auth<br/>GoTrue + Google OAuth"]
        rest["PostgREST<br/>/rest/v1/rpc/*"]
        fn["PostgreSQL Functions<br/>public wrapper → private logic"]
        db[("PostgreSQL<br/>private schema")]
        storage[("Storage<br/>menu-images bucket")]
    end

    phone --> cust
    desk --> owner
    desk -.->|"示範登入"| proto
    cust -->|"HTTPS / JSON"| rest
    owner -->|"HTTPS / JSON"| rest
    cust -->|"OAuth 2.0 + PKCE"| auth
    owner -->|"OAuth 2.0 + PKCE"| auth
    rest --> fn
    fn --> db
    owner -->|"上傳／刪除圖片"| storage
    cust -->|"讀取公開圖片 URL"| storage
```

| 容器 | 技術 | 職責 |
| --- | --- | --- |
| Customer App | React 19、React Router 7、CSS、Vite 8 | 掃碼進站、內用／外帶選擇、菜單瀏覽、購物車、取餐時段、送出訂單、訂單狀態輪詢、評論 |
| Owner App | React 19、React Router 7、CSS、Vite 8 | 店家登入與權限閘門、即時訂單看板、接受／婉拒／完成訂單、菜單與圖片管理、評論回覆、QR Code 連結 |
| Owner Prototype | React（`pages/owner1`） | 早期登入與訂單看板原型，使用模擬資料；目前保留作為展示與對照 |
| Supabase Auth | GoTrue、Google OAuth 2.0、PKCE | 顧客與店家的身分驗證、JWT session 管理 |
| PostgREST / RPC | HTTPS + JSON | 將前端 RPC 呼叫轉為 PostgreSQL 函式呼叫，統一的 API 邊界 |
| PostgreSQL | PostgreSQL 15+、PL/pgSQL | 訂單、評論、店家權限與商業邏輯；資料放在 `private` schema |
| Storage | Supabase Storage bucket `menu-images` | 儲存菜單餐點圖片，提供公開讀取 URL |

### 1.4 元件圖（Component Diagram）

```mermaid
flowchart LR
    subgraph customer["Customer App（顧客端）"]
        home["Home<br/>取餐方式／桌號"]
        menu["Menu<br/>菜單／購物車／訂單狀態"]
        cart["CartModal<br/>數量／取餐時段"]
        reviews["ReviewBoard / ReviewForm"]
    end

    subgraph owner["Owner App（店家端）"]
        gate["OwnerApp<br/>權限閘門"]
        dashboard["Dashboard<br/>營收／完成筆數"]
        orders["Order<br/>訂單列表／狀態操作"]
        menuAdmin["Menu / MenuModal<br/>餐點與圖片"]
        qr["QrCodes<br/>桌邊碼／外帶碼"]
        reply["ReviewBoard（owner）"]
    end

    subgraph shared["Shared Frontend Modules"]
        authp["AuthProvider / useAuth"]
        ordersvc["orderService"]
        pickupsvc["pickupService"]
        menusvc["menuService"]
        guest["guestCheckout"]
        types["orderTypes / menuData"]
        supa["lib/supabase（rpc）"]
    end

    subgraph be["Supabase Backend"]
        rpc["Public RPC Wrappers"]
        logic["Private PL/pgSQL Functions"]
        db[("PostgreSQL")]
        st[("Storage")]
    end

    home --> authp
    menu --> cart
    menu --> ordersvc
    menu --> pickupsvc
    menu --> menusvc
    menu --> types
    reviews --> ordersvc
    reviews --> authp
    gate --> authp
    dashboard --> orders
    orders --> ordersvc
    menuAdmin --> menusvc
    qr --> types
    reply --> authp
    ordersvc --> guest
    ordersvc --> supa
    pickupsvc --> supa
    menusvc --> supa
    reviews --> supa
    reply --> supa
    supa --> rpc
    rpc --> logic
    logic --> db
    menusvc --> st
```

**元件職責**

- `Home`：依 QR Code 參數鎖定內用桌號或外帶模式，選擇取餐方式後導向菜單。
- `Menu`：載入菜單、維護購物車、計算金額、選擇取餐時段、送出訂單、輪詢自己的訂單狀態；同時支援「內用主單＋外帶子單」。
- `CartModal`：顯示購物車明細、數量加減、取餐識別、盡快取餐或預約時段、送出前確認。
- `ReviewBoard`：公開評論列表、星等統計、撰寫／編輯／刪除自己的評論；店家模式可回覆。
- `OwnerDashboard`：每 5 秒輪詢訂單、接受／婉拒／完成訂單、菜單 CRUD 與圖片上傳、評論與 QR Code 分頁。
- `orderService`：訂單領域服務，封裝 RPC 呼叫、本機模式（未設定 Supabase）與收據認領。
- `guestCheckout`：訪客結帳的兩階段提交與幂等重試。
- `pickupService`：取餐排程、時段可選性與低庫存判斷。
- `menuService`：菜單讀寫與 Storage 圖片上傳／刪除。
- `lib/supabase`：建立 Supabase client，提供統一的 `rpc()` 錯誤處理。
- `CustomerOrderProvider`（`useCustomerOrders`）：顧客端共用的訂單輪詢與通知來源，合併收據訂單與登入帳號訂單，並在狀態變更時觸發提示音／桌面通知。
- 顧客端延伸模組：`orderNotify`（通知開關與提示音）、`pickupCountdown`（取餐倒數）、`likes`／`useLikes`（按讚與讚數）、`favorites`（我的最愛）、`menuOptions`（口味 key）、`orderHistory`（近期訂單與再點一次）、`reviewSummary`（評論摘要）。

### 1.5 部署架構

```mermaid
flowchart LR
    user["使用者瀏覽器<br/>Edge / Chrome / Safari"]
    host["靜態網站託管<br/>Vercel / Netlify / GitHub Pages"]
    supa["Supabase Cloud<br/>Auth + PostgREST + PostgreSQL"]
    cdn["Supabase Storage CDN<br/>menu-images"]

    user -->|"HTTPS 取得 HTML/JS/CSS"| host
    user -->|"HTTPS / JSON RPC"| supa
    user -->|"HTTPS 讀取圖片"| cdn
    supa --> cdn
```

- **前端**：`npm run build` 產生 `dist/`，部署到靜態託管。所有路由由 React Router 處理，主機需設定 SPA fallback（將未知路徑導回 `index.html`）。
- **後端**：Supabase 雲端服務，包含 Auth、PostgREST、PostgreSQL 與 Storage；不需要自架 API 伺服器。
- **環境變數**：`VITE_SUPABASE_URL`、`VITE_SUPABASE_PUBLISHABLE_KEY`。未設定時，顧客端會使用本機菜單與 `localStorage` 訂單，店家端則讀取本機訂單，方便離線展示。
- **QR Code**：`/t/:tableId` 與 `/takeout` 是固定短網址，可隨時更換導向而不必重印 QR Code。

### 1.6 模組與職責彙整

| 模組 | 主要檔案 | 職責 |
| --- | --- | --- |
| 路由與身分 | `src/App.jsx`、`src/auth/*` | 路由分流、Google 登入、店家權限判斷 |
| 顧客端 | `src/pages/customer/*` | 首頁、菜單、購物車、訂單狀態（多筆頁籤、倒數、取消／修改、通知開關） |
| 顧客訂單上下文 | `src/pages/customer/CustomerOrderProvider.jsx`、`customerOrderContext.js` | 5 秒輪詢、收據／帳號訂單合併、狀態變更通知、`useCustomerOrders()` |
| 店家端 | `src/pages/owner/*` | 權限閘門、訂單、菜單、評論、QR Code、付款狀態標記 |
| 資料服務 | `src/data/*` | 訂單、菜單、取餐排程、本機儲存、口味選項、近期訂單、時段推薦 |
| 評論 | `src/reviews/*` | 評論列表、表單、店家回覆、篩選排序、按讚、摘要統計 |
| 共用工具 | `src/lib/*`、`src/utils/*` | Supabase client、圖片壓縮、通知與提示音、取餐倒數、按讚、我的最愛 |
| 顧客端延伸模組 | `src/utils/orderNotify.js`、`pickupCountdown.js`、`likes.js`、`useLikes.js`、`favorites.js`；`src/data/menuOptions.js`、`orderHistory.js`、`pickupSlots.js`、`customerNav.js`；`src/reviews/reviewSummary.js` | 通知開關與提示音、取餐倒數、按讚與讚數、我的最愛、口味 key、近期訂單與再點一次、替代時段推薦、QR 導流、評論摘要 |
| 資料庫 | `supabase/schema.sql`、`supabase/migrations/*` | Schema、RPC、權限與增量遷移 |
| 測試 | `frontend/tests/*` | 結帳冪等、排程容量、評論權限與表單狀態 |

---

## <span id="sdd2">2. 介面需求與設計 (Interface Requirement and Design)</span>

### 2.1 介面總覽

系統沒有自製的 REST Controller，所有後端介面都是 Supabase 的 RPC 函式；前端透過 `supabase.rpc(name, args)` 呼叫，實際連線為 HTTPS POST。下表依「介面提供者 → 介面使用者」整理。

| 編號 | 介面名稱 | 介面提供者 | 介面使用者 | 連結方式 | 輸入資料 | 輸出資料 | 介面描述 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IF-01 | `submit_guest_order` | Supabase PostgreSQL | Menu / CartModal（經 orderService、guestCheckout） | HTTPS POST `/rest/v1/rpc/submit_guest_order` | `p_id`、`p_receipt`、`p_seat`、`p_pickup`、`p_items`、`p_type`、`p_name`、`p_mode`、`p_ref`、`p_parent_id` | 訂單 JSON | 建立內用／外帶訂單；驗證欄位、計算總額、檢查時段名額、以收據幂等 |
| IF-02 | `guest_order` | Supabase PostgreSQL | Menu（訂單狀態） | RPC | `p_id`、`p_receipt` | 訂單 JSON | 顧客以收據查詢自己的訂單 |
| IF-03 | `owner_orders` | Supabase PostgreSQL | OwnerDashboard | RPC | 無 | 訂單 JSON 陣列 | 取得全部訂單，依建立時間遞減；需店家權限 |
| IF-04 | `set_order_status` | Supabase PostgreSQL | OwnerDashboard | RPC | `p_id`、`p_status` | `void` | 依狀態機更新訂單；外帶接受時產生取餐序號 |
| IF-05 | `pickup_schedule` | Supabase PostgreSQL | Menu / CartModal | RPC | 無 | 排程 JSON | 回傳預估完成時間、佇列統計與 10 分鐘時段名額 |
| IF-06 | `queue_ahead` | Supabase PostgreSQL | Menu | RPC | 無 | `count`、`takeoutCount`、`dineInCount`、`estimatedMinutes` | 內用＋外帶的進行中訂單統計 |
| IF-07 | `active_order_count` | Supabase PostgreSQL | Menu（排隊警示） | RPC | 無 | `integer` | 目前進行中訂單數 |
| IF-08 | `get_menu` | Supabase PostgreSQL | Menu / OwnerDashboard | RPC | 無 | 菜單 JSON 陣列 | 讀取整份菜單 |
| IF-09 | `save_menu` | Supabase PostgreSQL | OwnerDashboard | RPC | `p_items`（JSON 陣列） | `void` | 以整份菜單為單位儲存；需店家權限 |
| IF-10 | Storage 圖片上傳 | Supabase Storage | Owner Menu | HTTPS POST `/storage/v1/object/menu-images/...` | 圖片 Blob、contentType | 物件路徑、公開 URL | 上傳餐點圖片 |
| IF-11 | Storage 圖片刪除 | Supabase Storage | OwnerDashboard | HTTPS DELETE | `filePath` | `void` | 刪除舊圖片，避免孤兒檔案 |
| IF-12 | Google 登入 | Supabase Auth | AuthProvider | OAuth 2.0 Authorization Code + PKCE | `provider=google`、`redirectTo` | Session（access token、user） | 顧客與店家登入 |
| IF-13 | `is_owner` | Supabase PostgreSQL | AuthProvider / OwnerApp | RPC | 無 | `boolean` | 判斷目前登入者是否為店家 |
| IF-14 | `claim_order` | Supabase PostgreSQL | ReviewBoard | RPC | `p_id`、`p_receipt` | `void` | 將已完成的訪客訂單認領到目前 Google 帳號 |
| IF-15 | `my_review_orders` | Supabase PostgreSQL | ReviewBoard | RPC | 無 | 訂單陣列（含 `review_id`） | 列出目前顧客可評論的已完成訂單 |
| IF-16 | `list_reviews` | Supabase PostgreSQL | ReviewBoard | RPC | 無 | 評論陣列（含店家回覆） | 公開評論列表 |
| IF-17 | `save_review` | Supabase PostgreSQL | ReviewForm | RPC | `p_order_id`、`p_rating`、`p_body`、`p_name` | `void` | 新增或更新自己訂單的評論 |
| IF-18 | `delete_review` | Supabase PostgreSQL | ReviewBoard | RPC | `p_id` | `void` | 刪除自己的評論 |
| IF-19 | `reply_review` | Supabase PostgreSQL | ReviewBoard（owner） | RPC | `p_id`、`p_body` | `void` | 店家新增或更新對評論的回覆 |
| IF-20 | `signOut` | Supabase Auth | AuthControls | SDK（HTTPS） | `scope='local'` | `void` | 登出目前瀏覽器 session |
| IF-21 | 本機儲存介面 | 瀏覽器 Web Storage | 資料服務模組 | `localStorage` API | key／value | JSON | 購物車、訂單收據、待送出結帳、本機模式訂單 |
| IF-22 | `AuthContext` | AuthProvider | 所有頁面 | React Context + `useAuth()` | 無 | `user`、`isOwner`、`loading`、`error`、`signIn`、`signOut` | 前端身分狀態的共用介面 |
| IF-23 | QR 短網址路由 | React Router | 顧客瀏覽器 | 瀏覽器導覽 | `/t/:tableId`、`/takeout` | 重導向至 `/customer` | 桌邊碼鎖定桌號、外帶碼進入外帶流程 |
| IF-24 | `guest_orders` | Supabase PostgreSQL | Menu（經 `orderService.customerOrders`） | RPC | `p_ids uuid[]`、`p_receipts text[]`（等長，最多 100 組） | 訂單 JSON 陣列 | 批次查詢多筆收據訂單，順序與傳入 `p_ids` 一致；舊的 `guest_order` 介面（IF-02）仍保留 |
| IF-25 | `cancel_guest_order` | Supabase PostgreSQL | Menu（訂單狀態） | RPC | `p_id`、`p_receipt` | 訂單 JSON | 顧客以收據取消自己的 `pending` 訂單，狀態改為 `cancelled` |
| IF-26 | `update_guest_order` | Supabase PostgreSQL | Menu（訂單修改，RPC 已備） | RPC | `p_id`、`p_receipt`、`p_items`、`p_note`（預設 null） | 訂單 JSON | 顧客修改 `pending` 訂單品項／備註；重驗品項並重算總額，非 pending 拒絕 |
| IF-27 | `my_orders` | Supabase PostgreSQL | CustomerOrderProvider／ReviewBoard | RPC | 無 | 訂單 JSON 陣列 | 登入顧客查 `customer_id = auth.uid()` 的訂單，最多 100 筆，需 Google 身分且非店家 |
| IF-28 | `set_payment_status` | Supabase PostgreSQL | OwnerApp（付款標記） | RPC | `p_id`、`p_status`（`UNPAID`／`PAID`） | `void` | 店家標記付款狀態；後端再次檢查 `is_owner()` |
| IF-29 | `toggle_like` | Supabase PostgreSQL | Menu／ReviewBoard（經 `utils/likes.js`） | RPC | `p_target_key`、`p_client_id` | `{ liked, count }` | 按讚／取消按讚，目標 key 形式為 `menu:{id}`／`review:{id}`；未設定 Supabase 時用本機備援 |
| IF-30 | `like_counts` | Supabase PostgreSQL | `useLikes` | RPC | `p_target_keys text[]` | `{ [target_key]: count }` | 批次取得指定 key 的讚數；未設定 Supabase 時退回本機 0/1 |

### 2.2 核心介面規格：送出訂單 `submit_guest_order`

**請求範例**

```json
{
  "p_id": "e6c2f0b2-5e1a-4a83-9d0e-2f7b1c9a8d31",
  "p_receipt": "8f14e45fceea167a5a36dedd4bea2543a1b2c3d4e5f60718293a4b5c6d7e8f90",
  "p_seat": "A-01",
  "p_pickup": "08:45",
  "p_items": [
    { "id": 101, "name": "原味蛋餅", "price": 25, "qty": 2, "subtotal": 50, "note": "不要蔥" },
    { "id": 701, "name": "大杯冰奶茶", "price": 30, "qty": 1, "subtotal": 30, "note": null }
  ],
  "p_type": "dine-in",
  "p_name": null,
  "p_mode": "asap",
  "p_ref": null,
  "p_parent_id": null,
  "p_note": "請放門口"
}
```

**回應範例**

```json
{
  "orderId": "e6c2f0b2-5e1a-4a83-9d0e-2f7b1c9a8d31",
  "seat": "A-01",
  "tableId": "A-01",
  "mode": "DINE_IN",
  "parentOrderId": null,
  "items": [
    { "id": 101, "name": "原味蛋餅", "price": 25, "qty": 2, "subtotal": 50, "note": "不要蔥" },
    { "id": 701, "name": "大杯冰奶茶", "price": 30, "qty": 1, "subtotal": 30, "note": null }
  ],
  "totalPrice": 80,
  "orderType": "dine-in",
  "pickupType": "asap",
  "pickupRef": null,
  "pickupTime": "08:45",
  "pickupNo": null,
  "refundStatus": "NOT_REQUIRED",
  "paymentStatus": "UNPAID",
  "status": "pending",
  "orderNote": "請放門口",
  "createdDate": "2026-11-18",
  "createdAt": "08:30"
}
```

**欄位與驗證規則**

| 欄位 | 型別 | 規則 | 違反時的行為 |
| --- | --- | --- | --- |
| `p_id` | uuid | 不可為空；由前端產生 | `訂單資料無效` |
| `p_receipt` | text | 必須是 64 位小寫十六進位（32 bytes 隨機值的 SHA-256） | `訂單資料無效` |
| `p_seat` | text | 去除空白後長度 1–30；外帶固定為「外帶」 | `訂單資料無效` |
| `p_pickup` | text | `HH:MM`，00:00–23:59 | `訂單資料無效` |
| `p_items` | jsonb | 陣列，長度 1–100 | `請選擇餐點` |
| `p_items[].name` | text | 去除空白後長度 1–100 | `餐點資料無效` |
| `p_items[].qty` | number | 整數 1–99 | `餐點資料無效` |
| `p_items[].price` | number | 0–10000 | `餐點資料無效` |
| `p_type` | text | `dine-in` 或 `takeout` | `訂單資料無效` |
| `p_mode` | text | `asap` 或 `scheduled` | `訂單資料無效` |
| `p_ref` | text | 可為 null；長度不超過 20 | `訂單資料無效` |
| `p_parent_id` | uuid | 外帶子單可指向一筆內用主單 | `找不到對應的內用主單` |
| `p_items[].note` | text | 可為 null；去除空白後長度不超過 50 | `餐點資料無效` |
| `p_note` | text | 可為 null；去除空白後長度不超過 100，整筆訂單備註 | `訂單資料無效` |
| 時段名額 | — | 預約時段剩餘名額必須大於 0；已取消訂單不計入 | `該時段已滿，請改選` |

**幂等與重試**

- 前端在送出前先產生 `p_id` 與 `p_receipt`，並把收據寫入 `localStorage`。
- 後端以 `(id, receipt_hash)` 查詢；若已存在同一筆訂單，直接回傳既有訂單，不會重複建立或重複佔用時段名額。
- 若前端因網路中斷不確定是否成功，重試時會帶同一組 `p_id`／`p_receipt`，因此最多只會建立一筆訂單。
- 若後端回傳明確的資料驗證錯誤（SQLSTATE `P0001`、`23514`、`23502`、`22003`、`22P02`），前端會清除待送出狀態，允許顧客修正後重新送出。

### 2.3 核心介面規格：更新訂單狀態 `set_order_status`

| 項目 | 內容 |
| --- | --- |
| 介面提供者 | `public.set_order_status(p_id uuid, p_status text)` → `private.set_order_status` |
| 介面使用者 | OwnerDashboard 的訂單卡片按鈕 |
| 連結方式 | HTTPS POST `/rest/v1/rpc/set_order_status` |
| 權限 | 僅限 `private.is_owner()` 為真 |
| 允許轉換 | `pending → accepted`、`pending → rejected`、`accepted → making`、`accepted → completed`、`making → completed`（另顧客可由 `cancel_guest_order` 將 `pending → cancelled`） |
| 成功回應 | `void`；前端重新讀取 `owner_orders` |
| 失敗回應 | `需要店家權限`、`訂單狀態已變更，請重新整理` |

**顧客取消與修改（MEN-13）**

- `public.cancel_guest_order(p_id, p_receipt)` 以訂單 ID＋收據雜湊定位，只接受 `pending` 訂單且必須是該收據本人；成功後將狀態改為 `cancelled`，不計入時段名額，與店家婉拒的 `rejected` 分開。
- `public.update_guest_order(p_id, p_receipt, p_items, p_note)` 同樣只允許 `pending`，後端重新驗證每筆品項（含單品 note ≤50）並重算總額與整筆備註（≤100）；店家一接單進入 `accepted`／`making` 後即鎖定，顧客不能再取消或修改。
- 目前前端的「修改」流程是 `orderService.cancelGuestOrder` 取消原單，再以 `orderHistory.buildRestoreCart` 把品項與備註載回購物車、由顧客調整後重新送出；`update_guest_order` RPC 已於 migration 提供，尚未接到此 UI 流程。

**外帶取餐序號**

- 當 `p_status = 'accepted'` 且訂單為外帶時，後端會計算「當日已有取餐序號的外帶訂單數 + 1」，以三位數補零（例如 `007`）寫入 `pickup_no`。
- 內用訂單不產生取餐序號。
- 序號在接單時才產生，避免顧客送出後佔用號碼。

### 2.4 核心介面規格：取餐排程 `pickup_schedule`

**回應範例**

```json
{
  "estimatedReadyAt": "08:45",
  "queueCount": 3,
  "takeoutCount": 1,
  "dineInCount": 2,
  "estimatedMinutes": 15,
  "slots": [
    { "time": "09:00", "remaining": 6 },
    { "time": "09:10", "remaining": 4 },
    { "time": "09:20", "remaining": 6 }
  ]
}
```

**計算規則**

- 預估完成時間：`now + 15 分鐘 + 5 分鐘 × 進行中訂單數`，再無條件進位到 5 分鐘刻度。
- 第一個可預約時段：`now + 30 分鐘`，無條件進位到 10 分鐘刻度。
- 每個時段容量為 6 單；只統計 `pickup_type = 'scheduled'` 且狀態不是 `rejected` 的訂單。
- 時段清單最多列出 24 個，且不跨日。
- 時區固定使用 `Asia/Taipei`。
- 顧客送出預約單時，後端會重新檢查名額，不信任前端畫面顯示的剩餘數量。

### 2.5 身分驗證與權限介面

| 介面 | 提供者 | 使用者 | 說明 |
| --- | --- | --- | --- |
| `signInWithOAuth({ provider: 'google' })` | Supabase Auth | AuthProvider | 使用 PKCE 流程；登入後導回目前頁面 |
| `getSession()` / `onAuthStateChange()` | Supabase Auth | AuthProvider | 初始化 session 並監聽登入狀態 |
| `is_owner()` | PostgreSQL | AuthProvider、OwnerApp | 查詢 `private.owners` 是否包含目前 `auth.uid()` |
| `require_customer()` | PostgreSQL | `claim_order`、`my_review_orders`、`save_review`、`delete_review` | 檢查已登入、不是店家、且具有 Google identity |
| `public` RPC wrapper | PostgreSQL | 前端 | 以 `SECURITY INVOKER` 呼叫 `private` 的 `SECURITY DEFINER` 函式 |

**權限設計重點**

- `private` schema 對 `anon`、`authenticated` 只授予 usage，不授予資料表權限。
- `private.orders`、`private.reviews`、`private.replies`、`private.owners` 都啟用 RLS，且撤銷所有直接權限。
- 前端只能執行被明確 `GRANT EXECUTE` 的 RPC。
- 店家權限不是前端開關，而是後端每次呼叫都重新檢查。

### 2.6 前端內部介面

前端以 ES Module 提供領域服務，頁面不直接拼 SQL 或直接操作資料表。

| 模組 | 函式 | 輸入 | 輸出 | 說明 |
| --- | --- | --- | --- | --- |
| `orderService` | `placeOrder(order)` | 完整訂單物件 | 訂單 JSON | 有 Supabase 時走 RPC，否則寫入本機 |
| `orderService` | `customerOrders(seat, pickupRef)` | 桌號、外帶識別 | 訂單陣列 | 以 `guest_orders` 批次查詢（每批 100 組收據），舊 `guest_order` 仍保留；終態訂單快取不再輪詢 |
| `orderService` | `ownerOrders()` | 無 | 訂單陣列 | 店家訂單列表 |
| `orderService` | `setOrderStatus(id, status)` | 訂單 ID、狀態 | `void` | 更新狀態 |
| `orderService` | `getQueueAhead({ excludeIds })` | 要排除的訂單 ID | 佇列統計 | 內用＋外帶 |
| `orderService` | `claimReceiptOrders()` | 無 | 錯誤訊息陣列 | 完成訂單認領 |
| `pickupService` | `fetchPickupSchedule()` | 無 | 排程 JSON | 取餐時段 |
| `pickupService` | `isSlotSelectable(slot)` | 時段物件 | boolean | 剩餘名額大於 0 |
| `menuService` | `getRemoteMenu()` | 無 | 菜單陣列 | 讀取遠端菜單 |
| `menuService` | `saveRemoteMenu(items)` | 菜單陣列 | `void` | 儲存整份菜單 |
| `menuService` | `uploadMenuImage(base64, itemId)` | Base64、餐點 ID | `image`、`imagePath` | 上傳圖片 |
| `guestCheckout` | `submitGuestOrder({ order, storage, call, randomId, randomToken })` | 訂單與相依物件 | 訂單 JSON、`recoveredPrevious` | 兩階段送出與幂等 |
| `reviews` | `getReviewComposerState({ user, isOwner, authError, orders })` | 身分與訂單 | 可評論狀態 | 決定顯示的提示與預設訂單 |
| `auth` | `useAuth()` | 無 | AuthContext | 取得登入者與店家旗標 |
| `orderService` | `cancelGuestOrder(orderId)` | 訂單 ID | 訂單 JSON | 以收據取消 `pending` 單；本機模式直接改 `localStorage` |
| `orderService` | `myOrders()` | 無 | 訂單陣列 | `my_orders` RPC；查登入顧客跨裝置訂單（最多 100 筆） |
| `orderService` | `setPaymentStatus(orderId, status)` | 訂單 ID、`PAID`／`UNPAID` | `void` | `set_payment_status` RPC；供 OwnerApp 標記付款狀態 |
| `CustomerOrderProvider` / `useCustomerOrders` | `refresh()`、`toggleNotify()`、`requestNotification()`、`setPickupRefOverride()` | 無／通知意圖 | `{ orders, notifyEnabled, notificationPermission, ... }` | 合併收據與帳號訂單、5 秒輪詢、狀態變更通知、外帶識別覆寫 |
| `orderNotify` | `notifyOrderUpdate(order)`、`decideNotifyToggle()`、`playNotifySound()`、`unlockNotifyAudio()`、`readNotifyPref()` | 訂單、通知權限 | 通知結果／開關 | Web Notification＋Web Audio 提示音，`NOTIFY_KEY` 控制開關 |
| `pickupCountdown` | `getCountdownText(order, now)`、`getCountdownTarget(order)`、`isPreparingStatus()`、`isTerminalStatus()` | 訂單、目前時間 | 倒數文字 | HH:MM 取餐倒數，支援跨午夜，終態停止 |
| `likes` | `fetchLikeCounts(keys)`、`toggleLike(key)`、`getLikeClientId()` | `menu:{id}`／`review:{id}` key | `{ liked, count }`／計數表 | `like_counts`／`toggle_like` RPC，未設定 Supabase 時以 `localStorage` 備援 |
| `useLikes` | `useLikes(keys)` | 一組目標 key | `{ likes, counts, toggle }` | 批次取得讚數、樂觀切換並同步遠端 |
| `favorites` | `readFavorites()`、`saveFavorites(ids)`、`toggleFavorite(id, list)`、`filterFavoriteItems(items, ids)` | 餐點 ID、`localStorage` | 我的最愛 ID 陣列／篩選結果 | `FAVORITES_KEY = 'favorite_menu_ids'` |
| `orderHistory` | `readRecentOrders()`、`addRecentOrders(orders)`、`buildReorderCart(order, items)`、`buildRestoreCart(order, items)`、`saveReorderCart()`、`restoreCartTarget()` | 訂單、菜單 | 最近 5 筆／可還原購物車 | 首頁「再點一次」與修改訂單載回購物車；略過下架／售完品項 |
| `menuOptions` | `parseFlavorOptions(item)`、`cartItemKey(id, flavor)`、`parseCartItemKey(key)`、`itemDisplayName(name, flavor)`、`flavorFromOrderItemName()` | 餐點名稱／購物車 key | 口味選項、`id::flavor` key | 多口味分開計入購物車並能由歷史訂單還原 |
| `menuData` | `MENU_COMBOS`、`mergeCombos(items)`、`isItemAvailable()`、`isItemSoldOut()`、`isComboAvailable(combo, items)` | 店家菜單 | 合併後菜單／可售性 | 套餐（`originalPrice`／`includes`／`tags`）與 `tags`／`isAvailable` 今日售完判斷 |
| `pickupService` / `pickupSlots` | `findNextAvailableSlot(slots)`、`estimateWaitMinutes(count)`、`SLOT_MINUTES`、`SLOT_CAPACITY` | 排程時段、佇列數 | 最近空位時段／預估分鐘 | 排隊過長時推薦替代預約時段 |
| `reviewSummary` | `averageRating(reviews)`、`latestReviews(reviews, limit)` | 評論陣列 | 平均星等／最近評論 | 菜單頁與評論頁的摘要統計 |
| `ReviewBoard` | `filter`、`sort`、`review:${id}` 按讚 key | 評論列表 | 篩選排序後列表 | 全部／5 星／1–3 星／有回覆；最新／評分高到低／低到高 |

### 2.7 外部介面

| 外部服務 | 介面 | 狀態 | 說明 |
| --- | --- | --- | --- |
| Google Identity | OAuth 2.0 Authorization Code + PKCE | 已使用 | 顧客評論與店家後台登入 |
| Supabase Storage CDN | 公開圖片 URL | 已使用 | 菜單圖片讀取 |
| 金流服務（LINE Pay／街口） | HTTPS API + Webhook | 未實作 | 選配；需新增付款狀態與退款狀態 |
| 通知服務（LINE Notify／簡訊） | HTTPS API | 未實作 | 餐點完成通知；目前由顧客輪詢狀態取代 |
| 廚房印表機 | 網路列印 | 未實作 | 未來可於接單後列印製作單 |

---

## <span id="sdd3">3. 流程設計 (Process Design)</span>

### 3.1 顧客點餐流程

```mermaid
flowchart TD
    A([掃描桌邊碼 /t/桌號 或外帶碼 /takeout]) --> B[Home 顯示桌號或外帶模式]
    B --> C[進入 Menu：瀏覽、搜尋、分類]
    C --> D[調整數量；購物車寫入 localStorage]
    D --> E[開啟 CartModal]
    E --> F{內用或外帶}
    F -->|內用| G[沿用 QR Code 桌號，不可更改]
    F -->|外帶| H[填寫取餐識別]
    H --> I{取餐時間}
    G --> I
    I -->|盡快| J[讀取 pickup_schedule 的預估時間]
    I -->|預約| K[選擇 10 分鐘時段]
    J --> L{進行中訂單數大於等於 10}
    K --> L
    L -->|是| M[顯示排隊過長警示]
    M -->|仍要送出| N
    M -->|返回| E
    L -->|否| N[送出前重新讀取排程與名額]
    N --> O[orderService.placeOrder]
    O --> P[guestCheckout 產生訂單 ID 與收據並暫存]
    P --> Q[RPC submit_guest_order]
    Q --> R{結果}
    R -->|成功| S[清空購物車，顯示訂單成功與狀態]
    R -->|明確驗證錯誤| T[保留購物車並顯示錯誤]
    T --> E
    R -->|網路中斷| U[保留同一收據，重試可查回原訂單]
    U --> Q
    S --> V[每 5 秒輪詢 guest_order]
    V --> W{訂單狀態}
    W -->|pending| V
    W -->|accepted| V
    W -->|completed 或 rejected| X([顯示最終狀態])
```

**流程說明**

1. 顧客掃描 QR Code 後，`TableRedirect` 會把 `/t/A-01` 轉成 `/customer?mode=dine-in&seat=A-01&tableId=A-01`；外帶碼則轉成 `/customer?mode=takeout`。
2. 顧客選擇內用或外帶。若由 QR Code 進入，系統會鎖定模式與桌號，不顯示切換選項。
3. 菜單頁每 5 秒同步遠端菜單；若 Supabase 無法連線，顧客端會退回 `localStorage` 的備用菜單，避免完全無法點餐。
4. 購物車以「取餐方式＋桌號」為 key 存在 `localStorage`，閒置 2 小時會自動清除；重新整理頁面不會遺失。
5. 開啟購物車時會重新讀取排程，並每 15 秒更新排隊資訊。
6. 若進行中訂單達到 10 筆，系統會先顯示警示，讓顧客決定是否仍要送出；這是 UX 提醒，不是硬性阻擋。
7. 送出前會再次向後端確認時段名額；若名額已被搶走，會顯示「該時段已滿，請改選」並重新載入時段。
8. 送出成功後才清空購物車；送出失敗會保留購物車，避免顧客重新選餐。
9. 訂單狀態彈窗每 5 秒輪詢一次，符合 SRD 的 NF-06（5 秒內同步）。

### 3.2 店家接單與出餐流程

```mermaid
flowchart TD
    A([開啟 /admin/dashboard]) --> B{是否設定 Supabase}
    B -->|否| C[本機模式：讀取 localStorage 訂單]
    B -->|是| D{已登入且 is_owner}
    D -->|否| E[顯示權限說明與 Google 登入]
    E --> D
    D -->|是| F[載入 owner_orders 與菜單]
    F --> G[每 5 秒輪詢訂單]
    G --> H{訂單狀態}
    H -->|pending| I{店家動作}
    I -->|接受| J[RPC set_order_status accepted]
    I -->|婉拒| K[RPC set_order_status rejected]
    J --> L{是否外帶}
    L -->|是| M[後端產生當日取餐序號]
    L -->|否| N[維持內用訂單]
    M --> O[顧客端看到已接單／製作中]
    N --> O
    O --> P[店家按完成]
    P --> Q[RPC set_order_status completed]
    Q --> R[今日營收與完成筆數更新]
    R --> G
    K --> G
    F --> S[餐點管理：新增、編輯、上下架、圖片]
    F --> T[顧客評論：店家回覆]
    F --> U[QR Code：複製桌邊碼與外帶碼]
```

**流程說明**

- 店家必須是 `private.owners` 名單中的 Google 帳號；一般顧客帳號即使登入也無法進入後台。
- 訂單列表每 5 秒自動更新，也可按「重新讀取」手動更新。
- 「接受」與「婉拒」只會出現在 `pending` 訂單；「完成訂單」只會出現在 `accepted` 訂單。
- 為避免重複點擊造成狀態錯亂，更新期間按鈕會停用；後端也會檢查狀態機，若已被其他人更新則回傳錯誤。
- 菜單管理採「整份菜單讀取、整份儲存」；新增或修改後會同步更新顧客端（顧客端每 5 秒輪詢）。
- 圖片上傳前會先在瀏覽器壓縮（最長邊 600 px、JPEG 品質 0.7、原始檔上限 5 MB），再上傳到 Storage。

### 3.3 訂單狀態轉換

```mermaid
stateDiagram-v2
    [*] --> pending: 顧客送出訂單
    pending --> accepted: 店家接受
    pending --> rejected: 店家婉拒
    pending --> cancelled: 顧客取消
    accepted --> making: 開始製作
    accepted --> completed: 餐點完成
    making --> completed: 餐點完成
    completed --> [*]
    rejected --> [*]
    cancelled --> [*]
    note right of accepted : 前端顯示為「製作中」
```

| 狀態 | 前端顯示 | 可執行動作 | 說明 |
| --- | --- | --- | --- |
| `pending` | 等待接單 | 店家接受／婉拒；顧客取消／修改 | 訂單已建立，尚未進入製作 |
| `accepted` | 已接單／製作中 | 店家開始製作／完成；顧客查看 | 外帶單此時取得取餐序號 |
| `making` | 製作中 | 店家完成；顧客查看 | 可選的製作中狀態 |
| `completed` | 已完成 | 顧客評論、店家查看 | 可認領與評論 |
| `rejected` | 已婉拒 | 店家查看 | 不計入時段名額；保留紀錄 |
| `cancelled` | 已取消 | 店家查看 | 顧客在 pending 時取消；不計入時段名額 |

> 補充：`private.orders.status` 的 check constraint 已包含 `pending`、`accepted`、`making`、`completed`、`rejected`、`cancelled` 六種狀態，與 `private.set_order_status` 的允許轉換一致；`cancelled` 由 `cancel_guest_order` 寫入，與店家婉拒的 `rejected` 分開。

### 3.4 外帶時段與佇列計算

**佇列**

- 進行中訂單 = `status in ('pending', 'accepted', 'making')`。
- 內用與外帶共用同一條佇列，因此 `queue_ahead` 會回傳總數、外帶數、內用數與預估分鐘。
- 預估分鐘 = 進行中訂單數 × 5 分鐘。

**預約時段**

- 每 10 分鐘一檔，每檔最多 6 單。
- 第一個時段 = 現在 + 30 分鐘，對齊 10 分鐘刻度。
- 只列出當天時段，最多 24 檔。
- 送出預約單時，後端重新計算該時段已使用名額；若已滿則拒絕。
- 選擇「盡快」時，`pickup_time` 由後端依 `pickup_estimate()` 計算，前端傳入的值會被覆寫。

**內用主單與外帶子單**

- 顧客在內用菜單中可另外開啟「外帶子單」，兩份購物車分開儲存。
- 結帳時可選擇一起送出或分開送出。
- 一起送出時，先建立內用主單，再建立外帶子單，並以 `parent_order_id` 指向主單。
- 分開送出時，若之後才送外帶子單，仍可回溯到最近一次內用主單。
- 店家端會以「外帶子單 · 主單 #…」標示關聯，避免重複出餐。

### 3.5 評論流程

```mermaid
sequenceDiagram
    participant C as 顧客瀏覽器
    participant A as Supabase Auth
    participant R as ReviewBoard
    participant DB as PostgreSQL RPC

    C->>A: Google 登入（OAuth 2.0 + PKCE）
    A-->>C: Session / JWT
    R->>DB: claim_order(orderId, receipt)
    DB->>DB: 檢查 completed、receipt_hash、customer_id
    R->>DB: my_review_orders()
    DB-->>R: 可評論的已完成訂單
    R->>DB: save_review(orderId, rating, body, name)
    DB->>DB: 驗證訂單屬於本人且已完成；upsert（order_id unique）
    R->>DB: list_reviews()
    DB-->>R: 評論列表 + 店家回覆
    R->>DB: reply_review(reviewId, body)（店家）
    DB->>DB: 驗證 is_owner；upsert（review_id primary key）
```

**規則**

- 只有 `completed` 的訂單可以認領與評論。
- 認領時必須同時提供訂單 ID 與點餐時的收據；收據會在資料庫以 SHA-256 雜湊比對。
- 一筆訂單只能有一則評論（`order_id` unique）；顧客可修改或刪除自己的評論。
- 店家只能回覆，不能修改顧客的星等或內容。
- 評論列表公開可讀，不需要登入；撰寫評論才需要 Google 登入。

### 3.6 例外與重試流程

| 情境 | 系統行為 | 顧客看到的結果 |
| --- | --- | --- |
| 網路中斷，但伺服器可能已建立訂單 | 保留 `pending` 收據，重試帶同一組 `p_id`／`p_receipt` | 成功後顯示原訂單，不會重複下單 |
| 後端明確驗證失敗 | 清除 `pending` 狀態 | 顯示錯誤，購物車保留，可修正後重送 |
| 預約時段在送出瞬間額滿 | 後端拒絕；前端重新讀取排程 | 「該時段已滿，請改選」 |
| Supabase 未設定 | 顧客端使用本機菜單與 `localStorage` 訂單；店家端讀取本機訂單 | 可離線展示，但不跨裝置同步 |
| 菜單遠端讀取失敗 | 顧客端退回本機備用菜單，並顯示提示 | 仍可點餐，但可能不是最新菜單 |
| 店家同時操作同一筆訂單 | 後端狀態機檢查失敗 | 「訂單狀態已變更，請重新整理」 |
| 顧客清除瀏覽器資料 | 收據遺失，無法查詢或認領舊訂單 | 需聯絡店家協助 |

### 3.7 顧客端延伸功能（SRD 0.4）

**菜單與客製（MEN-08／MEN-10／MEN-11／MEN-12／MAN-04）**

- 購物車可為每個品項填寫單品備註（≤50 字，存於 `items[].note`），整筆訂單另有 `p_note`（≤100 字）；兩者都隨 `submit_guest_order` 送出，並由 `order_json` 回傳為 `note`／`orderNote`，顧客端與店家端皆可見。
- 品項以 `tags` 顯示徽章、`isAvailable === false` 表示今日售完：售完品項灰階、禁用加購；店家可切換今日售完／恢復供應。多口味品項（如吐司抹醬）由 `menuOptions.cartItemKey` 以 `id::flavor` 形成不同購物車 key，分開計量與計價。
- 我的最愛以 `favorite_menu_ids` 存於 `localStorage`，`favorites.filterFavoriteItems` 提供「我的最愛」分類頁。套餐由 `menuData.MENU_COMBOS` 定義（`price`、`originalPrice`、`includes`、`tags`），經 `mergeCombos` 合併到顧客端菜單；`isComboAvailable` 會檢查內含品項是否售完，任一售完則整份套餐不可點。

**結帳警示與通知（MEN-14／STA-03）**

- 結帳時若進行中訂單過多仍先顯示排隊警示，並以 `pickupSlots.findNextAvailableSlot` 找出最近有空位的時段推薦給顧客，可一鍵切換為預約時段（原本「返回購物車」與「仍要送出」選項保留）。
- `CustomerOrderProvider` 每 5 秒輪詢並比對前後狀態；狀態變化時 `orderNotify` 播放提示音，並依瀏覽器通知權限決定是否顯示 Web Notification。首次使用須在使用者手勢中解鎖音訊與要求授權，`breakfast_notify_enabled` 可隨時關閉；背景分頁暫停輪詢。

**歷史、倒數與付款（MEN-09／MEN-12／STA-04／STA-05／STA-06）**

- 已完成訂單會彙入 `breakfast_recent_orders_v1`（最多 5 筆）；首頁「再點一次」以 `orderHistory.buildReorderCart` 還原因口味 key 與單品備註，下架或售完品項略過並提示。
- 訂單狀態以 `pickupCountdown` 顯示 HH:MM 取餐倒數，可跨午夜，即將到時顯示提醒；`completed`／`rejected`／`cancelled` 等終態即停止。
- 付款狀態預設 `UNPAID`，由後端 `set_payment_status` 讓店家標記 `PAID`／`UNPAID`，顧客端以 `isPaidOrder` 顯示；多筆進行中訂單由顧客端頁籤切換，共用 `CustomerOrderProvider` 的輪詢結果。佇列與預估仍以內用＋外帶進行中訂單計算（STA-06）。

**取消與修改（MEN-13）**

- 顧客只能取消 `pending` 訂單：前端 `orderService.cancelGuestOrder` 呼叫 `cancel_guest_order` 以收據驗證，寫入 `cancelled`；修改則先取消、再由 `buildRestoreCart` 把品項與備註放回購物車，顧客調整後重新送出，店家接單後即鎖定（詳見 2.3）。

**評論延伸（REV-03／REV-04）**

- 評論列表可依全部／5 星／1–3 星／有店家回覆篩選，並按最新、評分高到低、低到高排序，無結果顯示空狀態；`reviewSummary` 計算平均星等與最近評論摘要。
- 顧客可對 `review:{id}` 與 `menu:{id}` 按讚／取消，遠端走 `like_counts`／`toggle_like`，未設定 Supabase 時以 `breakfast_likes_v1` 與 `breakfast_like_client_id` 本機備援。

---

## <span id="sdd4">4. 使用者畫面設計 (User Interface Design)</span>

### 4.1 設計原則

- **Mobile First（顧客端）**：顧客端以 420 px 寬的手機卡片為主要版面，置中顯示；桌機瀏覽時呈現手機預覽框，手機瀏覽時滿版。
- **Desktop First（店家端）**：店家端採寬螢幕滿版，訂單卡片以網格排列，適合櫃台電腦或平板。
- **一致色彩**：主色為早餐店暖橘 `#ea580c`，搭配深藍灰文字 `#0f172a`、淺灰背景 `#f8fafc`；內用使用藍色系、外帶使用橘色系作為狀態區隔。
- **低認知負擔**：顧客端每次只顯示一個主要動作（選餐 → 購物車 → 送出），店家端以狀態按鈕引導下一步。
- **即時回饋**：載入中、送出中、錯誤、成功都有明確文字；錯誤使用 `role="alert"`，狀態使用 `role="status"`。
- **可辨識的狀態**：等待接單、已接單／製作中、已完成、已婉拒都有不同顏色與文字，不只靠顏色區分。

### 4.2 畫面清單

| 編號 | 畫面 | 路由 | 使用者 | 主要內容 |
| --- | --- | --- | --- | --- |
| UI-01 | 顧客首頁 | `/customer` | 顧客 | 店名、登入入口、內用桌號或外帶模式、開始點餐、查看評價 |
| UI-02 | 菜單與點餐 | `/customer/menu` | 顧客 | 分類導覽、搜尋、餐點卡片、數量加減、購物車浮動列；`tags` 徽章、今日售完灰階禁用、我的最愛分類、口味選項、套餐顯示（`originalPrice`／`includes`）與可售性、餐點按讚與平均星等摘要 |
| UI-03 | 購物車彈窗 | 以 Modal 呈現 | 顧客 | 品項明細、數量調整、刪除、取餐識別、盡快／預約時段、總金額、送出；單品備註、整筆備註、多口味品項、排隊過長警示與替代時段推薦 |
| UI-04 | 訂單狀態彈窗 | 以 Modal 呈現 | 顧客 | 訂單編號、下單時間、狀態、取餐時間、品項、總金額、重新整理；多筆進行中訂單頁籤、付款狀態、取餐倒數、通知／提示音開關、pending 取消／修改 |
| UI-05 | 評論頁 | `/customer/reviews` | 顧客 | 平均星等、星等分布、評論列表、撰寫／編輯／刪除、店家回覆；依星等／有回覆篩選、排序、空狀態、評論按讚與讚數 |
| UI-06 | 後台登入 | `/admin` | 店家 | 帳號密碼表單（原型）、Google 登入入口（正式版由 OwnerApp 閘門處理） |
| UI-07 | 即時訂單看板 | `/admin/dashboard` | 店家 | 今日營收、完成筆數、內用／外帶篩選、訂單卡片、接受／婉拒／完成 |
| UI-08 | 餐點管理 | `/admin/dashboard` 分頁 | 店家 | 新增／編輯表單、分類、價格、描述、圖片上傳與預覽、上下架 |
| UI-09 | 顧客評論管理 | `/admin/dashboard` 分頁 | 店家 | 評論列表、星等、回覆表單 |
| UI-10 | QR Code 連結 | `/admin/dashboard` 分頁 | 店家 | 外帶碼、各桌桌邊碼、複製連結、列印 |
| UI-11 | 排隊過長警示 | 以 Modal 呈現 | 顧客 | 目前訂單數、預估等待、仍要送出／返回 |

### 4.3 主要畫面示意

以下畫面引用 SRD 的介面分析圖，作為本設計的 wireframe 基準。

**顧客首頁（UI-01）**

![首頁1](https://hackmd.io/_uploads/ryOjIv5Czx.png)
![首頁1](https://hackmd.io/_uploads/BJqT8P50Me.png)

- 上方顯示店名與登入入口；中央顯示 QR Code 帶入的桌號（內用）或外帶圖示；下方為主要行動按鈕與評價入口。

**菜單瀏覽與點餐（UI-02）**

![菜單](https://hackmd.io/_uploads/BkfMwDqAGe.png)

- 上方分類導覽列可快速跳轉；餐點以卡片呈現名稱、描述、價格、圖片與數量加減；底部固定顯示已選數量、總金額與購物車入口。

**購物車彈窗（UI-03）**

![購物車1](https://hackmd.io/_uploads/SkA4Pvc0zg.png)
![購物車2](https://hackmd.io/_uploads/BJ4UPvqRMg.png)

- 以彈窗列出品項與數量調整；外帶需填寫取餐識別；可選「盡快取餐」或「預約時段」；底部顯示桌號、總金額與送出按鈕。

**訂單狀態（UI-04）**

![訂單](https://hackmd.io/_uploads/SyhqDDcCGl.png)

- 顯示訂單編號、下單時間、狀態標籤、預定取餐時間、品項與總計；每 5 秒自動更新。

**後台登入（UI-06）**

![後台登入](https://hackmd.io/_uploads/S1GYp-nsfg.png)

- 卡片式表單，提供店家帳號與密碼欄位；正式版以 Google 帳號與 `private.owners` 名單驗證。

**即時訂單與營業看板（UI-07）**

![後台](https://hackmd.io/_uploads/BkhaPD9AMe.png)

- 上方為今日總營收與完成訂單筆數；下方以分頁切換訂單管理、餐點管理、顧客評論與 QR Code。

**菜單管理（UI-08）**

![菜單管理](https://hackmd.io/_uploads/BJipZG2sfe.png)

- 左側為餐點表單（名稱、分類、價格、描述、圖片）；右側為現有餐點列表與上下架按鈕。

> **待補 wireframe**：UI-05 評論頁（評論列表／撰寫／店家回覆）、UI-09 評論管理（店家回覆列表）、UI-10 QR Code（桌邊碼／外帶碼列表與複製列印）、UI-11 排隊過長警示（警示、預估等待、替代時段推薦與返回）為 SRD 0.3／0.4 新增或改寫的畫面，目前尚無線框圖，詳細內容見 4.2 畫面清單。

### 4.4 互動與回饋設計

| 互動 | 設計 |
| --- | --- |
| 數量調整 | 每個餐點卡片提供 `+`／`-`；數量為 0 時不顯示於購物車；上限 99 |
| 購物車保存 | 以 `breakfast_cart_v1:{mode}:{seat}` 儲存；閒置 2 小時自動清除 |
| 內用主單／外帶子單 | 菜單頁提供「外帶子單」入口；結帳時詢問一起或分開送出 |
| 取餐時段 | 以按鈕網格呈現；剩餘 1–2 名額顯示低庫存提示；剩 0 個時停用 |
| 排隊警示 | 進行中訂單達 10 筆時顯示 Modal，說明目前訂單數與預估等待，讓顧客選擇返回或仍送出 |
| 送出按鈕 | 送出期間顯示忙碌狀態並停用，避免重複點擊 |
| 錯誤訊息 | 表單錯誤顯示於對應區塊；全域錯誤以 `role="alert"` 呈現 |
| 成功訊息 | 送出成功後顯示訂單編號、取餐方式、取餐時間與總金額 |
| 店家狀態按鈕 | 依訂單狀態顯示「接受訂單／婉拒訂單」或「完成訂單」；更新期間停用 |
| 圖片上傳 | 選擇檔案後立即壓縮與預覽；可移除圖片；儲存成功後刪除舊圖 |

### 4.5 響應式與無障礙設計

- **斷點**：顧客端在 `max-width: 640px` 時滿版；`min-width: 768px` 時顯示手機卡片框。店家端以 `min-width: 1024px` 最佳化，窄螢幕仍可捲動使用。
- **語意標籤**：取餐方式使用 `role="radiogroup"` 與 `role="radio"`；導航使用 `nav`；訂單卡片使用 `article`；評論列表使用 `aria-label`。
- **狀態通知**：載入與成功使用 `role="status"`；錯誤使用 `role="alert"`，讓螢幕閱讀器能朗讀。
- **鍵盤操作**：所有按鈕與表單可用鍵盤操作；Modal 關閉按鈕有 `aria-label`。
- **對比與字級**：主要文字與背景對比符合 WCAG AA；價格與狀態使用粗體，避免只以小字呈現。
- **圖片替代文字**：餐點圖片提供 `alt`；裝飾性圖示使用 `aria-hidden="true"`。

---

## <span id="sdd5">5. 資料設計 (Data Design)</span>

### 5.1 設計原則

- **私有 Schema**：業務資料放在 `private`，避免透過 PostgREST 直接暴露。
- **RPC 為唯一入口**：前端只能呼叫授權的函式，函式內部檢查身分與狀態。
- **JSONB 保存訂單快照**：訂單品項以 JSONB 保存下單當時的名稱、單價、數量與小計，避免菜單改價後影響歷史訂單。
- **時間統一**：資料庫以 `timestamptz` 儲存，輸出時轉為 `Asia/Taipei`。
- **可追溯**：訂單保留 `created_at`、`receipt_hash`、`status`、`pickup_no` 與 `parent_order_id`。
- **個資最小化**：訪客訂單不強制收集姓名與電話；外帶僅使用取餐識別（例如姓氏或手機末三碼）。

### 5.2 ER 圖

```mermaid
erDiagram
    AUTH_USERS ||--o| OWNERS : "user_id"
    AUTH_USERS ||--o{ ORDERS : "customer_id"
    AUTH_USERS ||--o{ REVIEWS : "customer_id"
    AUTH_USERS ||--o{ REPLIES : "owner_id"
    ORDERS ||--o| REVIEWS : "order_id"
    REVIEWS ||--o| REPLIES : "review_id"
    ORDERS ||--o{ ORDERS : "parent_order_id"

    AUTH_USERS {
        uuid id PK
    }
    OWNERS {
        uuid user_id PK
    }
    ORDERS {
        uuid id PK
        text receipt_hash
        uuid customer_id FK
        text seat
        text pickup_time
        text order_type
        text pickup_type
        text pickup_ref
        jsonb items
        numeric total
        text status
        timestamptz created_at
        text mode
        text table_id
        uuid parent_order_id FK
        text pickup_no
        text refund_status
    }
    REVIEWS {
        uuid id PK
        uuid order_id FK
        uuid customer_id FK
        text display_name
        integer rating
        text body
        timestamptz created_at
        timestamptz updated_at
    }
    REPLIES {
        uuid review_id PK
        uuid owner_id FK
        text body
        timestamptz updated_at
    }
```

### 5.3 資料表設計

> `mode`、`table_id`、`parent_order_id`、`pickup_no`、`refund_status` 等欄位由 `supabase/migrations/` 加入；全新環境除了 `schema.sql` 之外，必須依序套用 migrations，否則 `submit_guest_order` 的簽名與前端不符。

#### `private.owners`（店家名單）

| 欄位 | 型別 | 限制 | 說明 |
| --- | --- | --- | --- |
| `user_id` | uuid | PK，FK → `auth.users(id)`，`on delete cascade` | 具備店家權限的 Google 帳號 |

#### `private.orders`（訂單）

| 欄位 | 型別 | 限制 | 說明 |
| --- | --- | --- | --- |
| `id` | uuid | PK | 由前端產生，搭配收據作為幂等鍵 |
| `receipt_hash` | text | not null | 收據的 SHA-256；不儲存原始收據 |
| `customer_id` | uuid | FK → `auth.users(id)`，可空 | 顧客認領後填入 |
| `seat` | text | not null | 內用桌號或固定值「外帶」 |
| `pickup_time` | text | not null | `HH:MM`；盡快取餐由後端計算 |
| `order_type` | text | not null，`dine-in`／`takeout` | 取餐方式（舊欄位） |
| `pickup_type` | text | not null，`asap`／`scheduled` | 盡快或預約 |
| `pickup_ref` | text | 長度 1–20，可空 | 外帶取餐識別 |
| `items` | jsonb | not null | 品項快照陣列，含 `id`、`name`、`price`、`qty`、`subtotal` 與單品備註 `note`（≤50 字） |
| `total` | numeric | not null，`>= 0` | 後端依品項重新計算 |
| `status` | text | not null，`pending`／`accepted`／`making`／`completed`／`rejected`／`cancelled` | 訂單狀態（`cancelled` 為顧客取消，與店家婉拒 `rejected` 分開） |
| `created_at` | timestamptz | not null，預設 `now()` | 建立時間 |
| `mode` | text | 遷移新增，`DINE_IN`／`TAKEOUT` | 新訂單模型 |
| `table_id` | text | 遷移新增，可空 | 內用桌號（外帶為 null） |
| `parent_order_id` | uuid | 遷移新增，FK → `private.orders(id)` | 外帶子單指向內用主單 |
| `pickup_no` | text | 遷移新增，可空 | 外帶取餐序號（例如 `007`） |
| `refund_status` | text | 遷移新增，預設 `NOT_REQUIRED` | 退款狀態，預留金流使用 |
| `order_note` | text | 遷移新增，可空，長度 ≤100 | 整筆訂單備註 |
| `payment_status` | text | 遷移新增，預設 `UNPAID`，`UNPAID`／`PAID` | 付款狀態 |

#### `private.reviews`（評論）

| 欄位 | 型別 | 限制 | 說明 |
| --- | --- | --- | --- |
| `id` | uuid | PK，預設 `gen_random_uuid()` | 評論 ID |
| `order_id` | uuid | not null、unique、FK → `private.orders(id)` | 一筆訂單一則評論 |
| `customer_id` | uuid | not null、FK → `auth.users(id)` | 評論者 |
| `display_name` | text | 長度 1–60 | 顯示名稱 |
| `rating` | integer | 1–5 | 星等 |
| `body` | text | 長度 1–1000 | 評論內容 |
| `created_at` | timestamptz | 預設 `now()` | 建立時間 |
| `updated_at` | timestamptz | 預設 `now()` | 更新時間 |

#### `private.replies`（店家回覆）

| 欄位 | 型別 | 限制 | 說明 |
| --- | --- | --- | --- |
| `review_id` | uuid | PK、FK → `private.reviews(id)`，`on delete cascade` | 一則評論一則回覆 |
| `owner_id` | uuid | not null、FK → `auth.users(id)` | 回覆的店家 |
| `body` | text | 長度 1–1000 | 回覆內容 |
| `updated_at` | timestamptz | 預設 `now()` | 更新時間 |

#### `private.menu_document`（菜單文件）

| 欄位 | 型別 | 限制 | 說明 |
| --- | --- | --- | --- |
| `id` | integer | PK，`check (id = 1)` | 固定單一文件 |
| `items` | jsonb | not null，預設 `'[]'`，`jsonb_typeof = 'array'` | 整份菜單 JSON 陣列 |
| `updated_at` | timestamptz | not null，預設 `now()` | 最後更新時間 |

> 已啟用 RLS，並撤銷 `public`／`anon`／`authenticated` 直接權限；只透過 `get_menu`／`save_menu` RPC 讀寫。

#### `private.likes`（按讚）

| 欄位 | 型別 | 限制 | 說明 |
| --- | --- | --- | --- |
| `target_key` | text | not null，`length(trim(...))` 1–100 | 目標 key，形式為 `menu:{id}`／`review:{id}` |
| `client_id` | uuid | not null | 每位顧客瀏覽器的穩定 UUID（非登入身分） |
| `created_at` | timestamptz | not null，預設 `now()` | 按讚時間 |
| — | — | PK `(target_key, client_id)` | 同一目標同一顧客只能有一筆 |

> 已啟用 RLS，並撤銷 `public`／`anon`／`authenticated` 直接權限；只透過 `toggle_like`／`like_counts` RPC 讀寫；未設定 Supabase 時前端以 `localStorage` 備援。

#### 菜單資料（Menu Document）

菜單目前不以正規化資料表保存，而是由 `get_menu`／`save_menu` RPC 以「整份 JSON 陣列」讀寫（`private.menu_document`）。設計上的邏輯結構如下；對應的資料表、函式與 Storage bucket policy 已於 `supabase/schema.sql` 與 `supabase/migrations/` 補齊，並通過整合測試驗證（見 8.7）。

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `id` | number | 餐點 ID（前端以 `Date.now()` 產生新 ID） |
| `category` | string | 分類 ID：`omelet`、`toast`、`burger`、`cheese_pie`、`signature`、`snacks`、`drinks` |
| `name` | string | 餐點名稱 |
| `price` | number | 價格（新台幣） |
| `description` | string | 餐點描述 |
| `image` | string | 圖片 URL 或 Base64（送出前會上傳取代） |
| `imagePath` | string | Storage 物件路徑 |
| `available` | boolean | 是否供應中；`false` 表示已下架 |
| `tags` | string[] | 可選；標籤徽章（如「超值」、「人氣」），由 `menuData.js` 定義 |
| `isAvailable` | boolean | 可選；今日售完狀態，`false` 時灰階並禁用加購；省略視為可供應 |
| `originalPrice` | number | 套餐專用；原價，與 `price` 優惠價對照顯示 |
| `includes` | string[] | 套餐專用；內含品項名稱，`isComboAvailable` 據此檢查可售性 |

> 套餐欄位（`originalPrice`、`includes`）目前由前端 `MENU_COMBOS` 靜態定義、經 `mergeCombos` 合併顯示，尚未納入店家後台建立／編輯；`category` 除既有分類外另有前端專用的 `combo`。

### 5.4 索引設計

| 索引 | 資料表 | 欄位 | 用途 |
| --- | --- | --- | --- |
| `orders_customer_idx` | `private.orders` | `customer_id` | 查詢顧客自己的訂單 |
| `orders_created_idx` | `private.orders` | `created_at desc` | 店家訂單列表、今日營收 |
| `orders_takeout_queue_idx` | `private.orders` | `created_at`（partial：`order_type = 'takeout'`） | 外帶佇列 |
| `reviews_customer_idx` | `private.reviews` | `customer_id` | 查詢顧客自己的評論 |
| `reviews.order_id` | `private.reviews` | unique | 一單一評 |
| `replies.review_id` | `private.replies` | primary key | 一評一回覆 |

### 5.5 RPC 與權限矩陣

| RPC | `anon` | `authenticated` | 店家必要 | 主要檢查 |
| --- | --- | --- | --- | --- |
| `submit_guest_order` | 可 | 可 | 否 | 欄位驗證、時段容量、收據幂等 |
| `guest_order` | 可 | 可 | 否 | 訂單 ID＋收據雜湊 |
| `pickup_schedule` | 可 | 可 | 否 | 只讀 |
| `queue_ahead` | 可 | 可 | 否 | 只讀 |
| `active_order_count` | 可 | 可 | 否 | 只讀 |
| `list_reviews` | 可 | 可 | 否 | 只讀 |
| `is_owner` | 不可 | 可 | 否 | 查詢 `private.owners` |
| `owner_orders` | 不可 | 可 | 是 | `is_owner()` |
| `set_order_status` | 不可 | 可 | 是 | `is_owner()`＋狀態機 |
| `claim_order` | 不可 | 可 | 否 | Google 身分＋收據 |
| `my_review_orders` | 不可 | 可 | 否 | Google 身分 |
| `save_review` | 不可 | 可 | 否 | 本人已完成訂單 |
| `delete_review` | 不可 | 可 | 否 | 本人評論 |
| `reply_review` | 不可 | 可 | 是 | `is_owner()` |
| `get_menu` | 可 | 可 | 否 | 只讀（已於 `schema.sql` 與 migrations 補齊並通過整合測試） |
| `save_menu` | 不可 | 可 | 是 | `is_owner()`（已於 `schema.sql` 與 migrations 補齊並通過整合測試） |
| `guest_orders` | 可 | 可 | 否 | `p_ids`／`p_receipts` 等長且 ≤100；逐筆比對收據雜湊 |
| `cancel_guest_order` | 可 | 可 | 否 | 收據雜湊＋僅 `pending`；寫入 `cancelled` |
| `update_guest_order` | 可 | 可 | 否 | 收據雜湊＋僅 `pending`；重驗品項、重算總額 |
| `my_orders` | 不可 | 可 | 否 | `require_customer()`（Google 身分、非店家）；`customer_id = auth.uid()` |
| `set_payment_status` | 不可 | 可 | 是 | `is_owner()`＋`p_status in ('UNPAID','PAID')` |
| `toggle_like` | 可 | 可 | 否 | `target_key` 長度 1–100、`client_id` 不可空 |
| `like_counts` | 可 | 可 | 否 | 批次 key 彙總；只讀 |

### 5.6 重要 JSON 結構

**訂單品項（`items`）**

```json
[
  {
    "id": 101,
    "name": "原味蛋餅",
    "price": 25,
    "qty": 2,
    "subtotal": 50,
    "note": "不要蔥"
  }
]
```

**菜單陣列（`get_menu` / `save_menu`）**

```json
[
  {
    "id": 101,
    "category": "omelet",
    "name": "原味蛋餅",
    "price": 25,
    "description": "經典酥脆蛋餅皮",
    "image": "https://<project>.supabase.co/storage/v1/object/public/menu-images/101/....jpg",
    "imagePath": "101/....jpg",
    "available": true,
    "isAvailable": true,
    "tags": ["人氣"]
  }
]
```

**套餐（前端 `MENU_COMBOS`，經 `mergeCombos` 合併）**

```json
{
  "id": 9001,
  "category": "combo",
  "name": "元氣蛋餅套餐",
  "price": 35,
  "originalPrice": 40,
  "includes": ["原味蛋餅", "紅茶 (中)"],
  "tags": ["超值"],
  "isAvailable": true
}
```

### 5.7 前端本機資料

| Key | 內容 | 清除時機 |
| --- | --- | --- |
| `breakfast_cart_v1:{mode}:{seat}` | 購物車（`{ itemId: qty }`） | 送出成功、閒置 2 小時 |
| `breakfast_cart_v1:{mode}:{seat}:updatedAt` | 購物車最後更新時間 | 與購物車一起清除 |
| `breakfast_subcart_v1:{seat}` | 內用顧客的外帶子單購物車 | 子單送出成功 |
| `breakfast_guest_receipts_v1` | 已送出訂單的 `{ id, receipt }` 陣列 | 顧客手動清除瀏覽器資料 |
| `breakfast_pending_checkout_v1` | 等待確認的結帳內容與收據 | 送出成功或明確失敗 |
| `breakfast_orders` | 未設定 Supabase 時的本機訂單 | 手動清除 |
| `breakfast_pickup_seq` | 本機模式的每日取餐序號 | 跨日自動重置 |
| `breakfast_menu` | 本機備用菜單 | 手動清除 |
| `favorite_menu_ids` | 我的最愛餐點 ID 陣列（`utils/favorites.js`） | 顧客手動移除最愛 |
| `breakfast_notify_enabled` | 通知開關（`on`／`off`，預設視為開啟，`utils/orderNotify.js`） | 顧客在通知開關切換 |
| `breakfast_recent_orders_v1` | 最近 5 筆已完成訂單摘要，供首頁「再點一次」使用 | 僅保留最新 5 筆；手動清除 |
| `breakfast_likes_v1` | 本機按讚狀態（`{ "menu:{id}": true, "review:{id}": true }`） | 顧客取消按讚或清除瀏覽器資料 |
| `breakfast_like_client_id` | 每位顧客瀏覽器的穩定 UUID，作為 `toggle_like` 的 `p_client_id` | 清除瀏覽器資料後重新產生 |
| `breakfast_cart_v1:{mode}:{seat}:updatedAt` | 購物車最後更新時間（含再點一次寫入） | 與購物車一起清除 |

> 收據與待送出 key（`breakfast_guest_receipts_v1`、`breakfast_pending_checkout_v1`）已列於上表；`guest_orders` 批次查詢即由前者取得每批最多 100 組 `{ id, receipt }`。

### 5.8 Storage 結構

```text
menu-images/
  └── {menuItemId}/
        └── {uuid}.jpg
```

- Bucket 名稱：`menu-images`。
- 每次上傳使用新的 UUID 檔名，避免覆蓋舊圖與 CDN 快取問題。
- 上傳成功後取得公開 URL，寫入菜單 JSON 的 `image` 與 `imagePath`。
- 更新餐點圖片成功後，會嘗試刪除舊的 `imagePath`；若刪除失敗只記錄 console，不影響主要流程。

### 5.9 資料保留與備份

- 依 SRD NF-03／NF-04，菜單、銷售記錄、評分與評論至少保留 2 個月。
- 正式環境使用 Supabase 的每日備份與 Point-in-Time Recovery（依方案而定）。
- 訂單與評論不因菜單改價或下架而刪除；菜單品項以 `available` 標記下架，保留歷史參照。
- 顧客若清除瀏覽器收據，仍可由店家透過訂單編號協助查詢；收據本身不儲存於資料庫，只儲存雜湊。

### 5.10 專案目錄結構

```text
Breakfast_System/
├── frontend/
│   ├── src/
│   │   ├── App.jsx                     # 路由與 AuthProvider
│   │   ├── auth/                       # AuthProvider、AuthControls、Context
│   │   ├── pages/
│   │   │   ├── customer/               # Home、Menu、CartModal、CustomerApp
│   │   │   ├── owner/                  # 正式後台：OwnerApp、Order、Menu、QrCodes
│   │   │   └── owner1/                 # 展示原型：Login、MerchantDashboard
│   │   ├── data/                       # orderService、menuService、pickupService、guestCheckout
│   │   ├── reviews/                    # ReviewBoard、ReviewForm、reviewComposerState
│   │   ├── lib/supabase.js             # Supabase client 與 rpc()
│   │   └── utils/imageUtils.js         # 圖片壓縮
│   ├── tests/                          # checkout、pickup、review 測試
│   ├── package.json
│   └── vite.config.js
├── supabase/
│   ├── schema.sql                      # 全新環境的基礎 Schema 與 RPC
│   └── migrations/                     # 增量變更（取餐模式、QR 分流、佇列）
└── .gitignore
```

---

## <span id="sdd6">6. 類別圖設計 (Class Diagram)</span>

### 6.1 前端元件類別圖

```mermaid
classDiagram
    class App {
        +Routes routes
    }
    class AuthProvider {
        -user
        -isOwner
        -loading
        -error
        +signIn() Promise
        +signOut() Promise
    }
    class AuthContext {
        <<React Context>>
        +user
        +isOwner
        +configured
    }
    class CustomerApp {
        +Routes routes
    }
    class Home {
        -orderType
        +handleStartOrder()
    }
    class Menu {
        -menuItems
        -cart
        -myOrders
        -pickupType
        -pickupTime
        -availableSlots
        +handleCheckout()
        +refreshOrders()
        +applyMenu()
    }
    class CartModal {
        +onIncrease()
        +onDecrease()
        +onRemoveItem()
        +onCheckout()
    }
    class Reviews {
        +ReviewBoard
    }
    class ReviewBoard {
        -reviews
        -orders
        -editing
        -replying
        +save()
        +remove()
        +refresh()
    }
    class ReviewForm {
        -rating
        -body
        -name
        +submit()
    }
    class OwnerApp {
        +OwnerDashboard
    }
    class OwnerDashboard {
        -orders
        -menuItems
        -activeTab
        -typeFilter
        +updateStatus()
        +handleSaveMenu()
        +handleToggleMenu()
        +refreshOrders()
    }
    class Dashboard {
        +todayRevenue
        +completedCount
    }
    class Order {
        +orders
        +updateStatus()
    }
    class OwnerMenu {
        +menuItems
        +form
        +handleImageChange()
    }
    class MenuModal {
        +form
        +updateForm()
    }
    class QrCodes {
        +copy()
    }

    App *-- AuthProvider
    App --> CustomerApp
    App --> OwnerApp
    AuthProvider ..> AuthContext : provides
    CustomerApp --> Home
    CustomerApp --> Menu
    CustomerApp --> Reviews
    Menu *-- CartModal
    Reviews --> ReviewBoard
    ReviewBoard *-- ReviewForm
    OwnerApp --> OwnerDashboard
    OwnerDashboard --> Dashboard
    OwnerDashboard --> Order
    OwnerDashboard --> OwnerMenu
    OwnerDashboard --> MenuModal
    OwnerDashboard --> QrCodes
    OwnerDashboard --> ReviewBoard
```

### 6.2 前端服務類別圖

```mermaid
classDiagram
    class orderService {
        <<JavaScript Module>>
        +placeOrder(order) Promise
        +customerOrders(seat, pickupRef) Promise
        +ownerOrders() Promise
        +setOrderStatus(id, status) Promise
        +getQueueAhead(options) Promise
        +getActiveOrderCount() Promise
        +claimReceiptOrders() Promise
        +statusLabel(status) string
    }
    class guestCheckout {
        <<JavaScript Module>>
        +submitGuestOrder(options) Promise
    }
    class pickupService {
        <<JavaScript Module>>
        +fetchPickupSchedule() Promise
        +isSlotSelectable(slot) boolean
        +isLowStock(slot) boolean
        +formatPickupTime(time) string
    }
    class menuService {
        <<JavaScript Module>>
        +getRemoteMenu() Promise
        +saveRemoteMenu(items) Promise
        +uploadMenuImage(base64, itemId) Promise
        +deleteMenuImage(filePath) Promise
    }
    class orderTypes {
        <<JavaScript Module>>
        +ORDER_TYPE
        +ORDER_MODE
        +ORDER_STATUS
        +normalizeOrderType(value) string
        +normalizeMode(value, fallback) string
        +orderModeOf(order) string
    }
    class supabaseLib {
        <<JavaScript Module>>
        +supabase
        +rpc(name, args) Promise
    }
    class menuData {
        <<JavaScript Module>>
        +MENU_CATEGORIES
        +getMenu() array
        +saveMenu(items) void
    }
    class imageUtils {
        <<JavaScript Module>>
        +compressImage(file) Promise
    }
    class authContext {
        <<React Context>>
        +useAuth() object
    }

    orderService --> guestCheckout : uses
    orderService --> supabaseLib : calls
    orderService --> orderTypes : uses
    pickupService --> supabaseLib : calls
    menuService --> supabaseLib : calls
    menuService --> imageUtils : uses
    menuData --> orderTypes : uses
    ReviewBoard --> orderService : uses
    Menu --> orderService : uses
    Menu --> pickupService : uses
    Menu --> menuService : uses
    OwnerDashboard --> orderService : uses
    OwnerDashboard --> menuService : uses
```

### 6.3 後端資料庫函式類別圖

```mermaid
classDiagram
    class submit_guest_order {
        <<RPC SECURITY DEFINER>>
        +p_id uuid
        +p_receipt text
        +p_seat text
        +p_pickup text
        +p_items jsonb
        +p_type text
        +p_name text
        +p_mode text
        +p_ref text
        +p_parent_id uuid
        +execute() jsonb
    }
    class guest_order {
        <<RPC SECURITY DEFINER>>
        +p_id uuid
        +p_receipt text
        +execute() jsonb
    }
    class owner_orders {
        <<RPC SECURITY DEFINER>>
        +execute() jsonb
    }
    class set_order_status {
        <<RPC SECURITY DEFINER>>
        +p_id uuid
        +p_status text
        +execute() void
    }
    class pickup_schedule {
        <<RPC SECURITY DEFINER>>
        +execute() jsonb
    }
    class queue_ahead {
        <<RPC SECURITY DEFINER>>
        +execute() jsonb
    }
    class claim_order {
        <<RPC SECURITY DEFINER>>
        +p_id uuid
        +p_receipt text
        +execute() void
    }
    class save_review {
        <<RPC SECURITY DEFINER>>
        +p_order_id uuid
        +p_rating integer
        +p_body text
        +p_name text
        +execute() void
    }
    class reply_review {
        <<RPC SECURITY DEFINER>>
        +p_id uuid
        +p_body text
        +execute() void
    }
    class list_reviews {
        <<RPC SECURITY DEFINER>>
        +execute() jsonb
    }
    class is_owner {
        <<RPC SECURITY DEFINER>>
        +execute() boolean
    }
    class require_customer {
        <<Internal Function>>
        +execute() uuid
    }

    claim_order ..> require_customer : checks
    save_review ..> require_customer : checks
    owner_orders ..> is_owner : checks
    set_order_status ..> is_owner : checks
    reply_review ..> is_owner : checks
    pickup_schedule ..> queue_ahead : reads queue
```

> `require_customer` 實際上只被 `claim_order`、`my_review_orders`、`save_review`、`delete_review` 使用；圖中僅標示代表性的檢查關係。

### 6.4 類別職責說明

| 類別／模組 | 職責 | 重要設計 |
| --- | --- | --- |
| `AuthProvider` | 管理 Supabase session、`isOwner` 與錯誤狀態 | 登入回呼不直接執行 RPC，避免持有 SDK session lock |
| `Menu` | 顧客點餐主畫面 | 購物車與訂單狀態分離；排程與佇列以時間輪詢 |
| `CartModal` | 購物車與取餐設定 | 只負責呈現與收集輸入，送出邏輯留在 `Menu` |
| `OwnerDashboard` | 店家營運主畫面 | 以 `activeTab` 切換訂單、菜單、評論、QR Code |
| `orderService` | 訂單領域邏輯 | 同時支援 Supabase 與本機模式，讓展示不需要後端 |
| `guestCheckout` | 訪客結帳幂等 | 相依性注入（storage、call、random），方便單元測試 |
| `pickupService` | 取餐排程 | 前端與後端使用同一組常數（10 分鐘、6 單、15 分鐘） |
| `submit_guest_order` | 建立訂單 | 所有欄位驗證與總額計算在後端；但目前價格仍採前端傳入的 `price`（僅驗 0–10000），尚未依菜單表重新定價，與議題 6 的已知限制一致 |
| `set_order_status` | 狀態機 | 以 SQL `WHERE` 條件實作樂觀鎖，避免重複更新 |
| `save_review` | 評論寫入 | `order_id` unique＋`customer_id` 檢查，防止一單多評或冒名 |
| `reply_review` | 店家回覆 | `review_id` primary key，一則評論最多一則回覆 |

---

## <span id="sdd7">7. 實作方案 (Implementation Languages and Platforms)</span>

### 7.1 平台

- **平台型態**：響應式 Web 應用（Mobile Web + Desktop Web），不需安裝 App。
- **顧客端**：手機瀏覽器，掃描 QR Code 進站。
- **店家端**：桌上型電腦或平板瀏覽器，開啟 `/admin/dashboard`。

### 7.2 技術堆疊

| 層次 | 技術 | 版本／說明 |
| --- | --- | --- |
| 前端框架 | React | 19.2.8 |
| 前端建置 | Vite | 8.3.0 |
| 路由 | React Router DOM | 7.18.4 |
| 樣式 | 原生 CSS（各頁面獨立 CSS 檔） | 手機優先、響應式 |
| 後端平台 | Supabase | Auth、PostgREST、PostgreSQL、Storage |
| 資料庫 | PostgreSQL | 15+（Supabase 託管） |
| 資料庫語言 | PL/pgSQL、SQL | `private` schema 的 RPC |
| 身分驗證 | Supabase Auth + Google OAuth 2.0 | PKCE、session 持久化 |
| 圖片處理 | Canvas API | 最長邊 600 px、JPEG 0.7、上限 5 MB |
| 測試 | Node.js Test Runner、PGlite | 前端邏輯與資料庫函式測試 |
| 程式碼品質 | ESLint | React Hooks、React Refresh 規則 |
| 版本控制 | Git / GitHub | 分支與 PR 流程 |

### 7.3 前端實作重點

- **路由**：`BrowserRouter`；`/t/:tableId` 與 `/takeout` 作為 QR Code 固定入口。
- **狀態管理**：以 React `useState`／`useEffect` 為主，沒有引入 Redux；跨頁面共用只保留 AuthContext。
- **資料存取**：頁面透過 `data/*` 的服務模組呼叫 Supabase，不直接寫 `supabase.from(...)`。
- **錯誤處理**：`rpc()` 會把 Supabase error 轉成帶 `code` 的 Error；結帳流程依 SQLSTATE 判斷是否清除待送出狀態。
- **離線備援**：未設定 Supabase 時使用本機菜單與 `localStorage`，方便展示與前端開發。
- **效能**：菜單同步 5 秒、排程 15 秒、訂單狀態 5 秒、評論 15 秒；`document.hidden` 時暫停輪詢，避免背景分頁浪費請求。

### 7.4 後端實作重點

- **Schema 隔離**：`private` 存放資料表與商業邏輯；`public` 只放 RPC wrapper。
- **SECURITY DEFINER**：所有需要跨權限的函式都明確 `set search_path = ''`，避免 search path 注入。
- **RLS**：資料表啟用 RLS，並撤銷 `public`、`anon`、`authenticated` 的直接權限。
- **權限授予**：以 `DO` 區塊只針對本專案的函式簽名撤銷與授予，避免影響其他函式。
- **時間**：以 `now() at time zone 'Asia/Taipei'` 計算當日與時段。
- **幂等**：`submit_guest_order` 以 `(id, receipt_hash)` 查詢既有訂單；`save_review` 以 `order_id` unique 做 upsert。
- **狀態機**：`set_order_status` 以 `WHERE status = ...` 實作樂觀鎖。

### 7.5 部署方式

1. 在 Supabase 建立專案，於 SQL Editor **依序**執行 `supabase/schema.sql` 與 `supabase/migrations/*.sql`。全新安裝也要跑 migrations，這樣才會包含 `mode`、`table_id`、`parent_order_id`、`pickup_no`、`refund_status` 等欄位與最新的 RPC 簽名；若專案已存在，只需執行尚未套用的 migration。
2. 建立 Storage bucket `menu-images`，設定公開讀取（或依需求設定 RLS）。
3. 在 Supabase Auth 設定 Google Provider 與授權導回網址。
4. 將店家 Google 帳號的 `user_id` 加入 `private.owners`。
5. 在靜態託管設定環境變數 `VITE_SUPABASE_URL`、`VITE_SUPABASE_PUBLISHABLE_KEY`。
6. 執行 `npm run build`，將 `dist/` 部署到 Vercel、Netlify 或 GitHub Pages。
7. 設定 SPA fallback，確保 `/customer/menu`、`/admin/dashboard` 重新整理不會 404。
8. 以 `/t/A-01`、`/takeout` 產生 QR Code 並列印。

### 7.6 開發與測試指令

```bash
cd frontend
npm install
npm run dev      # 本機開發
npm run build    # 產生 dist/
npm run lint     # ESLint
npm test         # Node Test Runner + PGlite
```

### 7.7 測試策略

| 測試檔 | 驗證重點 |
| --- | --- |
| `checkout.test.js` | 明確驗證失敗可修正重送；網路中斷時重用收據；外帶欄位正確傳遞 |
| `pickup-schedule.test.js` | 排程回傳時段；預約容量上限；時段額滿拒絕 |
| `review-permissions.test.js` | 訪客收據、Google 身分、評論擁有權、店家回覆權限 |
| `review-composer.test.js` | 單筆／多筆可評論訂單的顯示狀態與提示 |

> SRD 0.4 新增的顧客端功能測試（最愛、口味、備註與再點、取消修改、通知、倒數、時段推薦、Schema 一致性等）見附錄 B。

---

## <span id="sdd8">8. 設計議題 (Design Issue)</span>

### 8.1 議題 1：訂單狀態即時更新要採用輪詢還是推送？

- **議題內容（Issue）**：店家後台與顧客訂單頁需要在狀態變更後 5 秒內更新，應該使用 HTTP 輪詢、Server-Sent Events（SSE）或 WebSocket／Supabase Realtime？
- **背景（Context）**：早餐店尖峰時段訂單變動頻繁，但同時在線的店家通常只有 1–3 人；團隊希望先降低實作與維運複雜度，且 SRD NF-06 只要求 5 秒內同步。
- **考量方案（Alternatives）**：
  1. HTTP 輪詢：前端每 5 秒呼叫 `owner_orders`／`guest_order`。
  2. SSE：伺服器保持長連線，狀態變更時推送。
  3. WebSocket／Supabase Realtime：資料表變更即時推送。
- **決策與理由（Decision and Rationale）**：採用 **HTTP 輪詢**。店家訂單每 5 秒、顧客訂單每 5 秒、菜單每 5 秒、排程與佇列每 15 秒。理由是實作簡單、除錯容易、不需要維護長連線，且目前規模的請求量不會造成負擔；背景分頁會暫停輪詢，降低浪費。
- **後果（Consequences）**：狀態最多有 5 秒延遲；每次輪詢都是一次完整查詢，訂單量大時會增加資料庫讀取。未來若店家增加或即時性要求提高，可改用 Supabase Realtime 訂閱 `private.orders` 的變更，或加入 SSE，前端服務介面不需大幅修改。

### 8.2 議題 2：訪客點餐如何避免重複下單與遺失訂單？

- **議題內容（Issue）**：顧客不登入即可點餐，網路不穩定時可能重複送出；重新整理或換裝置後又可能查不到訂單。
- **背景（Context）**：早餐店追求低摩擦，強制註冊會降低轉換率；但訂單涉及金額與時段名額，不能重複建立。
- **考量方案（Alternatives）**：
  1. 強制 Google 登入後才能點餐。
  2. 以 session cookie 綁定訪客。
  3. 前端產生訂單 ID 與隨機收據，後端以收據雜湊做幂等。
- **決策與理由（Decision and Rationale）**：採用 **方案 3**。前端在送出前產生 `p_id` 與 32 bytes 隨機收據，先把收據寫入 `localStorage`，再呼叫 RPC；後端以 `(id, receipt_hash)` 查詢，重試時回傳既有訂單。這樣不需要登入，也能避免重複建立。
- **後果（Consequences）**：收據是查詢訂單的 bearer token，若瀏覽器資料被清除就無法查詢或認領，需店家協助；收據存在 `localStorage`，若網站有 XSS 風險需靠 React 跳脫與 CSP 防護。未來可加入「以手機號碼驗證查詢」作為備援。

### 8.3 議題 3：資料庫權限要開放資料表還是只開放 RPC？

- **議題內容（Issue）**：Supabase 預設可透過 PostgREST 直接存取資料表；要讓前端直接查詢，或以 RPC 封裝商業邏輯？
- **背景（Context）**：訂單狀態、時段名額、評論擁有權都需要伺服器端檢查；若前端可直接 `update` 訂單，容易繞過規則。
- **考量方案（Alternatives）**：
  1. 開放資料表＋RLS：前端直接 CRUD，以 RLS 限制。
  2. 全部改用 RPC：資料表放在 `private`，只開放授權函式。
  3. 混合：公開資料表開放讀取，寫入走 RPC。
- **決策與理由（Decision and Rationale）**：採用 **方案 2**。`private` schema 的資料表完全撤銷 `anon`／`authenticated` 權限，前端只能呼叫 `public` 的 RPC wrapper；每個函式自己檢查 `is_owner()`、`require_customer()`、訂單狀態與收據。這讓權限邏輯集中，也避免 PostgREST 自動暴露資料表。
- **後果（Consequences）**：所有查詢都要先寫函式，開發速度較慢；無法用 Supabase Dashboard 的 Table Editor 直接模擬前端查詢。測試需以 PGlite 或真實 Supabase 執行 SQL；新增功能時要記得同時更新 GRANT。

### 8.4 議題 4：外帶預約時段容量要如何避免超賣？

- **議題內容（Issue）**：外帶預約採 10 分鐘一檔、每檔 6 單；兩個顧客同時送出最後一個名額時，如何避免超賣？
- **背景（Context）**：顧客端會先讀取 `pickup_schedule` 顯示剩餘名額，但畫面資料可能過期；真正的名額必須在送出時確認。
- **考量方案（Alternatives）**：
  1. 只信任前端顯示的剩餘名額。
  2. 送出時在資料庫重新 `count`，超過容量就拒絕。
  3. 以資料列鎖定（`SELECT ... FOR UPDATE`）或 PostgreSQL advisory lock 序列化同時送出的請求。
- **決策與理由（Decision and Rationale）**：目前採用 **方案 2**，並在 `submit_guest_order` 內重新計算該時段已使用名額；這已能處理大多數「畫面過期」情況，且實作簡單。對真正同時送出的競態，現階段接受低機率超賣，因為店家規模小、同時送出的機率低。
- **後果（Consequences）**：極端情況下仍可能超過 6 單；若未來需要嚴格保證，應在函式內對「日期＋時段」加 advisory lock，或建立 `pickup_slots(date, time, capacity, used)` 資料表並以條件式 `UPDATE ... WHERE used < capacity` 原子遞增。另需注意目前名額統計以 `created_at` 的台北日期為準，跨日邊界需再測試。

### 8.5 議題 5：內用與外帶要走同一條佇列還是分開？

- **議題內容（Issue）**：內用與外帶的預估時間與排隊警示，應該分開計算還是合併？
- **背景（Context）**：店內只有一個廚房與有限的煎台；內用顧客與外帶顧客實際上競爭同一批產能。若分開計算，兩邊的預估時間都會失真。
- **考量方案（Alternatives）**：
  1. 內用、外帶各自一條佇列。
  2. 共用一條佇列，但顯示分類數量。
  3. 依餐點品項與製作時間加權。
- **決策與理由（Decision and Rationale）**：採用 **方案 2**。`queue_ahead` 回傳總數、內用數、外帶數與預估分鐘；預估時間以「所有進行中訂單 × 5 分鐘」計算。這符合實際廚房產能，也讓顧客知道目前有多少內用與外帶訂單。
- **後果（Consequences）**：外帶顧客可能因內用訂單多而等待較久；5 分鐘／單是平均值，未考慮品項難度。未來可為每個品項設定製作時間權重，或區分「煎台」與「飲料」佇列。

### 8.6 議題 6：菜單要正規化成一張張資料表，還是整份 JSON？

- **議題內容（Issue）**：菜單包含分類、品項、圖片與供應狀態；應該用正規化資料表逐筆 CRUD，或整份 JSON 讀寫？
- **背景（Context）**：早餐店品項約 100 多項，變動不頻繁；團隊希望快速支援「新增／編輯／上下架」與圖片上傳，且前端已有以陣列為單位的資料模型。
- **考量方案（Alternatives）**：
  1. 正規化：`menu_categories`、`menu_items`，逐筆 INSERT／UPDATE。
  2. 整份 JSON：`get_menu` 回傳陣列，`save_menu` 覆寫整份文件。
  3. 混合：品項正規化，圖片放 Storage。
- **決策與理由（Decision and Rationale）**：目前採用 **方案 2**，圖片仍放 Storage。這樣前端可直接以既有陣列模型操作，儲存邏輯簡單；對小型店家而言，整份菜單的資料量很小。
- **後果（Consequences）**：兩個店家同時編輯時可能發生 lost update；沒有資料庫層級的價格／分類驗證；顧客端傳回的價格若被竄改，後端目前仍以傳入價格計算總額（`submit_guest_order` 僅驗證 `price` 範圍 0–10000，與 6.4 節敘述一致，應改為由後端依菜單定價）。`get_menu`／`save_menu` 與菜單資料表已於 `schema.sql` 及 migrations 補齊並通過整合測試；建議下一版改為正規化資料表，或在 `save_menu` 加入版本號與樂觀鎖，並由後端依 `menuItemId` 重新計價。

### 8.7 議題 7：`schema.sql` 與 migrations 的版本管理

- **議題內容（Issue）**：資料庫變更同時存在 `schema.sql` 與多個 migration，且有部分 RPC 未納入版控，如何確保每個環境一致？
- **背景（Context）**：`schema.sql` 是全新安裝用；`migrations/` 是既有環境的增量變更（目前已涵蓋 20261117 至 20261219 的 migration，包括菜單 RPC 與狀態調整）。`get_menu`／`save_menu` 與 `menu-images` bucket policy 已補入；`status` check 條件與 `set_order_status` 允許的狀態（含 `making`、`cancelled`）已對齊。
- **考量方案（Alternatives）**：
  1. 只維護 `schema.sql`，每次重建資料庫。
  2. 只維護 migrations，讓工具依序套用。
  3. 兩者並存，但以 migration 為準，`schema.sql` 由 migration 生成。
- **決策與理由（Decision and Rationale）**：採用 **方案 3**：保留 `schema.sql` 供新環境快速建立，migrations 作為既有環境的增量；每次變更必須同時更新 `schema.sql` 與新增 migration。`get_menu`／`save_menu` 已補上 SQL 與 GRANT；`status` check 與函式允許的狀態已對齊，並以 PGlite 測試 schema 與 migration 路徑。
- **後果（Consequences）**：若忘記同步，會出現「本機可用、正式環境失敗」的狀況；測試應以 `schema.sql` 建立 PGlite，並另外跑一次 migration 路徑。建議加入 CI，在 PR 時自動執行 `npm test` 與 SQL 檔差異檢查。

### 8.8 議題 8：早期原型後台與正式後台並存

- **議題內容（Issue）**：`pages/owner1` 是使用硬編碼帳密（admin／1234）與模擬訂單的原型；`pages/owner` 才是連接 Supabase 的正式後台。兩者同時存在於路由中。
- **背景（Context）**：原型用於快速展示畫面與流程，正式版在後期才接上資料庫；目前 `/admin/*` 會進入原型，`/admin/dashboard` 則由正式版接手。
- **考量方案（Alternatives）**：
  1. 保留兩套，以路由區分展示與正式。
  2. 刪除原型，只留正式版。
  3. 將原型改為「示範模式」，以環境變數控制。
- **決策與理由（Decision and Rationale）**：短期採用 **方案 1**，讓課堂展示仍可看到原始登入畫面；正式營運一律使用 `/admin/dashboard` 的 Google 登入與 `is_owner` 檢查。
- **後果（Consequences）**：路由與權限容易混淆，且硬編碼帳密不具安全性（僅為展示）。上線前應移除原型或加上 `VITE_DEMO_MODE` 開關，並在文件中標明「原型非正式登入」。

### 8.9 議題 9：評論規則要依 SRD 還是依實作？

- **議題內容（Issue）**：SRD 0.2 原訂「評論上限 200 字、對餐點評分」，但實作與資料庫是「1–1000 字、以訂單為評分單位」。要以哪一份為準？
- **背景（Context）**：`private.reviews` 以 `order_id` 作為 unique key，代表一筆訂單一則評論，內容涵蓋該筆訂單的全部餐點；`body` 的 check 條件為 1–1000 字。
- **考量方案（Alternatives）**：
  1. 改回 200 字與餐點層級評分（需新增品項評分表）。
  2. 維持訂單層級與 1000 字，回頭修正 SRD。
  3. 訂單層級為主，另加「推薦餐點」欄位。
- **決策與理由（Decision and Rationale）**：採用 **方案 2**。單筆訂單常含 3–5 項，逐項評分會增加顧客負擔且樣本數不足；訂單層級已能反映整體體驗，1000 字也與既有 check 條件一致。SRD 已於 0.3 同步修正。
- **後果（Consequences）**：無法直接分析「哪一道菜評價最好」，MAN-03 的「最高評價餐點」需改以銷量計算，或另建品項評分表。若未來要做品項評分，需新增 `review_items` 並調整 `save_review` 介面。

---

## <span id="sdda">附錄 A：需求追溯表</span>

| SRD 需求 | 設計對應 | 實作位置 |
| --- | --- | --- |
| USR-01 登入驗證 | IF-12、IF-13、2.5 | `AuthProvider.jsx`、`is_owner` RPC |
| MEN-01 菜單瀏覽 | UI-02、IF-08 | `Menu.jsx`、`menuService.getRemoteMenu` |
| MEN-02 購物車 | UI-03、IF-21 | `Menu.jsx`、`CartModal.jsx` |
| MEN-03 取餐時間 | UI-03、IF-05 | `pickupService.js`、`pickup_schedule` |
| MEN-04 菜單評分 | UI-05、IF-16 | `ReviewBoard.jsx`、`list_reviews` |
| MEN-05 菜單評論 | UI-05、IF-16 | `ReviewBoard.jsx` |
| MEN-06 掃碼點餐 | UI-01、3.1 | `App.jsx`（`/t/:tableId`、`/takeout`）、`CustomerApp.jsx` |
| MEN-07 內用／外帶分流 | UI-01、UI-03、3.1 | `Home.jsx`、`CartModal.jsx`、`orderTypes.js` |
| STA-01 訂單狀態 | UI-04、3.3 | `Menu.jsx` 訂單彈窗、`guest_order` |
| STA-02 即時通知 | 3.1 輪詢、8.1 | 目前以 5 秒輪詢取代推送 |
| REV-01 發表評分 | 3.5、IF-17 | `ReviewForm.jsx`、`save_review` |
| REV-02 發表評論 | 3.5、IF-17 | `ReviewForm.jsx`、`save_review` |
| MEN-08 餐點備註與客製化 | 2.2、3.7、5.3 | `Menu.jsx`、`menuOptions.js`、`migration 20261216_order_notes`；`items[].note`／`p_note` |
| MEN-09 歷史訂單與再點一次 | 3.7、5.7 | `Home.jsx`、`orderHistory.js`（`buildReorderCart`、`breakfast_recent_orders_v1`） |
| MEN-10 菜單標籤與今日售完 | 3.7、5.3、IF-08 | `menuData.js`（`tags`／`isAvailable`／`isItemSoldOut`）、`Menu.jsx` |
| MEN-11 我的最愛收藏 | 3.7、5.7 | `utils/favorites.js`（`favorite_menu_ids`）、`Menu.jsx` |
| MEN-12 預估取餐倒數 | 2.6、3.7 | `utils/pickupCountdown.js`（`getCountdownText`）、`Menu.jsx` |
| MEN-13 訂單取消／修改 | 2.3、3.3、3.7 | `orderService.cancelGuestOrder`、`orderHistory.buildRestoreCart`、RPC `cancel_guest_order`／`update_guest_order` |
| MEN-14 排隊過長替代時段推薦 | 2.4、3.7、8.4 | `pickupSlots.findNextAvailableSlot`、`Menu.jsx` |
| STA-03 狀態主動提醒 | 3.7、5.7 | `utils/orderNotify.js`、`CustomerOrderProvider.jsx`、`breakfast_notify_enabled` |
| STA-04 多筆進行中訂單切換 | 3.7、4.2 | `CustomerOrderProvider.jsx`、`Menu.jsx`（訂單頁籤） |
| STA-05 付款狀態 | IF-28、3.7、5.3、5.5 | `set_payment_status`、`orderTypes.isPaidOrder`、`OwnerApp.jsx` |
| STA-06 取餐佇列與預估 | 2.4、3.4 | `queue_ahead`、`pickup_schedule`、`pickupSlots.estimateWaitMinutes` |
| REV-03 評論篩選與排序 | 3.7、4.2 | `ReviewBoard.jsx`（`filter`／`sort`） |
| REV-04 評論按讚與讚數 | IF-29／IF-30、3.7、5.3、5.5 | `utils/likes.js`、`useLikes.js`、`toggle_like`／`like_counts` |
| MAN-01 訂單控制 | UI-07、IF-03、IF-04 | `OwnerDashboard.jsx`、`Order.jsx` |
| MAN-02 菜單上架 | UI-08、IF-09、IF-10 | `owner/Menu.jsx`、`MenuModal.jsx`、`menuService` |
| MAN-03 月度統計 | UI-07（今日營收）、未來擴充 | 目前僅計算今日營收與完成筆數 |
| MAN-04 套餐組合 | 3.7、5.3、5.6（顧客端套餐顯示／可售性已完成） | `menuData.js`（`MENU_COMBOS`／`mergeCombos`／`isComboAvailable`，含 `originalPrice`／`includes`／`tags`）；店家端建立與編輯套餐仍列後續 |
| MAN-05 評論管理 | UI-09、IF-18 | `OwnerDashboard.jsx`、`ReviewBoard.jsx`、`reply_review` |
| MAN-06 QRCode管理 | UI-10 | `QrCodes.jsx`、`tables.js` |
| NF-01 150 人同時使用 | 1.5、8.1 | Supabase 託管與輪詢；需壓測驗證 |
| NF-02 5 秒內載入 | 7.3 | 靜態資源 CDN、菜單快取與備援 |
| NF-03 保留 2 個月 | 5.9 | Supabase 備份與資料保留策略 |
| NF-04 不遺失資料 | 5.9、2.2 | 交易式 RPC、幂等收據 |
| NF-05 購物車 100 項 | 2.2 | `p_items` 長度 1–100 |
| NF-06 5 秒內同步 | 3.1、8.1 | 訂單狀態 5 秒輪詢 |

---

## <span id="sddb">附錄 B：測試對照表</span>

| 測試 | 對應設計 | 驗證內容 |
| --- | --- | --- |
| `checkout.test.js`：明確驗證失敗 | 2.2、3.6 | 後端回傳 `P0001` 時清除待送出狀態，讓顧客可修正後重送 |
| `checkout.test.js`：網路中斷 | 2.2、8.2 | 重試沿用同一收據，不會重複建立訂單 |
| `checkout.test.js`：外帶欄位 | 2.2、3.4 | `p_type`、`p_mode`、`p_ref` 正確傳遞 |
| `pickup-schedule.test.js` | 2.4、3.4、8.4 | 時段清單、容量上限、額滿拒絕 |
| `review-permissions.test.js` | 2.5、3.5、8.3 | 訪客收據、Google 身分、評論擁有權、店家回覆 |
| `review-composer.test.js` | 3.5、4.4 | 單筆／多筆可評論訂單的提示與預設選擇 |
| `customer-features.test.js` | 3.7、4.2 | 顧客端延伸功能的綜合驗證（最愛、口味、售完、套餐） |
| `favorites.test.js` | 3.7、5.7 | 我的最愛讀寫、去重與篩選 |
| `menu-options.test.js` | 2.6、3.7 | 口味解析、`id::flavor` key 與名稱還原 |
| `order-notes-reorder.test.js` | 2.2、3.7 | 單品／整筆備註與「再點一次」購物車還原 |
| `guest-cancel-modify.test.js` | 2.3、3.3、3.7 | pending 取消與修改載回購物車、非 pending 拒絕 |
| `order-notify.test.js` | 3.7、5.7 | 通知開關決策、權限請求與提示音 |
| `pickup-countdown.test.js` | 3.7 | 取餐倒數文字、跨午夜與終態停止 |
| `pickup-recommendation.test.js` | 3.7、8.4 | 排隊過長時替代時段推薦 |
| `owner-demo-auth.test.js` | 8.8 | 原型後台示範帳密判斷 |
| `schema-migrations.test.js` | 5.3、8.7 | `schema.sql` 與 migrations 的一致性 |
