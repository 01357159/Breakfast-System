# 測試文件 (TD)

- **系統名稱**：北寧路早餐店系統
- **專案名稱**：北寧路早餐店系統（Breakfast Ordering & Management System）
- **撰寫日期**：2026/12/22
- **發展者**：林澤曦、黃騰慶、黃顔富、莊全桔、林顥軒

---

## 版次變更記錄

| 版次 | 變更項目 | 變更日期 |
| --- | --- | --- |
| 0.1 | 初版建立測試範圍、執行結果與追蹤矩陣 | 2026/12/19 |
| 0.2 | 依官方 STD 範本重整章節、更新檔案數與實測結果 | 2026/12/22 |
| 0.3 | 重構文件結構、修正追溯表、擴充測試案例 | 2026/12/22 |
| 0.4 | 依稽核修正：更新實測為 143 測項全過、目標 commit、BF-TC 對應與文字；修正測試時間依賴後重跑 | 2026/12/23 |
| 0.5 | 補充連線提示、訂單整合測試與顧客端實測紀錄 | 2026/12/23 |

---

## 目錄

1. [1. 測試目的與接受準則](#1-測試目的與接受準則)
   1. [1.1 系統範圍](#11-系統範圍)
   2. [1.2 測試接受準則](#12-測試接受準則)
2. [2. 測試環境](#2-測試環境)
   1. [2.1 硬體需求](#21-硬體需求)
   2. [2.2 軟體需求](#22-軟體需求)
   3. [2.3 測試資料來源](#23-測試資料來源)
   4. [2.4 測試工具與設備](#24-測試工具與設備)
3. [3. 測試案例](#3-測試案例)
   1. [3.1 測試案例](#31-測試案例)
4. [4. 測試工作指派與時程](#4-測試工作指派與時程)
   1. [4.1 測試成員](#41-測試成員)
   2. [4.2 時程](#42-時程)
5. [5. 測試結果與分析](#5-測試結果與分析)
   1. [5.1 測試結果](#51-測試結果)
      1. [5.1.1 實際執行摘要](#511-實際執行摘要)
   2. [5.2 缺失報告](#52-缺失報告)
6. [6. 追溯表](#6-追溯表)

---

## 1. 測試目的與接受準則

### 1.1 系統範圍

- **測試範圍**：本文件依據 SRD v0.5（2026/12/22）的功能需求與非功能需求，結合 SDD v1.4（2026/12/22）設計議題，說明本專案的測試範圍、案例與實際執行結果。
- **自動化測試版本**：`fc2e51d`（2026/12/23）。線上操作另依瀏覽器紀錄列示。
- **已/未完成功能說明**：
  - 已實作：客戶端核心流程（菜單瀏覽、購物車、取餐時間、內用／外帶分流、掃碼參數、餐點備註與口味、再點一次、今日售完、我的最愛、取餐倒數、取消／修改）、狀態與通知（訂單狀態判定、5 秒輪詢相關前端helper、瀏覽器通知與提示音、付款狀態標籤、多筆訂單頁籤）、評論（評論資料統計、篩選／排序準備、撰寫評論引導、按讚／讚數、資料庫 ownership 與店家回覆權限）、資料庫（schema 與 migration 可重複套用、RPC/GRANT 與資料表一致性）、後台（QR 產生器、菜單客製化選項、套餐編輯、帳號管理與角色、登入頁改版、列印單改螢幕提示）、品質（Lighthouse 三頁分數、手動 RWD 實測）。
  - 未涵蓋：E2E 自動化（僅單元／PGlite 整合測試），150 人同時線上壓測，正式環境 2 個月資料保留與備份還原演練，Supabase Google Auth 正式上線（`private.owners` 白名單已設定（含 `01357159l@gmail.com` 等）；僅待組織 Owner 於 Supabase Dashboard 設定 Site URL／Redirect URLs），後端 價格未伺服端重算（submit_guest_order 僅驗證 price 0–10000）。

### 1.2 測試接受準則

- `npm test`：全部 156 個測項全過（100% 通過率）。
- `npm run lint`：0 error，無警告輸出。
- `npm run build`：Vite 生產建置成功。
- Chrome Lighthouse 三頁（首頁、點餐頁、後台頁）：a11y 1.0、Best Practices 1.0、SEO 1.0。

---

## 2. 測試環境

### 2.1 硬體需求

| 項次 | 名稱 | 數量 | 規格 | 備註 |
| --- | --- | --- | --- | --- |
| 1 | 客端執行環境（Windows 10/11、14″ 以上螢幕） | 1 套 | CPU：i5 以上、記憶體 8GB 以上、滑鼠鍵盤輸入 | 開發/測試工作站 |
| 2 | 客端模擬裝置 | 1 套 | 瀏覽器 390px 手機模擬、1000/1440/1920 寬度桌面模擬 | RWD 實測用 |
| 3 | Server 端環境 | 1 套 | Supabase 雲端託管，無自架主機需求 | 雲端資料庫與 RPC 服務 |

### 2.2 軟體需求

| 項次 | 名稱 | 數量 | 規格 | 備註 |
| --- | --- | --- | --- | --- |
| 1 | 作業系統 | 1 | Windows 10/11，64-bit 版本 | 執行測試之基礎環境 |
| 2 | Node.js | 1 | v24.24.0，本專案採 `type: module` | `npm test` 執行測試框架 |
| 3 | 測試框架 | 1 | `node:test`（內建），內建測試引擎 | 156 個測項 |
| 4 | 斷言函式 | 1 | `node:assert/strict`，嚴格相等驗證 | 測試斷言 |
| 5 | 靜態檢查 | 1 | ESLint 10，`eslint .` | 原始碼語法與 hooks 規則 |
| 6 | 建置工具 | 1 | Vite 8.3.4，`vite build` | 生產打包驗證 |
| 7 | 瀏覽器品質 | 1 | Chrome Lighthouse，a11y / Best Practices / SEO 實測 | 三頁分數 |
| 8 | 瀏覽器操作 | 1 | Microsoft Edge（需要登入的頁面）、in-app browser（不需登入的本機測試） | 手動流程與 RWD 實測 |

### 2.3 測試資料來源

- **Fixture**：`frontend/tests/` 內的 33 個 `.test.js` 檔案中定義的測試資料與 setup 函數。
- **PGlite 載入**：`supabase/schema.sql`（全新安裝路徑）與 `supabase/migrations/`（依檔名順序套用），實際由 `schema-migrations.test.js` 等測試載入驗證。
- **手動測試資料**：手動測試：Edge 手動操作（Lighthouse 2026-12-19 三頁 a11y/BP/SEO 1.0、RWD 390／1000／1440／1920 實測）；手動案例見 SDD 附錄 B-3。

### 2.4 測試工具與設備

- `node:test` + `assert/strict`：單元與整合測試。
- `@electric-sql/pglite`：Schema 與 migration 可重複套用驗證、RPC 權限與資料限制驗證。
- Chrome Lighthouse：a11y、Best Practices、SEO 實測。
- Microsoft Edge：手動瀏覽器實測、RWD 實測（390px、1000/1440/1920 寬度）。
- in-app browser：不需登入的本機測試；需要登入的頁面一律用 Edge。

---

## 3. 測試案例

> 以下依功能分成 33 組 BF-TC 案例。測試執行器另計 156 項，含父測試與子測試。詳見[訂單整合測試報告](docs/order-integration.md)。

### 3.1 測試案例

| Identification | Name | Reference | Severity | Instructions | Expected Result | Cleanup |
| --- | --- | --- | --- | --- | --- | --- |
| BF-TC-001 | 訪客送出訂單成功與驗證失敗後重送 | MEN-02、NF-04 | High | 1. 執行 `checkout.test.js`<br>2. 檢查「a definitive validation failure permits corrected checkout」 | 明確驗證失敗後清除待送出狀態，修正數量可重送成功，`p_items` 正確傳遞 | 無 |
| BF-TC-002 | 斷線重試沿用同一收據 | MEN-02、NF-04 | High | 1. 執行 `checkout.test.js`<br>2. 檢查「lost responses reuse the receipt and preserve a different current cart」 | 重試時沿用同一收據，不重複建立訂單，且保留目前不同的購物車內容 | 無 |
| BF-TC-003 | 外帶欄位與內用主單／外帶子單合併送出 | MEN-03、MEN-07 | High | 1. 執行 `checkout.test.js` 的 4 個結帳測項（takeout、combined checkout 主／子、recovered previous stops、storage failure 不發請求） | 外帶訂單正確送出 `p_type`／`p_mode`／`p_ref`；合併送出時先清主單再送子單，子單失敗重試不重送主單；storage 寫入失敗時不發出網路請求 | 無 |
| BF-TC-004 | 每日單號 D／T 各自遞增且重試不重複配號 | MEN-15 | High | 1. 執行 `daily-order-no.test.js` | `schema.sql` 與 migration 下內用／外帶每日各自從 1 遞增，重試不重複配號，`owner_orders`／`guest_order` 都回傳 `dailyNo`；`formatOrderNo` 顯示 D01／T01，沒有時退回 `shortOrderId`；migration 回填既有訂單 | 無 |
| BF-TC-005 | 短單號與通知單號顯示 | MEN-15 | Low | 1. 執行 `order-display.test.js` 與 `order-notify.test.js` 的「buildOrderNotification prefers dailyNo…」 | UUID／本機單號格式正確；通知標題優先使用 `dailyNo`，沒有時退回短單號 | 無 |
| BF-TC-006 | 菜單客製化選項解析與購物車 key | MEN-08 | Medium | 1. 執行 `menu-options.test.js`、`menu-options-custom.test.js` | 口味／容量／甜度／冰塊／加料群組正確產生，`id::口味` 作為購物車 key；歷史再點可還原口味名稱；既有老闆設定的 `optionGroups` 不被覆蓋 | 無 |
| BF-TC-007 | 菜單分類與選項 migration 可重複套用 | MEN-01、MEN-08、MAN-02 | Medium | 1. 執行 `menu-categories-options-migration.test.js`、`menu-option-cleanup-migration.test.js` | 兩支 migration 只更新指定 id、保留其他品項與順序，重複執行結果相同 | 無 |
| BF-TC-008 | 套餐與售完／下架可售性 | MEN-10、MAN-04 | Medium | 1. 執行 `customer-features.test.js` 的 combo 測項、`order-notes-reorder.test.js` 的 combo 測項、`owner-menu.test.js` 的 combo 測項 | 套餐內任一品項售完或下架即整份不可用；套餐品項帶 `originalPrice`／`includes`／優惠價；店家可儲存 combo JSON、`tags` 與售完狀態 | 無 |
| BF-TC-009 | 店家菜單編輯與套餐儲存驗證 | MAN-02、MAN-04 | Medium | 1. 執行 `owner-menu.test.js` | 拒絕非法價格與缺漏品項、價格必須大於 0、儲存編輯過的 preset 不會重複產生 combo；`filterAdminMenuItems` 依搜尋字與分類正確過濾 | 無 |
| BF-TC-010 | 單品／整筆備註與再點一次 | MEN-08、MEN-09 | Medium | 1. 執行 `order-notes-reorder.test.js` | 備註以 `p_note` 與品項 note 送出；再點一次只帶可用品項與原數量、略過不可用；最近 5 筆已完成訂單不重複 | 無 |
| BF-TC-011 | 我的最愛讀寫與篩選 | MEN-11 | Medium | 1. 執行 `favorites.test.js` | 使用 `favorite_menu_ids`；缺損／非陣列回空；過濾無效與重複 id；toggle 不改動輸入陣列；只保留仍在菜單的收藏 | 無 |
| BF-TC-012 | 預估取餐倒數 | MEN-12 | Medium | 1. 執行 `pickup-countdown.test.js` | 倒數目標優先序 `estimatedReadyAt` > `pickupTime` > `readyAt` > `minutes + baseline`；文字格式、歸零、終態、跨午夜與無效時間皆正確 | 無 |
| BF-TC-013 | 取消訂單與購物車還原函式 | MEN-13 | Medium | 執行 `guest-cancel-modify.test.js` | 只有待接單訂單可取消。還原函式保留可用品項、口味與備註。原單修改另見 BF-TC-033 | 無 |
| BF-TC-014 | 取餐時段容量與備餐工作量預估 | MEN-03、MEN-14、STA-06 | High | 1. 執行 `pickup-schedule.test.js`、`pickup-recommendation.test.js`（23:30 後 `slots` 可能為空，測試以 fallback 時段或 skip 容量段處理） | 時段容量正確限制預約單；每筆備餐分鐘 = 5 + ceil(總數量 / 3)，佇列預估 = 15 + Σ 各筆備餐分鐘；`findNextAvailableSlot` 回傳最早仍有容量的時段 | 無 |
| BF-TC-015 | 訂單排序與看板分欄 | STA-01、MAN-01 | Medium | 1. 執行 `order-sort.test.js`、`order-board.test.js` | cancelled 分頁已付款優先、completed 分頁未付款優先，同組內新→舊，其他分頁維持舊→新；看板 pending 進左欄、accepted／making 進右欄，取餐方式篩選同時套用兩欄 | 無 |
| BF-TC-016 | 店家批次操作部分失敗 | MAN-01 | Medium | 1. 執行 `owner-batch.test.js` | 全部成功時 `succeeded` 含全部且 `failed` 為空；部分失敗時保留失敗訂單與錯誤訊息、成功的照常完成；空選取不呼叫更新 | 無 |
| BF-TC-017 | 自動列印佇列 | MAN-01 | Low | 1. 執行 `owner-auto-print.test.js`（共 15 測項，含 `takeNewAcceptedOrders`、`autoAcceptAfterPayment`） | `nextPrintableOrder`：空佇列不回傳、pending 不印且保留佇列、accepted 後回傳並移除、找不到或已婉拒／取消的跳過、多筆依佇列順序 | 無 |
| BF-TC-018 | 通知權限、提示音與狀態通知 | STA-03 | Medium | 1. 執行 `order-notify.test.js` | 權限狀態映射正確；`requestNotifyPermission` 支援 promise／legacy callback／throw／不支援；toggle 先請求權限；單一 AudioContext 復用；不支援音訊時靜默降級；granted 時顯示通知 | 無 |
| BF-TC-019 | 付款狀態正規化與線上付款 | STA-05 | High | 1. 執行 `customer-features.test.js` 的付款 helper 測項、`schema-migrations.test.js` 的 `pay_guest_order` 測項 | 付款狀態新舊欄位正規化正確、取消與婉拒標籤區分；`pay_guest_order` 標記已付款、接受 pending 外帶單並產生取餐序號、拒絕 cancelled 訂單 | 無 |
| BF-TC-020 | POS 數字鍵盤輸入 | STA-05 | Medium | 1. 執行 `pos-keypad.test.js` | append 數字與 00、不產生 leading zero、最多 7 位數、backspace 與 clear、非數字被過濾且未知按鍵不改值 | 無 |
| BF-TC-021 | 月度報表聚合與權限 | MAN-03 | Medium | 1. 執行 `monthly-report.test.js` | 只計 completed 營收、月份以台北 `created_at` 判定、僅 owner 可呼叫；report helper（niceMax、月份換算、本機 fallback、空資料偵測）正確 | 無 |
| BF-TC-022 | QR 清單管理 | MAN-06 | Low | 1. 執行 `qr-history.test.js` | 新桌號插最前面、既有桌號更新不重複、空桌號不動清單、移除指定桌號其餘保留、`parseQrLabels` 容錯壞資料並去重 trim；`qrUrl` 外帶→`/takeout`、內用桌號路徑 | 無 |
| BF-TC-023 | 角色與帳號目錄白名單 | USR-01、MAN-07 | High | 1. 執行 `auth-roles.test.js` | 登入 redirect 保留點餐情境並移除 callback 憑證；帳號角色與目錄依 `private.owners` 白名單判定（所有登入方式） | 無 |
| BF-TC-024 | 原型後台示範帳密 | （展示用，非正式登入） | Low | 1. 執行 `owner-demo-auth.test.js` | 只接受 admin／1234 | 無 |
| BF-TC-025 | 評論權限與店家回覆 | REV-01、REV-02、MAN-05 | High | 1. 執行 `review-permissions.test.js`（PGlite 載入 schema） | 資料庫強制訪客收據、顧客身分、評論擁有權與僅店家可回覆 | 無 |
| BF-TC-026 | 評論撰寫流程提示 | REV-01、REV-02 | Medium | 1. 執行 `review-composer.test.js` | 一筆可評論訂單直接開啟撰寫、多筆需選擇、已登入但無可評論訂單顯示下一步、店家帳號說明不可用原因 | 無 |
| BF-TC-027 | 評論摘要與按讚計數 schema | MEN-04、MEN-05、REV-04 | Medium | 1. 執行 `customer-features.test.js` 的 review summary 與 schema 測項 | 平均星等與最近兩則評論摘要正確；schema／migration 提供帳號訂單、付款狀態與按讚計數 | 無 |
| BF-TC-028 | schema 與 migrations 可重複套用 | MAN-02 | High | 1. 執行 `schema-migrations.test.js` | migrations 依檔名順序套用於 schema 之上、可重複執行，且提供 menu／guest_orders／cancelled；單獨 `schema.sql` 亦支援 | 無 |
| BF-TC-029 | 購物車與本機資料容錯 | MEN-02、NF-04 | Low | 1. 執行 `customer-polish.test.js` | `isEscapeKey` 只辨識 Escape；清除待送出結帳不誤刪其他鍵；依模式／座位計數已存購物車 | 無 |
| BF-TC-030 | 導覽參數保留與分頁捲動 | MEN-06 | Low | 1. 執行 `menu-options.test.js` 的導覽測項、`tab-scroll.test.js` | 顧客查詢參數保留；分類頁籤捲動在左右有空間時置中、邊界 clamp、無溢出回 0 | 無 |
| BF-TC-031 | 斷線與恢復提示 | MEN-01、MEN-02 | High | 執行 `connection-notice.test.js` | 正常輪詢不提示。斷線時顯示警告，需重新讀取菜單時等待成功才顯示恢復 | 無 |
| BF-TC-032 | 服務讀取失敗提示 | MEN-01 | Medium | 執行 `service-notice.test.js` | 各項讀取錯誤分別清除，權限與寫入錯誤不觸發讀取提示，離線提示優先 | 無 |
| BF-TC-033 | 訪客與店家訂單整合 | MEN-02、MEN-13、STA-01 | High | 執行 `order-integration.test.js` | 雙方查詢結果一致。待接單可原單修改或取消，已接單或缺收據時無法修改 | PGlite |

## 4. 測試工作指派與時程

### 4.1 測試成員

| 姓名 | 職責 |
| --- | --- |
| 林澤曦 | 測試規劃、文件整合 |
| 全員 | 案例撰寫與執行測試 |
| 全員 | 報告彙整 |

### 4.2 時程

| 版本 | 日期 | 主要事項 |
| --- | --- | --- |
| 0.1 | 12/19 | 初版（0.1） |
| 0.2 | 12/22 | v0.2 依 STD 範本重整章節 |
| 0.3 | 12/22 | v0.3 重構＋擴充 30 案例＋修正追溯表 |
| 0.4 | 12/23 | v0.4 修正測試時間依賴、更新 143 測項實測與文件對應 |
| 0.5 | 12/23 | 重跑自動化測試、靜態檢查與建置，整理線上實測結果 |

---

## 5. 測試結果與分析

### 5.1 測試結果

| 測試案例編號 | 測試結果 (Pass/Fail) | 註解 |
| --- | --- | --- |
| BF-TC-001 | Pass | 驗證失敗後修正重送、p_items 傳遞正確 |
| BF-TC-002 | Pass | 斷線重試沿用同一收據、不重複建立 |
| BF-TC-003 | Pass | 外帶欄位與合併送出主／子單正確 |
| BF-TC-004 | Pass | 每日 D／T 單號各自遞增、重試不重複 |
| BF-TC-005 | Pass | 短單號與通知單號顯示正確 |
| BF-TC-006 | Pass | 客製化選項解析與購物車 key 正確 |
| BF-TC-007 | Pass | 分類與選項 migration 可重複套用 |
| BF-TC-008 | Pass | 套餐可售性與 combo 資料正確 |
| BF-TC-009 | Pass | 店家菜單／套餐編輯驗證正確 |
| BF-TC-010 | Pass | 單品／整筆備註與再點一次正確 |
| BF-TC-011 | Pass | 我的最愛讀寫與篩選正確 |
| BF-TC-012 | Pass | 取餐倒數與跨午夜正確 |
| BF-TC-013 | Pass | 取消／修改 pending 訂單限制正確 |
| BF-TC-014 | Pass | 時段容量與備餐工作量預估正確 |
| BF-TC-015 | Pass | 訂單排序與看板分欄正確 |
| BF-TC-016 | Pass | 批次操作部分失敗處理正確 |
| BF-TC-017 | Pass | 自動列印佇列行為正確 |
| BF-TC-018 | Pass | 通知權限、提示音與通知顯示正確 |
| BF-TC-019 | Pass | 付款狀態正規化與線上付款正確 |
| BF-TC-020 | Pass | POS 數字鍵盤輸入規則正確 |
| BF-TC-021 | Pass | 月度報表聚合與權限正確 |
| BF-TC-022 | Pass | QR 清單管理正確 |
| BF-TC-023 | Pass | 角色與帳號目錄白名單正確 |
| BF-TC-024 | Pass | 原型示範帳密只接受 admin／1234 |
| BF-TC-025 | Pass | 評論權限與店家回覆限制正確 |
| BF-TC-026 | Pass | 評論撰寫流程提示正確 |
| BF-TC-027 | Pass | 評論摘要與按讚計數 schema 正確 |
| BF-TC-028 | Pass | schema 與 migrations 可重複套用 |
| BF-TC-029 | Pass | 購物車與本機資料容錯正確 |
| BF-TC-030 | Pass | 導覽參數保留與分頁捲動正確 |
| BF-TC-031 | Pass | 斷線、重連與菜單讀取失敗後恢復皆符合預期 |
| BF-TC-032 | Pass | 讀取錯誤分別清除，離線時優先顯示斷線提示 |
| BF-TC-033 | Pass | 隔離資料庫中 7 個訂單子案例通過 |
| **RATE** | **100%** | 33/33 組自動化案例 |

### 5.1.1 實際執行摘要

- **測試檔數**：`frontend/tests/` 下共 33 個測試檔
- **測項數**：156 項全數通過，失敗、取消及跳過均為 0
- **通過率**：100%（156/156）
- **訂單整合**：在 `frontend/` 執行 `node --test tests/order-integration.test.js`，共 1 個父測試與 7 個子測試，已計入上述總數。
- **`npm run lint`**：exit code 0（0 errors）
- **`npm run build`**：Vite 8.3.4 成功轉換 171 個模組並產生 `dist/`（436 ms）。
- **執行日期**：2026/12/23，Node.js v24.24.0
- **Lighthouse 結果**（2026/12/19，線上站三頁）：a11y 1.0、Best Practices 1.0、SEO 1.0

### 5.1.2 瀏覽器實測範圍

- Vercel 顧客端已核對菜單、取餐時段、排隊資訊、送單、查詢、取消與原單修改（TC-API-01、02、03、06、07、08、11）。D01 已取消。D02 由一份 NT$35 改為兩份 NT$70，畫面保留原單號與備註，最後觀察到的狀態為等待接單。
- 本機已確認離線時停用送單、重連後恢復按鈕，以及清空修改內容後禁止儲存。線上仍待驗證店家接單與雙端同步、修正後的斷線重連及接單後拒絕修改（TC-API-04、05、09、10、12）。
- [分環境測試紀錄與重測步驟](docs/order-integration.md)另列各項證據，手動結果不計入自動化通過率。

---

### 5.2 缺失報告

> 自動化測試通過率只涵蓋已執行的案例。下表另列已知風險與尚待驗證的項目。

| 缺失標號 | 缺失嚴重性 | 缺失說明 | 測試案例編號 | 缺失負責人 | 修復狀態 | 修復說明 |
| --- | --- | --- | --- | --- | --- | --- |
| 001 | Low | 無端到端自動化測試架構，僅有單元／PGlite 整合測試 | — | 團隊 | Open | 建議後續導入 Playwright，需與業主確認依賴與維護成本 |
| 002 | Medium | `submit_guest_order` 僅驗證 price 0–10000，總額仍依傳入價格計算 | — | 團隊 | Open | 建議依 menuItemId 由後端重新定價，或加入樂觀鎖避免 lost update |
| 003 | Medium | `private.owners` 白名單已設定（含 `01357159l@gmail.com` 等）；僅待組織 Owner 於 Supabase Dashboard 設定 Site URL／Redirect URLs | — | 團隊 | Open | 正式環境尚未驗證登入流程 |
| 004 | Low | 150 人同時線上承載量尚未量測 | — | 團隊 | Open | 上線前應進行負載測試 |
| 005 | Low | NF-03／NF-04 保存與備份策略僅文件規劃，未於測試環境演練 | — | 團隊 | Open | 建議於 CI/CD 中加入備份還原測試 |

> 未指派負責人的項目標註「團隊」。Open 表示尚待處理。

---

## 6. 追溯表

> 對齊 SRD v0.5（2026/12/22）需求代碼；`Verified` 表示有對應的自動化測試案例且通過，`未驗證` 表示目前沒有自動化測項（原因寫在 Test Case # 欄）。

| Req. No. | Test Case # | Verification |
| --- | --- | --- |
| USR-01 | BF-TC-023 | Verified（角色判定）；正式 OAuth 登入流程未驗證（待 Owner 設定 Redirect URLs） |
| MEN-01 | BF-TC-007、BF-TC-032 | Verified |
| MEN-02 | BF-TC-001、BF-TC-002、BF-TC-029、BF-TC-031、BF-TC-033 | Verified |
| MEN-03 | BF-TC-003、BF-TC-014 | Verified |
| MEN-04 | BF-TC-027 | Verified（摘要平均／最近兩則） |
| MEN-05 | BF-TC-025、BF-TC-027 | Verified |
| MEN-06 | BF-TC-022、BF-TC-030 | Verified |
| MEN-07 | BF-TC-003 | Verified |
| MEN-08 | BF-TC-006、BF-TC-007、BF-TC-010 | Verified |
| MEN-09 | BF-TC-010 | Verified |
| MEN-10 | BF-TC-008 | Verified |
| MEN-11 | BF-TC-011 | Verified |
| MEN-12 | BF-TC-012 | Verified |
| MEN-13 | BF-TC-013、BF-TC-033 | Verified |
| MEN-14 | BF-TC-014 | Verified |
| MEN-15 | BF-TC-004、BF-TC-005 | Verified |
| STA-01 | BF-TC-012、BF-TC-015、BF-TC-019、BF-TC-033 | Verified |
| STA-02 | 缺涵蓋（5 秒輪詢間隔無自動化測項） | 未驗證 |
| STA-03 | BF-TC-018 | Verified |
| STA-04 | 缺涵蓋（多筆訂單頁籤切換無自動化測項） | 未驗證 |
| STA-05 | BF-TC-019、BF-TC-020 | Verified |
| STA-06 | BF-TC-014 | Verified |
| REV-01 | BF-TC-025、BF-TC-026 | Verified |
| REV-02 | BF-TC-025、BF-TC-026 | Verified |
| REV-03 | 缺涵蓋（評論篩選排序無獨立測項） | 未驗證 |
| REV-04 | BF-TC-027 | Verified |
| MAN-01 | BF-TC-015、BF-TC-016、BF-TC-017、BF-TC-028 | Verified |
| MAN-02 | BF-TC-007、BF-TC-009、BF-TC-028 | Verified |
| MAN-03 | BF-TC-021 | Verified |
| MAN-04 | BF-TC-008、BF-TC-009 | Verified |
| MAN-05 | BF-TC-025 | Verified（僅驗資料庫回覆權限） |
| MAN-06 | BF-TC-022 | Verified |
| MAN-07 | BF-TC-023 | Verified |
| NF-01 | 缺涵蓋（150 人同時線上壓測未執行） | 未驗證 |
| NF-02 | 缺涵蓋（Lighthouse 手動 2026/12/19，無自動測項） | 未驗證 |
| NF-03 | 缺涵蓋（備份與 2 個月保留未演練） | 未驗證 |
| NF-04 | BF-TC-001、BF-TC-002、BF-TC-029 | Verified |
| NF-05 | 缺涵蓋（購物車 100 品項無自動測項） | 未驗證 |
| NF-06 | 缺涵蓋（輪詢間隔無自動化測項） | 未驗證 |
