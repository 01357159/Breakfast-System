-- 顧客帳號管理：設定角色與重設密碼
-- 參考: 20261222_roles_and_accounts.sql 與 schema.sql 同區塊
-- 此 migration 可重複套用（all use `create or replace`、`if not exists`、`begin; … commit;`）

begin;

-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- private.owner_set_role(p_user_id uuid, p_role text)
--   檢查 is_owner 且 p_user_id 存在 auth.users；p_role 只能是 'owner' 或 'customer'
--   'owner' → 檢查 user 存在，再 insert into private.owners(user_id) … on conflict do nothing
--   'customer' → 不可移除自己的店家權限
--                 不可讓 owners 變 0 筆（'至少需保留一位店家帳號'）
--                 否則 delete from private.owners where user_id = p_user_id
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
create or replace function private.owner_set_role(p_user_id uuid, p_role text)
returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception '需要店家權限'; end if;
  -- 檢查目標帳號是否存在
  if not exists(select 1 from auth.users where id = p_user_id) then
    raise exception '找不到帳號';
  end if;
  if p_role is null or p_role not in ('owner','customer') then
    raise exception '帳號角色無效';
  end if;
  if p_role = 'owner' then
    insert into private.owners(user_id) values (p_user_id) on conflict do nothing;
    return null;
  else
    -- p_role = 'customer'
    if p_user_id = auth.uid() then
      raise exception '不可移除自己的店家權限';
    end if;
    -- 確保至少保留一位店家
    if (select count(*) from private.owners) <= 1 then
      raise exception '至少需保留一位店家帳號';
    end if;
    delete from private.owners where user_id = p_user_id;
    return null;
  end if;
end;
$$;

-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- private.owner_reset_password(p_user_id uuid, p_password text)
--   檢查 is_owner；密碼 null 或長度 < 8 → '密碼至少 8 個字元'
--   update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf'))
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
create or replace function private.owner_reset_password(p_user_id uuid, p_password text)
returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception '需要店家權限'; end if;
  if p_password is null or length(trim(p_password)) < 8 then
    raise exception '密碼至少 8 個字元';
  end if;
  update auth.users
    set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
        updated_at = now()
    where id = p_user_id;
  if not found then raise exception '找不到帳號'; end if;
  return null;
end;
$$;

-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- public wrappers (SECURITY INVOKER)
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
create or replace function public.owner_set_role(p_user_id uuid, p_role text)
returns text
language sql security invoker set search_path = '' as $$ select private.owner_set_role(p_user_id, p_role); $$;

create or replace function public.owner_reset_password(p_user_id uuid, p_password text)
returns text
language sql security invoker set search_path = '' as $$ select private.owner_reset_password(p_user_id, p_password); $$;

-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
-- revoke / grant (only authenticated can execute these privileged functions)
-- 同 20261222_roles_and_accounts.sql 的寫法：revoke both private & public, grant to authenticated
-- ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
revoke all on function private.owner_set_role(uuid,text), private.owner_reset_password(uuid,text),
  public.owner_set_role(uuid,text), public.owner_reset_password(uuid,text)
  from public, anon, authenticated;
grant execute on function private.owner_set_role(uuid,text) to authenticated;
grant execute on function private.owner_reset_password(uuid,text) to authenticated;
grant execute on function public.owner_set_role(uuid,text) to authenticated;
grant execute on function public.owner_reset_password(uuid,text) to authenticated;

commit;