# 專題成果報告 PPT 完整大綱（繁體中文）

> 本大綱對齊 TronClass 公告「12/23 最終實作與測試報告」的六大項要求：①系統功能展示、②測試報告說明、③團隊分工與版本控制、④開發流程與系統品質提升措施、⑤AI 協作方式、⑥最終成果繳交。報告＋系統展示合計 **9 分鐘**，另 **5 分鐘 Q&A**。少數需現場補上的欄位（指導老師、日期、影片長度／錄製日期）以「（請填入）」標示。

---

## 時間配置總表（9 分鐘＋5 分鐘 Q&A）

| 頁 | 標題 | 對應公告項 | 建議時間 |
|----|------|-----------|----------|
| 1 | 封面 | — | 0:00–0:20 |
| 2 | 目錄與六大項 | 總覽 | 0:20–0:40 |
| 3 | ①系統功能展示：SRD 操作概念情境 | 1 | 0:40–2:00 |
| 4 | ①系統功能展示：相較上次改善與雲端展示 | 1 | 2:00–2:40 |
| 5 | ②測試報告說明 | 2 | 2:40–3:40 |
| 6 | ③團隊分工與版本控制：Trello | 3 | 3:40–4:20 |
| 7 | ③團隊分工與版本控制：GitHub | 3 | 4:20–5:00 |
| 8 | ④開發流程與系統品質提升措施 | 4 | 5:00–6:10 |
| 9 | ⑤AI 協作方式 | 5 | 6:10–7:00 |
| 10 | ⑥最終成果繳交 | 6 | 7:00–8:10 |
| 11 | 總結與 Q&A | — | 8:10–9:00（Q&A 另 5 分鐘） |

---

## 整體樣式規格（請統一套用）

| 項目 | 規格 |
|------|------|
| 版面比例 | 16:9（13.333 × 7.5 in） |
| 主色 | 深藍 #1F3864（標題、色塊、邊框） |
| 輔色 | 淺灰 #F2F2F2（背景區塊、留白） |
| 強調色 | 橘 #ED7D31（重點數字、關鍵字） |
| 字型 | 微軟正黑體 |
| 字號 | 標題 30 pt；內文 15–18 pt（依頁面調整不溢出） |
| 版面 | 每頁標題置左上；條列式呈現；每頁最多 1 張示意圖／截圖預留框 |
| 頁碼 | 右下角 `n / 11`；封面與目錄不顯示頁碼 |
| 風格 | 學術成果報告風格，暖色／深藍簡潔專業、留白充足 |

---

## 投影片大綱（共 11 頁）

### 第 1 頁：封面頁（不顯示頁碼）｜0:00–0:20

**標題**：專題成果報告／北寧路早餐店系統

**重點**：
- 專題名稱：北寧路早餐店系統（Breakfast Ordering & Management System）
- 組別／組員：林澤曦、黃騰慶、黃顔富、莊全桔、林顥軒
- 指導老師：（請填入）；日期：（請填入）
- 依公告六大項報告，報告＋展示 9 分鐘，Q&A 5 分鐘

**講者備註**：開場自我介紹，說明本次依 TronClass 公告六大項進行，含金量在「相較上次展示的改善」與「最終成果繳交」。

---

### 第 2 頁：目錄與六大項（不顯示頁碼）｜0:20–0:40

**標題**：目錄：六大項與時間配置

**重點**：
1. ①系統功能展示（SRD 操作概念＋相較上次改善）
2. ②測試報告說明
3. ③團隊分工與版本控制（Trello／GitHub）
4. ④開發流程與系統品質提升措施
5. ⑤AI 協作方式
6. ⑥最終成果繳交
7. 總結與 Q&A（另 5 分鐘）

**講者備註**：30 秒帶過，提醒評審時間分配，重點放在展示改善、測試數據與最終繳交清單。

---

### 第 3 頁：①系統功能展示 — SRD 操作概念情境｜0:40–2:00

**標題**：①系統功能展示：SRD「操作概念」情境

**重點**：
- 依 SRD §3 使用情境展示：老林後台 Google 白名單登入 → 設定店鋪與菜單 → 店小二掃桌邊 QR Code 點餐送出 → 老林接單並改為已完成
- 顧客端：QR 掃碼（內用／外帶）、菜單／分類／我的最愛、標籤與今日售完、套餐顯示與結帳
- 顧客端：備註／口味客製、取餐排程與替代時段、狀態通知／提示音、多筆訂單頁籤、預估倒數、付款狀態
- 顧客端：pending 取消／修改、最近訂單再點一次、評論星等／篩選排序／按讚、Google 登入認領
- 店家端：Google 白名單登入、訂單與付款狀態、菜單／圖片／今日售完、評論回覆、QR 連結
- 展示方式：播預錄影片＋準備可實測雲端系統 `https://breakfast-system-red.vercel.app/`

**講者備註**：依 SRD 操作概念角色（老林／店小二）逐步對照畫面；若現場播影片，務必確認含 Iteration 1/2/3 片段，並保留雲端系統可供即時實測。

---

### 第 4 頁：①系統功能展示 — 相較上次改善與雲端展示｜2:00–2:40

**標題**：①相較上次展示的改善

**重點**：
- 介面：暖色早餐主題、桌面版菜單加寬、訂單狀態 modal 與響應式調整
- 體驗：狀態通知改為請求權限並解鎖提示音；新增首頁 Dashboard 按鈕；評論按鈕改用內容式 accessible name
- 無障礙／SEO：main landmarks、meta description、robots.txt、`zh-Hant` lang、icon aria-label（Lighthouse 三頁 a11y 1.0／BP 1.0／SEO 1.0）
- 後端：Supabase migrations 至 `20261219_customer_features.sql`（付款狀態、跨裝置訂單、按讚計數）
- 後續／未完成：月度統計、店家建立套餐、QR 圖像與桌號管理；`owner1` legacy 登入頁；backend 價格重算；未做 E2E
- 雲端演示：`https://breakfast-system-red.vercel.app/`（Google OAuth Redirect URL／白名單需 Owner 設定）

**講者備註**：聚焦「上次→這次」的差異，用 Lighthouse 數據佐證品質；誠實標示未完成項為「後續」，並說明登入 blocker 需 Owner 協助。

---

### 第 5 頁：②測試報告說明｜2:40–3:40

**標題**：②測試報告說明

**重點**：
- 測試範圍：`frontend/tests` 共 **15 檔、59 tests**，涵蓋顧客端流程、訂單狀態、評論、付款與按讚等
- 執行結果：`npm test` 59/59 通過；`npm run lint` **0 errors**；`npm run build` 成功
- 品質量測：Lighthouse 三頁 a11y 1.0／Best Practices 1.0／SEO 1.0（2026-12-19）
- 發現的問題：背景分頁 `document.hidden` 時 5 秒輪詢暫停；Google OAuth 线上 Redirect URL／白名單未生效；無自動備份（NF-03/04）
- 改善情形：通知改主動請求權限並解鎖音訊；a11y／SEO 調整已修復；migrations 可重複套用
- 未做／後續：無 CI 自動化 workflow、無 E2E；價格重算與 owner1 legacy 頁待清理

**講者備註**：先給通過數字，再講「發現→改善」的對應；把已知限制講清楚，不誇大自動化程度（目前是 Vercel push deploy＋本機三指令）。

---

### 第 6 頁：③團隊分工與版本控制 — Trello｜3:40–4:20

**標題**：③團隊分工與版本控制：Trello

**重點**：
- 最終分工（依 `團隊分工.md`）：A 店家訂單與批次操作、B 店家菜單／標籤／套餐、C 登入權限與路由、D 月度統計與 QR、本人顧客端＋整合
- 看板結構：待辦／進行中／測試中／已完成，卡片含標籤與截止日期
- 完成情形：主要功能已完成；MAN-03／MAN-04／MAN-06 與 NF-01～04 列後續；USR-01 線上設定待 Owner
- Trello 網址：`https://trello.com/b/Gvwtalu9`（權限已開啟）

**講者備註**：展示最終分工表與完成狀態，強調每位組員都有實際程式碼貢獻；待辦誠實標「後續／未完成」。

---

### 第 7 頁：③團隊分工與版本控制 — GitHub｜4:20–5:00

**標題**：③團隊分工與版本控制：GitHub

**重點**：
- 提交次數：截至 12/19 約 **29 commits**（以 repo 現況為準）
- commit message 規範：`feat:／fix:／chore:／docs:／style:／a11y:` 前綴，遵循情形良好（多數提交有前綴）
- 分支：2 個 remote branches — `main`（穩定）＋`codex/customer-reviews`（功能分支）；另有 3 個 merge commits
- 流程：每位組員開 branch、切 2–4 個小 commit，PR 前跑 `npm test`／`lint`／`build`
- GitHub Repo：`https://github.com/01357159/Breakfast-System`

**講者備註**：以 commit 前綴與分支策略證明版本控制紀律；若被追問確切數字，以「截至 12/19 約 29」保留彈性。

---

### 第 8 頁：④開發流程與系統品質提升措施｜5:00–6:10

**標題**：④開發流程與系統品質提升措施

**重點**：
- 自動化驗證：本機 `npm test`（59 tests）／`npm run lint`（0 errors）／`npm run build`；**無 CI workflow**，部署靠 Vercel push main 自動 build
- 身分驗證／安全性：Supabase Google OAuth＋`private.owners` 白名單；RLS 控權；前端僅用 publishable key，service_role／密碼不入 Git；Redirect URL 需 Owner 設定
- 易用性測試：Lighthouse 三頁 a11y／BP／SEO 全 1.0；main landmarks、zh-Hant、icon aria-label、按鈕內容式 accessible name
- 資料一致性：migrations 用 `create or replace`／`if not exists` 可重複套用；線上 DB 已全數套用
- 成效與限制：5 秒輪詢＋通知／提示音（背景分頁暫停）；NF-01～04 壓測、載入時間、2 個月備份尚未完整驗證

**講者備註**：把「措施→實作方式→成效」講成三層；明確說未做 CI／E2E，避免被誤解為已自動化。

---

### 第 9 頁：⑤AI 協作方式｜6:10–7:00

**標題**：⑤AI 協作方式

**重點**：
- 協作流程：需求／規格 → AI 產出（程式、測試、文件）→ 本機驗證 → 依結果修正 → 合併
- 迭代機制（loop）：每輪以 `npm test`／`lint`／`build` 與畫面檢查作為回饋，失敗即回頭修規格或程式
- 規格與限制條件：以 SRD／SDD 為邊界；不得編造未完成功能；待辦標「後續」；secret 不入檔
- 驗證方式：59 tests、lint 0 errors、build 成功、Lighthouse 三頁 1.0、人工比對功能清單
- 修正案例：a11y／SEO 問題、通知權限與提示音、SDD v1.3 文件同步皆經驗證後修正

**講者備註**：強調「AI 產出≠直接採用」，用測試與 Lighthouse 當客觀驗證關卡；舉 1–2 個實際修正案例。

---

### 第 10 頁：⑥最終成果繳交｜7:00–8:10

**標題**：⑥最終成果繳交

**重點**：
- SRD v0.4：HackMD `https://hackmd.io/Gl7Z_V16RlenLNzEcprtvA`＋PDF
- SDD v1.3（v1.2 後續更新）：HackMD `https://hackmd.io/zCZYVUxKRk2HwyGCP4ZFIg`＋PDF
- TD（測試文件／測試報告）：HackMD `https://hackmd.io/nDZSqYxBR2mpkpYyg6Rm7g`＋`軟體測試文件(TD).pdf`（本機 59 tests 結果）
- Miro：`https://miro.com/app/board/uXjVEcAb1EM=/?share_link_id=466617672015`
- Trello：`https://trello.com/b/Gvwtalu9`；GitHub：`https://github.com/01357159/Breakfast-System`
- 部署：`https://breakfast-system-red.vercel.app/`；README：`frontend/README.md`／`supabase/README.md`
- 展示影片：`https://youtu.be/_iqhfs_sUUQ`，需確認含 **Iteration 1／2／3**；長度與錄製日期（請填入）

**講者備註**：逐項對照公告清單；影片播放前先確認 Iteration 1/2/3 都在，若影片不符改以雲端系統實測為主。

---

### 第 11 頁：總結與 Q&A（不顯示頁碼）｜8:10–9:00

**標題**：總結與 Q&A

**重點**：
- 六大項皆已涵蓋：功能展示改善、測試數據、分工與版控、品質措施、AI 協作、成果繳交
- 上線網址：`https://breakfast-system-red.vercel.app/`
- 後續：月度統計、店家套餐、QR 圖像／桌號、價格重算、owner1 legacy 清理、E2E、Owner 完成 OAuth 設定
- 感謝聆聽，Q&A（另 5 分鐘）

**講者備註**：一句話總結核心價值；準備各連結即時開啟畫面，Q&A 時間回答已知限制與待辦。

---

## 附錄 A：重要網址總表

| 項目 | 網址 |
|------|------|
| 專案名稱 | 北寧路早餐店系統 |
| GitHub | https://github.com/01357159/Breakfast-System |
| Trello | https://trello.com/b/Gvwtalu9 |
| Miro | https://miro.com/app/board/uXjVEcAb1EM=/?share_link_id=466617672015 |
| Figma wireframe | https://www.figma.com/design/LtdWjV2d2g7eblxAHWpMti/%25E5%258C%2597%25E5%25AF%25A7%25E8%25B7%25AF%25E6%2597%25A9%25E9%25A4%2590%25E5%25BA%2597%25E7%25B3%25BB%25E7%25B5%25B1-wireframe?node-id=0-1&t=OwRPUeQaQsOmvWRx-0 |
| 需求文件 (SRD v0.4) | https://hackmd.io/Gl7Z_V16RlenLNzEcprtvA |
| 設計文件 (SDD v1.3) | https://hackmd.io/zCZYVUxKRk2HwyGCP4ZFIg |
| 測試文件 (TD) | https://hackmd.io/nDZSqYxBR2mpkpYyg6Rm7g＋`軟體測試文件(TD).pdf`（59 tests 結果） |
| Vercel 上線 | https://breakfast-system-red.vercel.app/ |
| Demo 影片 | https://youtu.be/_iqhfs_sUUQ（須確認 Iteration 1/2/3） |

## 附錄 B：技術架構與測試指令

- **前端**：React 19 + React Router 7 + Vite 8，純 CSS（無 Tailwind）。
- **後端**：Supabase — PostgreSQL／PostgREST／RPC／RLS／Storage（`menu-images` bucket）。
- **部署**：Vercel Root Directory `frontend`，Build `npm run build`，Output `dist`，`vercel.json` SPA rewrite，push main 自動部署。
- **資料庫**：全新跑 `supabase/schema.sql`；既有依序跑 `supabase/migrations/`（最後 `20261219_customer_features.sql`），線上 DB 已套用。
- **測試指令**（`frontend/` 下）：`npm test`、`npm run lint`、`npm run build`。

---

## 附錄：簡報前檢查清單

- [ ] 封面：組員、指導老師、日期欄位已填寫
- [ ] 六大項順序與公告一致；總時間 9 分鐘，Q&A 另 5 分鐘
- [ ] ①影片含 Iteration 1/2/3；雲端系統可實測；「相較上次改善」有具體差異
- [ ] ②測試數字（15 檔／59 tests／lint 0 errors／build 成功／Lighthouse 1.0）正確
- [ ] ③Trello  final 分工與完成情形、GitHub 29 commits／commit 前綴／2 branches／3 merges 正確
- [ ] ④CI 自動化「未做」誠實標示；OAuth 需 Owner 設定已說明
- [ ] ⑤AI 協作 loop 與驗證方式、修正案例已准备
- [ ] ⑥SRD／SDD／TD（HackMD＋PDF）、Miro、Trello、GitHub、部署、影片、README 全數列出
- [ ] 未完成項（月度統計、套餐編輯、QR 圖像、價格重算、owner1、E2E）標「後續」
- [ ] 所有連結可點開；字級／框大小無溢出

---

> 提醒：本大綱以公告六大項為主軸，資料皆取自現有文件與實際測試結果；未完成功能不編造，一律標「後續／未完成」。
