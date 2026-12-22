import { normalizeOrderType } from '../../data/orderTypes.js';
import { sortOrdersForTab } from './orderSort.js';

// 相容新舊欄位：mode（DINE_IN/TAKEOUT）、orderType（dine-in/takeout）與舊底線寫法。
export function orderTypeOf(order) {
  const raw = order?.mode || order?.orderType;
  const normalized = String(raw || '').toLowerCase().replace(/_/g, '-');
  if (normalized === 'take-out') return 'takeout';
  return normalizeOrderType(raw);
}

// 桌機看板分欄：左欄新訂單（pending）、右欄製作中（accepted/making）。
// 兩欄都先套用取餐方式篩選，再各自排序（沿用 sortOrdersForTab 舊→新）。
export function splitBoardOrders(orders, typeFilter = 'all') {
  const safeFilter = typeFilter || 'all';
  const scoped = (orders || []).filter(
    (order) => safeFilter === 'all' || orderTypeOf(order) === safeFilter,
  );
  return {
    pending: sortOrdersForTab(scoped.filter((order) => order?.status === 'pending'), 'pending'),
    preparing: sortOrdersForTab(
      scoped.filter((order) => order?.status === 'accepted' || order?.status === 'making'),
      'accepted',
    ),
  };
}
