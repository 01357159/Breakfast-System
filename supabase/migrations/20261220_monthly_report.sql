-- MAN-03 月度統計（SDD IF-31 monthly_report）
-- 套用順序：接在 20261219_customer_features.sql 之後；全新安裝直接執行 schema.sql 即可。
-- 規則：
--   * 月份以 orders.created_at（Asia/Taipei）判定。
--   * 營收與各餐點銷售額只計入 status = 'completed' 的訂單；其他狀態視為 0 營收。
--   * 訂單數 orderCount 為該月建立的全部訂單，completedCount 為其中已完成者。
--   * 最多人按讚餐點：以 private.likes.created_at（Asia/Taipei）落在該月份的 menu:{id} 按讚數計算；
--     id 不在 menu_document 內的（例如前端套餐）另列為 mostLikedCombo，不與一般餐點混排。
-- create or replace 可重複套用；不新增資料表。
begin;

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

commit;
