-- 每日簡單單號：每天從 1 開始（#1、#2…），方便廚師叫號。
-- 可重複套用。
begin;

alter table private.orders add column if not exists daily_no integer;

create table if not exists private.daily_counters (
  day date primary key,
  last_no integer not null
);
alter table private.daily_counters enable row level security;
revoke all on private.daily_counters from public, anon, authenticated;

-- 回填既有訂單：依台北日期分組，當天依建立時間排序寫入 daily_no（只補尚未編號者）。
with base as (
  select (created_at at time zone 'Asia/Taipei')::date as day, max(daily_no) as max_no
  from private.orders where daily_no is not null group by 1
),
ranked as (
  select o.id,
    row_number() over (
      partition by (o.created_at at time zone 'Asia/Taipei')::date
      order by o.created_at, o.id
    ) as rn,
    coalesce(b.max_no, 0) as base_no
  from private.orders o
  left join base b on b.day = (o.created_at at time zone 'Asia/Taipei')::date
  where o.daily_no is null
)
update private.orders o
set daily_no = r.base_no + r.rn
from ranked r
where r.id = o.id;

insert into private.daily_counters(day, last_no)
select (created_at at time zone 'Asia/Taipei')::date, max(daily_no)
from private.orders
where daily_no is not null
group by 1
on conflict (day) do update
  set last_no = greatest(private.daily_counters.last_no, excluded.last_no);

create or replace function private.order_json(o private.orders) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'orderId',o.id,'dailyNo',o.daily_no,'seat',o.seat,'tableId',o.table_id,'mode',o.mode,
    'parentOrderId',o.parent_order_id,'items',o.items,'totalPrice',o.total,
    'orderType',o.order_type,'pickupType',o.pickup_type,'pickupRef',o.pickup_ref,
    'pickupTime',o.pickup_time,'pickupNo',o.pickup_no,'refundStatus',o.refund_status,
    'paymentStatus',o.payment_status,
    'status',o.status,'orderNote',o.order_note,
    'createdDate',to_char(o.created_at at time zone 'Asia/Taipei','YYYY-MM-DD'),
    'createdAt',to_char(o.created_at at time zone 'Asia/Taipei','HH24:MI')
  );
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
  v_day date; v_daily_no integer;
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
  v_day := (now() at time zone 'Asia/Taipei')::date;
  insert into private.daily_counters(day,last_no) values (v_day,1)
    on conflict (day) do update set last_no = private.daily_counters.last_no + 1
    returning last_no into v_daily_no;
  insert into private.orders(
    id,receipt_hash,seat,pickup_time,order_type,pickup_type,pickup_ref,order_note,items,total,
    mode,table_id,parent_order_id,daily_no
  )
    values(
      p_id,encode(sha256(convert_to(p_receipt,'UTF8')),'hex'),trim(p_seat),p_pickup,
      p_type,pickup_mode,nullif(trim(coalesce(p_ref,p_name,'')),''),
      nullif(trim(coalesce(p_note,'')),''),normalized,total,
      case when p_type = 'takeout' then 'TAKEOUT' else 'DINE_IN' end,
      case when p_type = 'takeout' then null else trim(p_seat) end,
      case when p_type = 'takeout' then p_parent_id else null end,
      v_daily_no
    )
    on conflict(id) do nothing;
  select * into strict o from private.orders where id = p_id
    and receipt_hash = encode(sha256(convert_to(p_receipt,'UTF8')),'hex');
  return private.order_json(o);
end;
$$;

commit;
