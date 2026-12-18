import { isItemAvailable } from './menuData.js';
import { cartItemKey, flavorFromOrderItemName } from './menuOptions.js';
import { ORDER_TYPE, TAKEOUT_SEAT, normalizeOrderType } from './orderTypes.js';

const RECENT_KEY = 'breakfast_recent_orders_v1';
const MAX_RECENT = 5;

const defaultStorage = (storage) => storage || (typeof localStorage !== 'undefined' ? localStorage : null);

function summarizeOrder(order) {
  return {
    orderId: order.orderId,
    createdAt: order.createdAt || '',
    createdDate: order.createdDate || '',
    orderType: order.orderType || '',
    seat: order.seat || '',
    tableId: order.tableId || null,
    pickupRef: order.pickupRef || '',
    pickupType: order.pickupType || 'asap',
    pickupTime: order.pickupTime || '',
    totalPrice: Number(order.totalPrice) || 0,
    items: (Array.isArray(order.items) ? order.items : []).map((it) => {
      const qty = Number(it.qty) || 0;
      const price = Number(it.price) || 0;
      return {
        id: it.id,
        name: it.name,
        price,
        qty,
        subtotal: Number(it.subtotal) || price * qty,
        note: it.note || null,
      };
    }).filter((it) => it.qty > 0),
  };
}

export function readRecentOrders(storage) {
  const store = defaultStorage(storage);
  if (!store) return [];
  try {
    const data = JSON.parse(store.getItem(RECENT_KEY) || '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

// 只保存已完成（或舊版 done）訂單，依訂單編號去重、最多保留 5 筆。
export function addRecentOrders(orders, storage) {
  const store = defaultStorage(storage);
  if (!store) return [];
  const completed = (orders || []).filter((o) => o && (o.status === 'completed' || o.status === 'done'));
  if (completed.length === 0) return readRecentOrders(store);
  const merged = [...completed.map(summarizeOrder), ...readRecentOrders(store)];
  const seen = new Set();
  const next = merged.filter((o) => {
    if (!o.orderId || seen.has(o.orderId)) return false;
    seen.add(o.orderId);
    return true;
  }).slice(0, MAX_RECENT);
  try {
    store.setItem(RECENT_KEY, JSON.stringify(next));
  } catch { /* 儲存空間不足時仍可點餐，只是不保留歷史 */ }
  return next;
}

// 寫入對應取餐模式與桌號的購物車 key（與 Menu.jsx 的 breakfast_cart_v1 格式一致）。
function reorderCartKey({ orderType, seat }) {
  return `breakfast_cart_v1:${orderType === 'takeout' ? 'TAKEOUT' : 'DINE_IN'}:${seat}`;
}

// 目標購物車已存在的品項總數；毀損或不存在視為 0。
export function readSavedCartCount({ orderType, seat }, storage) {
  const store = defaultStorage(storage);
  if (!store) return 0;
  try {
    const data = JSON.parse(store.getItem(reorderCartKey({ orderType, seat })) || '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) return 0;
    return Object.values(data).reduce((sum, qty) => sum + Math.max(0, Number(qty) || 0), 0);
  } catch {
    return 0;
  }
}

export function saveReorderCart({ orderType, seat, cart }, storage) {
  const store = defaultStorage(storage);
  if (!store) return false;
  const key = reorderCartKey({ orderType, seat });
  try {
    store.setItem(key, JSON.stringify(cart));
    store.setItem(`${key}:updatedAt`, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

// 訂單品項還原成購物車（含口味 key、單品備註與整筆備註），供「再點一次」與「修改訂單」共用。
export function buildRestoreCart(order, menuItems) {
  const cart = {};
  const itemNotes = {};
  const skipped = [];
  const menu = Array.isArray(menuItems) ? menuItems : [];
  (order?.items || []).forEach((it) => {
    const qty = Number(it.qty) || 0;
    if (qty <= 0) return;
    const item = menu.find((m) => m.id === Number(it.id));
    if (!item || !isItemAvailable(item)) {
      skipped.push(it.name || String(it.id));
      return;
    }
    // 多口味品項依歷史名稱還原口味，重建時不同口味仍分開計算。
    const key = cartItemKey(item.id, flavorFromOrderItemName(it.name, item));
    cart[key] = Math.min(99, (cart[key] || 0) + qty);
    if (it.note) itemNotes[key] = String(it.note).slice(0, 50);
  });
  return { cart, itemNotes, orderNote: order?.orderNote || '', skipped };
}

// 依目前菜單過濾：仍在架上的品項以原數量放進購物車，其餘（下架／售完／已不存在）列為略過。
export function buildReorderCart(order, menuItems) {
  const { cart, skipped } = buildRestoreCart(order, menuItems);
  return { cart, skipped };
}

// 修改訂單後品項應放回的購物車：內用主單 'main' 或外帶子單 'sub'。
// 遠端訂單沒有 ownerSeat，因此以 orderType + 目前頁面模式判斷：
// 外帶頁只有外帶主單；內用頁的外帶訂單（parent_order_id 或有 seat='外帶'）一律視為子單。
export function restoreCartTarget(order, { isTakeout }) {
  if (!order) return 'main';
  if (normalizeOrderType(order.orderType) !== ORDER_TYPE.TAKEOUT) return 'main';
  if (isTakeout) return 'main';
  return Boolean(order.parentOrderId) || order.seat === TAKEOUT_SEAT || order.ownerSeat
    ? 'sub'
    : 'main';
}
