# 專題成果報告 PPT 完整大綱（繁體中文）

> 本大綱對齊 TronClass 公告「12/23 最終實作與測試報告」的六大項要求：①系統功能展示、②測試報告說明、③團隊分工與版本控制、④開發流程與系統品質提升措施、⑤AI 協作方式、⑥最終成果繳交。報告＋系統展示計算 **9 分鐘**，另 **5 分鐘 Q&A**。投影片共 11 頁、16:9，內容由 `gen_ppt.py` 產生，官網截圖放在 `專題成果報告_assets/`。

---

## 時間配置總表（9 分鐘＋5 分鐘 Q&A）

| 頁 | 標題 | 對應公告項 | 建議時間 |
|----|------|-----------|----------|
| 1 | 封面 | — | 0:00–0:20 |
| 2 | 目錄：六大項與時間配置 | 總覽 | 0:20–0:40 |
| 3 | ① 系統功能展示｜SRD 操作概念情境 | 1 | 0:40–2:00 |
| 4 | ① 相較上次展示的改善 | 1 | 2:00–2:40 |
| 5 | ② 測試報告說明 | 2 | 2:40–3:40 |
| 6 | ③ 團隊分工與版本控制｜Trello | 3 | 3:40–4:20 |
| 7 | ③ 團隊分工與版本控制｜GitHub | 3 | 4:20–5:00 |
| 8 | ④ 開發流程與系統品質提升措施 | 4 | 5:00–6:10 |
| 9 | ⑤ AI 協作方式 | 5 | 6:10–7:00 |
| 10 | ⑥ 最終成果繳交 | 6 | 7:00–8:10 |
| 11 | 總結與 Q&A | — | 8:10–9:00（Q&A 另 5 分鐘） |

---

## 整體樣式規格（已套用於 `gen_ppt.py`）

| 項目 | 規格 |
|------|------|
| 版面比例 | 16:9（13.333 × 7.5 in），四邊至少留 0.5 in 邊距 |
| 封面／結尾 | 深藍底 `#16294A`，標題白色粗體、橘色小標籤，結尾有不透明橘色網址 pill |
| 內容頁（第 2–10 頁） | 白底；第 3–10 頁左上「橘色圓角方塊頁碼數字＋26pt 深藍粗體標題」 |
| 主色 | 深藍 `#1F3864`（標題、深色底）、深藍底 `#16294A` |
| 強調色 | 橘 `#ED7D31`（標籤、數字圓點、箭頭、長條、強調字）；淺橘 `#FBE3D2`、暖底 `#FBF6EF` |
| 輔色 | 淺藍灰 `#E8EEF7`、淺灰 `#F2F2F2`、白 `#FFFFFF`；文字 `#262626`、次要字 `#6B7280`、通過綠 `#2E7D5B` |
| 字型 | 全篇「微軟正黑體」（含 east asian） |
| 字號 | 封面主標 44pt、結尾 48pt；頁標題 26pt；目錄 28pt；卡片標題 13–14pt；內文 10.5–12pt；最小 10pt（不小於 10pt） |
| 視覺元素 | 圓角卡片＋橘色小標籤／數字圓點＋流程箭頭／數據卡／橫條圖／架構示意圖／官網截圖；不用左側色條、標題底線、emoji 圖示 |
| 截圖 | 封面 `customer-home.jpg`（白框淡陰影，保持比例不拉伸）；第 3 頁 `customer-menu.jpg`（顧客端菜單線上實測） |
| 頁碼 | 第 3–10 頁右下角 `n / 11`（10pt 灰、單行對齊固定位置）；封面、目錄、結尾不顯示頁碼 |
| 風格 | 乾淨專業、可上臺的成果報告；每頁皆有視覺元素，避免純文字牆、溢出、重疊與裁切 |

---

## 投影片大綱（共 11 頁）

### 第 1 頁：封面頁（深藍底，不顯示頁碼）｜0:00–0:20

**版面**：深藍底；左側橘色小標籤「期末成果報告」＋大標「北寧路早餐店系統」＋英文副標＋組員／指導老師／日期；右側白色圓角相框放 `customer-home.jpg`，小標籤「線上系統實測」與圖說「顧客端首頁（線上實測）」。

**重點**：
- 專題名稱：北寧路早餐店系統（Breakfast Ordering & Management System）
- 組別／組員：林澤曦、黃騰慶、黃顔富、莊全桔、林顥軒
- 指導老師：馬尚彬　｜　2026.12.23
- 報告＋展示 9 分鐘　｜　Q&A 5 分鐘

**講者備註**：開場自我介紹，說明依 TronClass 公告六大項進行，重點在「相較上次展示的改善」與「最終成果繳交」；提醒評審報告＋展示 9 分鐘、Q&A 5 分鐘。

---

### 第 2 頁：目錄與六大項（不顯示頁碼）｜0:20–0:40

**版面**：標題「目錄：六大項與時間配置」；2 欄 × 3 列共 6 張圓角卡片，每張左側橘色圓圈白字 1–6、右側標題＋時間；底部小字「總結與 Q&A　8:10–9:00（另 5 分鐘 Q&A）」。

**重點**：
1. 系統功能展示（SRD 操作概念＋相較上次改善）　0:40–2:40
2. 測試報告說明　2:40–3:40
3. 團隊分工與版本控制（Trello／GitHub）　3:40–5:00
4. 開發流程與系統品質提升措施　5:00–6:10
5. AI 協作方式　6:10–7:00
6. 最終成果繳交　7:00–8:10

**講者備註**：30 秒帶過六大項與時間配置，讓評審了解重點在功能展示改善、測試數據與最終繳交清單。

---

### 第 3 頁：① 系統功能展示｜SRD 操作概念情境｜0:40–2:00

**版面**：上方 4 步流程（圓角卡＋橘色箭頭）→ 左下方「顧客端」（暖色底卡）與「店家端」（淺藍灰底卡）兩區塊以 10pt 條列呈現 → 右側白框放 `customer-menu.jpg` 與圖說「顧客端菜單（線上實測）」→ 底部「雲端系統」標籤＋網址＋展示方式小字。

**重點**：
- 操作概念 4 步：① 老林後台 Google 白名單登入 ② 設定店鋪與菜單 ③ 店小二掃桌邊 QR 點餐送出 ④ 老林接單並改為已完成
- 顧客端：QR 掃碼（內用／外帶）、菜單分類／我的最愛、標籤與今日售完、套餐、客製化選項（飲料／加料／備註）、線上付款（模擬）、取餐排程與替代時段、每日單號 D／T、狀態通知／提示音、多筆訂單頁籤、預估倒數、pending 取消／修改、評論／按讚、Google 登入認領
- 店家端：Google 白名單登入、訂單看板雙欄、接受／婉拒／完成、POS 收款頁（現金／電子支付／信用卡、找零）、菜單／圖片／今日售完、月度統計、QR 產生器、評論回覆、批次操作、帳號管理與角色、登入頁改版（email／Google／Facebook／GitHub）、隱藏後台入口、列印單改螢幕提示
- 雲端系統：https://breakfast-system-red.vercel.app/
- 展示方式：預錄影片（待確認含 Iteration 1/2/3）＋雲端可實測

**講者備註**：依 SRD 操作概念角色（老林／店小二）逐步對照畫面；若現場播影片，確認含 Iteration 1/2/3 片段，並保留雲端系統可供即時實測。

---

### 第 4 頁：① 相較上次展示的改善｜2:00–2:40

**版面**：左欄 4 張改善卡（橘色數字方塊＋標題＋說明）：1 介面、2 體驗、3 無障礙／SEO、4 後端；右欄上方「本輪新增」chip 區、下方「後續／未完成」小卡（雙欄條列）；底部「雲端演示」標籤＋網址。

**重點**：
- 介面：暖色早餐主題、桌面版菜單加寬、訂單看板雙欄、訂單狀態 modal 與響應式調整
- 體驗：狀態通知改主動請求權限並解鎖提示音；新增首頁 Dashboard 按鈕；評論按鈕用內容式 accessible name
- 無障礙／SEO：main landmarks、meta description、robots.txt、zh-Hant lang、icon aria-label；Lighthouse 三頁 a11y 1.0／BP 1.0／SEO 1.0
- 後端：migrations 16 支至 `20261222_workload_estimate.sql`，含付款狀態、跨裝置訂單、按讚計數、每日單號 D／T、角色與帳號、菜單客製化選項、備餐工作量估算
- 本輪新增：每日單號 D／T、POS 收款頁、顧客線上付款（模擬）、菜單客製化選項、月度統計、店家套餐、QR 圖像、批次操作、帳號管理與角色、登入頁改版、隱藏後台入口、列印單改螢幕提示
- 後續／未完成：update_guest_order 前端未接、後端依菜單重新定價、LINE 通知／實體印表機未實作、NF-01 壓測未做、Owner OAuth 設定、owner1 舊檔清理、E2E 測試未做、CI workflow 未設定
- 雲端演示：https://breakfast-system-red.vercel.app/

**講者備註**：聚焦上次到這次的差異，用 Lighthouse 數據佐證品質；誠實標示未完成項為後續，說明 update_guest_order 缺口、Owner OAuth 需協助。

---

### 第 5 頁：② 測試報告說明｜2:40–3:40

**版面**：左欄 2×2 大數字卡（30 測試檔、143 tests、143/143 通過、0 lint errors）＋兩條通過小卡（build、Lighthouse）＋測試範圍小字；右欄上方「具體測試案例（節錄，全數通過）」卡片（綠色勾勾列 5 案）、下方「發現→改善」與「未做／後續」兩小卡。

**重點**：
- 測試範圍：`frontend/tests` 共 **30 檔、143 tests**（node:test＋PGlite 真實 SQL），涵蓋顧客端、訂單狀態、評論、付款、每日單號、月度報表、帳號角色
- 執行結果：`npm test` **143/143 通過**；`npm run lint` **0 errors**；`npm run build` 成功（chunk >500 kB 警告）
- 品質量測：Lighthouse 三頁 a11y 1.0／Best Practices 1.0／SEO 1.0（2026-12-19）
- 具體測試案例（節錄，全數通過）：
  - `checkout.test.js`：斷線重試沿用同一收據，不重複下單
  - `pickup-schedule.test.js`（PGlite）：時段額滿拒絕、同收據重試不占名額
  - `schema-migrations.test.js`（PGlite）：schema＋migrations 可重複套用；pay_guest_order 外帶補取餐序號 001、重複呼叫不重複補號、cancelled 拒絕
  - `monthly-report.test.js`（PGlite）：只計 completed 營收、依台北時區月份、僅店家可存取
  - `review-permissions.test.js`（PGlite）：訪客收據、Google 身分、評論所有權、店家回覆、private 表 RLS
- 發現→改善：背景分頁 document.hidden 暫停 5 秒輪詢、Google OAuth 線上 Redirect URL／白名單未生效、無自動備份 → 通知改主動請求權限並解鎖音訊、a11y／SEO 修正、migrations 可重複套用
- 未做／後續：無 CI workflow、無 E2E、NF-01 壓測、後端重新定價、LINE 通知／實體印表機、Owner OAuth 設定

**講者備註**：先給通過數字，再講「發現→改善」；不誇大自動化程度（Vercel push deploy＋本機三指令，無 CI workflow 與 E2E）。

---

### 第 6 頁：③ 團隊分工與版本控制｜Trello｜3:40–4:20

**版面**：左欄 5 張分工卡（A 店家訂單與批次操作、B 店家菜單／標籤／套餐、C 登入權限與路由、D 月度統計與 QR、整合 顧客端＋共用層＋合併與部署）；右欄迷你 4 欄看板（待辦／進行中／測試中／已完成）：「待辦」放 NF-01 壓測、NF-03／04 備份策略、USR-01 線上設定（Owner）；「進行中」放期末簡報整理（文件與投影片同步）；「測試中」放功能複測與驗收（三指令與線上實測）；「已完成」放顧客端功能、店家訂單／批次、菜單／標籤／套餐、登入／路由、月度統計／QR；底部「Trello 看板」標籤＋網址。

**重點**：
- 最終分工（依 `團隊分工.md`）：A 店家訂單與批次操作、B 店家菜單／標籤／套餐、C 登入權限與路由、D 月度統計與 QR、整合 顧客端＋共用層＋合併與部署
- 已完成：顧客端功能、店家訂單／批次、菜單／套餐、登入／路由、月度統計／QR
- 待辦（後續）：NF-01 壓測、NF-03／04 備份策略、USR-01 線上設定（Owner）
- Trello 網址：https://trello.com/b/Gvwtalu9

**講者備註**：展示最終分工與完成狀態，強調每位組員都有實際程式碼貢獻；待辦誠實標後續／未完成。

---

### 第 7 頁：③ 團隊分工與版本控制｜GitHub｜4:20–5:00

**版面**：上方 4 張數據卡（66 commits／8 PR／10 merge commits／2 remote branches）；中間「作者貢獻（commits）」橘色橫條圖（以 43 為最大比例）＋右側「分支與流程」卡；下方 commit 前綴 chip 列（feat:、fix:、chore:、docs:、style:、a11y:）；底部「GitHub Repo」標籤＋網址。

**重點**：
- 提交次數：**66 commits**（截至 12/23）
- PR：**8 個**（6 已合併、2 已關閉未合併）；merge commits **10 個**
- 遠端分支：**2 個** — `main`（穩定）＋`origin/auth/chinese-login-refresh`
- 作者貢獻：LTHee **43**／JovanJuanito 7／raylearningcode 6／Jovan 5／LIM TZER HEE 3／linzero1010 2
- commit 前綴：feat:／fix:／chore:／docs:／style:／a11y:，多數提交有前綴
- 流程：每位組員開 branch、切 2–4 個小 commit，PR 前跑 npm test／lint／build
- GitHub Repo：https://github.com/01357159/Breakfast-System

**講者備註**：以 commit 前綴與 PR 流程證明版本控制紀律；被追問數字以「截至 12/23 66 commits」為準。

---

### 第 8 頁：④ 開發流程與系統品質提升措施｜5:00–6:10

**版面**：2 欄 × 3 列圓角卡片（橘色數字方塊＋標題＋條列）：1 自動化驗證、2 安全與權限、3 無障礙與 SEO、4 資料一致性、5 部署、6 限制與後續（暖底）。

**重點**：
- 自動化驗證：npm test（143 tests）／npm run lint（0 errors）／npm run build；無 CI workflow，部署靠 Vercel push main 自動 build
- 安全與權限：Supabase Auth（email／Google／Facebook／GitHub）＋private.owners 白名單；RLS＋RPC 最小權限；前端僅 publishable key，secret 不入 Git
- 無障礙與 SEO：Lighthouse 三頁 a11y／BP／SEO 全 1.0；main landmarks、zh-Hant、icon aria-label、ErrorBoundary
- 資料一致性：migrations 可重複套用；PGlite 驗證 schema＋16 支 migrations；線上 DB 已全數套用
- 部署：前端 Vercel（Root frontend，push main 自動部署）／後端 Supabase（PostgREST＋PostgreSQL RPC）／DB PostgreSQL／無背景程式（5 秒輪詢由前端觸發）／圖片在 Supabase Storage menu-images，重新部署前端不影響
- 限制與後續：NF-01 壓測、NF-03／04 備份策略、載入時間尚未完整驗證；無 E2E

**講者備註**：把措施→實作方式→成效講成三層；明確說未做 CI／E2E；PGlite 驗證 schema 與 16 支 migrations。

---

### 第 9 頁：⑤ AI 協作方式｜6:10–7:00

**版面**：上方 5 步循環流程（圓角卡＋橘色箭頭）：需求／規格 → AI 產出（程式、測試、文件）→ 本機驗證 → 依結果修正 → 合併；下方 3 張卡（規格與邊界、驗證關卡、修正案例）；底部深藍強調帶「AI 產出 ≠ 直接採用：用測試與 Lighthouse 當客觀驗證關卡。」。

**重點**：
- 協作流程：需求／規格 → AI 產出（程式、測試、文件）→ 本機驗證 → 依結果修正 → 合併
- 規格與邊界：以 SRD／SDD 為邊界；不得編造未完成功能；待辦標「後續」；secret 不入檔
- 驗證關卡：143 tests、lint 0 errors、build 成功、Lighthouse 三頁 1.0、人工比對功能清單
- 修正案例：a11y／SEO 問題、通知權限與提示音、SDD v1.4 文件同步，皆經驗證後修正
- 核心句：AI 產出 ≠ 直接採用：用測試與 Lighthouse 當客觀驗證關卡

**講者備註**：強調驗證後才採用；舉 1–2 個修正案例（a11y／SEO、通知權限與提示音、SDD v1.4 文件同步）。

---

### 第 10 頁：⑥ 最終成果繳交｜7:00–8:10

**版面**：左欄文件與連結卡片（SRD v0.6、SDD v1.4、TD v0.4、Miro、Trello／GitHub、README）＋底部部署網址小條；右欄「部署架構」示意圖（瀏覽器 → Vercel 靜態前端 → Supabase：Auth／PostgREST＋RPC／PostgreSQL／Storage menu-images）與注意事項、「展示影片」卡、「上線系統」卡。

**重點**：
- SRD **v0.6**：HackMD https://hackmd.io/Gl7Z_V16RlenLNzEcprtvA ＋ PDF
- SDD **v1.4**：HackMD https://hackmd.io/zCZYVUxKRk2HwyGCP4ZFIg ＋ PDF（本輪補：C4 展開、介面成功／失敗範例、狀態圖集中、同時操作／斷線重送流程、設計議題、實作狀態標示）
- TD **v0.4**：HackMD https://hackmd.io/nDZSqYxBR2mpkpYyg6Rm7g ＋ PDF（30 檔／143 tests）
- Miro：https://miro.com/app/board/uXjVEcAb1EM=/?share_link_id=466617672015
- Trello：https://trello.com/b/Gvwtalu9
- GitHub：https://github.com/01357159/Breakfast-System
- README：`README.md`／`frontend/README.md`／`supabase/README.md`
- 部署架構：瀏覽器 → Vercel 靜態前端（Root frontend，push main 自動部署）→ Supabase（Auth／PostgREST＋RPC／PostgreSQL／Storage menu-images）；無背景程式／worker，5 秒輪詢由前端觸發；圖片在 Storage menu-images，重新部署前端不影響
- 展示影片：demo1 https://youtu.be/_iqhfs_sUUQ（第二組_北寧路早餐店系統_demo1）；demo2 https://youtu.be/5OtaLuG7vjY（第二組_北寧路早餐店系統_demo2）；Iteration 1／2／3 對應待確認
- 部署網址：https://breakfast-system-red.vercel.app/

**講者備註**：逐項對照公告清單；影片播放前先確認 Iteration 1/2/3 都在，若不符改以雲端系統實測為主。

---

### 第 11 頁：總結與 Q&A（深藍底，不顯示頁碼）｜8:10–9:00

**版面**：深藍底；左側橘色小標籤「總結與 Q&A」、大字「感謝聆聽」、副標「Q&A 5 分鐘」、橘色上線網址 pill、日期小字；右側「後續方向」深藍卡片（橘色標籤＋8 項後續清單）。

**重點**：
- 大字：感謝聆聽／Q&A 5 分鐘
- 上線網址：https://breakfast-system-red.vercel.app/
- 後續方向：update_guest_order 前端未接、後端依菜單重新定價、LINE 通知／實體印表機未實作、NF-01 壓測未做、Owner 完成 OAuth 設定、owner1 舊檔清理、E2E、無 CI workflow

**講者備註**：一句話總結核心價值；準備各連結即時開啟畫面；Q&A 回答已知限制與待辦。

---

## 附錄 A：重要網址總表

| 項目 | 網址 |
|------|------|
| 專案名稱 | 北寧路早餐店系統 |
| GitHub | https://github.com/01357159/Breakfast-System |
| Trello | https://trello.com/b/Gvwtalu9 |
| Miro | https://miro.com/app/board/uXjVEcAb1EM=/?share_link_id=466617672015 |
| Figma wireframe | https://www.figma.com/design/LtdWjV2d2g7eblxAHWpMti/%25E5%258C%2597%25E5%25AF%25A7%25E8%25B7%25AF%25E6%2597%25A9%25E9%25A4%2590%25E5%25BA%2597%25E7%25B3%25BB%25E7%25B5%25B1-wireframe?node-id=0-1&t=OwRPUeQaQsOmvWRx-0 |
| 需求文件 (SRD v0.6) | https://hackmd.io/Gl7Z_V16RlenLNzEcprtvA |
| 設計文件 (SDD v1.4) | https://hackmd.io/zCZYVUxKRk2HwyGCP4ZFIg |
| 測試文件 (TD v0.4) | https://hackmd.io/nDZSqYxBR2mpkpYyg6Rm7g（30 檔／143 tests 結果） |
| Vercel 上線 | https://breakfast-system-red.vercel.app/ |
| Demo 影片 | demo1：https://youtu.be/_iqhfs_sUUQ／demo2：https://youtu.be/5OtaLuG7vjY（Iteration 1／2／3 對應待確認） |
| 簡報截圖素材 | `專題成果報告_assets/customer-home.jpg`（首頁）、`customer-menu.jpg`（菜單） |

## 附錄 B：技術架構與測試指令

- **前端**：React 19 + React Router 7 + Vite 8，純 CSS（無 Tailwind）。
- **後端**：Supabase — PostgreSQL／PostgREST／RPC／RLS／Storage（`menu-images` bucket）。
- **部署**：Vercel Root Directory `frontend`，Build `npm run build`，Output `dist`，`vercel.json` SPA rewrite，push main 自動部署。
- **資料庫**：全新跑 `supabase/schema.sql`；既有依序跑 `supabase/migrations/`（共 **16 支**，最後 `20261222_workload_estimate.sql`），線上 DB 已套用。
- **測試指令**（`frontend/` 下）：`npm test`（143 tests）、`npm run lint`（0 errors）、`npm run build`（成功，chunk >500 kB 警告）。

---

## 附錄：簡報前檢查清單

- [ ] 封面：組員、日期 2026.12.23、指導老師（馬尚彬）已確認；首頁截圖載入正常
- [ ] 六大項順序與公告一致；總時間 9 分鐘，Q&A 另 5 分鐘
- [ ] ①操作概念 4 步與顧客端／店家端清單完整；菜單截圖清晰不變形；影片含 Iteration 1/2/3；雲端系統可實測；「相較上次改善」有具體差異
- [ ] ②測試數字（30 檔／143 tests／143/143 通過／lint 0 errors／build 成功／Lighthouse 1.0）正確
- [ ] ③Trello 分工與看板（待辦誠實標後續）；GitHub 66 commits／8 PR（6 合併／2 未合併）／10 merge commits／2 remote branches／作者貢獻 43:7:6:5:3:2 正確
- [ ] ④CI 自動化「未做」誠實標示；OAuth 需 Owner 設定已說明；PGlite schema 驗證、16 migrations 完整
- [ ] ⑤AI 協作流程、規格邊界、驗證關卡與修正案例已準備；SDD 版本 v1.4
- [ ] ⑥SRD v0.6／SDD v1.4／TD v0.4（HackMD＋PDF）、Miro、Trello、GitHub、README、部署架構、影片（demo1、demo2）、部署網址全數列出
- [ ] 未完成項（update_guest_order 前端未接、後端定價、LINE／印表機、NF-01 壓測、Owner OAuth、owner1、E2E、無 CI）標「後續」
- [ ] 所有連結可點開；11 頁字級不小於 10pt、無溢出／重疊／裁切；第 3–10 頁右下 `n / 11` 單行一致；封面／目錄／結尾無頁碼
- [ ] 第 5 頁有 5 個具體測試案例；第 10 頁有 SDD v1.4 補強點與部署架構示意圖

---
> 提醒：本大綱以公告六大項為主軸，資料皆取自現有文件與實際測試結果；未完成功能一律標「後續／未完成」。
