-- 顧客端 pending 訂單取消／修改（新增 cancelled 狀態；修正時段名額與狀態列表）
-- 套用順序：20261117 -> 20261118_qr_modes_and_takeout_queue -> 20261118_queue_includes_dine_in
--   -> 20261216_order_notes -> 本檔 -> 20261218_guest_orders_batch -> 20261218_menu_storage。
-- 依賴 20261216_order_notes 的 order_note 欄位；全新安裝直接執行 schema.sql 即可。
-- 所有 create function 均為 create or replace（或 drop if exists 後重建），可重複套用。
begin;

-- 1. 狀態檢查加入 cancelled（顧客取消），與店家婉拒 rejected 區分
alter table private.orders drop constraint if exists orders_status_check;
alter table private.orders add constraint orders_status_check
  check(status in ('pending','accepted','making','completed','rejected','cancelled'));

-- 2. 顧客取消改為 cancelled
create or replace function private.cancel_guest_order(p_id uuid,p_receipt text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o private.orders;
begin
  if p_id is null or p_receipt is null or p_receipt !~ '^[a-f0-9]{64}$' then
    raise exception '訂單資料無效';
  end if;
  select * into o from private.orders where id = p_id
    and receipt_hash = encode(sha256(convert_to(p_receipt,'UTF8')),'hex')
    for update;
  if not found then raise exception '找不到訂單或收據無效'; end if;
  if o.status <> 'pending' then raise exception '訂單已接單，無法取消'; end if;
  update private.orders set status = 'cancelled' where id = p_id returning * into o;
  return private.order_json(o);
end;
$$;

create or replace function private.update_guest_order(
  p_id uuid, p_receipt text, p_items jsonb, p_note text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  o private.orders; item jsonb; calc_total numeric := 0; normalized jsonb := '[]';
begin
  if p_id is null or p_receipt is null or p_receipt !~ '^[a-f0-9]{64}$'
    or p_items is null or jsonb_typeof(p_items) <> 'array'
    or (p_note is not null and length(trim(p_note)) > 100)
  then raise exception '訂單資料無效'; end if;
  if jsonb_array_length(p_items) not between 1 and 100 then raise exception '請選擇餐點'; end if;
  for item in select * from jsonb_array_elements(p_items) loop
    if item->>'name' is null or length(trim(item->>'name')) not between 1 and 100
      or jsonb_typeof(item->'qty') is distinct from 'number'
      or jsonb_typeof(item->'price') is distinct from 'number'
      or (item->>'qty')::numeric not between 1 and 99
      or (item->>'qty')::numeric <> trunc((item->>'qty')::numeric)
      or (item->>'price')::numeric not between 0 and 10000
      or (item->>'note' is not null and length(trim(item->>'note')) > 50)
    then raise exception '餐點資料無效'; end if;
    calc_total := calc_total + (item->>'price')::numeric * (item->>'qty')::numeric;
    normalized := normalized || jsonb_build_array(jsonb_build_object(
      'id',item->'id','name',trim(item->>'name'),'price',(item->>'price')::numeric,
      'qty',(item->>'qty')::integer,'subtotal',(item->>'price')::numeric * (item->>'qty')::numeric,
      'note',nullif(trim(coalesce(item->>'note','')),'')
    ));
  end loop;
  select * into o from private.orders where id = p_id
    and receipt_hash = encode(sha256(convert_to(p_receipt,'UTF8')),'hex')
    for update;
  if not found then raise exception '找不到訂單或收據無效'; end if;
  if o.status <> 'pending' then raise exception '訂單已接單，無法取消或修改'; end if;
  update private.orders
    set items = normalized, total = calc_total, order_note = nullif(trim(coalesce(p_note,'')),'')
    where id = p_id returning * into o;
  return private.order_json(o);
end;
$$;

-- 3. 取消（cancelled）的預約單不佔用時段名額
create or replace function private.pickup_schedule() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  now_local timestamp := now() at time zone 'Asia/Taipei';
  estimate timestamptz := private.pickup_estimate();
  first_slot timestamp;
  slot_at timestamp;
  used integer;
  slots jsonb := '[]';
  queue jsonb := private.queue_ahead();
  capacity constant integer := 6;
begin
  first_slot := date_trunc('minute', now_local + interval '30 min');
  first_slot := first_slot + make_interval(
    mins => (10 - extract(minute from first_slot)::integer % 10) % 10
  );
  for i in 0..23 loop
    slot_at := first_slot + make_interval(mins => i * 10);
    exit when slot_at::date <> now_local::date;
    select count(*) into used from private.orders o
      where o.pickup_type = 'scheduled'
        and o.pickup_time = to_char(slot_at, 'HH24:MI')
        and (o.created_at at time zone 'Asia/Taipei')::date = slot_at::date
        and o.status not in ('rejected','cancelled');
    slots := slots || jsonb_build_array(jsonb_build_object(
      'time', to_char(slot_at, 'HH24:MI'),
      'remaining', greatest(capacity - used, 0)
    ));
  end loop;
  return jsonb_build_object(
    'estimatedReadyAt', to_char(estimate at time zone 'Asia/Taipei', 'HH24:MI'),
    'queueCount', (queue->>'count')::int,
    'takeoutCount', (queue->>'takeoutCount')::int,
    'dineInCount', (queue->>'dineInCount')::int,
    'estimatedMinutes', (queue->>'estimatedMinutes')::int,
    'slots', slots
  );
end;
$$;

create or replace function private.submit_guest_order(
  p_id uuid, p_receipt text, p_seat text, p_pickup text, p_items jsonb,
  p_type text default 'dine-in', p_name text default null,
  p_mode text default 'asap', p_ref text default null, p_parent_id uuid default null,
  p_note text default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o private.orders; item jsonb; total numeric := 0; normalized jsonb := '[]';
  pickup_mode text := coalesce(p_mode, 'asap');
  slot_at timestamp; used integer; capacity constant integer := 6;
begin
  if p_id is null or p_receipt is null or p_receipt !~ '^[a-f0-9]{64}$'
    or p_seat is null or length(trim(p_seat)) not between 1 and 30
    or p_pickup is null or p_pickup !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    or p_items is null or jsonb_typeof(p_items) <> 'array'
    or p_type is null or p_type not in ('dine-in','takeout')
    or pickup_mode not in ('asap','scheduled')
    or (p_ref is not null and length(trim(p_ref)) > 20)
    or (p_note is not null and length(trim(p_note)) > 100)
  then raise exception '訂單資料無效'; end if;
  if jsonb_array_length(p_items) not between 1 and 100 then raise exception '請選擇餐點'; end if;
  for item in select * from jsonb_array_elements(p_items) loop
    if item->>'name' is null or length(trim(item->>'name')) not between 1 and 100
      or jsonb_typeof(item->'qty') is distinct from 'number'
      or jsonb_typeof(item->'price') is distinct from 'number'
      or (item->>'qty')::numeric not between 1 and 99
      or (item->>'qty')::numeric <> trunc((item->>'qty')::numeric)
      or (item->>'price')::numeric not between 0 and 10000
      or (item->>'note' is not null and length(trim(item->>'note')) > 50)
    then raise exception '餐點資料無效'; end if;
    total := total + (item->>'price')::numeric * (item->>'qty')::numeric;
    normalized := normalized || jsonb_build_array(jsonb_build_object(
      'id',item->'id','name',trim(item->>'name'),'price',(item->>'price')::numeric,
      'qty',(item->>'qty')::integer,'subtotal',(item->>'price')::numeric * (item->>'qty')::numeric,
      'note',nullif(trim(coalesce(item->>'note','')),'')
    ));
  end loop;
  -- 重試同一個收據時直接回傳既有訂單，避免重複佔用時段名額。
  select * into o from private.orders where id = p_id
    and receipt_hash = encode(sha256(convert_to(p_receipt,'UTF8')),'hex');
  if found then return private.order_json(o); end if;
  if p_type = 'takeout' and p_parent_id is not null then
    if not exists (select 1 from private.orders where id = p_parent_id and order_type = 'dine-in') then
      raise exception '找不到對應的內用主單';
    end if;
  end if;
  if pickup_mode = 'scheduled' then
    slot_at := (now() at time zone 'Asia/Taipei')::date + p_pickup::time;
    if slot_at <= (now() at time zone 'Asia/Taipei') then
      raise exception '該時段已滿，請改選';
    end if;
    select count(*) into used from private.orders ord
      where ord.pickup_type = 'scheduled'
        and ord.pickup_time = p_pickup
        and (ord.created_at at time zone 'Asia/Taipei')::date = slot_at::date
        and ord.status not in ('rejected','cancelled');
    if used >= capacity then raise exception '該時段已滿，請改選'; end if;
  else
    p_pickup := to_char(private.pickup_estimate() at time zone 'Asia/Taipei','HH24:MI');
  end if;
  insert into private.orders(
    id,receipt_hash,seat,pickup_time,order_type,pickup_type,pickup_ref,order_note,items,total,
    mode,table_id,parent_order_id
  )
    values(
      p_id,encode(sha256(convert_to(p_receipt,'UTF8')),'hex'),trim(p_seat),p_pickup,
      p_type,pickup_mode,nullif(trim(coalesce(p_ref,p_name,'')),''),
      nullif(trim(coalesce(p_note,'')),''),normalized,total,
      case when p_type = 'takeout' then 'TAKEOUT' else 'DINE_IN' end,
      case when p_type = 'takeout' then null else trim(p_seat) end,
      case when p_type = 'takeout' then p_parent_id else null end
    )
    on conflict(id) do nothing;
  select * into strict o from private.orders where id = p_id
    and receipt_hash = encode(sha256(convert_to(p_receipt,'UTF8')),'hex');
  return private.order_json(o);
end;
$$;

-- 4. Public API wrapper 與權限
create or replace function public.cancel_guest_order(p_id uuid,p_receipt text) returns jsonb
language sql security invoker set search_path='' as $$
  select private.cancel_guest_order(p_id,p_receipt);
$$;
create or replace function public.update_guest_order(
  p_id uuid,p_receipt text,p_items jsonb,p_note text default null
) returns jsonb language sql security invoker set search_path='' as $$
  select private.update_guest_order(p_id,p_receipt,p_items,p_note);
$$;
create or replace function public.pickup_schedule() returns jsonb
language sql stable security invoker set search_path='' as $$
  select private.pickup_schedule();
$$;
create or replace function public.submit_guest_order(
  p_id uuid,p_receipt text,p_seat text,p_pickup text,p_items jsonb,
  p_type text default 'dine-in',p_name text default null,
  p_mode text default 'asap',p_ref text default null,p_parent_id uuid default null,
  p_note text default null
) returns jsonb language sql security invoker set search_path='' as $$
  select private.submit_guest_order(
    p_id,p_receipt,p_seat,p_pickup,p_items,p_type,p_name,p_mode,p_ref,p_parent_id,p_note
  );
$$;

revoke all on function private.cancel_guest_order(uuid,text) from public, anon, authenticated;
revoke all on function private.update_guest_order(uuid,text,jsonb,text) from public, anon, authenticated;
revoke all on function public.cancel_guest_order(uuid,text) from public, anon, authenticated;
revoke all on function public.update_guest_order(uuid,text,jsonb,text) from public, anon, authenticated;
revoke all on function private.pickup_schedule() from public, anon, authenticated;
revoke all on function public.pickup_schedule() from public, anon, authenticated;
revoke all on function private.submit_guest_order(uuid,text,text,text,jsonb,text,text,text,text,uuid,text)
  from public, anon, authenticated;
revoke all on function public.submit_guest_order(uuid,text,text,text,jsonb,text,text,text,text,uuid,text)
  from public, anon, authenticated;
grant execute on function private.cancel_guest_order(uuid,text) to anon, authenticated;
grant execute on function private.update_guest_order(uuid,text,jsonb,text) to anon, authenticated;
grant execute on function public.cancel_guest_order(uuid,text) to anon, authenticated;
grant execute on function public.update_guest_order(uuid,text,jsonb,text) to anon, authenticated;
grant execute on function private.pickup_schedule() to anon, authenticated;
grant execute on function public.pickup_schedule() to anon, authenticated;
grant execute on function private.submit_guest_order(uuid,text,text,text,jsonb,text,text,text,text,uuid,text)
  to anon, authenticated;
grant execute on function public.submit_guest_order(uuid,text,text,text,jsonb,text,text,text,text,uuid,text)
  to anon, authenticated;

commit;
