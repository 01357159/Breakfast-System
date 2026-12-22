# 軟體設計文件(SDD)

- 專案名稱：北寧路早餐店系統（Breakfast Ordering & Management System）
- 撰寫日期：2026/11/18
- 發展者：林澤曦、黃騰慶、黃顔富、莊全桔、林顥軒
- 文件版本：1.4
- 對應需求文件：[軟體需求文件 (SRD) v0.5](https://hackmd.io/Gl7Z_V16RlenLNzEcprtvA)
- 程式碼倉庫：[github.com/01357159/Breakfast-System](https://github.com/01357159/Breakfast-System)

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
| 1.4 | 針對 12/19–12/22 已提交功能補漏、確認需求→架構→介面→流程→資料一致性、更新 C4 模型向下展開、補失敗回應範例、新增狀態設計、補同時操作/未收到回應流程、標示實作狀態、移除過時文字；依官方 SDD 範本調整表頭、目錄與第 5 章節次（5.1 資料庫 Schema／5.2 檔案結構／5.3 XML / JSON 結構）；附錄 B 增測試案例與執行結果報告 | 2026/12/22 |

---

## 目錄

1. [系統模型與架構 (System Model / System Architecture)](#sdd1)
2. [介面需求與設計 (Interface Requirement and Design)](#sdd2)
3. [流程設計 (Process Design)](#sdd3)
4. [使用者畫面設計 (User Interface Design)](#sdd4)
5. [資料設計 (Data Design)](#sdd5)
   - [5.1 資料庫 Schema](#sdd5-1)
   - [5.2 檔案結構](#sdd5-2)
   - [5.3 XML / JSON 結構](#sdd5-3)
6. [類別圖設計 (Class Diagram)](#sdd6)
7. [實作方案 (Implementation Languages and Platforms)](#sdd7)
8. [設計議題 (Design Issue)](#sdd8)
- [附錄 A：需求追溯表](#sdda)
- [附錄 B：測試案例與結果報告](#sddb)

---

## <span id="sdd1">1. 系統模型與架構 (System Model / System Architecture)</span>

### 1.1 設計概念

「北寧路早餐店系統」解決傳統早餐店在尖峰時段「現場點餐混亂、人工抄單易出錯、顧客無法掌握候餐狀態」的問題。系統讓顧客以手機掃描桌邊 QR Code 或外帶 QR Code，直接瀏覽菜單、加入購物車、選擇取餐時間並送出訂單；店家則在電腦或平板的後台即時接單、更新出餐狀態、維護菜單與回覆評論。

本系統的架構選擇如下：

- **前後端分離的 SPA 架構**：顧客端與店家端都是 React 單頁應用（SPA），由 Vite 建置成靜態檔案，可部署在任何靜態網站託管服務。
- **BaaS 取代自建後端**：後端不另外維運 Node.js／Express 或 Spring Boot 伺服器，而是直接使用 Supabase 提供的 PostgreSQL、PostgREST、Auth 與 Storage。商業邏輯寫成 PostgreSQL 的 PL/pgSQL 函式，前端以 RPC 呼叫。
- **資料庫即權限邊界**：所有業務資料放在 `private` schema，前端角色（`anon`、`authenticated`）不得直接讀寫資料表；只能呼叫 `public` schema 中經過授權的 RPC 包裝函式。這可避免前端繞過商業規則直接改資料。
- **低摩擦訪客點餐**：顧客不需要註冊即可點餐；系統以「裝置收據（receipt）」作為訂單查詢與後續認領的憑證。顧客可使用 email／Google／Facebook／GitHub 登入以跨裝置查看訂單；評論功能才要求登入，以確保評論來自真實用餐者。
- **單一廚房佇列**：內用與外帶共用同一條製作佇列，取餐預估時間與排隊警示都以「所有進行中訂單」計算，符合早餐店只有一個廚房的事實。
- **漸進式擴充**：金流與 LINE 通知等外部服務目前列為選配，架構上以獨立介面預留，不影響核心點餐流程。

> **架構演進**：SRD 原先規劃 Python 後端，架構設計報告則以 Node.js／Express 為示例；實作階段評估後改採 Supabase BaaS。理由是專案規模小、團隊人力有限，BaaS 可同時提供驗證、資料庫、RPC 與檔案儲存，減少自建伺服器與部署維運成本；商業邏輯仍完整保留在 PostgreSQL 函式中，未來若需要自建 API，也可沿用同一組資料表與函式。

### 1.2 系統關聯圖（C4 Context Diagram）

```mermaid
flowchart LR
    customer["👤 顧客<br/>（學生／來店顧客）"]
    staff["👤 店家老闆／店員"]
    system["🍳 北寧路早餐店系統<br/>[Software System]"]
    idp["🔐 身分提供者<br/>Google／Facebook／GitHub（OAuth 2.0）"]
    notify["🔔 通知服務<br/>（未來擴充）"]
    pay["💳 第三方金流<br/>（選配）"]

    customer -->|"掃 QR Code、點餐、查訂單狀態"| system
    staff -->|"登入後台、接單、管理菜單與評論"| system
    system -->|"驗證身分（OAuth 2.0 + PKCE）"| idp
    system -.->|"餐點完成通知"| notify
    system -.->|"線上付款"| pay
```

**說明**（向下展開至 Container）

- 顧客與店家皆為 Person；顧客匿名即可點餐，店家須以列入 `private.owners` 的 Google 帳號登入。Context 層只畫外部 IdP（OAuth 2.0 + PKCE），Supabase Auth 屬 1.3 容器。
- 通知與金流尚未實作，以虛線表示；本圖向下展開至 1.3／1.4。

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
    end

    subgraph supa["Supabase Cloud（BaaS）"]
        auth["Auth<br/>GoTrue＋email／Google／Facebook／GitHub＋PKCE"]
        rest["PostgREST<br/>/rest/v1/rpc/*"]
        fn["PostgreSQL Functions<br/>public wrapper → private logic"]
        db[("PostgreSQL<br/>private schema")]
        storage[("Storage<br/>menu-images bucket")]
    end

    phone --> cust
    desk --> owner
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
| Owner App | React 19、React Router 7、CSS、Vite 8 | 店家登入與權限閘門、即時訂單看板、接受／婉拒／完成訂單、菜單與圖片管理、評論回覆、QR Code 連結、POS 收款、批次操作 |
| Supabase Auth | GoTrue、email／Google／Facebook／GitHub、PKCE | 顧客與店家的身分驗證、JWT session 管理 |
| PostgREST / RPC | HTTPS + JSON | 將前端 RPC 呼叫轉為 PostgreSQL 函式呼叫，統一的 API 邊界 |
| PostgreSQL | PostgreSQL 15+、PL/pgSQL | 訂單、評論、店家權限與商業邏輯；資料放在 `private` schema |
| Storage | Supabase Storage bucket `menu-images` | 儲存菜單餐點圖片，提供公開讀取 URL |

**C4 向下展開關係說明**

- **Context（1.2） → Container（1.3）**：系統下有 Client Tier 與 Supabase Cloud（靜態 SPA、Auth、PostgREST、PostgreSQL、Storage），對應 1.5。
- **Container（1.3） → Component（1.4）**：Customer App 分為 Home、Menu、CartModal、ReviewBoard 等；Owner App 分為權限閘門、Dashboard、Order、Menu、QrCodes 等。
- **Component（1.4） → 類別圖（6.x）**：`orderService`、`menuService`、`pickupService` 等對應 6.x 的類別與方法。

### 1.4 元件圖（Component Diagram）

```mermaid
flowchart LR
    subgraph customer["Customer App（顧客端）"]
        ordersCtx["CustomerOrderProvider／useCustomerOrders"]
        home["Home<br/>取餐方式／桌號"]
        menu["Menu<br/>菜單／購物車／訂單狀態"]
        cart["CartModal<br/>數量／取餐時段"]
        reviews["ReviewBoard / ReviewForm"]
    end

    subgraph owner["Owner App（店家端）"]
        gate["OwnerApp<br/>權限閘門"]
        dashboard["Dashboard<br/>月度報表／今日營收"]
        orders["Order<br/>訂單列表／批次操作／列印提示"]
        pos["POS 收款頁<br/>posKeypad／找零"]
        menuAdmin["Menu<br/>餐點／套餐／optionGroups"]
        qr["QrCodes<br/>前端產生／列印／下載"]
        accounts["帳號管理分頁<br/>owner_accounts"]
        reply["ReviewBoard（owner）"]
    end

    subgraph shared["Shared Frontend Modules"]
        authp["AuthProvider / useAuth"]
        ordersvc["orderService"]
        pickupsvc["pickupService"]
        menusvc["menuService"]
        guest["guestCheckout"]
        batch["batchOrderStatus"]
        report["statisticsReport"]
        qrhist["qrHistory"]
        types["orderTypes（formatOrderNo）／menuData／menuOptions"]
        supa["lib/supabase（rpc）"]
    end

    subgraph be["Supabase Backend（向下展開至 6.3）"]
        rest["PostgREST<br/>/rest/v1/rpc/*"]
        rpc["public RPC Wrappers<br/>SECURITY INVOKER＋GRANT"]
        logic["private PL/pgSQL Functions<br/>SECURITY DEFINER＋is_owner／require_customer"]
        tbl[("private 資料表<br/>orders／reviews／replies／owners／menu_document／likes／daily_type_counters")]
        st[("Storage<br/>menu-images")]
    end

    home --> authp
    home --> ordersCtx
    menu --> ordersCtx
    ordersCtx --> ordersvc
    menu --> cart
    menu --> ordersvc
    menu --> pickupsvc
    menu --> menusvc
    menu --> types
    reviews --> ordersvc
    reviews --> authp
    gate --> authp
    dashboard --> report
    orders --> ordersvc
    orders --> batch
    orders --> pos
    menuAdmin --> types
    qr --> qrhist
    qrhist --> types
    accounts --> supa
    reply --> authp
    ordersvc --> guest
    ordersvc --> supa
    pickupsvc --> supa
    menusvc --> supa
    reviews --> supa
    reply --> supa
    report --> supa
    supa --> rest
    rest --> rpc
    rpc --> logic
    logic --> tbl
    menusvc --> st
```

**元件職責**

- `Home`：依 QR Code 參數鎖定內用桌號或外帶模式，選擇取餐方式後導向菜單。
- `Menu`：載入菜單、維護購物車、計算金額、選擇取餐時段、送出訂單、輪詢自己的訂單狀態；同時支援「內用主單＋外帶子單」。
- `CartModal`：顯示購物車明細、數量加減、取餐識別、盡快取餐或預約時段、送出前確認。
- `ReviewBoard`：公開評論列表、星等統計、撰寫／編輯／刪除自己的評論；店家模式可回覆。
- `OwnerDashboard`：每 5 秒輪詢訂單、接受／婉拒／完成、菜單 CRUD 與圖片、評論與 QR 分頁。`orderService`：封裝 RPC、本機模式與收據認領。`guestCheckout`：兩階段提交與冪等重試。`pickupService`：排程、時段可選性與低庫存。`menuService`：菜單讀寫與 Storage 圖片上傳／刪除。`lib/supabase`：client 與統一 `rpc()` 錯誤處理。
- `CustomerOrderProvider`（`useCustomerOrders`）：顧客端共用訂單輪詢與通知，合併收據／帳號訂單，狀態變更時觸發提示音／桌面通知。顧客端延伸模組：`orderNotify`、`pickupCountdown`、`likes`／`useLikes`、`favorites`、`menuOptions`、`orderHistory`、`reviewSummary`。
- 12/19–12/22 新增：`posKeypad`、`batchOrderStatus`、`statisticsReport`、`QrCodes`／`qrHistory`、`owner/Menu` 套餐與 `optionGroups` 編輯、帳號管理分頁（`owner_accounts`）、`authOptions`。
- **後端鏈路（向下展開）**：`lib/supabase.rpc` → PostgREST `/rest/v1/rpc/*` → `public` RPC wrapper（`SECURITY INVOKER`，逐函式 `GRANT EXECUTE`）→ `private` PL/pgSQL 函式（`SECURITY DEFINER`，檢查 `is_owner()`／`require_customer()`）→ `private` 資料表／`Storage`；函式層次的類別與方法見 6.3。

### 1.5 部署架構

```mermaid
flowchart LR
    user["使用者瀏覽器<br/>Edge / Chrome / Safari"]
    host["Vercel（靜態託管）"]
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
- **背景程式**：無（沒有 cron／worker；輪詢由前端觸發）。

### 1.6 模組與職責彙整

| 模組 | 主要檔案 | 職責 |
| --- | --- | --- |
| 路由與身分 | `src/App.jsx`、`src/auth/*`（`authOptions.js`） | `/admin/*` 導向 `/admin/dashboard`、email／Google／Facebook／GitHub 登入、店家權限判斷、導回網址淨化 |
| 顧客端 | `src/pages/customer/*` | 首頁、菜單（客製化 optionGroups）、購物車、訂單狀態（每日單號、取餐序號、多筆頁籤、倒數、取消／修改、通知開關、線上付款）、隱藏後台入口 |
| 顧客訂單上下文 | `src/pages/customer/CustomerOrderProvider.jsx`、`customerOrderContext.js` | 5 秒輪詢 `guest_orders`、收據／帳號訂單合併、狀態變更通知、`useCustomerOrders()` |
| 店家端 | `src/pages/owner/*` | 權限閘門、兩欄訂單看板、批次操作、列印螢幕提示、POS 收款、月度報表、套餐與菜單、評論、QR 產生器、帳號管理 |
| POS 收款 | `src/pages/owner/posKeypad.js` | 數字鍵盤輸入、最多 7 位、無前導零；找零在 `Order.jsx` PaymentPage（`change = cashValue - total`）、`set_payment_status` 在 `OwnerApp.jsx` |
| 批次操作 | `src/pages/owner/batchOrderStatus.js`、`autoPrint.js` | 逐筆 `set_order_status`、部分失敗保留、新 accepted 自動列印提示 |
| 月度報表 | `src/data/statisticsReport.js`、`src/data/statisticsService.js`、`src/pages/owner/Dashboard.jsx` | `monthly_report` RPC 呼叫在 `statisticsService.js`、圖表刻度、月份切換、本機備援 |
| QR 產生器 | `src/pages/owner/QrCodes.jsx`、`qrHistory.js`、`src/data/tables.js` | 前端產生桌邊碼／外帶碼、列印、下載、桌號清單管理 |
| 資料服務 | `src/data/*`（`orderTypes.js`、`menuData.js`、`menuOptions.js`） | 訂單、菜單、取餐排程、本機儲存、每日單號 `formatOrderNo`、口味／選項價差解析、近期訂單、時段推薦 |
| 評論 | `src/reviews/*` | 評論列表、表單、店家回覆、篩選排序、按讚、摘要統計 |
| 共用工具 | `src/lib/*`、`src/utils/*` | Supabase client、圖片壓縮、通知與提示音、取餐倒數、按讚、我的最愛 |
| 顧客端延伸模組 | `src/utils/orderNotify.js`、`pickupCountdown.js`、`likes.js`、`useLikes.js`、`favorites.js`；`src/data/menuOptions.js`、`orderHistory.js`、`pickupSlots.js`、`customerNav.js`；`src/reviews/reviewSummary.js` | 通知開關與提示音、取餐倒數、按讚與讚數、我的最愛、口味 key、近期訂單與再點一次、替代時段推薦、QR 導流、評論摘要 |
| 資料庫 | `supabase/schema.sql`、`supabase/migrations/*` | Schema、RPC、權限與 16 支增量遷移（皆已提交，見 5.2.2） |
| 測試 | `frontend/tests/*` | 33 檔 156 測項：結帳冪等、每日單號、POS、月度報表、批次操作、QR、權限與 RLS |

---

### <span id="sdd1.7">1.7 需求→架構→介面→流程→資料 一致性對照</span>

本節說明「取餐序號 `pickup_no`」從需求出發，一路對照至架構、介面、流程與資料設計的完整軌道，以確認各章節間無脫節。

| 維度 | 內容 |
| --- | --- |
| **需求 (SRD)** | 店家接受外帶單時產生取餐序號，顧客可在訂單狀態彈窗看到（STA-01（MEN-03 取餐時間相關）；詳見 SDD 3.3.1） |
| **架構 (SDD 1.2–1.4)** | `private.set_order_status` 在 `accepted` 且 `order_type = 'takeout'` 時，算「當日已有取餐序號外帶單數 + 1」，寫入 `private.orders.pickup_no`；`pay_guest_order` 同樣會在狀態變更為 `accepted` 時補號。序號存在 `private.orders.pickup_no`，透過 `order_json()` 回傳，經 `guest_orders`、`owner_orders` 等 RPC 回傳 |
| **介面 (SDD 2.1–2.7 / UI)** | 訂單狀態彈窗 (UI-04) 顯示 `pickupNo` 欄位；`CustomerOrderProvider` 每 5 秒輪詢 `guest_orders`，狀態變更時觸發提示音／桌面通知，顯示取餐序號。店家端訂單卡片 (UI-07) 亦同時顯示 `pickupNo` |
| **流程 (SDD 3.1–3.7)** | 店家接受外帶單 (3.2) 走 `set_order_status accepted` → 後端產生 `pickup_no`；顧客送出後斷線重按 (3.6) 單一 `p_id`/`p_receipt` 僅有一筆訂單（冪等）。時段名額滿時拒絕，符合 3.4 與 3.6 例外 |
| **資料設計 (SDD 5.1)** | `private.orders.pickup_no` 為三位數補零（`lpad((count(*)+1)::text,3,'0')`），僅對 `takeout` 型態產生。`private.daily_type_counters` 僅針對 `dine-in` 與 `takeout` 分開計數。`order_json` 輸出 `pickupNo` 欄位 |

#### 「取餐序號」完整流程說明

1. **觸發**：外帶單送出（`submit_guest_order`，`p_type='takeout'`）後，店家點「接受訂單」（`set_order_status`，`p_status='accepted'`）。
2. **序號**：`private.set_order_status` 檢查 `order_type='takeout'` 且 `pickup_no is null`，取當天 `takeout` 且 `pickup_no is not null` 的 `count(*)+1`，以 `lpad(...,3,'0')` 補零（如 `007`）寫入 `pickup_no`；`pay_guest_order` 由 `pending→accepted` 時補號。
3. **資料流**：`pickup_no` → `order_json()` `pickupNo` → `guest_orders(p_ids[])`／`owner_orders()`。
4. **畫面**：`CustomerOrderProvider` 每 5 秒輪詢，狀態變更時 `orderNotify` 提示音＋Web Notification，彈窗顯示「取餐序號：007」；店家 UI-07 卡片同步顯示。
5. **例外**：名額競態見 3.1／3.4／8.4；斷線重試同 `p_id`/`p_receipt` 僅一筆（`receipt_hash` 冪等，3.6）。

---

## <span id="sdd2">2. 介面需求與設計 (Interface Requirement and Design)</span>

### 2.1 介面總覽

系統沒有自製的 REST Controller，所有後端介面都是 Supabase 的 RPC 函式；前端透過 `supabase.rpc(name, args)` 呼叫，實際連線為 HTTPS POST。下表依「介面提供者 → 介面使用者」整理。

| 編號 | 介面名稱 | 介面提供者 | 介面使用者 | 連結方式 | 輸入資料 | 輸出資料 | 介面描述 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IF-01 | `submit_guest_order` | Supabase PostgreSQL | Menu / CartModal（經 orderService、guestCheckout） | HTTPS POST `/rest/v1/rpc/submit_guest_order` | `p_id`、`p_receipt`、`p_seat`、`p_pickup`、`p_items`、`p_type`、`p_name`、`p_mode`、`p_ref`、`p_parent_id`、`p_note` | 訂單 JSON | 建立內用／外帶訂單；驗證欄位、計算總額、檢查時段名額、分配每日單號 `daily_no`、以收據冪等 |
| IF-02 | `guest_order` | Supabase PostgreSQL | Menu（訂單狀態） | RPC | `p_id`、`p_receipt` | 訂單 JSON | 顧客以收據查詢自己的訂單（舊介面保留、前端未用） |
| IF-03 | `owner_orders` | Supabase PostgreSQL | OwnerDashboard | RPC | 無 | 訂單 JSON 陣列 | 取得全部訂單，依建立時間遞減；需店家權限 |
| IF-04 | `set_order_status` | Supabase PostgreSQL | OwnerDashboard | RPC | `p_id`、`p_status` | `void` | 依狀態機更新訂單；外帶接受時產生取餐序號 |
| IF-05 | `pickup_schedule` | Supabase PostgreSQL | Menu / CartModal | RPC | 無 | 排程 JSON | 回傳預估完成時間、佇列統計與 10 分鐘時段名額 |
| IF-06 | `queue_ahead` | Supabase PostgreSQL | Menu | RPC | 無 | `count`、`takeoutCount`、`dineInCount`、`estimatedMinutes` | 內用＋外帶的進行中訂單統計 |
| IF-07 | `active_order_count` | Supabase PostgreSQL | Menu（排隊警示） | RPC | 無 | `integer` | 目前進行中訂單數（RPC 已備、前端未呼叫） |
| IF-08 | `get_menu` | Supabase PostgreSQL | Menu / OwnerDashboard | RPC | 無 | 菜單 JSON 陣列 | 讀取整份菜單 |
| IF-09 | `save_menu` | Supabase PostgreSQL | OwnerDashboard | RPC | `p_items`（JSON 陣列） | `void` | 以整份菜單為單位儲存；需店家權限 |
| IF-10 | Storage 圖片上傳 | Supabase Storage | Owner Menu | HTTPS POST `/storage/v1/object/menu-images/...` | 圖片 Blob、contentType | 物件路徑、公開 URL | 上傳餐點圖片 |
| IF-11 | Storage 圖片刪除 | Supabase Storage | OwnerDashboard | HTTPS DELETE | `filePath` | `void` | 刪除舊圖片，避免孤兒檔案 |
| IF-12 | 多方式登入 | Supabase Auth | AuthProvider | email／OAuth 2.0 Authorization Code + PKCE | `provider=google`／`facebook`／`github`（OAuth）或 email／password、`redirectTo` | Session（access token、user） | 顧客可用 email／Google／Facebook／GitHub；店家以 Google 帳號搭配 `private.owners` 白名單 |
| IF-13 | `is_owner` | Supabase PostgreSQL | AuthProvider / OwnerApp | RPC | 無 | `boolean` | 判斷目前登入者是否為店家 |
| IF-14 | `claim_order` | Supabase PostgreSQL | ReviewBoard | RPC | `p_id`、`p_receipt` | `void` | 將已完成的訪客訂單認領到目前登入顧客帳號 |
| IF-15 | `my_review_orders` | Supabase PostgreSQL | ReviewBoard | RPC | 無 | 訂單陣列（含 `review_id`） | 列出目前顧客可評論的已完成訂單 |
| IF-16 | `list_reviews` | Supabase PostgreSQL | ReviewBoard | RPC | 無 | 評論陣列（含店家回覆） | 公開評論列表 |
| IF-17 | `save_review` | Supabase PostgreSQL | ReviewForm | RPC | `p_order_id`、`p_rating`、`p_body`、`p_name` | `void` | 新增或更新自己訂單的評論 |
| IF-18 | `delete_review` | Supabase PostgreSQL | ReviewBoard | RPC | `p_id` | `void` | 刪除自己的評論 |
| IF-19 | `reply_review` | Supabase PostgreSQL | ReviewBoard（owner） | RPC | `p_id`、`p_body` | `void` | 店家新增或更新對評論的回覆 |
| IF-20 | `signOut` | Supabase Auth | AuthControls | SDK（HTTPS） | `scope='local'` | `void` | 登出目前瀏覽器 session |
| IF-21 | 本機儲存介面 | 瀏覽器 Web Storage | 資料服務模組 | `localStorage` API | key／value | JSON | 購物車、訂單收據、待送出結帳、本機模式訂單 |
| IF-22 | `AuthContext` | AuthProvider | 所有頁面 | React Context + `useAuth()` | 無 | `user`、`isOwner`、`isCustomer`、`role`、`configured`、`loading`、`error`、`signInWithOAuth`、`signInWithEmail`、`signUpWithEmail`、`requestPasswordReset`、`updatePassword`、`signOut` | 前端身分狀態的共用介面 |
| IF-23 | QR 短網址路由 | React Router | 顧客瀏覽器 | 瀏覽器導覽 | `/t/:tableId`、`/takeout` | 重導向至 `/customer` | 桌邊碼鎖定桌號、外帶碼進入外帶流程 |
| IF-24 | `guest_orders` | Supabase PostgreSQL | Menu（經 `orderService.customerOrders`） | RPC | `p_ids uuid[]`、`p_receipts text[]`（等長，最多 100 組） | 訂單 JSON 陣列 | 批次查詢多筆收據訂單，順序與傳入 `p_ids` 一致；舊的 `guest_order` 介面（IF-02）仍保留 |
| IF-25 | `cancel_guest_order` | Supabase PostgreSQL | Menu（訂單狀態） | RPC | `p_id`、`p_receipt` | 訂單 JSON | 顧客以收據取消自己的 `pending` 訂單，狀態改為 `cancelled` |
| IF-26 | `update_guest_order` | Supabase PostgreSQL | OrderEditor → Menu → orderService.updateGuestOrder | RPC | `p_id`、`p_receipt`、`p_items`、`p_note`（預設 null） | 訂單 JSON | 顧客修改 `pending` 訂單品項／備註；重驗品項並重算總額，非 pending 拒絕 |
| IF-27 | `my_orders` | Supabase PostgreSQL | CustomerOrderProvider／ReviewBoard | RPC | 無 | 訂單 JSON 陣列 | 登入顧客查 `customer_id = auth.uid()` 的訂單，最多 100 筆，需 `account_role() = 'customer'` 且非店家 |
| IF-28 | `set_payment_status` | Supabase PostgreSQL | OwnerApp（付款標記） | RPC | `p_id`、`p_status`（`UNPAID`／`PAID`） | `void` | 店家標記付款狀態；後端再次檢查 `is_owner()` |
| IF-29 | `toggle_like` | Supabase PostgreSQL | Menu／ReviewBoard（經 `utils/likes.js`） | RPC | `p_target_key`、`p_client_id` | `{ liked, count }` | 按讚／取消按讚，目標 key 形式為 `menu:{id}`／`review:{id}`；未設定 Supabase 時用本機備援 |
| IF-30 | `like_counts` | Supabase PostgreSQL | `useLikes` | RPC | `p_target_keys text[]` | `{ [target_key]: count }` | 批次取得指定 key 的讚數；未設定 Supabase 時退回本機 0/1 |
| IF-31 | `monthly_report` | Supabase PostgreSQL | Dashboard（月度報表） | RPC | `p_month date` | 月報 JSON | MAN-03 月度統計；僅店家；只計 `completed` 營收與銷量，按讚以 `menu:{id}` 計 |
| IF-32 | `pay_guest_order` | Supabase PostgreSQL | Menu（線上付款） | RPC | `p_id`、`p_receipt` | 訂單 JSON | 顧客模擬付款；`pending` 直接 `accepted`＋`PAID` 並補外帶取餐序號 |
| IF-33 | `account_role` | Supabase PostgreSQL | AuthProvider / OwnerApp | RPC | 無 | `text` | 判斷目前登入者角色（`customer`／`owner`／`unclassified`；內部呼叫 `private.role_for_user`） |
| IF-34 | `owner_accounts` | Supabase PostgreSQL | 帳號管理分頁 | RPC | `p_role`、`p_provider`、`p_offset`、`p_limit` | `{ total, items }` | 店家依角色與登入方式分頁查詢帳號目錄；僅 allowlist owner |
| IF-35 | `takeout_queue_ahead` | Supabase PostgreSQL | OwnerApp／Menu | RPC | 無 | 外帶佇列統計 | 只讀；外帶進行中訂單統計（RPC 已備、前端未呼叫） |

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
  "dailyNo": 1,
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

**冪等與重試**

- 前端在送出前先產生 `p_id` 與 `p_receipt`，並把收據寫入 `localStorage`。
- 後端以 `(id, receipt_hash)` 查詢；若已存在同一筆訂單，直接回傳既有訂單，不會重複建立或重複佔用時段名額。
- 若前端因網路中斷不確定是否成功，重試時會帶同一組 `p_id`／`p_receipt`，因此最多只會建立一筆訂單。
- 若後端回傳明確的資料驗證錯誤（SQLSTATE `P0001`、`23514`、`23502`、`22003`、`22P02`），前端會清除待送出狀態，允許顧客修正後重新送出。

**失敗回應範例（Supabase RPC 實際形狀與前端處理）**

- Supabase RPC 失敗時回傳的實際物件形狀為 `{ data: null, error: { message, code, details, hint } }`。例如 `p_receipt` 格式不符時，PostgREST 回傳：

```json
{
  "data": null,
  "error": {
    "message": "訂單資料無效",
    "code": "P0001",
    "details": null,
    "hint": null
  }
}
```

- `frontend/src/lib/supabase.js` 的 `rpc(name, args)` 會在 `error` 存在時執行 `throw Object.assign(new Error(error.message), { code: error.code })`，將上例轉成 `Error('訂單資料無效')` 且附帶 `code = 'P0001'`；成功時只回傳 `data`。
- `guestCheckout.submitGuestOrder`  catch 到錯誤後：
  - 若 `error.code` 屬於 `['P0001','23514','23502','22003','22P02']`（明確的資料驗證失敗），**清除待送出結帳狀態**，保留購物車並顯示 `error.message`，讓顧客修正後重新送出；
  - 若屬網路中斷（無上述 code），則**保留同一組 `p_id`／`p_receipt`**，重試時由後端 `(id, receipt_hash)` 冪等檢查回傳原訂單，不會重複建立。
- 常見 SQLSTATE 對照：`P0001`（`raise exception`，如「訂單資料無效」「該時段已滿，請改選」「需要店家權限」）、`23514`（check constraint，如狀態／付款狀態無效）、`23502`（not null 違規）、`22003`（數值超出範圍）、`22P02`（型別輸入語法錯誤）。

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

**成功與失敗範例**

- 成功：`supabase.rpc('set_order_status', { p_id, p_status: 'accepted' })` → `{ data: null, error: null }`；呼叫端隨後執行 `ownerOrders()` 重讀列表，若為外帶單可見新產生的 `pickupNo`，顧客端 5 秒輪詢後同步顯示。
- 失敗（非店家同時操作／狀態機衝突）：

```json
{
  "data": null,
  "error": {
    "message": "訂單狀態已變更，請重新整理",
    "code": "P0001",
    "details": null,
    "hint": null
  }
}
```

- 呼叫端處理：`lib/supabase.rpc` 轉為 `Error('訂單狀態已變更，請重新整理')`（`code='P0001'`）；`orderService.setOrderStatus` 向上拋出，`OwnerApp` 顯示該訊息並重新整理 `owner_orders`，不就地更新快取。批次操作（`batchOrderStatus.runBatchStatusUpdate`）則將該筆記入 `failed`（含 `orderId`／`message`），其餘成功訂單照常完成。

**顧客取消與修改（MEN-13）**

- `public.cancel_guest_order(p_id, p_receipt)` 以訂單 ID＋收據雜湊定位，只接受 `pending` 訂單且必須是該收據本人；成功後將狀態改為 `cancelled`，不計入時段名額，與店家婉拒的 `rejected` 分開。
- `public.update_guest_order(p_id, p_receipt, p_items, p_note)` 同樣只允許 `pending`，後端重新驗證每筆品項（含單品 note ≤50）並重算總額與整筆備註（≤100）；店家一接單進入 `accepted`／`making` 後即鎖定，顧客不能再取消或修改。
- 「修改內容」使用獨立草稿。儲存時檢查最新菜單，再由 `orderService.updateGuestOrder` 以原收據呼叫 `update_guest_order`。放棄修改不送出請求，不影響購物車。
- 草稿保留原訂單的餐點、數量、口味與備註，新增品項沿用點餐頁選項。離線、清空餐點、已下架或價格變更時不能直接儲存。若店家先接單，資料庫會拒絕更新。回應不明時先重新查詢訂單狀態。
- 資料庫依傳入的單價與數量重算總額，保留訂單 ID、每日編號、建立時間與取餐時間。若未設定 Supabase，則更新本機同一筆待接單訂單。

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

- 預估完成時間：`now + 15 分鐘 + Σ 各進行中訂單備餐分鐘`（每筆 `5 + ceil(品項總數量 / 3)`），再無條件進位到 5 分鐘刻度；此為 12/22 提交（e59214d）的工作量估算公式，舊版為 `now + 15 分鐘 + 5 分鐘 × 進行中訂單數`。
- 第一個可預約時段：`now + 30 分鐘`，無條件進位到 10 分鐘刻度。
- 每個時段容量為 6 單；只統計 `pickup_type = 'scheduled'` 且 `status not in ('rejected','cancelled')` 的訂單。
- 時段清單最多列出 24 個，且不跨日。
- 時區固定使用 `Asia/Taipei`。
- 顧客送出預約單時，後端會重新檢查名額，不信任前端畫面顯示的剩餘數量。

**失敗回應範例與呼叫端處理**

- 成功：`supabase.rpc('pickup_schedule')` 回傳 2.4 上方 JSON，`Menu`／`CartModal` 更新時段按鈕與 `remaining`。
- 未設定 Supabase 時，`fetchPickupSchedule` 使用本機排程。已設定但 RPC 失敗時，點餐頁記錄排程錯誤，結帳確認時段失敗會中止送單。
- 送出預約單時若名額已被搶走，則是 `submit_guest_order` 回傳 `P0001`／`「該時段已滿，請改選」`；`guestCheckout` 清除待送出狀態，`Menu` 顯示錯誤並重新呼叫 `pickup_schedule` 更新按鈕。

### 2.5 身分驗證與權限介面

| 介面 | 提供者 | 使用者 | 說明 |
| --- | --- | --- | --- |
| `signInWithOAuth({ provider: 'google' \| 'facebook' \| 'github' })` | Supabase Auth | AuthProvider | 使用 PKCE 流程；登入後導回目前頁面 |
| `signInWithEmail()` / `signUpWithEmail()` | Supabase Auth | AuthProvider | email／密碼登入與註冊 |
| `getSession()` / `onAuthStateChange()` | Supabase Auth | AuthProvider | 初始化 session 並監聽登入狀態 |
| `is_owner()` | PostgreSQL | AuthProvider、OwnerApp | 查詢 `private.owners` 是否包含目前 `auth.uid()` |
| `account_role()` | PostgreSQL | AuthProvider、OwnerApp | 經 `private.role_for_user(auth.uid())` 判斷 `customer`／`owner`／`unclassified` |
| `require_customer()` | PostgreSQL | `claim_order`、`my_review_orders`、`save_review`、`delete_review`、`my_orders` | 檢查已登入且 `account_role() = 'customer'`（具 email／google／facebook／github identity 之一，且非 `private.owners`） |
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
| `guestCheckout` | `submitGuestOrder({ order, storage, call, randomId, randomToken })` | 訂單與相依物件 | 訂單 JSON、`recoveredPrevious` | 兩階段送出與冪等 |
| `reviews` | `getReviewComposerState({ user, isOwner, authError, orders })` | 身分與訂單 | 可評論狀態 | 決定顯示的提示與預設訂單 |
| `auth` | `useAuth()` | 無 | AuthContext | 取得登入者與店家旗標 |
| `orderService` | `cancelGuestOrder(orderId)` | 訂單 ID | 訂單 JSON | 以收據取消 `pending` 單；本機模式直接改 `localStorage` |
| `orderService` | `updateGuestOrder(orderId, items, note)` | 原訂單 ID、品項、整筆備註 | 更新後的訂單 | 讀取原收據並呼叫 IF-26，未設定 Supabase 時更新本機訂單 |
| `orderService` | `myOrders()` | 無 | 訂單陣列 | `my_orders` RPC；查登入顧客跨裝置訂單（最多 100 筆） |
| `orderService` | `payGuestOrder(orderId)` | 訂單 ID | 訂單 JSON | `pay_guest_order` RPC；顧客模擬付款並補外帶取餐序號 |
| `orderService` | `getActiveOrderCount()` | 無 | `integer` | `active_order_count` RPC（RPC 已備、前端未呼叫） |
| `guestCheckout` | `submitCombinedOrders(options)` | 內用主單與外帶子單 | 訂單陣列 | 合併送出兩份購物車 |
| `menuService` | `deleteMenuImage(filePath)` | Storage 物件路徑 | `void` | 刪除舊圖片，避免孤兒檔案 |
| `orderService` | `setPaymentStatus(orderId, status)` | 訂單 ID、`PAID`／`UNPAID` | `void` | `set_payment_status` RPC；供 OwnerApp 標記付款狀態 |
| `CustomerOrderProvider` / `useCustomerOrders` | `refresh()`、`toggleNotify()`、`requestNotification()`、`setPickupRefOverride()` | 無／通知意圖 | `{ orders, notifyEnabled, notificationPermission, ... }` | 合併收據與帳號訂單、5 秒輪詢、狀態變更通知、外帶識別覆寫 |
| `orderNotify` | `notifyOrderUpdate(order)`、`decideNotifyToggle()`、`playNotifySound()`、`unlockNotifyAudio()`、`readNotifyPref()` | 訂單、通知權限 | 通知結果／開關 | Web Notification＋Web Audio 提示音，`NOTIFY_KEY` 控制開關 |
| `pickupCountdown` | `getCountdownText(order, now)`、`getCountdownTarget(order)`、`isPreparingStatus()`、`isTerminalStatus()` | 訂單、目前時間 | 倒數文字 | HH:MM 取餐倒數，支援跨午夜，終態停止 |
| `likes` | `fetchLikeCounts(keys)`、`toggleLike(key)`、`getLikeClientId()` | `menu:{id}`／`review:{id}` key | `{ liked, count }`／計數表 | `like_counts`／`toggle_like` RPC，未設定 Supabase 時以 `localStorage` 備援 |
| `useLikes` | `useLikes(keys)` | 一組目標 key | `{ likes, counts, toggle }` | 批次取得讚數、樂觀切換並同步遠端 |
| `favorites` | `readFavorites()`、`saveFavorites(ids)`、`toggleFavorite(id, list)`、`filterFavoriteItems(items, ids)` | 餐點 ID、`localStorage` | 我的最愛 ID 陣列／篩選結果 | `FAVORITES_KEY = 'favorite_menu_ids'` |
| `orderHistory` | `readRecentOrders()`、`addRecentOrders(orders)`、`buildReorderCart(order, items)`、`buildRestoreCart(order, items)`、`saveReorderCart()`、`restoreCartTarget()` | 訂單、菜單 | 最近 5 筆／可還原購物車 | 首頁「再點一次」載回購物車；略過下架／售完品項 |
| `menuOptions` | `parseFlavorOptions(item)`、`cartItemKey(id, flavor)`、`parseCartItemKey(key)`、`itemDisplayName(name, flavor)`、`flavorFromOrderItemName()` | 餐點名稱／購物車 key | 口味選項、`id::flavor` key | 多口味分開計入購物車並能由歷史訂單還原 |
| `menuData` | `MENU_COMBOS`、`mergeCombos(items)`、`isItemAvailable()`、`isItemSoldOut()`、`isComboAvailable(combo, items)` | 店家菜單 | 合併後菜單／可售性 | 套餐（`originalPrice`／`includes`／`tags`）與 `tags`／`isAvailable` 今日售完判斷 |
| `pickupService` / `pickupSlots` | `findNextAvailableSlot(slots)`、`estimateWaitMinutes(count)`、`SLOT_MINUTES`、`SLOT_CAPACITY` | 排程時段、佇列數 | 最近空位時段／預估分鐘 | 排隊過長時推薦替代預約時段 |
| `reviewSummary` | `averageRating(reviews)`、`latestReviews(reviews, limit)` | 評論陣列 | 平均星等／最近評論 | 菜單頁與評論頁的摘要統計 |
| `ReviewBoard` | `filter`、`sort`、`review:${id}` 按讚 key | 評論列表 | 篩選排序後列表 | 全部／5 星／1–3 星／有回覆；最新／評分高到低／低到高 |

### 2.7 外部介面

| 外部服務 | 介面 | 狀態 | 說明 |
| --- | --- | --- | --- |
| Google／Facebook／GitHub Identity | OAuth 2.0 Authorization Code + PKCE；另支援 email／password | 已使用 | 顧客登入、評論與店家後台登入（店家限 Google＋白名單） |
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
    G --> L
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
    S --> V[每 5 秒輪詢 guest_orders]
    V --> W{訂單狀態}
    W -->|pending| V
    W -->|accepted| V
    W -->|making| V
    W -->|completed 或 rejected 或 cancelled| X([顯示最終狀態])
```

**流程說明**

1. `TableRedirect` 將 `/t/A-01` 轉為 `/customer?mode=dine-in&seat=A-01&tableId=A-01`，外帶碼轉 `/customer?mode=takeout`；QR 進入即鎖定模式與桌號。
2. 點餐頁可見時每 5 秒讀取菜單。首次讀取失敗時使用本機備用菜單，後續同步失敗保留上次載入的資料。購物車依取餐方式與桌號分開，閒置 2 小時清除。
3. 開 CartModal 時重讀排程並每 15 秒更新；進行中達 10 筆顯示 UX 警示（非阻擋）。送出前再確認時段名額，額滿顯示「該時段已滿，請改選」。
4. 成功才清空購物車，失敗保留。訂單彈窗每 5 秒輪詢（NF-06）。內用只走 ASAP；排隊警示僅非預約單。

**關鍵情境說明（12/19 後實際行為）**

- **兩位顧客搶最後一個時段名額**：`submit_guest_order` 的時段檢查是 count-then-insert、非原子鎖；兩筆同時送出可能都讀到 used=5 而都通過（超賣風險），若恰好序列化才可能有一筆收到「該時段已滿」。
- **顧客送出後斷線重按**：同一 `p_id`／`p_receipt` 僅會產生一筆訂單（冪等檢查 `receipt_hash`），重試時會直接回傳既有訂單，不會重複佔用時段名額。
- **外帶取餐序號**：`accepted` 時由 `set_order_status`／`pay_guest_order` 計算當日已有 `pickup_no` 的外帶單數 + 1，以 3 位補零寫入 `pickup_no`（如 `007`）；內用不產生。`daily_no` 則是 `submit_guest_order` 插入前以 `daily_type_counters` 配號，前端 `formatOrderNo` 顯示 D／T（見 1.7、8.10）。
- **顧客線上付款（模擬）**：`pay_guest_order` 當 `status = 'pending'` 時，會標記 `payment_status = 'PAID'` 並同時若為外帶則補取餐序號（同接受訂單邏輯）。

### 3.2 店家接單與出餐流程

```mermaid
flowchart TD
    A([開啟 /admin/dashboard，/admin/* 皆導向此]) --> B{是否設定 Supabase}
    B -->|否| C[本機模式：讀取 localStorage 訂單]
    B -->|是| D{已登入且 is_owner}
    D -->|否| E[顯示權限說明與店家登入（Google＋private.owners 白名單）]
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

- 店家須為 `private.owners` 中的 Google 帳號；訂單列表每 5 秒更新，亦可手動重新讀取。
- 「接受／婉拒」只在 `pending`；「完成訂單」只在 `accepted` 或 `making`。更新期間按鈕停用，後端狀態機拒絕衝突並提示「訂單狀態已變更，請重新整理」。
- 菜單採整份讀寫，5 秒內同步顧客端；圖片先瀏覽器壓縮（最長邊 600 px、JPEG 0.7、上限 5 MB）再上傳 Storage。
- 本圖為核心接單／出餐路徑；批次操作、POS 收款頁（PaymentPage）、顧客線上付款（`pay_guest_order`）、套餐與客製化選項編輯、月度報表、帳號管理、顧客取消（`cancel_guest_order`）與 `making` 狀態另見 2.x／3.3.1／3.7。

**關鍵情境說明（12/19 後實際行為）**

- **店家兩人同時按接受同一筆訂單**：後端狀態機檢查會檢查當下 `status`，若已被其他人更新（由 `set_order_status` 寫入 `accepted`），後者會收到錯誤訊息並提示「訂單狀態已變更，請重新整理」。此時第一人已接受，第二人需重新讀取訂單狀態。
- **顧客線上付款（模擬）`pay_guest_order`**：顧客結帳後，後端 RPC 會將訂單狀態由 `pending` 變更為 `accepted`，同時標記 `payment_status = 'PAID'`，並對於外帶訂單會補取餐序號 `pickup_no`（見 3.3.1 表格）。
- **POS 收款頁（店家）**：支援現金、電子支付（如街口/ LINE Pay）與信用卡輸入。數字鍵盤 `posKeypad.js` 供手動輸入金額，找零邏輯由前端計算。付款狀態標記由 `set_payment_status` RPC 觸發，更新 `payment_status` 為 `PAID`（或 `UNPAID`）。
- **外帶取餐序號**：`accepted` 時由 `set_order_status`／`pay_guest_order` 計算當日已有 `pickup_no` 的外帶單數 + 1，3 位補零寫入 `pickup_no`（見 3.3.1）；內用不產生。`daily_no` 由 `submit_guest_order` 插入前以 `daily_type_counters` 配號，前端 `formatOrderNo` 顯示 D／T（見 1.7、8.10）。
- **已處理但沒收到回應**：若店家接受訂單後網路中斷，伺服器已寫入 `accepted` 且產生 `pickup_no`，顧客端可能因未收到輪詢結果而仍顯示 `pending`；此時顧客重新整理頁面或依 5 秒輪詢即可同步。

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
| `accepted` | 已接單／製作中 | 完成；顧客查看（「店家開始製作」UI 無此鈕，`making` 僅 API 可達） | 外帶單此時取得取餐序號 |
| `making` | 製作中 | 店家完成；顧客查看 | 可選的製作中狀態 |
| `completed` | 已完成 | 顧客評論、店家查看 | 可認領與評論 |
| `rejected` | 已婉拒 | 店家查看 | 不計入時段名額；保留紀錄 |
| `cancelled` | 已取消 | 店家查看 | 顧客在 pending 時取消；不計入時段名額 |

> 補充：`private.orders.status` 的 check constraint 已包含 `pending`、`accepted`、`making`、`completed`、`rejected`、`cancelled` 六種狀態，與 `private.set_order_status` 的允許轉換一致；`cancelled` 由 `cancel_guest_order` 寫入，與店家婉拒的 `rejected` 分開。

### 3.3.1 訂單、付款與退款狀態設計

#### 訂單狀態
與前文（3.3）相同：`pending`、`accepted`、`making`、`completed`、`rejected`、`cancelled` 六種狀態，透過 `private.set_order_status` 進行狀態機轉換；`cancelled` 由 `cancel_guest_order` 寫入（非 `set_order_status`）。

#### 付款狀態
| 欄位 | `private.orders.payment_status` | 說明 |
| --- | --- | --- |
| `UNPAID` | 預設值，顧客結帳前狀態 | 由 `private.set_payment_status` 或 `private.pay_guest_order` 變更 |
| `PAID` | 付款完成標記 | 由店家 `set_payment_status('PAID')` 或顧客線上付款 `pay_guest_order` 觸發 |

**誰會改付款狀態：**
- 店家端：`set_payment_status(p_id, p_status)` RPC，僅 `is_owner()` 通過時可執行，會更新 `private.orders.payment_status`。
- 顧客線上付款：`pay_guest_order(p_id, p_receipt)` RPC，當 `status` 從 `pending` 變更為 `accepted` 時，同時將 `payment_status` 設為 `PAID`。

#### 同時改哪些物件（關鍵路徑）

| 觸發操作 | order.status | payment_status | pickup_no | 備註 |
| --- | --- | --- | --- | --- |
| 店家接受外帶單 (`set_order_status accepted`) | `pending → accepted` | 不變更（維持原值；`set_order_status` 不改付款狀態） | `lpad(count(*)+1,3,'0')` 補零，寫入 `private.orders.pickup_no` | 3.2 流程圖 M 點 |
| 顧客線上付款 (`pay_guest_order`) | `pending → accepted` | `UNPAID → PAID` | `lpad(count(*)+1,3,'0')` 補零（若為外帶且未補號） | 3.6 例外情境 |
| 店家標記付款 (`set_payment_status PAID`) | 無變更（保持原狀） | `UNPAID → PAID` | 保持原狀 | 僅標記付款，不改訂單狀態 |
| 顧客取消 (`cancel_guest_order`) | `pending → cancelled` | 不變更（保留原值） | 不變更（保留原值） | 函式僅執行 `update private.orders set status = 'cancelled'`；因限 `pending`，通常兩者仍為 `UNPAID`／`null` |

#### 退款狀態
- `private.orders.refund_status` 預設 `NOT_REQUIRED`；check constraint 另允許 `PENDING`、`SUCCESS`、`FAILED`、`MANUAL`，但目前沒有任何 RPC 或流程改寫此欄位，故實際上固定為 `NOT_REQUIRED`。
- 若未來串接真實金流，再啟用退款狀態機並與付款流程耦合。

---

### 3.4 外帶時段與佇列計算

**佇列**

- 進行中訂單 = `status in ('pending', 'accepted', 'making')`。
- 內用與外帶共用同一條佇列，因此 `queue_ahead` 會回傳總數、外帶數、內用數與預估分鐘。
- **備餐工作量估算（12/22 提交，commit `e59214d`）**：每筆訂單備餐分鐘 = `5 + ceil(品項總數量 / 3)`（`private.items_prep_minutes(items)`）；`queue_ahead.estimatedMinutes = 15 + Σ 各進行中訂單備餐分鐘`；`pickup_schedule.estimatedReadyAt = now + 同上佇列預估`（無條件進位至 5 分鐘刻度）；ASAP 新單取餐時間另加自身 `items_prep_minutes`。`takeout_queue_ahead.estimatedMinutes` 維持 `訂單數 × 5` 的簡單估算。

**預約時段**

- 每 10 分鐘一檔，每檔最多 6 單。
- 第一個時段 = 現在 + 30 分鐘，對齊 10 分鐘刻度。
- 只列出當天時段，最多 24 檔。
- 送出預約單時，後端重新計算該時段已使用名額；若已滿則拒絕。
- 選擇「盡快」時，`pickup_time` 由後端依 `pickup_estimate()`＋新單自身 `items_prep_minutes` 計算，前端傳入的值會被覆寫。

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

    C->>A: 登入（email／Google／Facebook／GitHub，OAuth 採 PKCE）
    A-->>C: Session / JWT
    R->>DB: claim_order(p_id, p_receipt)
    DB->>DB: 檢查 completed、receipt_hash、customer_id
    R->>DB: my_review_orders()
    DB-->>R: 可評論的已完成訂單
    R->>DB: save_review(p_order_id, p_rating, p_body, p_name)
    DB->>DB: 驗證訂單屬於本人且已完成；upsert（order_id unique）
    R->>DB: list_reviews()
    DB-->>R: 評論列表 + 店家回覆
    R->>DB: reply_review(p_id, p_body)（店家）
    DB->>DB: 驗證 is_owner；upsert（review_id primary key）
```

**規則**

- 只有 `completed` 的訂單可以認領與評論。
- 認領時必須同時提供訂單 ID 與點餐時的收據；收據會在資料庫以 SHA-256 雜湊比對。
- 一筆訂單只能有一則評論（`order_id` unique）；顧客可修改或刪除自己的評論。
- 店家只能回覆，不能修改顧客的星等或內容。
- 評論列表公開可讀，不需要登入；撰寫評論才需要登入（角色為 `customer` 的帳號：email／Google／Facebook／GitHub）。

### 3.6 例外與重試流程

| 情境 | 系統行為 | 顧客看到的結果 |
| --- | --- | --- |
| 網路中斷，但伺服器可能已建立訂單 | 保留 `pending` 收據，重試帶同一組 `p_id`／`p_receipt` | 成功後顯示原訂單，不會重複下單 |
| 後端明確驗證失敗 | 清除 `pending` 狀態 | 顯示錯誤，購物車保留，可修正後重送 |
| 預約時段在送出瞬間額滿 | 後端拒絕；前端重新讀取排程 | 「該時段已滿，請改選」 |
| 瀏覽器離線 | `watchConnection` 監聽 offline／online；點餐頁與其他頁面共用 `StatusBanner` | 顯示資料可能過期，停用送單與儲存修改。重新連線時，已設定 Supabase 的點餐頁等菜單同步成功才顯示已更新 |
| 瀏覽器在線但讀取失敗 | 點餐頁重試菜單同步。其他頁以 `serviceNotice` 監看 `get_menu`、`owner_orders`、`my_orders`、`list_reviews`、`my_review_orders` 的狀態 0 或 5xx | 依 API 分別追蹤。相同讀取成功或最後一次失敗後 8 秒清除對應提示，不將權限錯誤視為離線 |
| Supabase 未設定 | 顧客與店家使用本機資料 | 適合單機展示，不跨裝置同步。瀏覽器離線時仍停用送單 |
| 菜單遠端讀取失敗 | 顧客端退回本機備用菜單，並顯示提示 | 仍可點餐，但可能不是最新菜單 |
| 店家同時操作同一筆訂單 | 後端狀態機檢查失敗 | 「訂單狀態已變更，請重新整理」 |
| 顧客清除瀏覽器資料 | 收據遺失，無法查詢或認領舊訂單 | 需聯絡店家協助 |

### 3.6.1 同時操作與已處理但未收到回應（時序）

**情境 A：兩位顧客搶最後一個預約時段名額**（如實反映 `submit_guest_order` 實際 SQL）

`private.submit_guest_order` 的時段檢查為「`select count(*)` → 若 `used < 6` 則 `insert`」，**非原子鎖／非 `select ... for update`**。因此兩筆併發交易可能先後各自讀到 `used = 5` 後都通過檢查：

```mermaid
sequenceDiagram
    participant C1 as 顧客 A
    participant C2 as 顧客 B
    participant DB as PostgreSQL（submit_guest_order）

    C1->>DB: submit_guest_order(slot 09:00, id A)
    C2->>DB: submit_guest_order(slot 09:00, id B)
    DB->>DB: A 讀取 used = 5，小於 6，允許
    DB->>DB: B 讀取 used = 5，小於 6，允許
    DB-->>C1: 建立訂單 A（dailyNo 遞增、占 1 名額）
    DB-->>C2: 建立訂單 B（dailyNo 遞增、占 1 名額）
    Note over DB: 現況風險：該時段可能出現第 7 筆有效訂單<br/>daily_type_counters 為原子遞增，但時段容量不是
```

> **現況與風險**：此為已實作行為，不是原子鎖；`daily_no` 因使用 `on conflict ... returning last_no` 而不會重複，但時段名額在高度併發下可能超賣一道。若需嚴格限制，後續可於 `submit_guest_order` 對時段列加鎖或改以序列／配額表實作（**已決定但尚未實作**）。

**情境 B：顧客送出後斷線又按一次（同 `p_id`／`p_receipt`）**

```mermaid
sequenceDiagram
    participant C as 顧客 Menu／guestCheckout
    participant DB as PostgreSQL（submit_guest_order）

    C->>DB: 第 1 次 submit_guest_order(p_id, p_receipt)
    Note over C,DB: 伺服器已建立訂單，但回應在網路中遺失
    DB--xC: 回應遺失
    C->>DB: 第 2 次 submit_guest_order(同一 p_id, p_receipt)
    DB->>DB: 以 (id, receipt_hash) 查得既有訂單，直接回傳 order_json
    DB-->>C: 原訂單（前端 `guestCheckout` 設 recoveredPrevious = true）
    Note over DB: DB 只有 1 筆有效紀錄，不重複占時段名額、不重複配 daily_no
```

**情境 C：兩位店家同時按「接受」同一筆訂單**

```mermaid
sequenceDiagram
    participant O1 as 店家 A
    participant O2 as 店家 B
    participant DB as PostgreSQL（set_order_status）

    O1->>DB: set_order_status(p_id, 'accepted')
    O2->>DB: set_order_status(p_id, 'accepted')
    DB->>DB: A 通過 is_owner＋狀態機 pending→accepted；外帶單補 pickup_no
    DB-->>O1: 成功 void
    DB->>DB: B 狀態機發現 status 已非 pending，raise exception
    DB-->>O2: P0001「訂單狀態已變更，請重新整理」
    Note over O2: 呼叫端顯示錯誤並重讀 owner_orders，不覆寫 A 的結果
```

### 3.7 顧客端延伸功能（SRD 0.4 起）

**菜單與客製（MEN-08／MEN-10／MEN-11／MEN-12／MAN-04）**

- 購物車可為每個品項填寫單品備註（≤50 字，存於 `items[].note`），整筆訂單另有 `p_note`（≤100 字）；兩者都隨 `submit_guest_order` 送出，並由 `order_json` 回傳為 `note`／`orderNote`，顧客端與店家端皆可見。
- 品項以 `tags` 顯示徽章、`isAvailable === false` 表示今日售完：售完品項灰階、禁用加購；店家可切換今日售完／恢復供應。多口味品項（如吐司抹醬）由 `menuOptions.cartItemKey` 以 `id::flavor` 形成不同購物車 key，分開計量與計價。
- 我的最愛以 `favorite_menu_ids` 存於 `localStorage`，`favorites.filterFavoriteItems` 提供「我的最愛」分類頁。套餐由 `menuData.MENU_COMBOS` 定義（`price`、`originalPrice`、`includes`、`tags`），經 `mergeCombos` 合併到顧客端菜單；`isComboAvailable` 會檢查內含品項是否售完，任一售完則整份套餐不可點。

**結帳警示與通知（MEN-14／STA-03）**

- 外帶結帳時若進行中訂單達 10 筆仍先顯示排隊警示，並以 `pickupSlots.findNextAvailableSlot` 找出最近有空位的時段推薦給顧客，可一鍵切換為預約時段（原本「返回購物車」與「仍要送出」選項保留）。
- `CustomerOrderProvider` 每 5 秒輪詢並比對前後狀態；狀態變化時 `orderNotify` 播放提示音，並依瀏覽器通知權限決定是否顯示 Web Notification。首次使用須在使用者手勢中解鎖音訊與要求授權，`breakfast_notify_enabled` 可隨時關閉；背景分頁暫停輪詢。

**歷史、倒數與付款（MEN-09／MEN-12／STA-04／STA-05／STA-06）**

- 已完成訂單會彙入 `breakfast_recent_orders_v1`（最多 5 筆）；首頁「再點一次」以 `orderHistory.buildReorderCart` 還原因口味 key 與單品備註，下架或售完品項略過並提示。
- 訂單狀態以 `pickupCountdown` 顯示 HH:MM 取餐倒數，可跨午夜，即將到時顯示提醒；`completed`／`rejected`／`cancelled` 等終態即停止。
- 付款狀態預設 `UNPAID`，由後端 `set_payment_status` 讓店家標記 `PAID`／`UNPAID`，顧客端以 `isPaidOrder` 顯示；多筆進行中訂單由顧客端頁籤切換，共用 `CustomerOrderProvider` 的輪詢結果。佇列與預估仍以內用＋外帶進行中訂單計算（STA-06）。

**取消與修改（MEN-13）**

- 取消與修改分開處理。「取消訂單」呼叫 `cancel_guest_order`。已取消或已婉拒的訂單不再顯示預估完成時間。
- 「修改內容」開啟 `OrderEditor`，原單繼續等待接單。「儲存修改」呼叫 `update_guest_order`，成功後再查詢狀態。若要放棄，只需關閉草稿。

**評論延伸（REV-03／REV-04）**

- 評論列表可依全部／5 星／1–3 星／有店家回覆篩選，並按最新、評分高到低、低到高排序，無結果顯示空狀態；`reviewSummary` 計算平均星等與最近評論摘要。
- 顧客可對 `review:{id}` 與 `menu:{id}` 按讚／取消，遠端走 `like_counts`／`toggle_like`，未設定 Supabase 時以 `breakfast_likes_v1` 與 `breakfast_like_client_id` 本機備援。

---

## <span id="sdd4">4. 使用者畫面設計 (User Interface Design)</span>

### 4.1 設計原則

- **Mobile First（顧客端）**：顧客端以 420 px 寬的手機卡片為主要版面，置中顯示；桌機瀏覽時呈現手機預覽框，手機瀏覽時滿版。
- **Desktop First（店家端）**：店家端採寬螢幕滿版，訂單卡片以網格排列，適合櫃台電腦或平板。
- **一致色彩**：theme.css：`--brand #c2410c`、`--ink #2a211b`、`--bg #fbf6ec`；內用藍／外帶橘仍以現有樣式為主。
- **低認知負擔**：顧客端每次只顯示一個主要動作（選餐 → 購物車 → 送出），店家端以狀態按鈕引導下一步。
- **即時回饋**：載入中、送出中、錯誤、成功都有明確文字；錯誤使用 `role="alert"`，狀態使用 `role="status"`。
- **可辨識的狀態**：等待接單、已接單／製作中、已完成、已婉拒都有不同顏色與文字，不只靠顏色區分。

### 4.2 畫面清單

| 編號 | 畫面 | 路由 | 使用者 | 主要內容 | 狀態 |
| --- | --- | --- | --- | --- | --- |
| UI-01 | 顧客首頁 | `/customer` | 顧客 | 店名、登入入口、內用桌號或外帶模式、開始點餐、查看評價、隱藏後台入口（logo 3 秒連點 5 下） | 已實作 |
| UI-02 | 菜單與點餐 | `/customer/menu` | 顧客 | 分類導覽、搜尋、餐點卡片、數量加減、購物車浮動列；`tags` 徽章、今日售完灰階禁用、我的最愛分類、口味／容量／甜度／冰塊／加料與必選單選群組、套餐顯示（`originalPrice`／`includes`）與可售性、餐點按讚與平均星等摘要 | 已實作 |
| UI-03 | 購物車彈窗 | 以 Modal 呈現 | 顧客 | 品項明細、數量調整、刪除、取餐識別、盡快／預約時段、總金額、送出；單品備註、整筆備註、多口味品項、排隊過長警示與替代時段推薦 | 已實作 |
| UI-04 | 訂單狀態彈窗 | 以 Modal 呈現 | 顧客 | 每日單號（`formatOrderNo`：D01／T01）、下單時間、狀態、取餐時間、取餐序號 `pickupNo`、品項、總金額、重新整理；多筆進行中訂單頁籤、取餐倒數、通知／提示音開關；外帶結帳時可選線上付款（模擬）；訂單狀態彈窗顯示付款狀態與 pending 取消／修改 | 已實作 |
| UI-05 | 評論頁 | `/customer/reviews` | 顧客 | 平均星等、星等分布、評論列表、撰寫／編輯／刪除、店家回覆；依星等／有回覆篩選、排序、空狀態、評論按讚與讚數 | 已實作 |
| UI-06 | 後台登入 | `/admin/*` 一律導向 `/admin/dashboard` | 店家 | `pages/owner1` 原型帳密表單已非入口；正式版由 OwnerApp 閘門以 Google／OAuth 登入與 `private.owners` 白名單驗證 | 已實作 |
| UI-07 | 即時訂單看板 | `/admin/dashboard` | 店家 | 今日營收、完成筆數、內用／外帶篩選、兩欄訂單卡片（pending／accepted-making）、每日單號與取餐序號、接受／婉拒／完成／批次操作、後台列印單（螢幕提示） | 已實作 |
| UI-08 | 餐點管理 | `/admin/dashboard` 分頁 | 店家 | 新增／編輯表單、分類、價格、描述、圖片上傳與預覽、上下架、標籤、今日售完開關、套餐建立／編輯與 `optionGroups` 設定 | 已實作 |
| UI-09 | 顧客評論管理 | `/admin/dashboard` 分頁 | 店家 | 評論列表、星等、回覆表單 | 已實作 |
| UI-10 | QR Code 連結 | `/admin/dashboard` 分頁 | 店家 | 外帶碼、各桌桌邊碼、複製連結、列印（`window.print()`） | 已實作 |
| UI-11 | 排隊過長警示 | 以 Modal 呈現 | 顧客 | 目前訂單數、預估等待、仍要送出／返回、替代時段推薦 | 已實作 |
| UI-12 | POS 收款頁 | `/admin/dashboard` 訂單管理分頁內「結帳」子頁 | 店家 | 現金／電子支付／信用卡、數字鍵盤 `posKeypad.js`、找零、付款狀態 `set_payment_status`（UNPAID/PAID） | 已實作 |
| UI-13 | 月度報表 | `/admin/dashboard` 分頁（MAN-03） | 店家 | 月度統計圖表、營收、完成筆數、各餐點銷售額、最多人按讚餐點 | 已實作 |
| UI-14 | QR 產生器 | `/admin/dashboard` 分頁（QR Codes） | 店家 | 桌邊碼／外帶碼產生、列印、下載 | 已實作 |
| UI-15 | 帳號管理 | `/admin/dashboard` 分頁（owner-account） | 店家 | 角色查詢、email／Google／Facebook／GitHub 帳號列表 | 已實作 |
| UI-16 | 登入頁改版 | `/customer` 登入入口 | 顧客／店家 | email／Google／Facebook／GitHub 登入選項、店家白名單驗證；首頁 logo 3 秒內連點 5 下為隱藏後台入口 | 已實作 |

### 4.3 主要畫面示意

以下為現行系統畫面（本機展示模式截圖；顧客端手機 390px、店家端桌機 1440px）。

**顧客首頁（UI-01）**

![顧客首頁](https://hackmd.io/_uploads/Bk3ss4_ZQx.png)

- 上方為店名與「登入／註冊」；中央可切換內用／外帶並顯示桌號（此為預設 A-00；由 QR Code 進入則鎖定桌號）；下方為「內用點餐」與「查看顧客評價」。

**菜單瀏覽與點餐（UI-02）**

![菜單](https://hackmd.io/_uploads/Syrhj4u-7e.png)

- 上方分類導覽列可快速跳轉（含搜尋）；餐點以卡片呈現名稱、描述、價格、圖片與數量加減（含套餐內含品項與按讚數）；底部固定顯示已選數量、總金額與購物車入口。

**購物車彈窗（UI-03）**

![購物車](https://hackmd.io/_uploads/ryTBbE_W7e.png)

- 以彈窗列出品項與數量調整；外帶需填寫取餐識別；可選「盡快取餐」或「預約時段」；底部顯示桌號、總金額與送出按鈕。

**訂單狀態（UI-04）**

![訂單狀態](https://hackmd.io/_uploads/HJfL-4u-Xx.png)

- 顯示每日單號（D01／D02）、下單時間、狀態標籤、預估取餐時間、付款狀態、品項與備註、總計；每 5 秒自動更新。

**顧客評論（UI-05）**

![顧客評論](https://hackmd.io/_uploads/rJC3s4_b7g.png)

- 平均星等與星等分布、評論列表、篩選（全部／5 星／1–3 星／有店家回覆）與排序、店家回覆、按讚；已登入顧客可撰寫／編輯評論。

**後台登入（UI-06）**

![後台登入](https://hackmd.io/_uploads/SkZ6jEO-mg.png)

- 未登入時顯示權限閘門（「請使用已授權的店家帳號登入」＋「店家登入」按鈕）；正式版由 OwnerApp 以 email／Google／Facebook／GitHub＋`private.owners` 白名單驗證，`/admin/*` 一律導向 `/admin/dashboard`。

**即時訂單與營業看板（UI-07）**

![後台](https://hackmd.io/_uploads/SJcU-4OWml.png)

- 上方分頁列：訂單管理、餐點管理、顧客評論、QR Code、檢視月度報表（另含帳號分類）；「今日總營收」與「已完成訂單筆數」位於檢視月度報表分頁；訂單管理為雙欄看板＋批次操作。

**菜單管理（UI-08）**

![菜單管理](https://hackmd.io/_uploads/Hy4PbVObXx.png)

- 上方為新增／編輯表單（名稱、分類、價格、描述、標籤、供應狀態、客製化選項、圖片）；下方為現有餐點列表。

**POS 收款（UI-12）**

![POS 收款頁](https://hackmd.io/_uploads/BkJPWNubXx.png)

- 左側訂單明細與總金額；右側付款方式（現金／電子支付／信用卡）、實收金額數字鍵盤與找零、確認收款。

**QR Code 產生器（UI-14）**

![QR Code 產生器](https://hackmd.io/_uploads/S1dDZ4dW7e.png)

- 輸入桌號或勾選外帶 QR Code，產生後可複製連結、列印或下載 PNG；下方為已產生的 QR Code 清單。

**月度報表（UI-13）**

![檢視月度報表](https://hackmd.io/_uploads/HkpPW4_bme.png)

- 今日總營收與已完成訂單筆數、月份切換、總收入、訂單數、最多人按讚餐點與每日營收圖表。

> **待補畫面**：UI-09～UI-11、UI-15、UI-16（評論管理／排隊警示／帳號管理／登入頁改版）未附圖（需連線 Supabase 或登入之畫面），內容見 4.2。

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

- **斷點**：顧客端 `max-width 540／541px`（卡片寬 420px，桌機顯示手機預覽框）；店家看板切換 `959／960px`。
- **語意標籤**：取餐方式使用 `role="radiogroup"` 與 `role="radio"`；導航使用 `nav`；訂單卡片使用 `article`；評論列表使用 `aria-label`。
- **狀態通知**：載入與成功使用 `role="status"`；錯誤使用 `role="alert"`，讓螢幕閱讀器能朗讀。
- **鍵盤操作**：所有按鈕與表單可用鍵盤操作；Modal 關閉按鈕有 `aria-label`。
- **對比與字級**：主要文字與背景對比符合 WCAG AA；價格與狀態使用粗體，避免只以小字呈現。
- **圖片替代文字**：餐點圖片提供 `alt`；裝飾性圖示使用 `aria-hidden="true"`。

---

## <span id="sdd5">5. 資料設計 (Data Design)</span>

### <span id="sdd5-1">5.1 資料庫 Schema</span>

#### 5.1.1 設計原則

- **私有 Schema**：業務資料放在 `private`，避免透過 PostgREST 直接暴露。
- **RPC 為唯一入口**：前端只能呼叫授權的函式，函式內部檢查身分與狀態。
- **JSONB 保存訂單快照**：訂單品項以 JSONB 保存下單當時的名稱、單價、數量與小計，避免菜單改價後影響歷史訂單。
- **時間統一**：資料庫以 `timestamptz` 儲存，輸出時轉為 `Asia/Taipei`。
- **可追溯**：訂單保留 `created_at`、`receipt_hash`、`status`、`pickup_no` 與 `parent_order_id`。
- **個資最小化**：訪客訂單不強制收集姓名與電話；外帶僅使用取餐識別（例如姓氏或手機末三碼）。

#### 5.1.2 ER 圖

```mermaid
erDiagram
    AUTH_USERS ||--o| OWNERS : "user_id"
    AUTH_USERS |o--o{ ORDERS : "customer_id"
    AUTH_USERS ||--o{ REVIEWS : "customer_id"
    AUTH_USERS ||--o{ REPLIES : "owner_id"
    ORDERS ||--o| REVIEWS : "order_id"
    REVIEWS ||--o| REPLIES : "review_id"
    ORDERS ||--o{ ORDERS : "parent_order_id"
    DAILY_TYPE_COUNTERS }o..o{ ORDERS : "概念關聯（day, order_type 計數，非 FK）"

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
        text order_note
        text payment_status
        integer daily_no
    }
    DAILY_TYPE_COUNTERS {
        date day PK
        text order_type PK
        integer last_no
    }
    LIKES {
        text target_key PK
        uuid client_id PK
        timestamptz created_at
    }
    MENU_DOCUMENT {
        integer id PK
        jsonb items
        timestamptz updated_at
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

#### 5.1.3 資料表設計

> `supabase/schema.sql` 已包含全數 migrations 的結果（等同最新結構）；全新安裝只執行 `schema.sql` 即可，既有環境才需依序補跑尚未套用的 `supabase/migrations/*.sql`（見 5.2.2 清單）。

##### `private.owners`（店家名單）

| 欄位 | 型別 | 限制 | 說明 |
| --- | --- | --- | --- |
| `user_id` | uuid | PK，FK → `auth.users(id)`，`on delete cascade` | 具備店家權限的 Google 帳號 |

##### `private.orders`（訂單）

| 欄位 | 型別 | 限制 | 說明 |
| --- | --- | --- | --- |
| `id` | uuid | PK | 由前端產生，搭配收據作為冪等鍵 |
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
| `daily_no` | integer | 遷移新增，每日簡單單號（內用 D01…、外帶 T01…；由前端 `formatOrderNo` 依 `orderType` 加前綴），由 `private.daily_type_counters` 維護 |

##### `private.daily_counters`（每日簡單單號總計，舊版）

| 欄位 | 型別 | 限制 | 說明 |
| --- | --- | --- | --- |
| `day` | date | PK | 日期（Asia/Taipei） |
| `last_no` | integer | not null | 當天最後一次分配的單號（未區分型態） |

> 此表僅由 `20261222_daily_order_no.sql` 建立在既有環境，現行函式已不引用（`type_daily_order_no.sql` 之後由 `private.daily_type_counters` 取代）；`schema.sql` 全新安裝不包含此表。

##### `private.daily_type_counters`（每日單號分類計數）

| 欄位 | 型別 | 限制 | 說明 |
| --- | --- | --- | --- |
| `day` | date | not null | 日期 |
| `order_type` | text | check (`in ('dine-in','takeout')`) | 訂單型態 |
| `last_no` | integer | not null | 當天該型態最後一次分配的單號 |
| — | — | PK `(day, order_type)` | 每日每型態一列 |

> 內用（D01…）與外帶（T01…）各自獨立計數，詳見 `20261222_daily_order_no.sql` 與 `20261222_type_daily_order_no.sql` 遷移腳本；`formatOrderNo` 實際以前綴 `D`／`T` 顯示（migration 註解所稱 B01 與程式不一致，以程式為準）。

##### `menu_document` 客製化 optionGroups 說明

菜單項目支援口味與加料的客製化選項（`optionGroups`），結構說明如下：

- 單選項組：`type: 'single'`，`required: true`，包含多個 `choices`（如 `口味`：黑胡椒、蘑菇；`抹醬`：奶油、草莓等）。
- 必選單選群組：當項目具有 `required: true` 的 `optionGroups` 時，顧客必須至少選擇一個選項，否則無法結帳。
- 現有品項對應（依 `20261222_menu_categories_options.sql` 與 `20261222_menu_option_cleanup.sql` 遷移）：
  - `305`（法式吐司）：僅抹醬單選群組（奶油、草莓、花生、椰香、巧克力），無加料（由 cleanup migration 移除）。
  - `306`（法式吐司火腿/培根）：口味單選群組（火腿、培根）+ 既有加料群組。
  - `501`（鐵板麵）：口味單選群組（黑胡椒、蘑菇）+ 既有加料群組。
  - `321`、`323`：分類改為 toast（未另移除 `optionGroups`；兩者原本即無此欄位）。
  - 其餘小點／炸物等不適合的加料選項由 `20261222_menu_option_cleanup.sql` 清理。
- 客製化選項會透過 `menuOptions.js` `parseFlavorOptions` 與 `cartItemKey` 進行前端解析與購物車 key 形成。

---
##### `private.reviews`（評論）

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

##### `private.replies`（店家回覆）

| 欄位 | 型別 | 限制 | 說明 |
| --- | --- | --- | --- |
| `review_id` | uuid | PK、FK → `private.reviews(id)`，`on delete cascade` | 一則評論一則回覆 |
| `owner_id` | uuid | not null、FK → `auth.users(id)` | 回覆的店家 |
| `body` | text | 長度 1–1000 | 回覆內容 |
| `updated_at` | timestamptz | 預設 `now()` | 更新時間 |

##### `private.menu_document`（菜單文件）

| 欄位 | 型別 | 限制 | 說明 |
| --- | --- | --- | --- |
| `id` | integer | PK，`check (id = 1)` | 固定單一文件 |
| `items` | jsonb | not null，預設 `'[]'`，`jsonb_typeof = 'array'` | 整份菜單 JSON 陣列 |
| `updated_at` | timestamptz | not null，預設 `now()` | 最後更新時間 |

> 已啟用 RLS，並撤銷 `public`／`anon`／`authenticated` 直接權限；只透過 `get_menu`／`save_menu` RPC 讀寫。

##### `private.likes`（按讚）

| 欄位 | 型別 | 限制 | 說明 |
| --- | --- | --- | --- |
| `target_key` | text | not null，`length(trim(...))` 1–100 | 目標 key，形式為 `menu:{id}`／`review:{id}` |
| `client_id` | uuid | not null | 每位顧客瀏覽器的穩定 UUID（非登入身分） |
| `created_at` | timestamptz | not null，預設 `now()` | 按讚時間 |
| — | — | PK `(target_key, client_id)` | 同一目標同一顧客只能有一筆 |

> 已啟用 RLS，並撤銷 `public`／`anon`／`authenticated` 直接權限；只透過 `toggle_like`／`like_counts` RPC 讀寫；未設定 Supabase 時前端以 `localStorage` 備援。

##### 菜單資料（Menu Document）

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

> 套餐欄位（`originalPrice`、`includes`）以 `category: 'combo'` 存在菜單 JSON 中；店家端套餐建立／編輯（MAN-04）已實作，新建／編輯的套餐存入 `menu_document`，前端再以 `mergeCombos` 補上 `MENU_COMBOS` 預設套餐；`isComboAvailable` 檢查內含品項可售性。

#### 5.1.4 索引設計

| 索引 | 資料表 | 欄位 | 用途 |
| --- | --- | --- | --- |
| `orders_customer_idx` | `private.orders` | `customer_id` | 查詢顧客自己的訂單 |
| `orders_created_idx` | `private.orders` | `created_at desc` | 店家訂單列表、今日營收 |
| `orders_takeout_queue_idx` | `private.orders` | `created_at`（partial：`order_type = 'takeout'`） | 外帶佇列 |
| `reviews_customer_idx` | `private.reviews` | `customer_id` | 查詢顧客自己的評論 |
| `reviews.order_id` | `private.reviews` | unique | 一單一評 |
| `replies.review_id` | `private.replies` | primary key | 一評一回覆 |

#### 5.1.5 RPC 與權限矩陣

| RPC | `anon` | `authenticated` | 店家必要 | 主要檢查 |
| --- | --- | --- | --- | --- |
| `submit_guest_order` | 可 | 可 | 否 | 欄位驗證、時段容量、收據冪等 |
| `guest_order` | 可 | 可 | 否 | 訂單 ID＋收據雜湊 |
| `pickup_schedule` | 可 | 可 | 否 | 只讀 |
| `queue_ahead` | 可 | 可 | 否 | 只讀 |
| `active_order_count` | 可 | 可 | 否 | 只讀 |
| `list_reviews` | 可 | 可 | 否 | 只讀 |
| `is_owner` | 不可 | 可 | 否 | 查詢 `private.owners` |
| `owner_orders` | 不可 | 可 | 是 | `is_owner()` |
| `set_order_status` | 不可 | 可 | 是 | `is_owner()`＋狀態機 |
| `claim_order` | 不可 | 可 | 否 | `require_customer()`＋收據 |
| `my_review_orders` | 不可 | 可 | 否 | `require_customer()` |
| `save_review` | 不可 | 可 | 否 | `require_customer()`＋本人已完成訂單 |
| `delete_review` | 不可 | 可 | 否 | `require_customer()`＋本人評論 |
| `reply_review` | 不可 | 可 | 是 | `is_owner()` |
| `get_menu` | 可 | 可 | 否 | 只讀（已於 `schema.sql` 與 migrations 補齊並通過整合測試） |
| `save_menu` | 不可 | 可 | 是 | `is_owner()`（已於 `schema.sql` 與 migrations 補齊並通過整合測試） |
| `guest_orders` | 可 | 可 | 否 | `p_ids`／`p_receipts` 等長且 ≤100；逐筆比對收據雜湊 |
| `cancel_guest_order` | 可 | 可 | 否 | 收據雜湊＋僅 `pending`；寫入 `cancelled` |
| `update_guest_order` | 可 | 可 | 否 | 收據雜湊＋僅 `pending`；重驗品項、重算總額 |
| `my_orders` | 不可 | 可 | 否 | `require_customer()`（角色為 customer、非店家）；`customer_id = auth.uid()` |
| `set_payment_status` | 不可 | 可 | 是 | `is_owner()`＋`p_status in ('UNPAID','PAID')` |
| `toggle_like` | 可 | 可 | 否 | `target_key` 長度 1–100、`client_id` 不可空 |
| `like_counts` | 可 | 可 | 否 | 批次 key 彙總；只讀 |
| `monthly_report` | 不可 | 可 | 是 | `is_owner()`（MAN-03 月度統計） |
| `pay_guest_order` | 可 | 可 | 否 | 欄位驗證、狀態機 `pending → accepted`、補取餐序號 |
| `account_role` | 不可 | 可 | 否 | 查詢 `customer`／`owner`／`unclassified`（`private.account_role()` → `private.role_for_user(auth.uid())`） |
| `owner_accounts` | 不可 | 可 | 是 | `is_owner()`，分頁查詢店家帳號 |
| `takeout_queue_ahead` | 可 | 可 | 否 | 只讀；外帶佇列統計 |

#### 5.1.6 資料保留與備份

- 依 SRD NF-03／NF-04，菜單、銷售記錄、評分與評論至少保留 2 個月。
- 正式環境使用 Supabase 的每日備份與 Point-in-Time Recovery（依方案而定）。
- 訂單與評論不因菜單改價或下架而刪除；菜單品項以 `available` 標記下架，保留歷史參照。
- 顧客若清除瀏覽器收據，仍可由店家透過訂單編號協助查詢；收據本身不儲存於資料庫，只儲存雜湊。


### <span id="sdd5-2">5.2 檔案結構</span>

#### 5.2.1 Storage 結構

```text
menu-images/
  └── {menuItemId}/
        └── {uuid}.jpg
```

- Bucket 名稱：`menu-images`。
- 每次上傳使用新的 UUID 檔名，避免覆蓋舊圖與 CDN 快取問題。
- 上傳成功後取得公開 URL，寫入菜單 JSON 的 `image` 與 `imagePath`。
- 更新餐點圖片成功後，會嘗試刪除舊的 `imagePath`；若刪除失敗只記錄 console，不影響主要流程。

#### 5.2.2 專案目錄結構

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
│   │   ├── data/                       # orderService、menuService、pickupService、guestCheckout、orderTypes、menuData、menuOptions、tables、statisticsReport、statisticsService、qrHistory、menuEditor、orderBoard、orderSort、autoPrint
│   │   ├── pages/owner/                # OwnerApp、Order、Menu、QrCodes、Dashboard、AccountDirectory、posKeypad、batchOrderStatus、demoAuth
│   │   ├── reviews/                    # ReviewBoard、ReviewForm、reviewComposerState
│   │   ├── lib/supabase.js             # Supabase client 與 rpc()
│   │   └── utils/imageUtils.js         # 圖片壓縮
│   ├── tests/                          # checkout、pickup、review、owner-batch、pos-keypad、daily-order-no 等測試
│   ├── vercel.json                     # SPA fallback rewrites
│   ├── package.json
│   └── vite.config.js
├── supabase/
│   ├── schema.sql                      # 全新環境的基礎 Schema 與 RPC
│   └── migrations/                     # 增量變更（共 16 支，見下方清單）
└── .gitignore
```

**migrations 清單（依檔名排序，16 支皆已提交）**

| 序 | 檔案 | 重點 |
| --- | --- | --- |
| 1 | `20261117_add_order_type.sql` | `order_type` 欄位 |
| 2 | `20261118_qr_modes_and_takeout_queue.sql` | QR 模式與外帶佇列 |
| 3 | `20261118_queue_includes_dine_in.sql` | 佇列含內用 |
| 4 | `20261216_order_notes.sql` | 單品／整筆備註 |
| 5 | `20261217_guest_cancel_modify.sql` | `cancel_guest_order`／`update_guest_order` |
| 6 | `20261218_guest_orders_batch.sql` | `guest_orders` 批次查詢 |
| 7 | `20261218_menu_storage.sql` | `get_menu`／`save_menu` 與 `menu-images` bucket |
| 8 | `20261219_customer_features.sql` | `payment_status`、`my_orders`、`set_payment_status`、`private.likes` |
| 9 | `20261220_monthly_report.sql` | `monthly_report` RPC |
| 10 | `20261222_daily_order_no.sql` | `daily_no`、`private.daily_counters` |
| 11 | `20261222_guest_online_payment.sql` | `pay_guest_order` |
| 12 | `20261222_menu_categories_options.sql` | 分類與 `optionGroups` 客製化 |
| 13 | `20261222_menu_option_cleanup.sql` | 清理不適合的加料選項（部分品項移除 `optionGroups`） |
| 14 | `20261222_roles_and_accounts.sql` | `role_for_user`、`account_role`、`owner_accounts`、`require_customer` |
| 15 | `20261222_type_daily_order_no.sql` | `private.daily_type_counters`（D／T 分開，並重新編號既有 `daily_no`） |
| 16 | `20261222_workload_estimate.sql` | 備餐工作量估算：`items_prep_minutes`、`pickup_estimate` 公式更新（見 3.4） |

> 全部 16 支已提交（#13 `menu_option_cleanup` 為 commit `7c9b185`、#16 `workload_estimate` 為 commit `e59214d`）。`workload_estimate` 已完成並含測試（`pickup-schedule.test.js`、`pickup-recommendation.test.js`）。

### <span id="sdd5-3">5.3 XML / JSON 結構</span>

#### 5.3.1 重要 JSON 結構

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

#### 5.3.2 前端本機資料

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
| `QR_HISTORY_KEY = 'breakfast_qr_history_v1'` | 店家 QR 產生器的累積桌號清單（`qrHistory.js`／`localStorage`） | 店家手動移除 |
| `breakfast_owner_demo_session` | 本機展示模式（DemoOwnerGate）的店家 session | 登出或清除瀏覽器資料 |

> 收據與待送出 key（`breakfast_guest_receipts_v1`、`breakfast_pending_checkout_v1`）已列於上表；`guest_orders` 批次查詢即由前者取得每批最多 100 組 `{ id, receipt }`。

---

## <span id="sdd6">6. 類別圖設計 (Class Diagram)</span>

### 6.1 前端元件類別圖

> 本圖為 UML class diagram；一般 React 元件以 class 表示，特殊類型以 stereotype 標示（如 `<<React Context>>`；下節模組以 `<<JavaScript>>`、後端函式以 `<<RPC ...>>`／`<<Internal Function>>` 標示）。

```mermaid
classDiagram
    class App {
        +Routes routes
    }
    class AuthProvider {
        -user
        -isOwner
        -isCustomer
        -role
        -configured
        -loading
        -error
        +signInWithOAuth(provider) Promise
        +signInWithEmail(email, password) Promise
        +signUpWithEmail(email, password) Promise
        +requestPasswordReset(email) Promise
        +updatePassword(password) Promise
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
        +change = cashValue - total
    }
    class OwnerMenu {
        +menuItems
        +form
        +handleImageChange()
    }
    class QrCodes {
        +generate(rawLabel)
        +copy(item)
        +download(item)
        +printSingle(item)
        +remove(label)
        +clearAll()
    }
    class posKeypad {
        +applyPosKeypad(value, key) string
    }
    class batchOrderStatus {
        +runBatchStatusUpdate(ids, status, updateFn) result
    }
    class statisticsReport {
        +buildMonthlyReport(orders, month) report
        +niceMax(value) number
    }
    class tables {
        +TABLE_IDS
        +DINE_IN_PATH
        +TAKEOUT_PATH
    }
    class qrHistory {
        +parseQrLabels(raw) string[]
        +upsertQrItem(list, item) list
        +removeQrItem(list, label) list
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
    OwnerDashboard --> QrCodes
    OwnerDashboard --> posKeypad
    OwnerDashboard --> batchOrderStatus
    Dashboard --> statisticsReport
    QrCodes --> qrHistory
    QrCodes --> tables
    OwnerDashboard --> ReviewBoard
```

### 6.2 前端服務類別圖

```mermaid
classDiagram
    class orderService {
        <<JavaScript>>
        +placeOrder(order) Promise
        +customerOrders(seat, pickupRef) Promise
        +payGuestOrder(orderId) Promise
        +ownerOrders() Promise
        +setOrderStatus(id, status) Promise
        +getQueueAhead(options) Promise
        +getActiveOrderCount() Promise
        +claimReceiptOrders() Promise
        +cancelGuestOrder(orderId) Promise
        +updateGuestOrder(orderId, items, note) Promise
        +myOrders() Promise
        +setPaymentStatus(orderId, status) Promise
        +statusLabel(status) string
    }
    class guestCheckout {
        <<JavaScript>>
        +submitGuestOrder(options) Promise
        +submitCombinedOrders(options) Promise
    }
    class pickupService {
        <<JavaScript>>
        +fetchPickupSchedule() Promise
        +isSlotSelectable(slot) boolean
        +isLowStock(slot) boolean
        +formatPickupTime(time) string
    }
    class menuService {
        <<JavaScript>>
        +getRemoteMenu() Promise
        +saveRemoteMenu(items) Promise
        +uploadMenuImage(base64, itemId) Promise
        +deleteMenuImage(filePath) Promise
    }
    class orderTypes {
        <<JavaScript>>
        +ORDER_TYPE
        +ORDER_MODE
        +ORDER_STATUS
        +normalizeOrderType(value) string
        +normalizeMode(value, fallback) string
        +orderModeOf(order) string
        +formatOrderNo(order) string
        +shortOrderId(id) string
        +isPaidOrder(order) boolean
        +statusLabel(status) string
    }
    class supabaseLib {
        <<JavaScript>>
        +supabase
        +rpc(name, args) Promise
    }
    class menuData {
        <<JavaScript>>
        +MENU_CATEGORIES
        +getMenu() array
        +saveMenu(items) void
    }
    class imageUtils {
        <<JavaScript>>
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
    OwnerMenu --> imageUtils : uses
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
        +p_note text
        %% 內部 inline：daily_type_counters upsert 配號 daily_no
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
    class monthly_report {
        <<RPC SECURITY DEFINER>>
        +p_month date
        +execute() jsonb
    }
    class pay_guest_order {
        <<RPC SECURITY DEFINER>>
        +p_id uuid
        +p_receipt text
        +execute() jsonb
    }
    class role_for_user {
        <<Internal Function (private)>>
        +p_user_id uuid
        +execute() text
    }
    class account_role {
        <<Public RPC wrapper (SECURITY INVOKER)>>
        +execute() text
    }
    class my_review_orders {
        <<RPC SECURITY DEFINER>>
        +execute() jsonb
    }
    class owner_accounts {
        <<RPC SECURITY DEFINER>>
        +p_role text
        +p_provider text
        +p_offset integer
        +p_limit integer
        +execute() jsonb
    }
    class get_menu {
        <<RPC>>
        +execute() jsonb
    }
    class save_menu {
        <<RPC>>
        +p_items jsonb
        +execute() void
    }
    class guest_orders {
        <<RPC>>
        +p_ids uuid[]
        +p_receipts text[]
        +execute() jsonb
    }
    class cancel_guest_order {
        <<RPC>>
        +p_id uuid
        +p_receipt text
        +execute() jsonb
    }
    class update_guest_order {
        <<RPC>>
        +p_id uuid
        +p_receipt text
        +p_items jsonb
        +p_note text
        +execute() jsonb
    }
    class my_orders {
        <<RPC>>
        +execute() jsonb
    }
    class set_payment_status {
        <<RPC>>
        +p_id uuid
        +p_status text
        +execute() void
    }
    class toggle_like {
        <<RPC>>
        +p_target_key text
        +p_client_id uuid
        +execute() jsonb
    }
    class like_counts {
        <<RPC>>
        +p_target_keys text[]
        +execute() jsonb
    }
    class delete_review {
        <<RPC>>
        +p_id uuid
        +execute() void
    }
    class active_order_count {
        <<RPC>>
        +execute() integer
    }
    class takeout_queue_ahead {
        <<RPC>>
        +execute() jsonb
    }

    claim_order ..> require_customer : checks
    save_review ..> require_customer : checks
    my_orders ..> require_customer : checks
    delete_review ..> require_customer : checks
    my_review_orders ..> require_customer : checks
    owner_orders ..> is_owner : checks
    set_order_status ..> is_owner : checks
    reply_review ..> is_owner : checks
    save_menu ..> is_owner : checks
    set_payment_status ..> is_owner : checks
    pickup_schedule ..> queue_ahead : reads queue
    monthly_report ..> is_owner : checks
    owner_accounts ..> is_owner : checks
    account_role ..> role_for_user : calls internal
```

> 其他 `private` 內部函式／欄位：`private.order_json`、`private.items_prep_minutes`、`private.pickup_estimate`、`private.account_role`。
> 6.3 圖中類別以 `private` schema 內的 `SECURITY DEFINER` 函式為主體；前端實際呼叫的是同名 `public` wrapper（`SECURITY INVOKER`＋`GRANT EXECUTE`，見 5.1.5）。`require_customer` 實際上只被 `claim_order`、`my_review_orders`、`save_review`、`delete_review`、`my_orders` 使用；圖中標示代表性的檢查關係，其餘 RPC 的權限細節以 5.1.5 權限矩陣為準。`private.pay_guest_order` 與 `private.set_order_status` 各自實作相同的 `pickup_no` 補號邏輯，彼此不呼叫。

### 6.4 類別職責說明

| 類別／模組 | 職責 | 重要設計 |
| --- | --- | --- |
| `AuthProvider` | 管理 Supabase session、`isOwner` 與錯誤狀態 | 登入回呼不直接執行 RPC，避免持有 SDK session lock |
| `Menu` | 顧客點餐主畫面 | 購物車與訂單狀態分離；排程與佇列以時間輪詢 |
| `CartModal` | 購物車與取餐設定 | 只負責呈現與收集輸入，送出邏輯留在 `Menu` |
| `OwnerDashboard` | 店家營運主畫面 | 以 `activeTab` 切換訂單、菜單、評論、QR Code |
| `orderService` | 訂單領域邏輯 | 同時支援 Supabase 與本機模式，讓展示不需要後端 |
| `guestCheckout` | 訪客結帳冪等 | 相依性注入（storage、call、random），方便單元測試 |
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

### 7.2 技術堆疊（前端技術與框架、後端技術與框架、主要函式庫與服務）

- **平台**：響應式 Web 應用（顧客端手機瀏覽器、店家端桌機／平板瀏覽器），見 7.1。
- **前端技術與框架**：React 19、React Router 7、原生 CSS、Vite 8，見 7.3 實作重點。
- **後端技術與框架**：Supabase BaaS（PostgreSQL、PostgREST、Auth、Storage）；商業邏輯以 PL/pgSQL 函式（RPC）實作，無自架伺服器，見 7.4 實作重點。
- **主要函式庫與服務**：`@supabase/supabase-js`（Auth／RPC／Storage）、`qrcode`（前端 QR 產生）、`@electric-sql/pglite`（測試用 PostgreSQL）、`node:test`、ESLint、Canvas API（圖片壓縮）。

| 層次 | 技術 | 版本／說明 |
| --- | --- | --- |
| 前端框架 | React | 19.2.8 |
| 前端建置 | Vite | ^8.3.0（12/22 建置實際 8.3.4） |
| 路由 | React Router DOM | 7.18.4 |
| 樣式 | 原生 CSS（各頁面獨立 CSS 檔） | 手機優先、響應式 |
| 後端平台 | Supabase | Auth、PostgREST、PostgreSQL、Storage |
| 資料庫 | PostgreSQL | 15+（Supabase 託管） |
| 資料庫語言 | PL/pgSQL、SQL | `private` schema 的 RPC |
| 身分驗證 | Supabase Auth | email／Google／Facebook／GitHub；OAuth 採 PKCE、session 持久化；店家限 Google＋`private.owners` 白名單 |
| 圖片處理 | Canvas API | 最長邊 600 px、JPEG 0.7、上限 5 MB |
| 測試 | Node.js Test Runner、PGlite | 前端邏輯與資料庫函式測試 |
| 程式碼品質 | ESLint | React Hooks、React Refresh 規則 |
| 版本控制 | Git / GitHub | 分支與 PR 流程 |

### 7.3 前端技術與框架（實作重點）

- **路由**：`BrowserRouter`；`/t/:tableId` 與 `/takeout` 作為 QR Code 固定入口。
- **狀態管理**：以 React `useState`／`useEffect` 為主，沒有引入 Redux；跨頁面共用除 AuthContext 外，另有 `CustomerOrderContext`（`CustomerOrderProvider`＋`customerOrderContext.js`）供首頁／菜單／評論共用訂單輪詢與通知。
- **資料存取**：頁面透過 `data/*` 的服務模組呼叫 Supabase，不直接寫 `supabase.from(...)`。
- **錯誤處理**：`rpc()` 會把 Supabase error 轉成帶 `code` 的 Error；結帳流程依 SQLSTATE 判斷是否清除待送出狀態。
- **離線備援**：未設定 Supabase 時使用本機菜單與 `localStorage`，方便展示與前端開發。
- **效能**：菜單同步 5 秒、排程 15 秒、訂單狀態 5 秒、評論 15 秒；`document.hidden` 時暫停輪詢（CustomerOrderProvider），OwnerApp 未暫停。

### 7.4 後端技術與框架（實作重點）

- **Schema 隔離**：`private` 存放資料表與商業邏輯；`public` 只放 RPC wrapper。
- **SECURITY DEFINER**：所有需要跨權限的函式都明確 `set search_path = ''`，避免 search path 注入。
- **RLS**：資料表啟用 RLS，並撤銷 `public`、`anon`、`authenticated` 的直接權限。
- **權限授予**：以 `DO` 區塊只針對本專案的函式簽名撤銷與授予，避免影響其他函式。
- **時間**：以 `now() at time zone 'Asia/Taipei'` 計算當日與時段。
- **冪等**：`submit_guest_order` 以 `(id, receipt_hash)` 查詢既有訂單；`save_review` 以 `order_id` unique 做 upsert。
- **狀態機**：`set_order_status` 以 `WHERE status = ...` 實作樂觀鎖。

### 7.5 部署方式

1. 在 Supabase 建立專案，於 SQL Editor 執行 `supabase/schema.sql`（全新安裝只跑這一份即可，已包含全數 migrations 的結果與最新 RPC 簽名）；既有環境才需依序補跑尚未套用的 `supabase/migrations/*.sql`。
2. 建立 Storage bucket `menu-images`，設定公開讀取（或依需求設定 RLS）。
3. 在 Supabase Auth 設定 Google／Facebook／GitHub Provider（與 email 密碼登入）及授權導回網址。
4. 將店家 Google 帳號的 `user_id` 加入 `private.owners`（店家權限一律以 `private.owners` 白名單判定）。
5. 在靜態託管設定環境變數 `VITE_SUPABASE_URL`、`VITE_SUPABASE_PUBLISHABLE_KEY`。
6. 執行 `npm run build`，將 `dist/` 部署到 Vercel（repo 有 `frontend/vercel.json` rewrites 處理 SPA fallback）。
7. 設定 SPA fallback，確保 `/customer/menu`、`/admin/dashboard` 重新整理不會 404。
8. 以 `/t/A-01`、`/takeout` 產生 QR Code 並列印。

**部署說明（簡要版）**

- **前端**：Vercel 靜態託管，`push main` 觸發 `npm run build`；環境變數（`VITE_SUPABASE_URL`、`VITE_SUPABASE_PUBLISHABLE_KEY`）於 Vercel 設定。SPA fallback 由 `frontend/vercel.json` 的 rewrites 處理。
- **後端**：Supabase BaaS。不需要自架 Node.js／Express 或 Python 伺服器。商業邏輯以 PostgreSQL PL/pgSQL 函式（RPC）實現，透過 PostgREST `/rest/v1/rpc/*` 公開。資料庫 `private` schema 皆啟用 RLS（Row Level Security），前端僅能呼叫被 `GRANT EXECUTE` 的公用 RPC（`public.*`），無法直接對資料表做 CRUD。
- **資料庫**：Supabase 提供的 PostgreSQL。所有業務資料放在 `private` schema，前端 (`anon`、`authenticated`) 僅有 usage 權限，必須透過經過授權的 `public schema` RPC 函式進行讀寫。RLS 政策與函式安全定義請見 SDD 5.1.5 RPC 權限矩陣與 5.1.3 資料表設計。
- **背景程式／排程 worker**：**無**。輪詢（`guest_orders`、`owner_orders`）由前端觸發，無 Cloud Functions／Cron。重新部署前端不影響 `menu-images` 既有圖片。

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
| `review-permissions.test.js` | 訪客收據、customer 身分、評論擁有權、店家回覆權限 |
| `review-composer.test.js` | 單筆／多筆可評論訂單的顯示狀態與提示 |
| `daily-order-no.test.js`、`pos-keypad.test.js`、`monthly-report.test.js`、`owner-batch.test.js`、`owner-auto-print.test.js`、`qr-history.test.js`、`auth-roles.test.js` 等 | 12/22 新增功能（每日單號、POS、月度報表、批次操作、列印提示、QR 清單、角色權限） |
| `order-integration.test.js` | 建立、查詢、接單、取消、原單修改與修改限制 |
| `connection-notice.test.js`、`service-notice.test.js` | 離線與恢復連線、同步失敗、讀取錯誤提示與清理 |

> 代表案例見附錄 B。完整案例與需求追溯見[測試文件](軟體測試文件(TD).md)，各環境的實測結果見[訂單整合測試](docs/order-integration.md)。

---

## <span id="sdd8">8. 設計議題 (Design Issue)</span>

### 8.1 議題 1：訂單狀態即時更新要採用輪詢還是推送？

- **狀態**：已實作（輪詢）
- **議題內容（Issue）**：店家後台與顧客訂單頁需要在狀態變更後 5 秒內更新，應該使用 HTTP 輪詢、Server-Sent Events（SSE）或 WebSocket／Supabase Realtime？
- **背景（Context）**：早餐店尖峰時段訂單變動頻繁，但同時在線的店家通常只有 1–3 人；團隊希望先降低實作與維運複雜度，且 SRD NF-06 只要求 5 秒內同步。
- **考量方案（Alternatives）**：
  1. HTTP 輪詢：前端每 5 秒呼叫 `owner_orders`／`guest_order`。
  2. SSE：伺服器保持長連線，狀態變更時推送。
  3. WebSocket／Supabase Realtime：資料表變更即時推送。
- **決策與理由（Decision and Rationale）**：採用 **HTTP 輪詢**。店家訂單每 5 秒、顧客訂單每 5 秒、菜單每 5 秒、排程與佇列每 15 秒。理由是實作簡單、除錯容易、不需要維護長連線，且目前規模的請求量不會造成負擔；背景分頁會暫停輪詢，降低浪費。
- **後果**：最多 5 秒延遲，訂單量大時讀取增加；未來可改 Supabase Realtime 或 SSE，前端介面不需大改。

### 8.2 議題 2：訪客點餐如何避免重複下單與遺失訂單？

- **狀態**：已實作
- **議題內容（Issue）**：顧客不登入即可點餐，網路不穩定時可能重複送出；重新整理或換裝置後又可能查不到訂單。
- **背景（Context）**：早餐店追求低摩擦，強制註冊會降低轉換率；但訂單涉及金額與時段名額，不能重複建立。
- **考量方案（Alternatives）**：
  1. 強制登入後才能點餐。
  2. 以 session cookie 綁定訪客。
  3. 前端產生訂單 ID 與隨機收據，後端以收據雜湊做冪等。
- **決策與理由（Decision and Rationale）**：採用 **方案 3**。前端在送出前產生 `p_id` 與 32 bytes 隨機收據，先把收據寫入 `localStorage`，再呼叫 RPC；後端以 `(id, receipt_hash)` 查詢，重試時回傳既有訂單。這樣不需要登入，也能避免重複建立。
- **後果**：收據為 bearer token，清除瀏覽器資料需店家協助；存 `localStorage`，XSS 靠 React 跳脫與 CSP 防護。未來可加手機驗證備援。

### 8.3 議題 3：資料庫權限要開放資料表還是只開放 RPC？

- **狀態**：已實作
- **議題內容（Issue）**：Supabase 預設可透過 PostgREST 直接存取資料表；要讓前端直接查詢，或以 RPC 封裝商業邏輯？
- **背景（Context）**：訂單狀態、時段名額、評論擁有權都需要伺服器端檢查；若前端可直接 `update` 訂單，容易繞過規則。
- **考量方案（Alternatives）**：
  1. 開放資料表＋RLS：前端直接 CRUD，以 RLS 限制。
  2. 全部改用 RPC：資料表放在 `private`，只開放授權函式。
  3. 混合：公開資料表開放讀取，寫入走 RPC。
- **決策與理由（Decision and Rationale）**：採用 **方案 2**。`private` schema 的資料表完全撤銷 `anon`／`authenticated` 權限，前端只能呼叫 `public` 的 RPC wrapper；每個函式自己檢查 `is_owner()`、`require_customer()`、訂單狀態與收據。這讓權限邏輯集中，也避免 PostgREST 自動暴露資料表。
- **後果**：開發較慢、不能用 Table Editor 模擬；測試以 PGlite／真實 Supabase 執行 SQL，新增功能需同步更新 GRANT。

### 8.4 議題 4：外帶預約時段容量要如何避免超賣？

- **狀態**：已實作（方案 2，非原子鎖）；嚴格序列化屬已決定但尚未實作
- **議題內容（Issue）**：外帶預約採 10 分鐘一檔、每檔 6 單；兩個顧客同時送出最後一個名額時，如何避免超賣？
- **背景（Context）**：顧客端會先讀取 `pickup_schedule` 顯示剩餘名額，但畫面資料可能過期；真正的名額必須在送出時確認。
- **考量方案（Alternatives）**：
  1. 只信任前端顯示的剩餘名額。
  2. 送出時在資料庫重新 `count`，超過容量就拒絕。
  3. 以資料列鎖定（`SELECT ... FOR UPDATE`）或 PostgreSQL advisory lock 序列化同時送出的請求。
- **決策與理由（Decision and Rationale）**：目前採用 **方案 2**，並在 `submit_guest_order` 內重新計算該時段已使用名額；這已能處理大多數「畫面過期」情況，且實作簡單。對真正同時送出的競態，現階段接受低機率超賣，因為店家規模小、同時送出的機率低。
- **後果**：極端情況可能超過 6 單；嚴格保證可加 advisory lock 或 `pickup_slots` 條件式原子遞增。名額以 `created_at` 台北日期為準，跨日需再測。

### 8.5 議題 5：內用與外帶要走同一條佇列還是分開？

- **狀態**：已實作（12/22 另提交依品項數的備餐工作量估算，公式見 3.4）
- **議題內容（Issue）**：內用與外帶的預估時間與排隊警示，應該分開計算還是合併？
- **背景（Context）**：店內只有一個廚房與有限的煎台；內用顧客與外帶顧客實際上競爭同一批產能。若分開計算，兩邊的預估時間都會失真。
- **考量方案（Alternatives）**：
  1. 內用、外帶各自一條佇列。
  2. 共用一條佇列，但顯示分類數量。
  3. 依餐點品項與製作時間加權。
- **決策與理由（Decision and Rationale）**：採用 **方案 2**。`queue_ahead` 回傳總數、內用數、外帶數與預估分鐘；預估分鐘 = `15 + Σ 各進行中訂單備餐分鐘`（每筆 `5 + ceil(品項總數量 / 3)`，見 2.4／3.4）。這符合實際廚房產能，也讓顧客知道目前有多少內用與外帶訂單。
- **後果**：外帶可能因內用多而久等。`20261222_workload_estimate.sql`（e59214d）以每單 `5 + ceil(qty / 3)` 分鐘估算、佇列 `15 + Σ 各筆備餐分鐘` 並用於 ASAP；屬初步加權，非逐一品項工時。

### 8.6 議題 6：菜單要正規化成一張張資料表，還是整份 JSON？

- **狀態**：已實作（套餐與 optionGroups）；伺服器端重新定價為已決定但尚未實作
- **議題內容（Issue）**：菜單包含分類、品項、圖片與供應狀態；應該用正規化資料表逐筆 CRUD，或整份 JSON 讀寫？
- **背景（Context）**：早餐店品項約 100 多項，變動不頻繁；團隊希望快速支援「新增／編輯／上下架」與圖片上傳，且前端已有以陣列為單位的資料模型。
- **考量方案（Alternatives）**：
  1. 正規化：`menu_categories`、`menu_items`，逐筆 INSERT／UPDATE。
  2. 整份 JSON：`get_menu` 回傳陣列，`save_menu` 覆寫整份文件。
  3. 混合：品項正規化，圖片放 Storage。
- **決策與理由（Decision and Rationale）**：目前採用 **方案 2**，圖片仍放 Storage。這樣前端可直接以既有陣列模型操作，儲存邏輯簡單；對小型店家而言，整份菜單的資料量很小。
- **後果**：並發編輯可能 lost update；無 DB 層價格／分類驗證，`submit_guest_order` 僅驗 `price` 0–10000 仍用傳入價（6.4），**伺服器端重新定價已決定但尚未實作**。`get_menu`／`save_menu` 已補齊並通過整合測試。
- **optionGroups 現況**：`private.menu_document.items[]` 支援 `optionGroups`（`type: 'single'`、`required: true`、`choices[].priceDelta`），由 `20261222_menu_categories_options.sql` 套用至 305／306／501，`20261222_menu_option_cleanup.sql` 清理不適用加料；容量／甜度／冰塊／食物加料由前端 `menuOptions` 解析。**已實作**。

### 8.7 議題 7：`schema.sql` 與 migrations 的版本管理

- **狀態**：已實作（雙路徑維護）
- **議題內容（Issue）**：資料庫變更同時存在 `schema.sql` 與多個 migration，曾有一段時間部分 RPC 未納入版控，如何確保每個環境一致？
- **背景**：`schema.sql` 供全新安裝；`migrations/` 為既有環境增量（20261117–20261222 共 16 支，含菜單 RPC、月報、每日單號、線上付款、角色帳號、客製化選項與備餐估算）；`get_menu`／`save_menu`、`menu-images` policy 與 `status` check（含 `making`、`cancelled`）已對齊。
- **考量方案（Alternatives）**：
  1. 只維護 `schema.sql`，每次重建資料庫。
  2. 只維護 migrations，讓工具依序套用。
  3. 兩者並存，但以 migration 為準，`schema.sql` 由 migration 生成。
- **決策與理由（Decision and Rationale）**：採用 **方案 3**：保留 `schema.sql` 供新環境快速建立，migrations 作為既有環境的增量；每次變更必須同時更新 `schema.sql` 與新增 migration。`get_menu`／`save_menu` 已補上 SQL 與 GRANT；`status` check 與函式允許的狀態已對齊，並以 PGlite 測試 schema 與 migration 路徑。
- **後果**：未同步會致「本機可用、正式失敗」；測試以 `schema.sql` 建 PGlite 另跑 migration 路徑；建議 CI 執行 `npm test` 與 SQL 差異檢查。

### 8.8 議題 8：早期原型後台與正式後台並存

- **狀態**：已實作（路由統一導向 `/admin/dashboard`；移除原型檔為已決定但尚未實作）
- **議題內容（Issue）**：`pages/owner1` 是使用硬編碼帳密（admin／1234）與模擬訂單的原型；`pages/owner` 才是連接 Supabase 的正式後台。兩者同時存在於路由中。
- **背景（Context）**：原型用於快速展示畫面與流程，正式版在後期才接上資料庫。**12/22 現況**：路由已整理，`/admin/*` 一律導向 `/admin/dashboard`（正式後台）；`pages/owner1` 原型檔仍保留於專案中，但已不再是任何路由入口，也不會被使用者觸及。
- **考量方案（Alternatives）**：
  1. 保留兩套，以路由區分展示與正式。
  2. 刪除原型，只留正式版。
  3. 將原型改為「示範模式」，以環境變數控制。
- **決策與理由（Decision and Rationale）**：**已決定並實作方案 2 的路由導向部分**：`/admin/*` 全部導向 `/admin/dashboard`，原型檔因課堂展示留存但未掛載路由；正式營運一律使用 `/admin/dashboard` 的 OAuth 登入與 `owner_accounts`／`is_owner` 檢查。首頁另提供隱藏後台入口（logo 3 秒內連點 5 下）以方便店家進入。
- **後果**：原型未掛路由不構成資安風險；`admin/1234` 也見於 `pages/owner/demoAuth.js`，Supabase 未設定時由 `OwnerApp` 的 DemoOwnerGate 使用（僅本機展示），正式環境仍以 Google／OAuth＋`private.owners` 白名單為準。移除 `pages/owner1` 屬**已決定但尚未實作**。

### 8.9 議題 9：評論規則要依 SRD 還是依實作？

- **狀態**：已實作
- **議題內容（Issue）**：SRD 0.2 原訂「評論上限 200 字、對餐點評分」，但實作與資料庫是「1–1000 字、以訂單為評分單位」。要以哪一份為準？
- **背景（Context）**：`private.reviews` 以 `order_id` 作為 unique key，代表一筆訂單一則評論，內容涵蓋該筆訂單的全部餐點；`body` 的 check 條件為 1–1000 字。
- **考量方案（Alternatives）**：
  1. 改回 200 字與餐點層級評分（需新增品項評分表）。
  2. 維持訂單層級與 1000 字，回頭修正 SRD。
  3. 訂單層級為主，另加「推薦餐點」欄位。
- **決策與理由（Decision and Rationale）**：採用 **方案 2**。單筆訂單常含 3–5 項，逐項評分會增加顧客負擔且樣本數不足；訂單層級已能反映整體體驗，1000 字也與既有 check 條件一致。SRD 已於 0.3 同步修正。
- **後果**：無法分析單菜評價；MAN-03「最高評價餐點」改以銷量／按讚計，品項評分需另建 `review_items` 並調整 `save_review`。

### 8.10 議題 10：每日單號如何產生與避免並發碰撞？

- **狀態**：已實作
- **議題內容（Issue）**：Kitchen 叫號需要每日重設的簡單單號，且內用與外帶希望分開編號（內用 D01…、外帶 T01…），如何設計計數與顯示？
- **背景**：`pickup_no` 僅外帶接受時補號，不適合內用叫號；`daily_no` 於下單當下分配並顯示前綴＋補零。`20261222_daily_order_no.sql` 先用 `private.daily_counters`，`20261222_type_daily_order_no.sql` 改為 `private.daily_type_counters(day, order_type)` 並重編既有單號。
- **考量方案（Alternatives）**：
  1. 每次 `count(*) + 1` 依當日訂單數推算（不需計數表，但重算與刪除會造成跳號／重號）。
  2. 以 `private.daily_counters` 單一計數表 + `insert ... on conflict do update returning last_no` 原子累加。
  3. 以 `private.daily_type_counters(day, order_type)` 分型態原子累加，前綴 D／T 由前端 `formatOrderNo` 決定。
- **決策**：**方案 3**。`submit_guest_order` 於 `insert` 前以 `on conflict (day, order_type) do update set last_no = last_no + 1 returning last_no` 遞增；`formatOrderNo` 顯示 `D01`／`T01`（至少兩位；migration 註解 B01 以程式為準）。舊 `daily_counters` 已無函式引用。
- **後果**：主鍵衝突序列化確保 `daily_no` 不重複；時段名額仍為 count-then-insert（見 8.4／3.1），屬已知限制。

### 8.11 議題 11：顧客端線上付款要不要串接真實金流？

- **狀態**：已實作（模擬付款，未串接真實金流）
- **議題內容（Issue）**：顧客希望可在手機端先付款再取餐，是否直接整合第三方金流（LINE Pay／街口）？
- **背景（Context）**：專案無金流商帳號與 Webhook 基礎設施；`private.orders` 已有 `payment_status`（`UNPAID`／`PAID`）與 `refund_status`（預設 `NOT_REQUIRED`，目前無流程改寫）。`20261222_guest_online_payment.sql` 提供 `pay_guest_order(p_id, p_receipt)`。
- **考量方案（Alternatives）**：
  1. 串接真實金流 + Webhook（需商帳、金鑰、回呼端點與退款流程）。
  2. 前端模擬付款成功，RPC 直接標記 `PAID`，若訂單仍為 `pending` 則一併接受並補外帶取餐序號。
  3. 僅保留店家現場付款標記，不做顧客端付款。
- **決策與理由（Decision and Rationale）**：採用 **方案 2**。`pay_guest_order` 以 `for update` 鎖定該筆訂單，驗證收據雜湊，若 `status = 'pending'` 則一次更新 `status = 'accepted'`、若外帶且 `pickup_no is null` 補號；若已非 `pending` 則僅更新 `payment_status = 'PAID'`。如此可直接展示「付款→接單→取餐序號」的完整資料流，又不必引入外部金流。
- **後果**：模擬付款無扣款／對帳／退款，`refund_status` 維持 `NOT_REQUIRED`；上線需以真實金流 Webhook 取代並補退費狀態機（**已決定但尚未實作**）。

### 8.12 議題 12：POS 收款與付款狀態如何同步？

- **狀態**：已實作
- **議題內容（Issue）**：店家端現場收款需要支援現金找零、電子支付與信用卡，並讓顧客端看到付款狀態；付款動作是否要同時改變訂單狀態？
- **背景（Context）**：`posKeypad.js` 提供數字鍵盤輸入實收金額與找零計算；`set_payment_status(p_id, p_status)` 僅修改 `payment_status`（`UNPAID`／`PAID`），由 `is_owner()` 把關。
- **考量方案（Alternatives）**：
  1. 付款時一併把 `status` 改成 `completed`（混淆出餐與收款）。
  2. 付款狀態與訂單狀態脫鉤，收款只改 `payment_status`，出餐仍由 `set_order_status` 推進。
  3. 付款記錄另建 `payments` 表。
- **決策與理由（Decision and Rationale）**：採用 **方案 2**：付款與出餐是兩個獨立維度（見 3.3.1 狀態設計），`set_payment_status` 只動 `payment_status`；顧客端由 `CustomerOrderProvider` 輪詢取得 `paymentStatus` 並以 `orderTypes.isPaidOrder` 顯示。
- **後果**：可能已付款未出餐或已出餐未收款，需店家確認；收款方式與找零僅前端計算、不進 DB，無財務稽核報表。

### 8.13 議題 13：店家批次操作如何處理部分失敗？

- **狀態**：已實作
- **議題內容（Issue）**：尖峰時段店家希望一次接受／婉拒／完成多筆訂單，如何避免同一批次中一筆失敗拖垮全部？
- **背景（Context）**：`batchOrderStatus.js` 與 `owner-batch.test.js` 實作逐筆呼叫 `set_order_status`；後端狀態機檢查會拒絕非法的狀態轉換。
- **考量方案（Alternatives）**：
  1. 新增單一 `batch_set_order_status` 交易 RPC，全部成功或全部回滾。
  2. 前端逐筆呼叫既有 `set_order_status`，收集成功／失敗清單並顯示部分失敗結果。
- **決策與理由（Decision and Rationale）**：採用 **方案 2**：重用既有 RPC 與權限／狀態機檢查，不新增後端函式；前端逐筆送出並彙總「成功 N 筆、失敗 M 筆（含理由）」，讓店家重新整理後只補處理失敗的訂單。
- **後果**：批次非原子，符合廚房實務；中斷後需重讀 `owner_orders` 確認狀態。

### 8.14 議題 14：月度統計要如何聚合與定義「最高評價餐點」？

- **狀態**：已實作
- **議題內容（Issue）**：MAN-03 需顯示月營收、每日營收、各餐點銷售額與最高人氣餐點，如何定義計算口徑與避免資料外洩？
- **背景（Context）**：`20261220_monthly_report.sql` 提供 `private.monthly_report(p_month date)`／`public.monthly_report`，`Dashboard.jsx` 以月份切換顯示長條圖與表格。
- **考量方案（Alternatives）**：
  1. 前端抓全部訂單自行計算（資料量大、需暴露明細）。
  2. 後端 RPC 聚合，只回傳統計結果。
- **決策與理由（Decision and Rationale）**：採用 **方案 2**。月份以 `orders.created_at`（Asia/Taipei）判定；營收與各餐點銷售額**只計 `status = 'completed'`**，`orderCount` 為該月全部建立訂單，`completedCount` 為其中已完成者。因評論為訂單層級（議題 9），「最多人按讚餐點」以 `private.likes` 中 `menu:{id}` 當月按讚數計算；id 不在 `menu_document` 內（如前端套餐）另列 `mostLikedCombo`，不與一般餐點混排。RPC 檢查 `is_owner()`。
- **後果**：非 `completed` 金額不計營收；本機按讚備援不進月度統計。

### 8.15 議題 15：QR Code 要在前端產生還是後端存圖？

- **狀態**：已實作
- **議題內容（Issue）**：店家需要桌邊碼與外帶碼供列印或下載，圖檔要由後端產生並持久化，還是由前端即時產生？
- **背景（Context）**：`QrCodes.jsx` 依固定短網址 `/t/:tableId` 與 `/takeout` 在瀏覽器端產生 QR 圖像，支援列印與下載；`tables.js` 管理桌號清單。
- **考量方案（Alternatives）**：
  1. 後端產生 QR PNG 並上傳 Storage。
  2. 前端以 QR 套件即時繪製，不儲存圖檔。
- **決策與理由（Decision and Rationale）**：採用 **方案 2**。QR 內容僅是 URL，可由前端確定性重算；不存圖可避免桌號變更後產生過期圖片，也不增加 Storage 與背景任務。12/22 另調整為將產生的桌號累積成清單存 `localStorage`（`qrHistory.js`），可移除，不影響「不存圖」。
- **後果**：換網域需重印／下載；短網址導向可調故實務上不必重印。

### 8.16 議題 16：顧客與店家帳號角色如何判定？

- **狀態**：已實作
- **議題內容（Issue）**：顧客登入方式擴充為 email／Google／Facebook／GitHub 後，如何在同一套 Supabase Auth 下區分顧客與店家，並避免顧客冒充店家？
- **背景（Context）**：`20261222_roles_and_accounts.sql` 新增 `private.role_for_user(uuid)` 與 `private.account_role()`、`private.owner_accounts(...)`；`private.require_customer()` 改以 `account_role() = 'customer'` 檢查；`auth.identities` 提供登入提供者資訊。
- **考量方案（Alternatives）**：
  1. 以 email 網域或使用者中繼資料（user_metadata.role）判斷（可被使用者自改）。
  2. 店家由 `private.owners` 白名單判定，顧客由 `auth.identities.provider in ('email','google','facebook','github')` 判定，其餘為 `unclassified`。
- **決策與理由（Decision and Rationale）**：採用 **方案 2**。`private.role_for_user` 先查 `private.owners`（回傳 `owner`），再查 `auth.identities`（回傳 `customer`），否則 `unclassified`；後台帳號分頁 `owner_accounts` 僅 allowlist owner 可讀，且每次 RPC 都重新檢查 `is_owner()`，前端路由開關不作為權限依據。
- **後果**：無四種 provider 身分的新帳號為 `unclassified`，無法用顧客 RPC；管理者須手動將店家 uid 加入 `private.owners`。登入頁改版與隱藏入口不改後端權限。

> **備餐工作量估算**：已於 commit `e59214d` 提交（`20261222_workload_estimate.sql`、`pickupService.js`、`pickupSlots.js`、`orderService.js`、`pickup-*.test.js` 與 `schema.sql`），公式見 3.4／2.4，測試通過。

---

## <span id="sdda">附錄 A：需求追溯表</span>

> 狀態分為「已實作」、「已決定但尚未實作」、「仍在討論」。

| SRD 需求 | 設計對應 | 實作位置 | 狀態 |
| --- | --- | --- | --- |
| USR-01 登入驗證 | IF-12、IF-13、2.5、8.16 | `AuthProvider.jsx`、`is_owner`、`account_role`、`owner_accounts` RPC；顧客 email／Google／Facebook／GitHub | 已實作 |
| MEN-01 菜單瀏覽 | UI-02、IF-08 | `Menu.jsx`、`menuService.getRemoteMenu` | 已實作 |
| MEN-02 購物車 | UI-03、IF-21 | `Menu.jsx`、`CartModal.jsx` | 已實作 |
| MEN-03 取餐時間 | UI-03、IF-05 | `pickupService.js`、`pickup_schedule` | 已實作 |
| MEN-04 菜單評分 | UI-05、IF-16 | `ReviewBoard.jsx`、`list_reviews` | 已實作 |
| MEN-05 菜單評論 | UI-05、IF-16 | `ReviewBoard.jsx` | 已實作 |
| MEN-06 掃碼點餐 | UI-01、3.1 | `App.jsx`（`/t/:tableId`、`/takeout`）、`CustomerApp.jsx` | 已實作 |
| MEN-07 內用／外帶分流 | UI-01、UI-03、3.1 | `Home.jsx`、`CartModal.jsx`、`orderTypes.js` | 已實作 |
| STA-01 訂單狀態 | UI-04、3.3 | `Menu.jsx` 訂單彈窗、`guest_order` | 已實作 |
| STA-02 即時通知 | 3.1 輪詢、8.1 | 目前以 5 秒輪詢取代推送 | 已實作（輪詢）；主動推播已決定但尚未實作 |
| REV-01 發表評分 | 3.5、IF-17 | `ReviewForm.jsx`、`save_review` | 已實作 |
| REV-02 發表評論 | 3.5、IF-17 | `ReviewForm.jsx`、`save_review` | 已實作 |
| MEN-08 餐點備註與客製化 | 2.2、3.7、5.1.3、8.6 | `Menu.jsx`、`menuOptions.js`、`migration 20261216_order_notes`／`20261222_menu_categories_options`；容量／甜度／冰塊／加料／必選單選群組 | 已實作 |
| MEN-09 歷史訂單與再點一次 | 3.7、5.3.2 | `Home.jsx`、`orderHistory.js`（`buildReorderCart`、`breakfast_recent_orders_v1`） | 已實作 |
| MEN-10 菜單標籤與今日售完 | 3.7、5.1.3、IF-08 | `menuData.js`（`tags`／`isAvailable`／`isItemSoldOut`）、`Menu.jsx` | 已實作 |
| MEN-11 我的最愛收藏 | 3.7、5.3.2 | `utils/favorites.js`（`favorite_menu_ids`）、`Menu.jsx` | 已實作 |
| MEN-12 預估取餐倒數 | 2.6、3.7 | `utils/pickupCountdown.js`（`getCountdownText`）、`Menu.jsx` | 已實作 |
| MEN-13 訂單取消／修改 | 2.3、3.3、3.7 | `OrderEditor`、`orderService.cancelGuestOrder`、`orderService.updateGuestOrder` | 已實作。IF-26 以原收據修改待接單訂單 |
| MEN-14 排隊過長替代時段推薦 | 2.4、3.7、8.4 | `pickupSlots.findNextAvailableSlot`、`Menu.jsx` | 已實作 |
| STA-03 狀態主動提醒 | 3.7、5.3.2 | `utils/orderNotify.js`、`CustomerOrderProvider.jsx`、`breakfast_notify_enabled` | 已實作 |
| STA-04 多筆進行中訂單切換 | 3.7、4.2 | `CustomerOrderProvider.jsx`、`Menu.jsx`（訂單頁籤） | 已實作 |
| STA-05 付款狀態 | IF-28、3.3.1、3.7、5.1.3、5.1.5、8.12 | `set_payment_status`、`pay_guest_order`、`posKeypad.js`、`orderTypes.isPaidOrder`、`OwnerApp.jsx` | 已實作（線上付款為模擬） |
| STA-06 取餐佇列與預估 | 2.4、3.4 | `queue_ahead`、`pickup_schedule`、`pickupSlots.estimateWaitMinutes`、`estimateWorkloadMinutes`、`orderPrepMinutes` | 已實作 |
| MEN-15 每日簡單單號 | 5.1.3、5.2.2、8.10 | `daily_no`、`private.daily_type_counters`（`private.daily_counters` 為舊版）、`formatOrderNo` | 已實作 |
| REV-03 評論篩選與排序 | 3.7、4.2 | `ReviewBoard.jsx`（`filter`／`sort`） | 已實作 |
| REV-04 評論按讚與讚數 | IF-29／IF-30、3.7、5.1.3、5.1.5 | `utils/likes.js`、`useLikes.js`、`toggle_like`／`like_counts` | 已實作 |
| MAN-01 訂單控制 | UI-07、IF-03、IF-04、3.2、8.13 | `OwnerApp.jsx`、`Order.jsx`、`batchOrderStatus.js`、批次接受／婉拒／完成 | 已實作；後台列印單改螢幕提示（實體印表機已決定但尚未實作） |
| MAN-02 菜單上架 | UI-08、IF-09、IF-10 | `owner/Menu.jsx`、`menuEditor.js`、`menuService` | 已實作 |
| MAN-03 月度統計 | UI-13、5.1.5、8.14 | `Dashboard.jsx`、`monthly_report(p_month date)` RPC（月份切換、月營收長條圖、各餐點銷售額、最多按讚） | 已實作 |
| MAN-04 套餐組合 | 3.7、5.1.3、5.3.1、UI-08 | `menuData.js`（`MENU_COMBOS`／`mergeCombos`／`isComboAvailable`）；店家端套餐建立／編輯、標籤與售完開關 | 已實作 |
| MAN-05 評論管理 | UI-09、IF-19 | `OwnerApp.jsx`、`ReviewBoard.jsx`、`reply_review` | 已實作 |
| MAN-06 QRCode管理 | UI-14、4.2 UI-10／2.6、8.15 | `QrCodes.jsx`、`tables.js`（前端產生／列印／下載） | 已實作 |
| MAN-07 帳號管理與角色 | UI-15、8.16 | `owner_accounts`、`account_role`（內部 `private.role_for_user`）、`auth.identities`、後台帳號分頁、隱藏後台入口 | 已實作 |
| NF-01 150 人同時使用 | 1.5、8.1 | Supabase 託管與輪詢；需壓測驗證 | 已決定但尚未實作（壓測） |
| NF-02 5 秒內載入 | 7.3 | 靜態資源 CDN、菜單快取與備援 | 已實作 |
| NF-03 保留 2 個月 | 5.1.6 | Supabase 備份與資料保留策略 | 部分驗證（備份未演練） |
| NF-04 不遺失資料 | 5.1.6、2.2 | 交易式 RPC、冪等收據 | 已實作 |
| NF-05 購物車 100 項 | 2.2 | `p_items` 長度 1–100 | 已實作 |
| NF-06 5 秒內同步 | 3.1、8.1 | 訂單狀態 5 秒輪詢 | 已實作 |
| 其他：LINE 通知、實體印表機、真實金流 | 2.7、8.11 | 外部介面預留 | 已決定但尚未實作 |

---

## <span id="sddb">附錄 B：測試案例與結果報告</span>

> 本附錄節錄 10 個案例。完整 33 個案例、需求追溯與缺失報告見 [TD](軟體測試文件(TD).md) 第 3、5、6 章。文件案例與測試執行器的測項數分開統計。

### B-1 代表性測試案例

| 編號 | 對應需求／設計章節 | 前置條件或輸入 | 操作步驟 | 預期結果 | 實際結果 | 通過與否 |
| --- | --- | --- | --- | --- | --- | --- |
| BF-TC-001 | MEN-02／2.2、3.6；`checkout.test.js` | 品項 `蛋餅 price=35 qty=1`；明確驗證失敗後維持 `qty=1` | 呼叫 `submitGuestOrder`，收到明確驗證失敗後修正重送 | 失敗清待送出；重送 `p_items[0].qty=1`，回傳訂單 | `submitted.p_items[0].qty === 1`，不拋錯 | 通過 |
| BF-TC-002 | MEN-02、NF-04／2.2、3.6、8.2；`checkout.test.js` | 第一次 RPC 丟 `network disconnected` | 以同一收據重試 `submitGuestOrder` | 兩次參數相同、`recoveredPrevious=true`、不重複下單 | `requests=2`、`recoveredPrevious=true` | 通過 |
| BF-TC-003 | MEN-03、MEN-07／2.2、3.4；`checkout.test.js` | mock `submitMain`／`submitSub`；外帶欄位、合併送出、子單失敗重試、recovered previous、storage 失敗 | 呼叫 `submitCombinedOrders` 等單元測試 | 外帶欄位正確傳遞；主單成功／子單失敗重試不重送主單；recovered previous 不送子單；storage 失敗不發網路請求 | 測項通過（mock 單元測試） | 通過 |
| BF-TC-004 | MEN-15／5.1.3、8.10；`daily-order-no.test.js` | PGlite；內用 2 筆、外帶 1 筆、同收據重試 | 以 `anon` 送出並查 `guest_orders`／`owner_orders` | D／T 各自遞增、重試不重複配號 | 內用 `dailyNo=1,2`、外帶 `1`；`guest_orders=[1,2,1]` | 通過 |
| BF-TC-014 | MEN-03、MEN-14、STA-06／2.4、3.4、8.4；`pickup-schedule.test.js` | PGlite 僅載入 `schema.sql`（未套 migrations）；已處理 23:30 後無時段（fallback 23:59／skip 容量段） | 呼叫 `pickup_schedule()`；`scheduled` 送單額滿再送 | 時段容量與備餐工作量預估正確、額滿拒絕、重試不占名額 | 測項通過（真實 SQL） | 通過 |
| BF-TC-019 | STA-05／3.3.1、8.11；`customer-features.test.js`、`schema-migrations.test.js` | PGlite；外帶單 `蛋餅 25×1` | `submit_guest_order` → `pay_guest_order` | 付款狀態正規化；`pending→accepted`、`PAID`、外帶補號 `001` | `paid.status='accepted'`、`paymentStatus='PAID'`、`pickupNo='001'` | 通過 |
| BF-TC-020 | STA-05／8.12；`pos-keypad.test.js` | `applyPosKeypad('','5')`、`('5','0')`、`('12','00')`、上限 7 位 | 輸入數字與 `00`、前導零、backspace／clear | 正確附加補零、不產生 leading zero、最多 7 位 | `'5'`、`'50'`、`'1200'`、`'1234567'` | 通過 |
| BF-TC-021 | MAN-03／2.1、5.1.5、8.14；`monthly-report.test.js` | PGlite；completed 50+55+25、pending 25、rejected 25 | owner 呼叫 `monthly_report('2026-12-15')` | 只計 completed，非 owner 被拒 | `totalRevenue=130`、`orderCount=5`、`completedCount=3` | 通過 |
| BF-TC-023 | USR-01、MAN-07／2.5、8.16；`auth-roles.test.js` | PGlite；6 位使用者（email／google／facebook／github／owner／無 identity） | 查 `account_role`、`owner_accounts` | 四種 provider→customer；owners→owner；其餘 unclassified | `customer`×4、`unclassified`、`owner`；customer 查目錄被拒 | 通過 |
| BF-TC-028 | MAN-02／5.1.3、8.7；`schema-migrations.test.js` | PGlite 全新安裝與既有環境 | 套用 `schema.sql` 再依序套用 16 支 migrations | 兩路徑結構一致且可重複套用 | 測項通過（真實 SQL） | 通過 |

### B-2 執行結果報告（2026/12/23）

> 依 `fc2e51d` 原始碼快照重跑，Node.js v24.24.0。

- `npm test`：33 個測試檔，156 項通過，0 失敗，0 跳過。
- `npm run lint`（`eslint .`）：exit code 0，無錯誤、無警告。
- `npm run build`：Vite 8.3.4 成功建置，轉換 171 個模組。
- 手動／Lighthouse（2026-12-19，線上站三頁）：a11y 1.0、Best Practices 1.0、SEO 1.0；手機 390px 與桌機 1000／1440／1920 手動實測無破版；毀損 `localStorage` 收據時 ErrorBoundary 顯示自救引導（手動案例見本附錄 B-3 與 TD 2.3）。
