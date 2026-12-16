-- 批次查詢顧客訂單（多筆收據一次查詢，取代逐筆呼叫 guest_order）
-- 套用順序：見 20261217_guest_cancel_modify.sql 檔頭；本檔排在它之後。
-- create or replace 可重複套用；全新安裝直接執行 schema.sql 即可。
begin;

create or replace function private.guest_orders(p_ids uuid[], p_receipts text[]) returns jsonb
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

create or replace function public.guest_orders(p_ids uuid[], p_receipts text[]) returns jsonb
language sql stable security invoker set search_path='' as $$
  select private.guest_orders(p_ids, p_receipts);
$$;

revoke all on function private.guest_orders(uuid[],text[]) from public, anon, authenticated;
revoke all on function public.guest_orders(uuid[],text[]) from public, anon, authenticated;
grant execute on function private.guest_orders(uuid[],text[]) to anon, authenticated;
grant execute on function public.guest_orders(uuid[],text[]) to anon, authenticated;

commit;
