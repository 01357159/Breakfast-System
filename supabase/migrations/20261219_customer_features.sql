-- 顧客端建議功能：登入後跨裝置訂單紀錄、付款狀態、按讚計數後端
-- 套用順序：接在 20261218_guest_orders_batch / 20261218_menu_storage 之後。
-- 所有 create 均為 create or replace / if not exists，可重複套用；全新安裝直接執行 schema.sql 即可。
begin;

-- 1. 付款狀態欄位（預設現場付款未付款）
alter table private.orders add column if not exists payment_status text not null default 'UNPAID';
alter table private.orders drop constraint if exists orders_payment_status_check;
alter table private.orders add constraint orders_payment_status_check
  check (payment_status in ('UNPAID','PAID'));

create or replace function private.order_json(o private.orders) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'orderId',o.id,'seat',o.seat,'tableId',o.table_id,'mode',o.mode,
    'parentOrderId',o.parent_order_id,'items',o.items,'totalPrice',o.total,
    'orderType',o.order_type,'pickupType',o.pickup_type,'pickupRef',o.pickup_ref,
    'pickupTime',o.pickup_time,'pickupNo',o.pickup_no,'refundStatus',o.refund_status,
    'paymentStatus',o.payment_status,
    'status',o.status,'orderNote',o.order_note,
    'createdDate',to_char(o.created_at at time zone 'Asia/Taipei','YYYY-MM-DD'),
    'createdAt',to_char(o.created_at at time zone 'Asia/Taipei','HH24:MI')
  );
$$;

-- 2. 登入顧客的跨裝置訂單紀錄（最多 100 筆，最新在前）
create or replace function private.my_orders() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_customer();
begin
  return coalesce((
    select jsonb_agg(private.order_json(o) order by o.created_at desc)
    from (
      select * from private.orders where customer_id = uid
      order by created_at desc limit 100
    ) o
  ), '[]'::jsonb);
end;
$$;

create or replace function public.my_orders() returns jsonb
language sql stable security invoker set search_path='' as $$
  select private.my_orders();
$$;

-- 3. 店家標記付款狀態
create or replace function private.set_payment_status(p_id uuid,p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception '需要店家權限'; end if;
  if p_id is null or p_status is null or p_status not in ('UNPAID','PAID') then
    raise exception '付款狀態無效';
  end if;
  update private.orders set payment_status = p_status where id = p_id;
  if not found then raise exception '找不到訂單'; end if;
end;
$$;

create or replace function public.set_payment_status(p_id uuid,p_status text) returns void
language sql security invoker set search_path='' as $$
  select private.set_payment_status(p_id,p_status);
$$;

-- 4. 按讚計數（私人表，只透過函式存取）
create table if not exists private.likes (
  target_key text not null check(length(trim(target_key)) between 1 and 100),
  client_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (target_key, client_id)
);
alter table private.likes enable row level security;
revoke all on private.likes from public, anon, authenticated;

create or replace function private.toggle_like(p_target_key text,p_client_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare liked boolean; total integer;
begin
  if p_target_key is null or length(trim(p_target_key)) not between 1 and 100 or p_client_id is null then
    raise exception '按讚資料無效';
  end if;
  delete from private.likes where target_key = p_target_key and client_id = p_client_id;
  if found then
    liked := false;
  else
    insert into private.likes(target_key, client_id) values (p_target_key, p_client_id)
      on conflict (target_key, client_id) do nothing;
    liked := true;
  end if;
  select count(*) into total from private.likes where target_key = p_target_key;
  return jsonb_build_object('liked', liked, 'count', total);
end;
$$;

create or replace function private.like_counts(p_target_keys text[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(target_key, total), '{}'::jsonb)
  from (
    select target_key, count(*)::int as total
    from private.likes
    where target_key = any(coalesce(p_target_keys, '{}'::text[]))
    group by target_key
  ) counts;
$$;

create or replace function public.toggle_like(p_target_key text,p_client_id uuid) returns jsonb
language sql security invoker set search_path='' as $$
  select private.toggle_like(p_target_key,p_client_id);
$$;

create or replace function public.like_counts(p_target_keys text[]) returns jsonb
language sql stable security invoker set search_path='' as $$
  select private.like_counts(p_target_keys);
$$;

revoke all on function private.my_orders() from public, anon, authenticated;
revoke all on function public.my_orders() from public, anon, authenticated;
grant execute on function private.my_orders() to authenticated;
grant execute on function public.my_orders() to authenticated;

revoke all on function private.set_payment_status(uuid,text) from public, anon, authenticated;
revoke all on function public.set_payment_status(uuid,text) from public, anon, authenticated;
grant execute on function private.set_payment_status(uuid,text) to authenticated;
grant execute on function public.set_payment_status(uuid,text) to authenticated;

revoke all on function private.toggle_like(text,uuid) from public, anon, authenticated;
revoke all on function public.toggle_like(text,uuid) from public, anon, authenticated;
grant execute on function private.toggle_like(text,uuid) to anon, authenticated;
grant execute on function public.toggle_like(text,uuid) to anon, authenticated;

revoke all on function private.like_counts(text[]) from public, anon, authenticated;
revoke all on function public.like_counts(text[]) from public, anon, authenticated;
grant execute on function private.like_counts(text[]) to anon, authenticated;
grant execute on function public.like_counts(text[]) to anon, authenticated;

commit;
