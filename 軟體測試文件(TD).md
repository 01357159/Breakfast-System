# 軟體測試文件 (TD)

| 項目 | 內容 |
| --- | --- |
| 專案名稱 | 北寧路早餐店系統 |
| 撰寫日期 | 2026/12/19 |
| 組員 | 林澤曦、黃騰慶、黃顔富、莊全桔、林顥軒 |
| 文件版本 | 0.1 |
| 對應 SRD | v0.4（2026/12/18） |
| 對應 SDD | v1.3（2026/12/18） |
| 程式碼倉庫 | [GitHub：01357159/Breakfast-System](https://github.com/01357159/Breakfast-System) |

---

## 版次變更記錄

| 版次 | 變更項目 | 變更日期 |
| ---- | -------- | -------- |
| 0.1 | 初版建立測試範圍、案例、執行結果與追蹤矩陣 | 2026/12/19 |

---

## 目錄

1. [測試範圍與策略](#1-測試範圍與策略)
2. [測試環境與工具](#2-測試環境與工具)
3. [測試項目與案例摘要](#3-測試項目與案例摘要)
4. [需求追蹤矩陣](#4-需求追蹤矩陣)
5. [測試執行結果](#5-測試執行結果)
6. [發現的問題與改善情形](#6-發現的問題與改善情形)
7. [已知限制與後續建議](#7-已知限制與後續建議)
8. [結論](#8-結論)

---

## 1. 測試範圍與策略

本文件依據 SRD v0.4 的功能需求（MEN-01~14、STA-01~06、REV-01~04、MAN-01~06、USR-01）與非功能需求（NF-01~06），以及 SDD v1.3 第 8 章設計議題與附錄 B 測試對照表，說明本專案的測試範圍、案例與實際執行結果。

### 1.1 測試層級

| 層級 | 作法 | 工具 |
| --- | --- | --- |
| 單元測試 | 針對前端純函式（購物車、收藏、口味解析、倒數、通知、評論提示、取消修改等）驗證輸入／輸出與邊界值 | `node:test` + `node:assert/strict` |
| 整合測試 | 以模擬 RPC `call` 驗證結帳流程（幂等收據、網路遺失回復、外帶欄位、合併送出、_storage 失效_）；以 PGlite 載入真實 SQL 驗證 RPC 權限與資料規則 | `node:test`、`@electric-sql/pglite` |
| Schema / Migration 測試 | 以 PGlite 分別載入 `supabase/schema.sql`（全新安裝）與「schema + 依檔名順序套用 migrations」（既有環境升級），驗證可重複套用、RPC/GRANT 與資料表一致性 | `node:test`、`@electric-sql/pglite` |
| 靜態檢查與建置 | ESLint 檢查原始碼；Vite 生產建置 | `npm run lint`、`npm run build` |
| 品質-scan（Lighthouse） | 線上站三頁 a11y / Best Practices / SEO 實測 | Chrome Lighthouse |
| 手動瀏覽器實測 | 手機 390px 模擬、桌機 1000/1440/1920 寬度、後台登入與餐點管理頁操作流程 | Edge / in-app browser |

### 1.2 In scope（本次涵蓋）

- 顧客端核心流程：菜單瀏覽、購物車、取餐時間、內用／外帶分流、掃碼參數、餐點備註與口味、再點一次、今日售完、我的最愛、取餐倒數、取消／修改、時段推薦。
- 狀態與通知：訂單狀態判定、5 秒輪詢相關前端helper、瀏覽器通知與提示音、付款狀態標籤、多筆訂單頁籤。
- 評論：評論資料統計、篩選／排序準備、撰寫評論引導、按讚／讚數、資料庫 ownership 與店家回覆權限。
- 資料庫：schema 與 8 個 migration 的一致性、RPC 幂等／收據驗證／狀態限制／RLS。
- 後台：示範帳密判斷、訂單控制與菜單管理相關 RPC 的資料面驗證；管理頁面操作流程手動實測。
- 品質：Lighthouse 三頁分數、 responded 缺陷（Modal a11y、ErrorBoundary、空購物車提示等）驗證。

### 1.3 Out of scope（未涵蓋）

- E2E 自動化（未提供 Playwright/Cypress 測試，端到端流程以手動實測為主）。
- 後端伺服端價格重算：目前 `submit_guest_order` 僅驗證價格範圍 0–10000，仍以傳入價格計算總額（SDD 8.6）。
- 150 人同時線上壓測（NF-01）、正式環境 2 個月資料保留與備份還原演練（NF-03/NF-04）未執行。
- Supabase Google Auth 上線設定：需 Owner 於後台設定 Redirect URL 與 owners 白名單後，才能驗證正式登入。
- 原型後台 `/admin/*` 的硬編碼 admin／1234 僅為展示，非安全登入機制；正式後台為 `/admin/dashboard`。
- 主動推播（LINE／簡訊）列為後續擴充，不在本次驗證範圍。

---

## 2. 測試環境與工具

| 項目 | 版本／工具 | 用途 |
| --- | --- | --- |
| 執行環境 | Windows、Node.js（frontend `type: module`） | 執行測試與建置 |
| 測試框架 | `node:test`（內建） | 59 個測項 |
| 斷言 | `node:assert/strict` | 嚴格相等的結果驗證 |
| 資料庫類比 | `@electric-sql/pglite` 0.5.10 | 在記憶體 PostgreSQL 載入 schema/migrations 驗證 RPC、RLS 與限制 |
| 靜態檢查 | ESLint 10（`eslint .`） | 原始碼語法與 hooks 規則 |
| 建置 | Vite 8.3.4（`vite build`） | 生產打包驗證 |
| 瀏覽器品質 | Chrome Lighthouse | a11y / Best Practices / SEO / Performance 實測 |
| 瀏覽器操作 | Microsoft Edge、in-app browser | 手動流程與 RWD 實測 |

### 2.1 常用指令

在 `C:\Users\User\Desktop\code\Breakfast_System\frontend` 執行：

```bash
npm test        # node --test tests/*.test.js
npm run lint    # eslint .
npm run build   # vite build
npm run dev     # vite 開發伺服器
```

---

## 3. 測試項目與案例摘要

以下依 `frontend/tests/` 實際 15 個測試檔列出（數字以檔案內 `test()` 數量為準，共 59 項；對應需求代碼依 SRD v0.4 與 SDD 附錄 B 對照）。

### 3.1 自動化測試檔（15 檔／59 測項）

| # | 檔名 | 測項數 | 測試重點 | 對應需求 |
| --- | --- | ---: | --- | --- |
| 1 | `checkout.test.js` | 6 | 明確驗證失敗（P0001）後可修正重送；網路遺失回復沿用同一收據且保留不同的當前購物車；外帶 `p_type/p_mode/p_ref` 正確傳遞；合併送出主單成功／子單失敗後重試不重送主單；回收舊訂單時停止子單；storage 寫入失敗不發出網路請求 | MEN-02、MEN-03、MEN-07、NF-04（SDD 2.2／3.4／3.6／8.2） |
| 2 | `customer-features.test.js` | 4 | 付款狀態正規化與取消／婉拒標籤區分；評論平均與最近兩則摘要；組合餐任一品項售完或下架即不可用；PGlite 驗證 schema+migration 可重複套用、my_orders 權限、set_payment_status、like_counts | STA-05、REV-01、REV-03、MAN-04、USR-01、NF-03 |
| 3 | `customer-polish.test.js` | 3 | `isEscapeKey` 僅辨識 Escape；清除 guest checkout 資料不誤刪購物車；依模式／座位讀取已存購物車數量並容忍損壞資料 | MEN-02、MEN-10、NF-04 |
| 4 | `favorites.test.js` | 7 | `favorite_menu_ids` 常值；缺損／非陣列回空；過濾無效與重複 id；寫入不影響 likes；toggle 不 mutate 輸入；id 字串比對；僅保留仍在菜單的收藏 | MEN-11、NF-04 |
| 5 | `guest-cancel-modify.test.js` | 4 | 僅 pending 可取消；修改還原購物車保留口味／單品備註／整筆備註並略過售完；遠端外帶子單還原至 sub cart 不帶 ownerSeat；PGlite 驗證收據錯誤拒絕、更新驗證（數量／備註字數）、已取消／accepted 拒絕 | MEN-08、MEN-13、NF-03 |
| 6 | `menu-options.test.js` | 4 | 解析斜線分隔口味；`id::口味` 購物車 key 分行；口味顯示名稱經歷史再點還原；顧客導覽保留座位／模式／ref 參數 | MEN-02、MEN-03、MEN-09、USR-01 |
| 7 | `order-notes-reorder.test.js` | 6 | 單品與整筆備註（p_note）送出；再點只帶可用品項與原數量；availability 預設與 sold-out 判定；最近五筆已完成訂單不重複；套餐含 originalPrice/includes；schema 接受備註、拒絕過長並相容舊 9 參數呼叫 | MEN-05、MEN-08、MEN-09、MEN-10、MAN-04、NF-03 |
| 8 | `order-notify.test.js` | 6 | 通知權限狀態映射；requestPermission 處理 promise／legacy callback／throw／不支援；toggle 先要求授權；單一 AudioContext 復用；音訊不支援靜默降級；僅 granted 顯示通知並保留音效 | STA-03、NF-06 |
| 9 | `owner-demo-auth.test.js` | 1 | 原型後台示範帳密僅接受 admin／1234（SDD 8.8） | MAN-01（展示用，非正式登入） |
| 10 | `pickup-countdown.test.js` | 8 | 準備中／終止狀態判定；目標時間優先序（estimatedReadyAt > pickupTime > readyAt > minutes+baseline）；倒數文字／歸零／終態／無目標；真實 order_json 格式；跨午夜；本地 HH:MM；缺 createdDate 回今日；無效時間回 null | MEN-12、STA-01、NF-06 |
| 11 | `pickup-recommendation.test.js` | 2 | 找最早尚有容量的時段；等待分鐘＝基礎＋每單時間 | MEN-14、STA-06、NF-02 |
| 12 | `pickup-schedule.test.js` | 1 | PGlite 驗證時段格式與容量、預約下單、同收據重試不占名額、額滿拒絕、asap 使用 estimatedReadyAt | MEN-03、STA-06、NF-03（SDD 8.4） |
| 13 | `review-composer.test.js` | 4 | 單筆可評論訂單直接寫評論；多筆需選擇；已登入但無可評論顯示下一步；店家帳號說明原因 | REV-01、REV-02、USR-01 |
| 14 | `review-permissions.test.js` | 1 | PGlite 驗證訪客收據／Google 身分／order 認領／星等／所有權／店家回覆／刪除後重寫／升級店家不取得舊評論權限／private 表 RLS | REV-01~04、MAN-05、USR-01、NF-03 |
| 15 | `schema-migrations.test.js` | 2 | migrations 依檔名順序可重複套用、函式存在、批次查詢／外帶子單／取消／婉拒／save_menu 權限；僅 schema.sql 亦支援上述 | MAN-01~06、MEN-14、NF-03（SDD 8.7） |

### 3.2 Schema／Migration 驗證

- `supabase/schema.sql`（全新安裝路徑）與 `supabase/migrations/20261117_add_order_type.sql`、`20261118_qr_modes_and_takeout_queue.sql`、`20261118_queue_includes_dine_in.sql`、`20261216_order_notes.sql`、`20261217_guest_cancel_modify.sql`、`20261218_guest_orders_batch.sql`、`20261218_menu_storage.sql`、`20261219_customer_features.sql`（增量升級路徑）皆由 `schema-migrations.test.js` 與其他 PGlite 測試實際載入驗證。
- 驗證內容涵蓋 `get_menu`／`save_menu`、`submit_guest_order`、`cancel_guest_order`、`update_guest_order`、`set_order_status`、`set_payment_status`、`toggle_like`／`like_counts`、`reply_review`、`pickup_schedule`／`queue_ahead` 等 RPC 的存在、權限（anon／authenticated／owner）與資料限制。
- SDD 8.7 要求 schema 與 migration 同步；測試以兩條路徑分別建置來降低「本機可用、正式環境失敗」風險。

### 3.3 靜態檢查與建置

- `npm run lint`：ESLint 檢查 `frontend/` 全部原始碼，本次執行無錯誤（exit code 0）。
- `npm run build`：Vite 8.3.4 生產建置成功，126 modules transformed，輸出 `dist/index.html`、CSS 94.57 kB（gzip 13.86 kB）、JS 378.14 kB（gzip 116.28 kB）與餐點圖片，耗時 1.66s。

### 3.4 Lighthouse 與其他品質驗證（非自動化測試）

| 項目 | 工具 | 日期 | 結果 |
| --- | --- | --- | --- |
| 線上站三頁 a11y / Best Practices / SEO | Chrome Lighthouse | 2026-12-19 | 三項皆 1.0（100 分） |

> 註：Lighthouse 結果屬品質抽驗，非 `npm test` 自動化測項；可作為 NF-02 與無障礙／SEO 改善的佐證。

### 3.5 手動測試（昨晚／今日實測）

| 場景 | 操作 | 結果 |
| --- | --- | --- |
| 手機 390px 模擬 | 掃碼進入點餐頁、瀏覽菜單、加入購物車、送出訂單、查看訂單狀態 | 版面可操作，Modal 可捲動；Esc 可關閉；空購物車有提示 |
| 桌機 1000 / 1440 / 1920 寬度 | 菜單頁與後台頁配置檢查 | 寬版自適應正常，無明顯破版 |
| 後台登入與餐點管理頁 | 以demo／正式路由進入、切換訂單管理與餐點管理、檢查新增／編輯／上下架流程 | 流程可操作（正式 Supabase 登入仍需 Owner 設定 Redirect URL／owners 白名單） |
| 收據毀損自救 | 清除／毀損 localStorage 收據後重新整理 | 顯示可重建／引導訊息，不造成無限錯誤畫面（ErrorBoundary） |
| 再點覆蓋確認 | 購物車已有內容時執行「再點一次」 | 跳出覆蓋確認，不靜默覆蓋 |

---

## 4. 需求追蹤矩陣

依 SRD v0.4 全數功能與非功能代碼列出；「自動」表示為 `npm test` 測項，「PGlite」表示以真實 SQL 載入驗證，「手動／Lighthouse」表示非自動化、「未涵蓋」如實標註。

| 需求 | 功能／描述 | 測試檔或驗證方式 | 結果 |
| --- | --- | --- | --- |
| USR-01 | 登入驗證（Google／訪客／白名單） | `review-permissions.test.js`（PGlite 身分與 RLS）、`customer-features.test.js`、`review-composer.test.js`；正式 Google Auth 手動 | 資料面通過；正式登入待 Owner 設定 |
| MEN-01 | 菜單瀏覽 | `order-notes-reorder.test.js` 可用性判定、手動菜單頁、`schema-migrations.test.js`（get_menu） | 通過 |
| MEN-02 | 購物車 | `checkout.test.js`、`menu-options.test.js`、`customer-polish.test.js`（PGlite 備註限制） | 通過 |
| MEN-03 | 取餐時間 | `checkout.test.js`（外帶欄位）、`pickup-schedule.test.js`（PGlite）、`menu-options.test.js` | 通過（時段敏感風險見 §7） |
| MEN-04 | 菜單評分 | `customer-features.test.js`（平均與摘要）、手動菜單頁 | 通過 |
| MEN-05 | 菜單評論 | `order-notes-reorder.test.js`、手動、`review-permissions.test.js` | 通過 |
| MEN-06 | 掃碼點餐 | `menu-options.test.js`（導覽參數保留）、手動 390px 掃碼模擬 | 通過 |
| MEN-07 | 內用／外帶分流 | `checkout.test.js`（合併送出）、`guest-cancel-modify.test.js`（外帶子單還原）、手動 | 通過 |
| MEN-08 | 餐點備註與客製化 | `order-notes-reorder.test.js`、`guest-cancel-modify.test.js`、`menu-options.test.js` | 通過 |
| MEN-09 | 歷史訂單與再點一次 | `order-notes-reorder.test.js`、`menu-options.test.js`、手動覆蓋確認 | 通過 |
| MEN-10 | 菜單標籤與今日售完 | `customer-features.test.js`、`order-notes-reorder.test.js`、`customer-polish.test.js`、手動 | 通過 |
| MEN-11 | 我的最愛收藏 | `favorites.test.js` | 通過 |
| MEN-12 | 預估取餐倒數 | `pickup-countdown.test.js` | 通過 |
| MEN-13 | 訂單取消／修改 | `guest-cancel-modify.test.js`（前端＋PGlite） | 通過 |
| MEN-14 | 排隊過長替代時段推薦 | `pickup-recommendation.test.js`、`customer-features.test.js`、`schema-migrations.test.js` | 通過 |
| STA-01 | 訂單狀態 | `pickup-countdown.test.js`、`schema-migrations.test.js`（狀態限制）、手動 | 通過 |
| STA-02 | 即時通知（5 秒輪詢） | 手動狀態追蹤；無獨立自動輪詢測試；`pickup-recommendation.test.js` 間接 | 手動通過，自動化未直接涵蓋 |
| STA-03 | 狀態主動提醒 | `order-notify.test.js`、`customer-features.test.js` | 通過 |
| STA-04 | 多筆進行中訂單切換 | `customer-features.test.js`、手動頁籤 | 通過 |
| STA-05 | 付款狀態 | `customer-features.test.js`、`order-notify.test.js`（標籤）、`customer-features.test.js`（set_payment_status RPC） | 通過 |
| STA-06 | 取餐佇列與預估 | `pickup-schedule.test.js`、`pickup-recommendation.test.js` | 通過（時段敏感風險） |
| REV-01 | 發表評分 | `review-composer.test.js`、`review-permissions.test.js`、`customer-features.test.js` | 通過 |
| REV-02 | 發表評論 | `review-composer.test.js`、`review-permissions.test.js`（1000 字限制） | 通過 |
| REV-03 | 評論篩選與排序 | `customer-features.test.js`、手動 ReviewBoard | 通過（排序為手動為主） |
| REV-04 | 評論按讚與讚數 | `customer-features.test.js`（like_counts／RLS） | 資料面通過 |
| MAN-01 | 訂單控制 | `owner-demo-auth.test.js`（原型）、`schema-migrations.test.js`（set_order_status）、手動後台 | 通過 |
| MAN-02 | 菜單上架 | `schema-migrations.test.js`（save_menu）、`customer-features.test.js`、手動餐點管理頁 | 通過 |
| MAN-03 | 月度統計 | 目前僅今日營收與完成筆數，無月度報表自動測試 | 未涵蓋（需求部分實作） |
| MAN-04 | 套餐組合 | `customer-features.test.js`、`order-notes-reorder.test.js`（顧客端顯示與可售性） | 通過；店家端建立／編輯為後續 |
| MAN-05 | 評論管理 | `review-permissions.test.js`（reply_review）、手動後台 | 通過 |
| MAN-06 | QRCode 管理 | 手動 QR 頁面檢查；`schema-migrations.test.js` 間接（tables／qr_modes） | 手動通過 |
| NF-01 | 150 人同時線上 | 未執行壓測 | 未涵蓋 |
| NF-02 | 5 秒內載入 | Lighthouse（2026-12-19）、`pickup-recommendation.test.js` 等待估算 | 部分驗證（Lighthouse／工具） |
| NF-03 | 資料保存 2 個月 | PGlite schema/migration 與 RLS 測試；正式備份策略未演練 | 資料模型通過；保存政策未驗證 |
| NF-04 | 不遺失資料 | `checkout.test.js` 幂等、`customer-polish.test.js`、`favorites.test.js` | 通過（瀏覽器層） |
| NF-05 | 購物車 100 項 | `guest-cancel-modify.test.js`（qty 限制）、schema check；未做 100 項壓力測項 | 部分驗證 |
| NF-06 | 5 秒內同步 | `order-notify.test.js`、`pickup-countdown.test.js`、手動輪詢觀察 | 前端通過；端到端延遲未自動量測 |

---

## 5. 測試執行結果

### 5.1 `npm test`（2026-12-19，frontend/）

實際輸出結尾：

```text
1..59
# tests 59
# suites 0
# pass 59
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 7550.0418
```

- 測試檔數：15（`frontend/tests/*.test.js`）
- 測項數：59；通過：59；失敗：0；跳過：0
- 通過率：100%（59/59）

### 5.2 `npm run lint`

```text
> frontend@0.0.0 lint
> eslint .
```

exit code 0，無錯誤、無警告輸出（npm notice 不計）。

### 5.3 `npm run build`

```text
vite v8.3.4 building client environment for production...
✓ 126 modules transformed.
dist/index.html                 0.65 kB │ gzip:   0.47 kB
dist/assets/egg-pancake-*.jpg   95.27 kB
dist/assets/burger-*.jpg        97.79 kB
dist/assets/toast-*.jpg        103.91 kB
dist/assets/index-*.css          94.57 kB │ gzip:  13.86 kB
dist/assets/index-*.js          378.14 kB │ gzip: 116.28 kB
✓ built in 1.66s
```

exit code 0，建置成功。

### 5.4 其他品質驗證

Chrome Lighthouse（2026-12-19，線上站三頁）：a11y 1.0、Best Practices 1.0、SEO 1.0。手動 RWD 與流程實測結果見 §3.5。

---

## 6. 發現的問題與改善情形

| 問題 | 嚴重度 | 處理狀態 | 驗證方式 |
| --- | --- | --- | --- |
| Modal 缺少 `role="dialog"`，且無法以 Esc 關閉 | 中（a11y） | 已改善 | `customer-polish.test.js`（isEscapeKey）；Lighthouse a11y 1.0；手動 390px |
| 未捕獲的渲染例外造成白畫面 | 中 | 已改善（ErrorBoundary） | 手動毀損 localStorage 收據實測 |
| 空購物車無提示，使用者誤以為失效 | 低 | 已改善 | 手動點餐流程、390px 實測 |
| 收據毀損後無法自救 | 中 | 已改善（自救引導） | 手動清除／毀損收據後重新整理 |
| 再點一次直接覆蓋既有購物車 | 中 | 已改善（覆蓋確認） | 手動覆蓋確認流程 |
| 主題對比不足、缺少 main landmark／meta description／robots.txt／lang／icon aria-label | 中（a11y/SEO） | 已改善 | Lighthouse a11y 1.0 / SEO 1.0 / Best Practices 1.0 |
| 桌機寬版（1000/1440/1920）破版 | 低 | 已改善（自適應） | 手動切換寬度實測 |
| 明確驗證失敗（P0001）後無法修正重送 | 中 | 已改善 | `checkout.test.js` |
| 網路回應遺失導致重複下單 | 高 | 已改善（幂等收據） | `checkout.test.js`；SDD 8.2 |
| 後端以傳入價格計算總額（未伺服端重算） | 高（資料完整性） | 未處理，列為限制 | SDD 8.6；未自動驗證伺服端定價 |
| `pickup-schedule` 時段邊界可能失敗 | 低 | 未處理，列為風險 | `pickup-schedule.test.js`；見 §7 |

> 說明：以上「已改善」項目均對應目前 repo 的程式碼／Lighthouse 與手動實測結果；「未處理」項目如實標註，未宣稱已完成。

---

## 7. 已知限制與後續建議

1. **未做 E2E 自動化**：目前 59 項皆為單元／PGlite 整合測試，端到端流程以手動 browser 實測為主；建議後續導入 Playwright（需與業主確認依賴與維護成本）。
2. **後端價格未伺服端重算**：`submit_guest_order` 僅驗證 `price` 0–10000，總額仍依傳入價格計算（SDD 8.6、8.8）。建議依 `menuItemId` 由後端重新定價，或將菜單正規化並加入樂觀鎖，避免 lost update 與價格竄改。
3. **Supabase Google Auth 設定依賴 Owner**：需於 Supabase 後台設定 Redirect URL 並將店家帳號加入 owners 白名單，才能在正式環境驗證登入；本機示範後台 `/admin/*` 之 admin／1234 僅供展示。
4. **`pickup-schedule.test.js` 時段敏感性**：測試使用當日 `pickup_schedule()` 回傳的時段，若營業時間外回傳空清單或跨分鐘邊界重新計算 `estimatedReadyAt`，可能出現不穩定；建議時段來源可注入固定時間或改為相對斷言（短捷徑：目前接受低風險，正式 CI 常態失敗時再升級）。
5. **NF-01 壓測未執行**：150 人同時線上的承載量尚未量測，上線前應進行負載測試。
6. **NF-03／NF-04 保存與備份未演練**：2 個月保留與備份還原策略目前僅文件規劃，未曾於測試環境演練。
7. **CI 尚未建立**：SDD 8.7 建議 PR 時自動執行 `npm test` 與 SQL 差異檢查，目前未接入 CI。
8. **MAN-03 月度統計未完整實作**：後台目前僅計算今日營收與完成筆數，無月度報表測試標的可測。

---

## 8. 結論

本次以 15 個測試檔、59 個測項完成單元、結帳流程與資料庫 RPC／Schema／Migration 驗證，`npm test` 59/59 全數通過；`npm run lint` 與 `npm run build` 亦成功。輔以 Chrome Lighthouse 三頁 a11y／Best Practices／SEO 皆 1.0，以及手機 390px 與桌機 1000/1440/1920 的手動實測，確認 SRD v0.4 大部分功能需求已可被驗證。

仍需注意的落差包括：未建立 E2E 自動化、價格尚未伺服端重算、正式 Google Auth 需 Owner 設定、`pickup-schedule.test.js` 的時段敏感風險，以及 NF-01／NF-03／NF-04 的壓力與保存政策未驗證。上述項目已如實列於 §6、§7，建議納入下一版改善與上線前檢查清單。
