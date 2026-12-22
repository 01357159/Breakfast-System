import { supabase, rpc } from '../lib/supabase';
import { receiptKey, submitGuestOrder, cancelGuestOrderLocal } from './guestCheckout';
import { ORDER_MODE, normalizeMode, normalizeOrderType, normalizePaymentStatus } from './orderTypes';
import { estimateWaitMinutes, estimateWorkloadMinutes } from './pickupSlots';

const ORDERS_KEY = 'breakfast_orders';
const PICKUP_SEQ_KEY = 'breakfast_pickup_seq';
const ACTIVE_STATUSES = ['pending', 'accepted', 'making'];

// 新舊欄位並存的訂單物件，讓既有畫面與新 model 都能運作。
export function completeOrderModel(order) {
  const mode = normalizeMode(order.mode, order.orderType);
  const orderType = mode === ORDER_MODE.TAKEOUT ? 'takeout' : 'dine-in';
  return {
    ...order,
    mode,
    orderType,
    tableId: mode === ORDER_MODE.TAKEOUT ? null : (order.tableId ?? order.seat ?? null),
    parentOrderId: order.parentOrderId || null,
    ownerSeat: order.ownerSeat || null,
    pickupRef: order.pickupRef || null,
    pickupType: order.pickupType === 'SCHEDULED' || order.pickupType === 'scheduled' ? 'scheduled' : 'asap',
    pickupTime: order.pickupTime || null,
    status: order.status || 'pending',
    pickupNo: order.pickupNo || null,
    refundStatus: order.refundStatus || 'NOT_REQUIRED',
    paymentStatus: normalizePaymentStatus(order.paymentStatus ?? order.payment_status),
    orderNote: order.orderNote || null,
    items: Array.isArray(order.items) ? order.items : [],
  };
}

export function createOrderId() {
  return `ORD-${Date.now().toString().slice(-6)}${Math.random().toString(36).slice(2, 5)}`;
}

export { statusLabel } from './orderTypes';
export { isPaidOrder, normalizePaymentStatus } from './orderTypes';

export function readLocalOrders() {
  try {
    const data = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]');
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

function writeLocalOrders(orders) {
  localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
}

export function readReceipts() {
  // Do not discard damaged receipts and silently lose access to previous orders.
  let data;
  try {
    data = JSON.parse(localStorage.getItem(receiptKey) || '[]');
  } catch {
    throw new Error('本機訂單收據資料毀損，無法讀取；可清除本機收據後重新開始。');
  }
  if (!Array.isArray(data)) throw new Error('訂單收據無法讀取，請勿清除瀏覽器資料並聯絡店家。');
  return data;
}

export async function placeOrder(order) {
  const normalized = completeOrderModel(order);
  if (!supabase) {
    const local = { ...normalized, orderId: normalized.orderId || `LOCAL-${crypto.randomUUID()}` };
    writeLocalOrders([local, ...readLocalOrders()]);
    return local;
  }
  return submitGuestOrder({
    order: normalized, storage: localStorage, call: rpc, randomId: () => crypto.randomUUID(),
    randomToken: () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join(''),
  });
}

// 已結束的收據（完成／婉拒／取消）不再輪詢，結果存起來與進行中訂單合併。
const TERMINAL_STATUSES = ['completed', 'rejected', 'cancelled'];
const terminalOrders = new Map();
const GUEST_ORDERS_BATCH = 100;

export async function customerOrders(seat, pickupRef) {
  if (!supabase) {
    return readLocalOrders().filter(order => {
      const belongsToSeat = order.seat === seat || order.tableId === seat || order.ownerSeat === seat;
      if (!belongsToSeat) return false;
      if (!pickupRef) return true;
      return (order.pickupRef || '') === pickupRef || order.ownerSeat === seat;
    });
  }
  const receipts = readReceipts();
  const pending = receipts.filter(({ id }) => !terminalOrders.has(id));
  const fresh = new Map();
  for (let i = 0; i < pending.length; i += GUEST_ORDERS_BATCH) {
    const batch = pending.slice(i, i + GUEST_ORDERS_BATCH);
    const data = await rpc('guest_orders', {
      p_ids: batch.map(r => r.id),
      p_receipts: batch.map(r => r.receipt),
    });
    (Array.isArray(data) ? data : []).forEach(order => {
      if (!order?.orderId) return;
      fresh.set(order.orderId, order);
      if (TERMINAL_STATUSES.includes(order.status)) terminalOrders.set(order.orderId, order);
    });
  }
  // Receipts are appended chronologically, independent of random order UUIDs.
  return receipts
    .map(({ id }) => fresh.get(id) || terminalOrders.get(id))
    .filter(Boolean)
    .reverse();
}
// 只更新品項及備註，保留原單的編號、建立時間及取餐方式。
export async function updateGuestOrder(orderId, items, note) {
  const orderNote = note?.trim() || null;
  if (!items.length || items.length > 100 || orderNote?.length > 100) throw new Error('請確認品項與備註');
  const lines = items.map(({ id, name, price, qty, note }) => {
    if (!Number.isInteger(qty) || qty < 1 || qty > 99 || !Number.isFinite(price) || price < 0 ||
        price > 10000 || !name?.trim() || name.length > 100 || note?.length > 50) {
      throw new Error('餐點資料無效');
    }
    return { id, name, price, qty, note: note?.trim() || null, subtotal: price * qty };
  });
  if (supabase) {
    const receipt = readReceipts().find(r => r.id === orderId)?.receipt;
    if (!receipt) throw new Error('找不到訂單收據，請使用原下單裝置修改。');
    return rpc('update_guest_order', { p_id: orderId, p_receipt: receipt, p_items: lines, p_note: orderNote });
  }
  const orders = readLocalOrders();
  const current = orders.find(order => order.orderId === orderId);
  if (current?.status !== 'pending') throw new Error('訂單狀態已變更，無法修改。');
  const updated = { ...current, items: lines, orderNote, totalPrice: lines.reduce((sum, it) => sum + it.subtotal, 0) };
  writeLocalOrders(orders.map(order => order === current ? updated : order));
  return updated;
}

// 僅 pending 訂單可取消；Supabase 以收據驗證，本機模式直接改 localStorage。
export async function cancelGuestOrder(orderId) {
  if (!supabase) return cancelGuestOrderLocal({ orderId, storage: localStorage });
  const receipt = readReceipts().find(r => r.id === orderId)?.receipt;
  if (!receipt) throw new Error('找不到訂單收據，無法取消');
  return rpc('cancel_guest_order', { p_id: orderId, p_receipt: receipt });
}

// 顧客端線上付款（模擬）：標記已付款；pending 直接接受，外帶補取餐序號。
export async function payGuestOrder(orderId) {
  if (!supabase) {
    let updated = null;
    writeLocalOrders(readLocalOrders().map((order) => {
      if (order.orderId !== orderId) return order;
      const next = { ...order, paymentStatus: 'PAID' };
      if (order.status === 'pending') next.status = 'accepted';
      if (normalizeOrderType(order.orderType) === 'takeout' && !order.pickupNo) {
        next.pickupNo = nextPickupNo();
      }
      updated = next;
      return next;
    }));
    if (!updated) throw new Error('找不到訂單');
    return updated;
  }
  const receipt = readReceipts().find(r => r.id === orderId)?.receipt;
  if (!receipt) throw new Error('找不到訂單收據，無法付款');
  return rpc('pay_guest_order', { p_id: orderId, p_receipt: receipt });
}

export const ownerOrders = () => supabase ? rpc('owner_orders') : Promise.resolve(readLocalOrders());

// 已登入顧客的跨裝置訂單紀錄（本機模式沒有帳號資料，回傳空陣列）。
export async function myOrders() {
  if (!supabase) return [];
  const data = await rpc('my_orders');
  return Array.isArray(data) ? data.map(completeOrderModel) : [];
}

// 店家標記付款狀態：PAID / UNPAID。
export async function setPaymentStatus(orderId, status) {
  const normalized = normalizePaymentStatus(status);
  if (supabase) return rpc('set_payment_status', { p_id: orderId, p_status: normalized });
  let updated = null;
  writeLocalOrders(readLocalOrders().map((order) => {
    if (order.orderId !== orderId) return order;
    updated = { ...order, paymentStatus: normalized };
    return updated;
  }));
  if (!updated) throw new Error('找不到訂單');
  return updated;
}

// 目前進行中的訂單數量（內用＋外帶）
export async function getActiveOrderCount() {
  const queue = await getQueueAhead();
  return queue.count;
}

// 前方佇列：內用與外帶一起計算，回傳總數、分類數量與預估等待分鐘
export async function getQueueAhead({ excludeIds = [] } = {}) {
  const exclude = new Set(excludeIds.filter(Boolean));
  if (!supabase) {
    const active = readLocalOrders().filter(order =>
      ACTIVE_STATUSES.includes(order.status) && !exclude.has(order.orderId)
    );
    const takeoutCount = active.filter(order => normalizeOrderType(order.orderType) === 'takeout').length;
    return {
      count: active.length,
      takeoutCount,
      dineInCount: active.length - takeoutCount,
      estimatedMinutes: estimateWorkloadMinutes(active),
    };
  }
  const data = await rpc('queue_ahead');
  const count = Number(data?.count || 0);
  const baseMinutes = estimateWaitMinutes(count);
  const backendMinutes = Number(data?.estimatedMinutes);
  return {
    count,
    takeoutCount: Number(data?.takeoutCount || 0),
    dineInCount: Number(data?.dineInCount || 0),
    // 舊版 queue_ahead 只回 5×count，前端補上基本備餐時間，避免與 estimatedReadyAt 差 15 分鐘。
    estimatedMinutes: Number.isFinite(backendMinutes) && backendMinutes >= baseMinutes ? backendMinutes : baseMinutes,
  };
}

// 舊名稱保留，回傳的 count 為全部進行中訂單
export const getTakeoutQueueAhead = getQueueAhead;

// 取餐序號：每天從 001 開始，接單後才產生。
export function nextPickupNo(date = new Date()) {
  const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  let seq = { date: dateKey, value: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(PICKUP_SEQ_KEY) || 'null');
    if (saved?.date === dateKey) seq = saved;
  } catch { /* 忽略毀損的序號資料，重新從 001 開始 */ }
  const next = Number(seq.value || 0) + 1;
  localStorage.setItem(PICKUP_SEQ_KEY, JSON.stringify({ date: dateKey, value: next }));
  return String(next).padStart(3, '0');
}

export async function setOrderStatus(id, status) {
  if (supabase) return rpc('set_order_status', { p_id: id, p_status: status });
  let updated = null;
  writeLocalOrders(readLocalOrders().map(order => {
    if (order.orderId !== id) return order;
    const next = { ...order, status };
    // 外帶單接受後才產生取餐序號，內用單一律不產生。
    if (status === 'accepted' && normalizeOrderType(order.orderType) === 'takeout' && !order.pickupNo) {
      next.pickupNo = nextPickupNo();
    }
    updated = next;
    return next;
  }));
  return updated;
}

export async function claimReceiptOrders() {
  const receipts = readReceipts();
  const orders = await customerOrders();
  const errors = [];
  for (const order of orders.filter(o => o.status === 'completed')) {
    const receipt = receipts.find(r => r.id === order.orderId);
    try { await rpc('claim_order', { p_id: order.orderId, p_receipt: receipt.receipt }); }
    catch (error) { errors.push(error.message); }
  }
  return errors;
}
