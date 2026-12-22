-- 取餐時間改依每筆進行中訂單的餐點總數量估算備餐工作量：
-- 每筆備餐分鐘 = 5 + ceil(總數量 / 3)，佇列預估 = 15 + Σ 各筆備餐分鐘。
-- 可重複套用。
begin;

create or replace function private.items_prep_minutes(p_items jsonb) returns integer
language sql immutable set search_path = '' as $$
  select 5 + ceil(coalesce((
    select sum((elem->>'qty')::numeric)
    from jsonb_array_elements(
      case when jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end
    ) elem
    where jsonb_typeof(elem->'qty') = 'number'
  ), 0) / 3.0)::int;
$$;

create or replace function private.queue_ahead() returns jsonb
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

create or replace function private.pickup_estimate() returns timestamptz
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

revoke all on function private.items_prep_minutes(jsonb) from public, anon, authenticated;

commit;
