# 🍳 北寧路早餐店系統（Breakfast Ordering & Management System）

校園周邊早餐店的輕量級點餐與營運管理系統：顧客掃 QR Code 內用／外帶點餐，店家在後台即時接單、更新狀態與管理菜單。前端採 React 19 + Vite，後端用 Supabase（PostgreSQL／RPC／RLS／Storage），部署於 Vercel。

> 本檔案是**專案層級總覽**；前端操作細節見 [`frontend/README.md`](frontend/README.md)，資料庫 schema／migrations／備份見 [`supabase/README.md`](supabase/README.md)。文件以 2026-12-29 的程式與線上現況為準。

---

## 🔗 線上交件連結總表

| 項目 | 連結／位置 |
|------|-----------|
| GitHub 程式碼庫 | https://github.com/01357159/Breakfast-System |
| GitDiagram 系統架構圖 | https://gitdiagram.com/01357159/breakfast-system |
| 部署網址（上線系統） | https://breakfast-system-red.vercel.app/ |
| 需求文件 SRD v0.7（HackMD） | https://hackmd.io/Gl7Z_V16RlenLNzEcprtvA |
| 設計文件 SDD v1.5（HackMD） | https://hackmd.io/zCZYVUxKRk2HwyGCP4ZFIg |
| 測試文件 TD v0.5 | [專案測試文件](軟體測試文件(TD).md)／[訂單整合測試](docs/order-integration.md)／[HackMD](https://hackmd.io/nDZSqYxBR2mpkpYyg6Rm7g) |
| 文件總覽（PDF／簡報／Demo） | https://is.gd/breakfastdocs （`https://breakfast-system-red.vercel.app/docs/`） |
| Trello 看板 | https://trello.com/b/Gvwtalu9 |
| Miro 使用者故事地圖 | https://miro.com/app/board/uXjVEcAb1EM=/?share_link_id=466617672015 |
| Figma wireframe | https://www.figma.com/design/LtdWjV2d2g7eblxAHWpMti/%25E5%258C%2597%25E5%25AF%25A7%25E8%25B7%25AF%25E6%2597%25A9%25E9%25A4%2590%25E5%25BA%2597%25E7%25B3%25BB%25E7%25B5%25B1-wireframe?node-id=0-1&t=OwRPUeQaQsOmvWRx-0 |
| 展示影片 | demo1 https://youtu.be/_iqhfs_sUUQ ／ demo2 https://youtu.be/5OtaLuG7vjY ／ demo3 https://youtu.be/CxDgZRK2Q5Y |

> SRD／SDD／TD 的 PDF 已於 2026-12-29 由本地最新 `.md`（內容比 HackMD 線上版新）重新輸出（SRD 19 頁、SDD 79 頁、TD 11 頁），檔名：`軟體需求文件(SRD).pdf`、`軟體設計文件(SDD).pdf`、`軟體測試文件(TD).pdf`；雲端同步放在 [文件總覽](https://is.gd/breakfastdocs)。

---

## 👥 團隊成員

林澤曦、黃騰慶、黃顔富、莊全桔、林顥軒

---

## ✨ 主要功能總覽

### 顧客端（已完成）

- 掃 QR Code 進入（`/t/:tableId`、`/takeout`），內用／外帶分流；外帶填寫取餐人姓名叫號。
- 菜單瀏覽、搜尋、分類跳轉；我的最愛、餐點標籤（招牌／素食等）、今日售完標示；手機菜單頁排版（頂部兩行、分類右緣淡出、評價摘要整條置中）。
- 套餐組合顯示（內含品項、原價刪除線、優惠價），可加入購物車結帳。
- 每日簡單單號（內用 `D01`、外帶 `T01`…，DB `daily_no`＋`private.daily_type_counters`）、後台列印單。
- 客製化選項：飲料合併＋容量／甜度／冰塊、食物加料、單品備註與整筆訂單備註，店家端同步顯示。
- 取餐時間：盡快／預約時段；尖峰排隊過長時推薦替代時段並一鍵改為預約。
- 訂單狀態 5 秒輪詢同步、Web Notification 主動通知與提示音、預估取餐倒數、付款狀態。
- 多筆進行中訂單頁籤切換、pending 訂單取消／修改、最近訂單與「再點一次」。
- 在「訂單記錄 → 修改內容」調整餐點、數量與備註。按「儲存修改」才更新原單，保留單號、建立時間與取餐時間。按「放棄修改」不會取消訂單或改動購物車。已取消或已婉拒的訂單不再顯示預估完成時間。
- 瀏覽器離線時，各頁顯示警告，顧客仍可編輯購物車，但不能送單或儲存訂單修改。恢復連線後，點餐頁會重新讀取菜單。
- 評論：1–5 星、上限 1000 字、篩選／排序、按讚與讚數、店家回覆。
- 顧客可用 email／Google／Facebook／GitHub 登入與認領，可跨裝置查詢自己的訂單紀錄；亦支援顧客端線上付款（模擬）。

### 店家端（已完成）

- Google 白名單登入（`/admin/*` 一律導向 `/admin/dashboard`），後台即時接單；首頁 logo 3 秒內連點 5 下為隱藏後台入口。
- 訂單管理為**桌面版雙欄看板**（左欄「新訂單」、右欄「製作中」），含「已完成／已拒絕／已取消」單列切換、訂單狀態與付款狀態切換、批次接受／婉拒／完成。
- POS 收款頁：現金／電子支付／信用卡、數字鍵盤與找零。
- 菜單管理：搜尋框、分類篩選、新增／修改／下架、圖片上傳（Storage）、客製化選項編輯器、標籤與今日售完設定；店家建立／編輯套餐內容與優惠價；評論回覆。
- 月度統計：月份切換、`monthly_report` RPC、圖表與熱門餐點。
- 帳號分類：唯讀檢視與篩選帳號角色及登入方式。
- QR Code 產生器：輸入桌號產生／列印／下載／複製 QR 圖像；QR 連結列表。

> 尚未完成、不視為已交付的項目見下方「已知限制與後續改善」。

---

## 🛠️ 技術架構與資料夾結構

| 層級 | 技術／說明 |
|------|-----------|
| 前端 | Vite 8 + React 19 + React Router 7，純 CSS（無 Tailwind），Mobile-First／響應式 |
| 後端 | Supabase：PostgreSQL（PostgREST + RPC）、Auth（email／Google／Facebook／GitHub）、Storage（`menu-images` bucket） |
| 權限 | RLS + `private.owners` 白名單；商業邏輯放在 PostgreSQL 函式（RPC） |
| 部署 | Vercel：Root Directory `frontend`、Build `npm run build`、Output `dist`；`frontend/vercel.json` 已設 SPA rewrite；push `main` 自動部署 |

```
Breakfast_System/
├── frontend/               # Vite + React 前端
│   ├── src/                # 頁面（customer / owner / owner1 舊檔待刪）、元件、data service、auth、reviews
│   ├── tests/              # 33 個測試檔、156 個測項（node:test + PGlite schema 測試）
│   ├── public/             # robots.txt 等靜態檔
│   ├── .env.example        # 環境變數範本（publishable key，不含密鑰）
│   └── vercel.json         # SPA rewrite
├── supabase/
│   ├── schema.sql          # 全新安裝用完整 schema／函式／RLS／Storage policy
│   ├── migrations/         # 16 支增量 SQL（create or replace / if not exists，可重複套用）
│   └── README.md           # 部署與維運說明
├── 軟體需求文件(SRD).md      # v0.5
├── 軟體設計文件(SDD).md      # v1.4
├── 軟體測試文件(TD).md      # 測試案例與需求追溯
├── docs/order-integration.md # TC-API-01～12 的分環境驗證結果
├── 專題成果報告_PPT大綱.md   # 11 頁簡報大綱
├── 專題成果報告.pptx
├── 團隊分工.md              # 分工與 SRD 需求覆蓋對照
└── README.md               # 本檔案（專案總覽）
```

**Migrations 套用順序（依檔名，既有環境用）：**

1. `20261117_add_order_type.sql`
2. `20261118_qr_modes_and_takeout_queue.sql`
3. `20261118_queue_includes_dine_in.sql`
4. `20261216_order_notes.sql`
5. `20261217_guest_cancel_modify.sql`
6. `20261218_guest_orders_batch.sql`
7. `20261218_menu_storage.sql`
8. `20261219_customer_features.sql`（付款狀態、跨裝置訂單紀錄、按讚計數與相關 RPC）
9. `20261220_monthly_report.sql`（月度統計 `monthly_report` RPC）
10. `20261222_daily_order_no.sql`（每日單號 `daily_no`）
11. `20261222_type_daily_order_no.sql`（內用 D／外帶 T 分開計數 `daily_type_counters`）
12. `20261222_guest_online_payment.sql`（顧客端線上付款 `pay_guest_order`）
13. `20261222_menu_categories_options.sql`（菜單分類與客製化選項）
14. `20261222_menu_option_cleanup.sql`（選項清理）
15. `20261222_roles_and_accounts.sql`（角色與帳號目錄）
16. `20261222_workload_estimate.sql`（備餐工作量估算）

全新專案直接執行 `supabase/schema.sql` 即可；既有環境請依檔名順序套用全部 16 支 migrations。

**本機展示模式**：未設定 Supabase 環境變數時，程式自動以 `localStorage` 展示模式運作，可瀏覽菜單與多數操作流程，但不讀寫線上資料庫；完整功能（下單、狀態同步、評論、後台）需先設定 `frontend/.env`。

---

## 🚀 快速開始與測試指令

```bash
# 1. 複製與安裝
git clone https://github.com/01357159/Breakfast-System.git
cd Breakfast-System/frontend
npm install

# 2. 環境變數（只放 publishable key，切勿提交真值）
copy .env.example .env        # Windows；macOS/Linux 用 cp
# 填入 VITE_SUPABASE_URL、VITE_SUPABASE_PUBLISHABLE_KEY

# 3. 開發
npm run dev                   # Vite 開發伺服器

# 4. 驗證（PR 前必跑）
npm test                      # node --test tests/*.test.js
npm run lint                  # ESLint，0 errors
npm run build                 # Vite 建置到 dist/

# 5. 預覽建置結果
npm run preview
```

> 安全提醒：`VITE_` 前綴變數為公開值，只能放 publishable／anon key；**絕對不要把 service_role key、資料庫密碼或任何 secret 寫入前端或提交到 Git**。

---

## ✅ 品質提升措施

### 開發流程品質

| 措施 | 做法 | 如何驗證 |
|------|------|---------|
| 自動化測試 | `npm test` 執行 33 個測試檔，涵蓋前端邏輯、訂單服務與 PGlite 資料庫 | 156/156 通過 |
| 訂單整合測試 | 在 `frontend/` 執行 `node --test tests/order-integration.test.js` | [7 個子案例與線上驗證結果](docs/order-integration.md) |
| 靜態檢查 | `npm run lint`（ESLint） | 0 errors |
| 建置檢查 | `npm run build`（Vite） | 成功產出 `dist/` |
| PR 前三大指令 | 每位組員合併前跑 `npm test`／`npm run lint`／`npm run build`，貼指令結尾於 PR | `團隊分工.md` 分流原則 |
| 分支與審查 | `main` 為穩定版、feature 分支開發；同一時間不兩人改同一檔；`OwnerApp.jsx` 由整合者協調順序 | commit 紀錄（目前 66 筆） |
| 規格驅動 | SRD v0.5／SDD v1.4 與程式現況同步；設計議題、需求追溯表記錄取捨 | SDD 第 8 章、附錄 A/B |
| 備份與資料保留 | 每月人工匯出 CSV 或 `pg_dump`（NF-03／NF-04，至少 2 個月）；正式環境建議啟用 PITR | `supabase/README.md` 備份章節 |

### 系統品質

| 措施 | 做法 | 如何驗證 |
|------|------|---------|
| 持續部署 | push `main` → Vercel 自動建置部署，Root Directory `frontend` | https://breakfast-system-red.vercel.app/ |
| 資料庫安全 | RLS + `private.owners` 白名單、GRANT 最小權限、RPC 封裝商業邏輯 | `supabase/schema.sql`／migrations、`review-permissions.test.js` |
| 收據／訂單驗證 | 訂單建立、取消／修改、付款狀態由 RPC 驗證；收據資料毀損有自救機制 | `guest-cancel-modify.test.js`、`checkout.test.js`、`customer-polish.test.js` |
| 無障礙（a11y） | main landmark、按鈕 aria-label、icon aria-label、Modal `role`／Esc 關閉、故事地圖按鈕以內容取得可達名稱 | 2026-12-19 Lighthouse 三頁 a11y 1.0 |
| SEO／最佳實踐 | meta description、`robots.txt`、`<html lang="zh-Hant">` | 2026-12-19 Lighthouse 三頁 Best Practices／SEO 1.0 |
| 錯誤處理 | ErrorBoundary 包裹、空購物車提示、再點覆蓋確認、通知權限請求與音訊解鎖 | `ErrorBoundary.jsx`、`customer-polish.test.js`、commit `58aa548` |

> Lighthouse 數據為 2026-12-19 對三個頁面實測結果（a11y／Best Practices／SEO 皆 1.0）；Owner 權限與 OAuth 線上設定仍需組織 Owner 完成（見「已知限制」）。

---

## 🤝 AI 協作方式

本專案實際採用**多代理協作流程**，由 butler 總管家統籌，依角色拆分工作，不是所有人套用同一句通用說法：

1. **需求拆解與規格驅動**：butler 將公告需求拆成可執行的規格；以 SRD v0.5／SDD v1.4／`前端客戶端優化規格書.md` 做為限制與驗收依據，明確「哪些要做、哪些不能改」。
2. **角色分工、平行實作**：orch 拆工排順序；coder 寫程式；helper 處理環境、指令、檔案與驗證；archivist 管 Obsidian／筆記索引；reviewer 獨立審查。子代理平行處理不同檔案，避免撞檔（例如 `OwnerApp.jsx` 由單一整合者協調）。
3. **嚴格審查與逐項修正**：reviewer 對程式碼／文件／研究結論做唯讀審查，列出 Bug、安全、效能與規格落差；butler 依報告逐項派工修正，再送回 reviewer 複審。
4. **驗證後才交付**：每輪修改都跑 `npm test`／`npm run lint`／`npm run build`，全綠才 commit／push；push `main` 觸發 Vercel 自動部署後再實測頁面。
5. **迭代 loop**：「規格 → 子代理實作 → reviewer 審查 → 修正 → 三項指令驗證 → commit/push → 文件同步（README／SDD／HackMD）→ 下一輪」，反覆收斂到公告要求的六大項成果。
6. **安全與備份紀律**：不刪除或覆蓋既有檔案；需 backup 時先備份為 `檔名.bak-YYYYMMDD` 再寫入；密鑰／service_role 不進檔案也不進回報；git 寫入操作（commit／push 等）需明確授權才執行；跨會話異動記入共用 memory 工作紀錄。

> 具體產出例子：同一輪內完成暖色主題與響應式版面、a11y／SEO 修正、Modal Esc／role、ErrorBoundary、空購物車與收據自救（`978b794`、`4f763c2`、`82a298a` 等 commit），並同步更新 SDD v1.4、README、PPT。

---

## 🎤 系統展示後的改善項目

### 這輪新增／改善（已交付）

- **視覺與響應式**：暖色早餐主題；顧客首頁／菜單／評價桌機寬版；訂單狀態彈窗放大與響應式。
- **a11y／SEO 修正**：main landmark、meta description、`robots.txt`、`<html lang="zh-Hant">`、icon aria-label、review summary 按鈕以內容取得可達名稱。
- **品質收尾**：Modal Esc／`role`、ErrorBoundary、空購物車提示、收據毀損自救、再點覆蓋確認。
- **文件與簡報**：SDD v1.4、SRD v0.5、TD v0.3、README／`.env.example`／`supabase/README.md`、PPT 大綱與 `.pptx` 更新。
- **測試**：新增連線提示、讀取失敗處理與訂單整合測試。2026/12/23 共 156 項通過。
- **本輪新增功能**：每日簡單單號、後台列印單、POS 收款頁、菜單客製化選項、QR Code 產生器、隱藏後台入口、手機菜單頁排版修正、店家批次操作、月度統計、店家套餐編輯、QR 圖像產生。

### 已知待辦（尚未完成）

- **Supabase Owner 設定**：Authentication → URL Configuration 由組織 Owner（`rayhanvin5@gmail.com`）設定 Site URL／Redirect URLs（`https://breakfast-system-red.vercel.app/**`），目前一般 Developer 無法改，為線上 Google 登入 blocker；`private.owners` 白名單已含 `01357159l@gmail.com`（另有 ericlin1010、raybelajarr、twjovan）。
- **舊檔清理**：`pages/owner1/*` 舊假登入檔案尚未刪除（目前 `/admin`、`/admin/login` 等 `/admin/*` 已一律導向 `/admin/dashboard`，改走正式 Google 登入 gate）。
- **後端強化**：建立及修改訂單時，後端仍依前端傳入的單價計算總額。後續應依菜單及加價選項核定單價，並檢查尖峰佇列的同時操作。
- **非功能需求驗證**：NF-01 同時約 150 人壓力測試尚未驗證；NF-03／NF-04 在 Supabase 免費方案無自動備份，需人工定期備份並記錄日期；`private._bak_20261217_*` 備份表待確認移除。

---

## 📦 最終成果繳交清單

| # | 繳交項目 | 內容／連結 | 狀態 |
|---|---------|-----------|------|
| 1 | 軟體需求文件 SRD | [HackMD v0.7](https://hackmd.io/Gl7Z_V16RlenLNzEcprtvA)／`軟體需求文件(SRD).pdf`（19 頁） | 已完成（PDF 2026-12-29 重出） |
| 2 | 軟體設計文件 SDD | [HackMD v1.5](https://hackmd.io/zCZYVUxKRk2HwyGCP4ZFIg)／`軟體設計文件(SDD).pdf`（79 頁） | 已完成（PDF 2026-12-29 重出，含 Mermaid 圖） |
| 3 | 軟體測試文件 TD | [HackMD](https://hackmd.io/nDZSqYxBR2mpkpYyg6Rm7g)／`軟體測試文件(TD).pdf`（11 頁） | 已完成（PDF 2026-12-29 重出） |
| 4 | 使用者故事地圖（Miro） | https://miro.com/app/board/uXjVEcAb1EM=/?share_link_id=466617672015 | 已完成，權限已開 |
| 5 | 專案管理（Trello） | https://trello.com/b/Gvwtalu9 | 已完成，權限已開 |
| 6 | 程式碼庫（GitHub） | https://github.com/01357159/Breakfast-System | 已完成 |
| 7 | 上線網址 | https://breakfast-system-red.vercel.app/ | 已完成 |
| 8 | 展示影片（Iteration 1／2／3） | demo1 https://youtu.be/_iqhfs_sUUQ ／ demo2 https://youtu.be/5OtaLuG7vjY ／ demo3 https://youtu.be/CxDgZRK2Q5Y（另見 [文件總覽](https://is.gd/breakfastdocs) 的 Demo 影片） | 已完成 |
| 9 | README | 本檔案（根目錄）+ `frontend/README.md` + `supabase/README.md` | 已完成 |

> 對應公告六大項：SRD／SDD／TD 文件＋PDF、Miro、Trello、GitHub、部署網址、展示影片，以及 README 總覽；三份文件與 PDF 已齊備。

---

## ⚠️ 已知限制與後續改善

- 線上 Google 登入需 Supabase 組織 Owner 設定 Site URL／Redirect URLs；`private.owners` 白名單已含 `01357159l@gmail.com`（另有 ericlin1010、raybelajarr、twjovan），目前設定仍為線上 demo blocker。
- `/admin/*` 已一律導向 `/admin/dashboard` 正式 Google 登入 gate；`pages/owner1/*` 舊假登入檔案尚未刪除，待清理。
- 月度統計（MAN-03）、店家套餐建立／編輯（MAN-04）、QR 圖像產生／桌號管理（MAN-06）與店家批次操作皆已實作。
- `submit_guest_order` 與 `update_guest_order` 會檢查價格範圍，但尚未依伺服器菜單重新定價。修改訂單需要原下單裝置保存的收據。
- NF-01（尖峰約 150 人同時使用）尚未壓測；NF-03／NF-04 在 Supabase 免費方案無自動備份，需人工定期備份並記錄日期。
- 背景分頁 `document.hidden` 時 5 秒輪詢暫停，狀態同步可能延遲至回到前景。
- `private._bak_20261217_*` 為先前臨時備份表，確認正式備份無誤後再移除（需團隊確認）。
