-- 顧客端線上付款（模擬）：標記已付款，pending 訂單直接接受並補外帶取餐序號。
-- 可重複套用。
begin;

create or replace function private.pay_guest_order(p_id uuid, p_receipt text) returns jsonb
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

create or replace function public.pay_guest_order(p_id uuid, p_receipt text) returns jsonb
language sql security invoker set search_path='' as $$
  select private.pay_guest_order(p_id, p_receipt);
$$;

revoke all on function private.pay_guest_order(uuid,text) from public, anon, authenticated;
revoke all on function public.pay_guest_order(uuid,text) from public, anon, authenticated;
grant execute on function private.pay_guest_order(uuid,text) to anon, authenticated;
grant execute on function public.pay_guest_order(uuid,text) to anon, authenticated;

commit;
