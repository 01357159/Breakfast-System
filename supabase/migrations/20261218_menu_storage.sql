-- 菜單資料（get_menu / save_menu）與 menu-images 公開 bucket 的 owner-only 寫入 policy
-- 套用順序：見 20261217_guest_cancel_modify.sql 檔頭；本檔排在最後。
-- create or replace 可重複套用；全新安裝直接執行 schema.sql 即可（Supabase 上會一併建立 bucket）。
begin;

create table if not exists private.menu_document (
  id integer primary key check (id = 1),
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  updated_at timestamptz not null default now()
);
alter table private.menu_document enable row level security;
revoke all on private.menu_document from public, anon, authenticated;

create or replace function private.get_menu() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select items from private.menu_document where id = 1), '[]'::jsonb);
$$;

create or replace function private.save_menu(p_items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception '需要店家權限'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 500 then
    raise exception '菜單資料無效';
  end if;
  insert into private.menu_document(id, items, updated_at) values (1, p_items, now())
    on conflict (id) do update set items = excluded.items, updated_at = now();
end;
$$;

create or replace function public.get_menu() returns jsonb
language sql stable security invoker set search_path='' as $$
  select private.get_menu();
$$;

create or replace function public.save_menu(p_items jsonb) returns void
language sql security invoker set search_path='' as $$
  select private.save_menu(p_items);
$$;

revoke all on function private.get_menu() from public, anon, authenticated;
revoke all on function private.save_menu(jsonb) from public, anon, authenticated;
revoke all on function public.get_menu() from public, anon, authenticated;
revoke all on function public.save_menu(jsonb) from public, anon, authenticated;
grant execute on function private.get_menu() to anon, authenticated;
grant execute on function private.save_menu(jsonb) to authenticated;
grant execute on function public.get_menu() to anon, authenticated;
grant execute on function public.save_menu(jsonb) to authenticated;

-- PGlite 測試環境沒有 storage schema，略過 bucket 與 policy 建立。
do $$
begin
  if to_regnamespace('storage') is null then return; end if;
  insert into storage.buckets (id, name, public) values ('menu-images', 'menu-images', true)
    on conflict (id) do update set public = true;
  drop policy if exists menu_images_owner_all on storage.objects;
  create policy menu_images_owner_all on storage.objects
    for all to authenticated
    using (bucket_id = 'menu-images' and private.is_owner())
    with check (bucket_id = 'menu-images' and private.is_owner());
  drop policy if exists menu_images_public_read on storage.objects;
  create policy menu_images_public_read on storage.objects
    for select using (bucket_id = 'menu-images');
end;
$$;

commit;
