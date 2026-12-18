# Supabase 部署與維運說明

本目錄存放早餐店系統的資料庫 schema、migrations 與維運注意事項。架構採 Supabase BaaS：PostgreSQL 資料表放在 `private` schema，對外透過 `public` 的 RPC 函式（PostgREST）存取，並以 RLS + 白名單控管權限。

## 檔案清單

* `schema.sql`：全新安裝用，建立完整 schema、函式、RLS，以及 `menu-images` public bucket 與 policy（店家限定寫入、所有人可讀）。
* `migrations/`：既有環境的增量腳本，皆為 `create or replace` / `if not exists`，**可重複套用**。

### Migrations 套用順序（依檔名）

1. `20261117_add_order_type.sql`
2. `20261118_qr_modes_and_takeout_queue.sql`
3. `20261118_queue_includes_dine_in.sql`
4. `20261216_order_notes.sql`
5. `20261217_guest_cancel_modify.sql`
6. `20261218_guest_orders_batch.sql`
7. `20261218_menu_storage.sql`
8. `20261219_customer_features.sql`（付款狀態、跨裝置訂單紀錄、按讚計數與相關 RPC）

## 全新安裝 vs 既有環境

* **全新專案**：直接執行 `schema.sql`，不需再跑 migrations。
* **既有專案**：依上述順序執行 `migrations/` 全部 SQL。執行後確認 Storage 有 `menu-images` public bucket 與店家寫入 policy（`20261218_menu_storage.sql` 建立）。
* 目前**線上 DB 已套用全部 migrations（含 `20261219_customer_features.sql`）**。

## Google Auth 與店家白名單

* Authentication → Providers：啟用 Google。
* Authentication → URL Configuration：
  * Site URL：`https://breakfast-system-red.vercel.app`
  * Redirect URLs：`https://breakfast-system-red.vercel.app/**`、`http://localhost:5173/**`
* 店家白名單在 `private.owners`。先請該 Google 帳號登入一次（產生 `auth.users` 紀錄），再由 Organization Owner 執行：

```sql
insert into private.owners(user_id)
select id from auth.users where email='your-owner@example.com'
on conflict do nothing;
```

> 以上設定需 Owner 權限；一般 Developer 無法修改 URL Configuration 或白名單。

## 備份與資料保留（NF-03 / NF-04）

需求：菜單、銷售、評分與評論至少保留 **2 個月**且不得遺失。

現況：Supabase 免費方案 Dashboard 顯示無自動備份，需人工處理：

1. 建議每月一次備份，涵蓋 `orders`、`reviews`、`replies`、`owners`、`menu_document`、`likes`（必要時含使用的 `auth.users` 紀錄）。
2. 方式一：SQL Editor / Table Editor 匯出 CSV。
3. 方式二：`pg_dump` 搭配 DB connection string，例如
   `pg_dump "$DATABASE_URL" -Fc -f breakfast_backup_YYYYMM.dump`（連線字串/密碼只放本機環境變數）。
4. 備份檔存於雲端或本機安全位置並記錄日期；正式環境建議升級方案並啟用 PITR。

> **安全提醒：絕對不要把 service_role key、資料庫密碼或任何真實 secret 提交到 Git 或寫入本目錄。** 前端只使用 `VITE_SUPABASE_PUBLISHABLE_KEY`（anon/publishable key）。

> `private._bak_20261217_*` 為臨時備份表，確認正式備份無誤後可日後移除（移除前請先與團隊確認現況）。
