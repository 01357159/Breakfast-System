-- 顧客可使用 email、Google、Facebook、GitHub。店家權限由 private.owners 管理。
begin;

create or replace function private.role_for_user(p_user_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when p_user_id is null then null
    when exists(select 1 from private.owners where user_id = p_user_id) then 'owner'
    when exists(select 1 from auth.identities where user_id = p_user_id
      and provider in ('email','google','facebook','github')) then 'customer'
    else 'unclassified'
  end;
$$;

create or replace function private.account_role() returns text
language sql stable security definer set search_path = '' as $$
  select private.role_for_user(auth.uid());
$$;

create or replace function private.require_customer() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if private.account_role() is distinct from 'customer' then
    raise exception '請先使用顧客帳號登入';
  end if;
  return auth.uid();
end;
$$;

-- Only allowlisted owners can read this directory. Identity providers are display data.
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
        where i.user_id = u.id order by i.provider::text) as providers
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
      'createdAt', created_at, 'emailConfirmed', email_confirmed_at is not null
    ) order by created_at desc nulls last, id) from page), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

create or replace function public.account_role() returns text
language sql stable security invoker set search_path = '' as $$ select private.account_role(); $$;
create or replace function public.owner_accounts(
  p_role text default null, p_provider text default null,
  p_offset integer default 0, p_limit integer default 50
) returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.owner_accounts(p_role, p_provider, p_offset, p_limit);
$$;

revoke all on function private.role_for_user(uuid), private.account_role(),
  private.require_customer(), private.owner_accounts(text,text,integer,integer),
  public.account_role(), public.owner_accounts(text,text,integer,integer)
  from public, anon, authenticated;
grant execute on function private.account_role(), public.account_role(),
  private.owner_accounts(text,text,integer,integer), public.owner_accounts(text,text,integer,integer)
  to authenticated;

commit;
