-- Run once in a dedicated Supabase project's SQL Editor (fresh install).
-- Existing projects: apply supabase/migrations/*.sql in filename order instead;
-- this file is kept equivalent to the result of all migrations.
-- On Supabase, the storage bucket `menu-images` is created below; other hosts without
-- the storage schema skip that block and must create the public bucket manually.
begin;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create table private.owners (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table private.orders (
  id uuid primary key,
  receipt_hash text not null,
  customer_id uuid references auth.users(id),
  seat text not null,
  pickup_time text not null,
  order_type text not null default 'dine-in' check(order_type in ('dine-in','takeout')),
  pickup_type text not null default 'asap' check(pickup_type in ('asap','scheduled')),
  pickup_ref text check(pickup_ref is null or length(trim(pickup_ref)) between 1 and 20),
  order_note text check(order_note is null or length(order_note) <= 100),
  items jsonb not null,
  total numeric not null check(total >= 0),
  status text not null default 'pending' check(status in ('pending','accepted','making','completed','rejected','cancelled')),
  mode text not null check(mode in ('DINE_IN','TAKEOUT')),
  table_id text,
  parent_order_id uuid references private.orders(id),
  pickup_no text,
  refund_status text not null default 'NOT_REQUIRED'
    check(refund_status in ('NOT_REQUIRED','PENDING','SUCCESS','FAILED','MANUAL')),
  payment_status text not null default 'UNPAID'
    check(payment_status in ('UNPAID','PAID')),
  daily_no integer,
  created_at timestamptz not null default now()
);
create table private.daily_type_counters (
  day date not null,
  order_type text not null check (order_type in ('dine-in','takeout')),
  last_no integer not null,
  primary key (day, order_type)
);
create index orders_customer_idx on private.orders(customer_id);
create index orders_created_idx on private.orders(created_at desc);
create index orders_takeout_queue_idx on private.orders(created_at) where order_type = 'takeout';
create table private.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references private.orders(id),
  customer_id uuid not null references auth.users(id),
  display_name text not null check(length(trim(display_name)) between 1 and 60),
  rating integer not null check(rating between 1 and 5),
  body text not null check(length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reviews_customer_idx on private.reviews(customer_id);
create table private.replies (
  review_id uuid primary key references private.reviews(id) on delete cascade,
  owner_id uuid not null references auth.users(id),
  body text not null check(length(trim(body)) between 1 and 1000),
  updated_at timestamptz not null default now()
);
create table private.menu_document (
  id integer primary key check (id = 1),
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  updated_at timestamptz not null default now()
);
create table private.likes (
  target_key text not null check(length(trim(target_key)) between 1 and 100),
  client_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (target_key, client_id)
);
alter table private.owners enable row level security;
alter table private.orders enable row level security;
alter table private.reviews enable row level security;
alter table private.replies enable row level security;
alter table private.menu_document enable row level security;
alter table private.likes enable row level security;
alter table private.daily_type_counters enable row level security;
revoke all on private.owners, private.orders, private.reviews, private.replies from public, anon, authenticated;
revoke all on private.menu_document, private.likes from public, anon, authenticated;
revoke all on private.daily_type_counters from public, anon, authenticated;

-- Privileged implementation functions live outside the exposed API schema.
-- Each checks its own caller; public wrappers are SECURITY INVOKER.
create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists(
    select 1 from private.owners where user_id = auth.uid()
  );
$$;
create function private.require_customer() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.is_owner() or not exists (
    select 1 from auth.identities where user_id = auth.uid() and provider in ('email','google','facebook','github')
  ) then raise exception '請先使用顧客帳號登入'; end if;
  return auth.uid();
end;
$$;
create function private.order_json(o private.orders) returns jsonb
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
-- 每筆訂單備餐時間：5 + ceil(餐點總數量 / 3)；沒有 items 或非 array 時總數量視為 0（5 分鐘）。
create function private.items_prep_minutes(p_items jsonb) returns integer
language sql immutable set search_path = '' as $$
  select 5 + ceil(coalesce((
    select sum((elem->>'qty')::numeric)
    from jsonb_array_elements(
      case when jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end
    ) elem
    where jsonb_typeof(elem->'qty') = 'number'
  ), 0) / 3.0)::int;
$$;
-- 佇列：內用＋外帶一起計算
create function private.queue_ahead() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'count', count(*),
    'takeoutCount', count(*) filter (where order_type = 'takeout'),
    'dineInCount', count(*) filter (where order_type = 'dine-in'),
    'estimatedMinutes', 15 + coalesce(sum(private.items_prep_minutes(items)), 0)
  )
  from private.orders
  where status in ('pending', 'accepted', 'making');
$$;
-- 外帶取餐排程：固定 10 分鐘一檔、每檔 6 單，取餐識別與時段名額由後端提供。
create function private.pickup_estimate() returns timestamptz
language sql stable set search_path = '' as $$
  with q as (
    select 15 + coalesce(sum(private.items_prep_minutes(items)), 0) as mins
    from private.orders
    where status in ('pending', 'accepted', 'making')
  )
  select date_trunc('minute', now() + make_interval(mins => (select mins from q)::int))
    + make_interval(
      mins => (5 - extract(minute from now() + make_interval(mins => (select mins from q)::int))::integer % 5) % 5
    );
$$;
create function private.pickup_schedule() returns jsonb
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
create function private.active_order_count() returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::int from private.orders
  where status in ('pending', 'accepted', 'making');
$$;
create function private.takeout_queue_ahead() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare n integer;
begin
  select count(*) into n from private.orders
    where order_type = 'takeout'
      and status in ('pending','accepted','making');
  return jsonb_build_object('count', n, 'estimatedMinutes', n * 5);
end;
$$;
create function private.submit_guest_order(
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
    -- 新訂單也佔用自己的備餐時間，pickup_estimate() 只算已存在的進行中訂單。
    p_pickup := to_char(
      (private.pickup_estimate() + make_interval(mins => private.items_prep_minutes(normalized)))
        at time zone 'Asia/Taipei',
      'HH24:MI'
    );
  end if;
  v_day := (now() at time zone 'Asia/Taipei')::date;
  insert into private.daily_type_counters(day, order_type, last_no)
    values (v_day, p_type, 1)
    on conflict (day, order_type) do update
      set last_no = private.daily_type_counters.last_no + 1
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
create function private.guest_order(p_id uuid,p_receipt text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare o private.orders;
begin
  select * into strict o from private.orders where id=p_id
    and receipt_hash=encode(sha256(convert_to(p_receipt,'UTF8')),'hex');
  return private.order_json(o);
end;
$$;
create function private.guest_orders(p_ids uuid[], p_receipts text[]) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_ids is null or p_receipts is null
    or cardinality(p_ids) <> cardinality(p_receipts)
    or cardinality(p_ids) > 100
  then raise exception '訂單資料無效'; end if;
  return coalesce((
    select jsonb_agg(private.order_json(o) order by array_position(p_ids, o.id))
    from unnest(p_ids, p_receipts) as t(id, receipt)
    join private.orders o on o.id = t.id
      and t.receipt ~ '^[a-f0-9]{64}$'
      and o.receipt_hash = encode(sha256(convert_to(t.receipt,'UTF8')),'hex')
  ), '[]'::jsonb);
end;
$$;
create function private.cancel_guest_order(p_id uuid,p_receipt text) returns jsonb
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
create function private.pay_guest_order(p_id uuid,p_receipt text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o private.orders; next_no text;
begin
  if p_id is null or p_receipt is null or p_receipt !~ '^[a-f0-9]{64}$' then
    raise exception '訂單資料無效';
  end if;
  select * into o from private.orders where id = p_id
    and receipt_hash = encode(sha256(convert_to(p_receipt,'UTF8')),'hex')
    for update;
  if not found then raise exception '找不到訂單或收據無效'; end if;
  if o.status in ('cancelled','rejected') then raise exception '訂單已無法付款'; end if;
  if o.status = 'pending' then
    -- 比照 private.set_order_status：當天外帶已有取餐序號數量 +1，補 3 位。
    if o.order_type = 'takeout' and o.pickup_no is null then
      select lpad((count(*) + 1)::text, 3, '0') into next_no
        from private.orders
        where order_type = 'takeout' and pickup_no is not null
          and (created_at at time zone 'Asia/Taipei')::date = (now() at time zone 'Asia/Taipei')::date;
    end if;
    update private.orders
      set status = 'accepted', payment_status = 'PAID',
          pickup_no = coalesce(next_no, pickup_no)
      where id = p_id returning * into o;
  else
    update private.orders set payment_status = 'PAID' where id = p_id returning * into o;
  end if;
  return private.order_json(o);
end;
$$;
create function private.update_guest_order(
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
create function private.get_menu() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select items from private.menu_document where id = 1), '[]'::jsonb);
$$;
create function private.save_menu(p_items jsonb) returns void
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
create function private.owner_orders() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception '需要店家權限'; end if;
  return coalesce((select jsonb_agg(private.order_json(o) order by created_at desc) from private.orders o),'[]');
end;
$$;
create function private.set_order_status(p_id uuid,p_status text) returns void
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
create function private.set_payment_status(p_id uuid,p_status text) returns void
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
create function private.my_orders() returns jsonb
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
create function private.claim_order(p_id uuid,p_receipt text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_customer();
begin
  update private.orders set customer_id=uid where id=p_id and status='completed'
    and receipt_hash=encode(sha256(convert_to(p_receipt,'UTF8')),'hex')
    and (customer_id is null or customer_id=uid);
  if not found then raise exception '訂單尚未完成、收據無效或已由其他帳號認領'; end if;
end;
$$;
create function private.my_review_orders() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_customer();
begin
  return coalesce((select jsonb_agg(jsonb_build_object(
    'orderId',o.id,'createdDate',to_char(o.created_at at time zone 'Asia/Taipei','YYYY-MM-DD'),
    'review_id',r.id
  ) order by o.created_at desc) from private.orders o left join private.reviews r on r.order_id=o.id
    where o.customer_id=uid and o.status='completed'),'[]');
end;
$$;
create function private.list_reviews() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',r.id,'display_name',r.display_name,'rating',r.rating,'body',r.body,
    'created_at',r.created_at,'updated_at',r.updated_at,
    'reply',case when p.review_id is null then null else jsonb_build_object('body',p.body,'updated_at',p.updated_at) end
  ) order by r.created_at desc),'[]')
  from private.reviews r left join private.replies p on p.review_id=r.id;
$$;
create function private.save_review(p_order_id uuid,p_rating integer,p_body text,p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_customer();
begin
  if not exists(select 1 from private.orders where id=p_order_id and customer_id=uid and status='completed')
    then raise exception '僅能評論自己的已完成訂單'; end if;
  if p_rating is null or p_body is null or p_name is null then raise exception '請填寫星等、評論與顯示名稱'; end if;
  insert into private.reviews(order_id,customer_id,rating,body,display_name)
    values(p_order_id,uid,p_rating,trim(p_body),trim(p_name))
    on conflict(order_id) do update set rating=excluded.rating,body=excluded.body,
      display_name=excluded.display_name,updated_at=now()
    where private.reviews.customer_id=uid;
  if not found then raise exception '無法修改其他顧客的評論'; end if;
end;
$$;
create function private.delete_review(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_customer();
begin
  delete from private.reviews where id=p_id and customer_id=uid;
  if not found then raise exception '只能刪除自己的評論'; end if;
end;
$$;
create function private.reply_review(p_id uuid,p_body text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception '需要店家權限'; end if;
  insert into private.replies(review_id,owner_id,body) values(p_id,auth.uid(),trim(p_body))
    on conflict(review_id) do update set body=excluded.body,owner_id=excluded.owner_id,updated_at=now();
end;
$$;
create function private.toggle_like(p_target_key text,p_client_id uuid) returns jsonb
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
create function private.like_counts(p_target_keys text[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(target_key, total), '{}'::jsonb)
  from (
    select target_key, count(*)::int as total
    from private.likes
    where target_key = any(coalesce(p_target_keys, '{}'::text[]))
    group by target_key
  ) counts;
$$;

-- Explicit public API: defaults do not grant execution to PUBLIC.
create function public.is_owner() returns boolean language sql stable security invoker set search_path='' as $$ select private.is_owner(); $$;
create function public.submit_guest_order(
  p_id uuid,p_receipt text,p_seat text,p_pickup text,p_items jsonb,
  p_type text default 'dine-in',p_name text default null,
  p_mode text default 'asap',p_ref text default null,p_parent_id uuid default null,
  p_note text default null
) returns jsonb language sql security invoker set search_path='' as $$
  select private.submit_guest_order(
    p_id,p_receipt,p_seat,p_pickup,p_items,p_type,p_name,p_mode,p_ref,p_parent_id,p_note
  );
$$;
create function public.pickup_schedule() returns jsonb language sql stable security invoker set search_path='' as $$ select private.pickup_schedule(); $$;
create function public.queue_ahead() returns jsonb language sql stable security invoker set search_path='' as $$ select private.queue_ahead(); $$;
create function public.active_order_count() returns integer language sql stable security invoker set search_path='' as $$ select private.active_order_count(); $$;
create function public.takeout_queue_ahead() returns jsonb language sql stable security invoker set search_path='' as $$ select private.takeout_queue_ahead(); $$;
create function public.guest_order(p_id uuid,p_receipt text) returns jsonb language sql stable security invoker set search_path='' as $$ select private.guest_order(p_id,p_receipt); $$;
create function public.guest_orders(p_ids uuid[],p_receipts text[]) returns jsonb language sql stable security invoker set search_path='' as $$ select private.guest_orders(p_ids,p_receipts); $$;
create function public.get_menu() returns jsonb language sql stable security invoker set search_path='' as $$ select private.get_menu(); $$;
create function public.save_menu(p_items jsonb) returns void language sql security invoker set search_path='' as $$ select private.save_menu(p_items); $$;
create function public.owner_orders() returns jsonb language sql stable security invoker set search_path='' as $$ select private.owner_orders(); $$;
create function public.set_order_status(p_id uuid,p_status text) returns void language sql security invoker set search_path='' as $$ select private.set_order_status(p_id,p_status); $$;
create function public.claim_order(p_id uuid,p_receipt text) returns void language sql security invoker set search_path='' as $$ select private.claim_order(p_id,p_receipt); $$;
create function public.cancel_guest_order(p_id uuid,p_receipt text) returns jsonb language sql security invoker set search_path='' as $$ select private.cancel_guest_order(p_id,p_receipt); $$;
create function public.pay_guest_order(p_id uuid,p_receipt text) returns jsonb language sql security invoker set search_path='' as $$ select private.pay_guest_order(p_id,p_receipt); $$;
create function public.update_guest_order(p_id uuid,p_receipt text,p_items jsonb,p_note text default null) returns jsonb language sql security invoker set search_path='' as $$ select private.update_guest_order(p_id,p_receipt,p_items,p_note); $$;
create function public.my_review_orders() returns jsonb language sql stable security invoker set search_path='' as $$ select private.my_review_orders(); $$;
create function public.list_reviews() returns jsonb language sql stable security invoker set search_path='' as $$ select private.list_reviews(); $$;
create function public.save_review(p_order_id uuid,p_rating integer,p_body text,p_name text) returns void language sql security invoker set search_path='' as $$ select private.save_review(p_order_id,p_rating,p_body,p_name); $$;
create function public.delete_review(p_id uuid) returns void language sql security invoker set search_path='' as $$ select private.delete_review(p_id); $$;
create function public.reply_review(p_id uuid,p_body text) returns void language sql security invoker set search_path='' as $$ select private.reply_review(p_id,p_body); $$;
create function public.set_payment_status(p_id uuid,p_status text) returns void language sql security invoker set search_path='' as $$ select private.set_payment_status(p_id,p_status); $$;
create function public.my_orders() returns jsonb language sql stable security invoker set search_path='' as $$ select private.my_orders(); $$;
create function public.toggle_like(p_target_key text,p_client_id uuid) returns jsonb language sql security invoker set search_path='' as $$ select private.toggle_like(p_target_key,p_client_id); $$;
create function public.like_counts(p_target_keys text[]) returns jsonb language sql stable security invoker set search_path='' as $$ select private.like_counts(p_target_keys); $$;

revoke all on function private.require_customer(), private.order_json(private.orders),
  private.items_prep_minutes(jsonb), private.pickup_estimate() from public, anon, authenticated;
-- Restrict only functions created here; leave any other public functions alone.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','private') and p.proname in (
      'is_owner','submit_guest_order','guest_order','guest_orders','owner_orders','set_order_status','claim_order',
      'cancel_guest_order','pay_guest_order','update_guest_order','get_menu','save_menu',
      'my_review_orders','list_reviews','save_review','delete_review','reply_review','pickup_schedule',
      'queue_ahead','active_order_count','takeout_queue_ahead',
      'my_orders','set_payment_status','toggle_like','like_counts')
  loop
    execute format('revoke all on function %s from public, anon, authenticated',f.signature);
    execute format('grant execute on function %s to authenticated',f.signature);
    if split_part(f.signature::text,'(',1) ~ '(submit_guest_order|guest_orders|guest_order|cancel_guest_order|pay_guest_order|update_guest_order|list_reviews|pickup_schedule|queue_ahead|active_order_count|takeout_queue_ahead|get_menu|toggle_like|like_counts)$' then
      execute format('grant execute on function %s to anon',f.signature);
    end if;
  end loop;
end;
$$;

-- MAN-03 月度統計（IF-31，見 migrations/20261220_monthly_report.sql）：店家限定，營收只計 completed。
create or replace function private.monthly_report(p_month date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  m_start date;
  m_end date;
  result jsonb;
begin
  if not private.is_owner() then raise exception '需要店家權限'; end if;
  if p_month is null then raise exception '月份無效'; end if;
  m_start := date_trunc('month', p_month::timestamp)::date;
  m_end := (m_start + interval '1 month')::date;

  with o as (
    select ord.id, ord.total, ord.status, ord.items,
      (ord.created_at at time zone 'Asia/Taipei')::date as d
    from private.orders ord
    where (ord.created_at at time zone 'Asia/Taipei')::date >= m_start
      and (ord.created_at at time zone 'Asia/Taipei')::date < m_end
  ),
  days as (
    select g::date as d
    from generate_series(m_start::timestamp, (m_end - 1)::timestamp, interval '1 day') g
  ),
  daily as (
    select days.d,
      coalesce(sum(o.total) filter (where o.status = 'completed'), 0) as revenue,
      count(o.id) as orders,
      count(o.id) filter (where o.status = 'completed') as completed
    from days left join o on o.d = days.d
    group by days.d
  ),
  sold as (
    select elem->>'id' as item_id, trim(elem->>'name') as name,
      sum((elem->>'qty')::numeric) as qty,
      sum((elem->>'subtotal')::numeric) as sales
    from o cross join lateral jsonb_array_elements(o.items) elem
    where o.status = 'completed'
    group by 1, 2
  ),
  lk as (
    select substr(l.target_key, 6) as item_id, count(*) as n
    from private.likes l
    where l.target_key like 'menu:%'
      and (l.created_at at time zone 'Asia/Taipei')::date >= m_start
      and (l.created_at at time zone 'Asia/Taipei')::date < m_end
    group by 1
  ),
  menu as (
    select distinct on (elem->>'id') elem->>'id' as item_id, elem->>'name' as name
    from jsonb_array_elements(private.get_menu()) elem
  )
  select jsonb_build_object(
    'month', to_char(m_start, 'YYYY-MM'),
    'totalRevenue', coalesce((select sum(o.total) from o where o.status = 'completed'), 0),
    'orderCount', (select count(*) from o),
    'completedCount', (select count(*) from o where o.status = 'completed'),
    'daily', (select jsonb_agg(jsonb_build_object(
        'date', to_char(daily.d, 'YYYY-MM-DD'), 'revenue', daily.revenue,
        'orders', daily.orders, 'completed', daily.completed) order by daily.d) from daily),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'id', sold.item_id, 'name', sold.name, 'qty', sold.qty, 'sales', sold.sales)
        order by sold.sales desc, sold.name) from sold), '[]'::jsonb),
    'mostLiked', (select jsonb_build_object('id', lk.item_id, 'name', menu.name, 'likes', lk.n)
        from lk join menu on menu.item_id = lk.item_id
        order by lk.n desc, menu.name limit 1),
    'mostLikedCombo', (select jsonb_build_object('id', lk.item_id, 'likes', lk.n)
        from lk where not exists (select 1 from menu where menu.item_id = lk.item_id)
        order by lk.n desc, lk.item_id limit 1)
  ) into result;
  return result;
end;
$$;
create or replace function public.monthly_report(p_month date) returns jsonb
language sql stable security invoker set search_path='' as $$
  select private.monthly_report(p_month);
$$;
revoke all on function private.monthly_report(date) from public, anon, authenticated;
revoke all on function public.monthly_report(date) from public, anon, authenticated;
grant execute on function private.monthly_report(date) to authenticated;
grant execute on function public.monthly_report(date) to authenticated;

-- menu-images：public bucket；只有店家可上傳/更新/刪除，所有人可讀。
-- 沒有 storage schema 的環境（例如 PGlite 測試）直接略過。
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

create or replace function public.account_role() returns text
language sql stable security invoker set search_path = '' as $$ select private.account_role(); $$;

create table if not exists private.owner_created_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table private.owner_created_accounts enable row level security;
revoke all on private.owner_created_accounts from public, anon, authenticated;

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

create or replace function private.owner_set_role(p_user_id uuid, p_role text)
returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception '需要店家權限'; end if;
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
    if p_user_id = auth.uid() then
      raise exception '不可移除自己的店家權限';
    end if;
    if (select count(*) from private.owners) <= 1 then
      raise exception '至少需保留一位店家帳號';
    end if;
    delete from private.owners where user_id = p_user_id;
    return null;
  end if;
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

create or replace function public.owner_set_role(p_user_id uuid, p_role text)
returns text
language sql security invoker set search_path = '' as $$
  select private.owner_set_role(p_user_id, p_role);
$$;

create or replace function public.owner_record_created_account(p_user_id uuid) returns void
language sql security invoker set search_path = '' as $$
  select private.owner_record_created_account(p_user_id);
$$;

create or replace function public.owner_reset_password(p_user_id uuid, p_password text)
returns text
language sql security invoker set search_path = '' as $$
  select private.owner_reset_password(p_user_id, p_password);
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
  private.owner_set_role(uuid,text), private.owner_reset_password(uuid,text),
  private.owner_record_created_account(uuid),
  public.account_role(), public.owner_accounts(text,text,integer,integer),
  public.owner_set_role(uuid,text), public.owner_reset_password(uuid,text),
  public.owner_record_created_account(uuid)
  from public, anon, authenticated;
grant execute on function private.account_role(), public.account_role(),
  private.owner_accounts(text,text,integer,integer), public.owner_accounts(text,text,integer,integer),
  private.owner_set_role(uuid,text), private.owner_reset_password(uuid,text),
  private.owner_record_created_account(uuid),
  public.owner_set_role(uuid,text), public.owner_reset_password(uuid,text),
  public.owner_record_created_account(uuid)
  to authenticated;

commit;
