import { ORDER_TYPE } from './orderTypes.js';

export const receiptKey = 'breakfast_guest_receipts_v1';
export const localOrdersKey = 'breakfast_orders';
const pendingKey = 'breakfast_pending_checkout_v1';

// 收據或待確認結帳資料毀損時，讓顧客可清除本機殘留後重新開始。
export function clearGuestCheckoutData(storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store) return false;
  try {
    store.removeItem(receiptKey);
    store.removeItem(pendingKey);
    return true;
  } catch {
    return false;
  }
}

// 本機模式（無 Supabase）取消：只允許 pending，以 cancelled 與店家婉拒區分。
export function cancelGuestOrderLocal({ orderId, storage }) {
  let orders = [];
  try {
    const data = JSON.parse(storage.getItem(localOrdersKey) || '[]');
    if (Array.isArray(data)) orders = data;
  } catch { /* 毀損資料視為沒有可取消的訂單 */ }
  const index = orders.findIndex(order => order?.orderId === orderId);
  if (index === -1) throw new Error('找不到訂單');
  if (orders[index].status !== 'pending') throw new Error('訂單已接單，無法取消');
  const updated = { ...orders[index], status: 'cancelled' };
  orders[index] = updated;
  storage.setItem(localOrdersKey, JSON.stringify(orders));
  return updated;
}

function fingerprint(order) {
  return JSON.stringify([
    order.orderType, order.seat, order.pickupType, order.pickupRef,
    order.pickupTime, order.orderNote || null, order.items,
  ]);
}

// Dependencies are explicit so receipt persistence and uncertain network failures
// can be exercised without a browser or a live Supabase project.
export async function submitGuestOrder({ order, storage, call, randomId, randomToken }) {
  let pending = JSON.parse(storage.getItem(pendingKey) || 'null');
  const recoveredPrevious = !!pending && fingerprint(pending.order) !== fingerprint(order);
  if (!pending) {
    pending = { order: { ...order, orderId: randomId() }, receipt: randomToken() };
    const receipts = JSON.parse(storage.getItem(receiptKey) || '[]');
    if (!Array.isArray(receipts)) throw new Error('訂單收據無法讀取，請聯絡店家。');
    storage.setItem(receiptKey, JSON.stringify([...receipts, { id: pending.order.orderId, receipt: pending.receipt }]));
    storage.setItem(pendingKey, JSON.stringify(pending));
  }
  let data;
  try {
    data = await call('submit_guest_order', {
      p_id: pending.order.orderId, p_receipt: pending.receipt,
      p_type: pending.order.orderType || ORDER_TYPE.DINE_IN,
      p_seat: pending.order.seat, p_pickup: pending.order.pickupTime,
      p_name: null, p_items: pending.order.items,
      p_mode: pending.order.pickupType === 'scheduled' ? 'scheduled' : 'asap',
      p_ref: pending.order.pickupRef || null,
      p_parent_id: pending.order.parentOrderId || null,
      p_note: pending.order.orderNote || null,
    });
  } catch (error) {
    // These database errors definitively roll back the call. Network/API errors
    // remain uncertain: keep the same receipt so retry cannot create a duplicate.
    if (['P0001','23514','23502','22003','22P02'].includes(error.code)) {
      storage.removeItem(pendingKey);
    }
    throw error;
  }
  storage.removeItem(pendingKey);
  return { ...data, recoveredPrevious };
}

// 合併結帳：主單成功後先通知呼叫端清主單，再送外帶子單；
// 子單失敗只回傳錯誤（重試時 submitMain 傳 null，就不會重送主單）。
export async function submitCombinedOrders({ submitMain, submitSub, onMainSubmitted }) {
  let main = null;
  if (submitMain) {
    main = await submitMain();
    if (onMainSubmitted && onMainSubmitted(main) === false) {
      return { main, sub: null, subError: null, stopped: true };
    }
  }
  if (!submitSub) return { main, sub: null, subError: null, stopped: false };
  try {
    return { main, sub: await submitSub(main), subError: null, stopped: false };
  } catch (subError) {
    return { main, sub: null, subError, stopped: false };
  }
}
