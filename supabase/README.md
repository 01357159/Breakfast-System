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
9. 其餘檔案依檔名繼續套用，包含月度報表、每日單號與 `20261222_roles_and_accounts.sql`。

## 全新安裝 vs 既有環境

* **全新專案**：直接執行 `schema.sql`，不需再跑 migrations。
* **既有專案**：依上述順序執行 `migrations/` 全部 SQL。執行後確認 Storage 有 `menu-images` public bucket 與店家寫入 policy（`20261218_menu_storage.sql` 建立）。
* 請先核對線上資料庫的 migration 紀錄，再套用尚未執行的檔案。

## 登入方式與帳號角色

* Authentication → Providers：啟用 Email、Google、Facebook、GitHub。社群登入需在各平台建立 OAuth 應用程式，將 Supabase 顯示的 Callback URL 填入平台設定，再把 Client ID 和 Secret 填入 Supabase。
* Facebook 在 Meta 開發者控制台設定 Facebook Login，確認應用程式可取得電子郵件並開放目標使用者登入。GitHub 在 Settings → Developer settings → OAuth Apps 建立應用程式，將 Supabase Callback URL 填入 Authorization callback URL。
* Authentication → URL Configuration：
  * Site URL：`https://breakfast-system-red.vercel.app`
  * Redirect URLs：`https://breakfast-system-red.vercel.app/**`、`http://localhost:5173/**`
* 顧客可使用電子郵件密碼或上述社群登入。已登入且具備支援的登入身分時，預設為顧客。
* 店家帳號由 `private.owners` 白名單決定。白名單以 `auth.users.id` 為準，適用所有登入方式。未支援的身分顯示為未分類。
* 應用程式角色為 `customer`、`owner` 或 `unclassified`。Supabase 的資料庫角色 `authenticated` 供 API 使用，店家權限仍由白名單驗證。
* 店家後台的「帳號分類」可依角色及登入方式篩選。具有多種身分的帳號會顯示所有已連結方式。
* 如需在 SQL Editor 查看分類，可執行下列查詢。

```sql
select u.id, u.email, private.role_for_user(u.id) as role,
  array(select i.provider from auth.identities i where i.user_id = u.id order by i.provider) as providers
from auth.users u
order by u.created_at desc;
```

* 授予店家權限前，請先讓可信任的帳號登入並核對其 ID。由有資料庫管理權限的人員在 SQL Editor 執行，將範例 UUID 換成已核對的 ID。

```sql
insert into private.owners(user_id) values ('00000000-0000-4000-8000-000000000000')
on conflict do nothing;
```

* 撤銷店家權限時，由管理員在 SQL Editor 刪除對應的 `private.owners` 紀錄。
* Email 註冊建議啟用信箱驗證，並設定正式寄信服務。PKCE 驗證與重設連結請在發起操作的瀏覽器開啟。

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
