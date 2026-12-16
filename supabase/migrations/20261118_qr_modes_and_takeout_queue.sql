-- QR Code 分流、內用主單／外帶子單與外帶叫號
-- 套用順序：見 20261117_add_order_type.sql 檔頭（依檔名排序）；可重複套用。
begin;

-- 1. 訂單模型欄位
alter table private.orders
  add column if not exists mode text,
  add column if not exists table_id text,
  add column if not exists parent_order_id uuid references private.orders(id),
  add column if not exists pickup_no text,
  add column if not exists refund_status text not null default 'NOT_REQUIRED';

update private.orders
  set mode = case when order_type = 'takeout' then 'TAKEOUT' else 'DINE_IN' end
  where mode is null;

update private.orders
  set table_id = case when order_type = 'takeout' then null else seat end
  where table_id is null;

alter table private.orders alter column mode set not null;
alter table private.orders drop constraint if exists orders_mode_check;
alter table private.orders add constraint orders_mode_check check (mode in ('DINE_IN','TAKEOUT'));
alter table private.orders drop constraint if exists orders_refund_status_check;
alter table private.orders add constraint orders_refund_status_check
  check (refund_status in ('NOT_REQUIRED','PENDING','SUCCESS','FAILED','MANUAL'));
create index if not exists orders_takeout_queue_idx
  on private.orders(created_at) where order_type = 'takeout';

-- 2. 回傳給前端的訂單 JSON 補上新欄位
create or replace function private.order_json(o private.orders) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'orderId',o.id,'seat',o.seat,'tableId',o.table_id,'mode',o.mode,
    'parentOrderId',o.parent_order_id,'items',o.items,'totalPrice',o.total,
    'orderType',o.order_type,'pickupType',o.pickup_type,'pickupRef',o.pickup_ref,
    'pickupTime',o.pickup_time,'pickupNo',o.pickup_no,'refundStatus',o.refund_status,
    'status',o.status,
    'createdDate',to_char(o.created_at at time zone 'Asia/Taipei','YYYY-MM-DD'),
    'createdAt',to_char(o.created_at at time zone 'Asia/Taipei','HH24:MI')
  );
$$;

-- 3. 建立訂單時寫入 mode / table_id / parent_order_id
drop function if exists private.submit_guest_order(uuid,text,text,text,jsonb,text,text,text,text);
drop function if exists private.submit_guest_order(uuid,text,text,text,jsonb,text,text,text,text,uuid,text);
create or replace function private.submit_guest_order(
  p_id uuid, p_receipt text, p_seat text, p_pickup text, p_items jsonb,
  p_type text default 'dine-in', p_name text default null,
  p_mode text default 'asap', p_ref text default null, p_parent_id uuid default null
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
  then raise exception '訂單資料無效'; end if;
  if jsonb_array_length(p_items) not between 1 and 100 then raise exception '請選擇餐點'; end if;
  for item in select * from jsonb_array_elements(p_items) loop
    if item->>'name' is null or length(trim(item->>'name')) not between 1 and 100
      or jsonb_typeof(item->'qty') is distinct from 'number'
      or jsonb_typeof(item->'price') is distinct from 'number'
      or (item->>'qty')::numeric not between 1 and 99
      or (item->>'qty')::numeric <> trunc((item->>'qty')::numeric)
      or (item->>'price')::numeric not between 0 and 10000
    then raise exception '餐點資料無效'; end if;
    total := total + (item->>'price')::numeric * (item->>'qty')::numeric;
    normalized := normalized || jsonb_build_array(jsonb_build_object(
      'id',item->'id','name',trim(item->>'name'),'price',(item->>'price')::numeric,
      'qty',(item->>'qty')::integer,'subtotal',(item->>'price')::numeric * (item->>'qty')::numeric
    ));
  end loop;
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
        and ord.status <> 'rejected';
    if used >= capacity then raise exception '該時段已滿，請改選'; end if;
  else
    p_pickup := to_char(private.pickup_estimate() at time zone 'Asia/Taipei','HH24:MI');
  end if;
  insert into private.orders(
    id,receipt_hash,seat,pickup_time,order_type,pickup_type,pickup_ref,items,total,
    mode,table_id,parent_order_id
  )
    values(
      p_id,encode(sha256(convert_to(p_receipt,'UTF8')),'hex'),trim(p_seat),p_pickup,
      p_type,pickup_mode,nullif(trim(coalesce(p_ref,p_name,'')),''),normalized,total,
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

-- 4. 接單時才產生外帶取餐序號（每天從 001 起算），並支援製作中狀態
create or replace function private.set_order_status(p_id uuid,p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare next_no text;
begin
  if not private.is_owner() then raise exception '需要店家權限'; end if;
  if p_status = 'accepted' then
    select lpad((count(*) + 1)::text, 3, '0') into next_no
      from private.orders
      where order_type = 'takeout' and pickup_no is not null
        and (created_at at time zone 'Asia/Taipei')::date = (now() at time zone 'Asia/Taipei')::date;
  end if;
  update private.orders
    set status = p_status,
        pickup_no = case
          when p_status = 'accepted' and order_type = 'takeout' and pickup_no is null then next_no
          else pickup_no
        end
    where id = p_id and (
      (status = 'pending' and p_status in ('accepted','rejected')) or
      (status = 'accepted' and p_status in ('making','completed')) or
      (status = 'making' and p_status = 'completed')
    );
  if not found then raise exception '訂單狀態已變更，請重新整理'; end if;
end;
$$;

-- 5. 外帶佇列：前方還有幾筆進行中的外帶訂單
create or replace function private.takeout_queue_ahead() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare n integer;
begin
  select count(*) into n from private.orders
    where order_type = 'takeout'
      and status in ('pending','accepted','making');
  return jsonb_build_object('count', n, 'estimatedMinutes', n * 5);
end;
$$;

-- 6. Public API：重新建立新簽名的 wrapper 並設定權限
drop function if exists public.submit_guest_order(uuid,text,text,text,jsonb,text,text,text,text);
drop function if exists public.submit_guest_order(uuid,text,text,text,jsonb,text,text,text,text,uuid,text);
create or replace function public.submit_guest_order(
  p_id uuid,p_receipt text,p_seat text,p_pickup text,p_items jsonb,
  p_type text default 'dine-in',p_name text default null,
  p_mode text default 'asap',p_ref text default null,p_parent_id uuid default null
) returns jsonb language sql security invoker set search_path='' as $$
  select private.submit_guest_order(p_id,p_receipt,p_seat,p_pickup,p_items,p_type,p_name,p_mode,p_ref,p_parent_id);
$$;
create or replace function public.takeout_queue_ahead() returns jsonb
language sql stable security invoker set search_path='' as $$
  select private.takeout_queue_ahead();
$$;

revoke all on function public.submit_guest_order(uuid,text,text,text,jsonb,text,text,text,text,uuid)
  from public, anon, authenticated;
revoke all on function public.takeout_queue_ahead() from public, anon, authenticated;
grant execute on function public.submit_guest_order(uuid,text,text,text,jsonb,text,text,text,text,uuid) to anon, authenticated;
grant execute on function public.takeout_queue_ahead() to anon, authenticated;
grant execute on function private.submit_guest_order(uuid,text,text,text,jsonb,text,text,text,text,uuid)
  to anon, authenticated;

commit;
