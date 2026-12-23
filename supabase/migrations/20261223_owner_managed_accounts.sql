-- 店家只能重設「自己建立的帳號」密碼：建立帳號時記錄在 private.owner_created_accounts
begin;

create table if not exists private.owner_created_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table private.owner_created_accounts enable row level security;
revoke all on private.owner_created_accounts from public, anon, authenticated;

-- 只允許記錄「剛建立」的帳號（15 分鐘內），避免店家事後把既有顧客帳號記成自己建立的。
create or replace function private.owner_record_created_account(p_user_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception '需要店家權限'; end if;
  if not exists(select 1 from auth.users where id = p_user_id
    and created_at > now() - interval '15 minutes') then
    raise exception '只能記錄剛建立的帳號';
  end if;
  insert into private.owner_created_accounts(user_id, created_by)
  values (p_user_id, auth.uid())
  on conflict (user_id) do nothing;
end;
$$;

create or replace function private.owner_reset_password(p_user_id uuid, p_password text)
returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception '需要店家權限'; end if;
  if not exists(select 1 from private.owner_created_accounts where user_id = p_user_id) then
    raise exception '只能重設店家自己建立的帳號密碼';
  end if;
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

-- 帳號清單多回傳 ownerCreated，讓後台只對店家自己建立的帳號顯示「重設密碼」。
create or replace function private.owner_accounts(
  p_role text, p_provider text, p_offset integer, p_limit integer
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not private.is_owner() then raise exception '需要店家權限'; end if;
  if p_role is not null and p_role not in ('customer','owner','unclassified') then
    raise exception '帳號角色無效';
  end if;
  if p_provider is not null and p_provider not in ('email','google','facebook','github') then
    raise exception '登入方式無效';
  end if;
  if p_offset is null or p_offset < 0 or p_limit is null or p_limit not between 1 and 100 then
    raise exception '分頁資料無效';
  end if;
  with accounts as (
    select u.id, u.email, u.created_at, u.email_confirmed_at,
      private.role_for_user(u.id) as role,
      array(select distinct i.provider::text from auth.identities i
        where i.user_id = u.id order by i.provider::text) as providers,
      exists(select 1 from private.owner_created_accounts m where m.user_id = u.id) as owner_created
    from auth.users u
  ), filtered as (
    select * from accounts
    where (p_role is null or role = p_role)
      and (p_provider is null or p_provider = any(providers))
  ), page as (
    select * from filtered order by created_at desc nulls last, id
    offset p_offset limit p_limit
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'email', email, 'role', role, 'providers', providers,
      'createdAt', created_at, 'emailConfirmed', email_confirmed_at is not null,
      'ownerCreated', owner_created
    ) order by created_at desc nulls last, id) from page), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

create or replace function public.owner_record_created_account(p_user_id uuid) returns void
language sql security invoker set search_path = '' as $$ select private.owner_record_created_account(p_user_id); $$;

create or replace function public.owner_reset_password(p_user_id uuid, p_password text)
returns text
language sql security invoker set search_path = '' as $$ select private.owner_reset_password(p_user_id, p_password); $$;

revoke all on function private.owner_record_created_account(uuid), public.owner_record_created_account(uuid),
  private.owner_reset_password(uuid,text), public.owner_reset_password(uuid,text)
  from public, anon, authenticated;
grant execute on function private.owner_record_created_account(uuid), public.owner_record_created_account(uuid),
  private.owner_reset_password(uuid,text), public.owner_reset_password(uuid,text)
  to authenticated;

commit;
