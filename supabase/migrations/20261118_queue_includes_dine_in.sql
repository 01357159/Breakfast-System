-- 佇列與預估時間改為內用＋外帶一起計算
-- 套用順序：見 20261117_add_order_type.sql 檔頭（依檔名排序）；可重複套用。
begin;

-- 1. 前方佇列（內用＋外帶）
create or replace function private.queue_ahead() returns jsonb
language sql stable security definer set search_path = '' as $$
  with active as (
    select order_type, count(*) as c
    from private.orders
    where status in ('pending', 'accepted', 'making')
    group by order_type
  )
  select jsonb_build_object(
    'count', coalesce(sum(c), 0),
    'takeoutCount', coalesce(sum(c) filter (where order_type = 'takeout'), 0),
    'dineInCount', coalesce(sum(c) filter (where order_type = 'dine-in'), 0),
    'estimatedMinutes', 5 * coalesce(sum(c), 0)
  )
  from active;
$$;

-- 2. 預估完成時間：基本 15 分鐘 + 每筆進行中訂單 5 分鐘
create or replace function private.pickup_estimate() returns timestamptz
language sql stable set search_path = '' as $$
  with q as (
    select 15 + 5 * count(*) as mins
    from private.orders
    where status in ('pending', 'accepted', 'making')
  )
  select date_trunc('minute', now() + make_interval(mins => (select mins from q)::int))
    + make_interval(
      mins => (5 - extract(minute from now() + make_interval(mins => (select mins from q)::int))::integer % 5) % 5
    );
$$;

-- 3. 排程回傳前方訂單數，讓顧客端可直接顯示（含內用）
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
        and o.status <> 'rejected';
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

create or replace function private.active_order_count() returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::int from private.orders
  where status in ('pending', 'accepted', 'making');
$$;

-- 4. Public API
create or replace function public.queue_ahead() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.queue_ahead();
$$;

create or replace function public.active_order_count() returns integer
language sql stable security invoker set search_path = '' as $$
  select private.active_order_count();
$$;

revoke all on function public.queue_ahead() from public, anon, authenticated;
revoke all on function public.active_order_count() from public, anon, authenticated;
grant execute on function public.queue_ahead() to anon, authenticated;
grant execute on function public.active_order_count() to anon, authenticated;

commit;
