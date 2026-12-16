import { ORDER_TYPE, normalizeOrderType } from './orderTypes.js';

// 顧客端導覽共用的 query 參數：確保 Menu ↔ Reviews ↔ Home 往返不遺失。
export const CUSTOMER_QUERY_KEYS = ['seat', 'type', 'mode', 'tableId', 'ref'];

// 以既有 query 為底保留參數，再套用 overrides（null/空字串會移除該參數）。
export function buildCustomerQuery(source = {}, overrides = {}) {
  const params = new URLSearchParams();
  if (source instanceof URLSearchParams) {
    source.forEach((value, key) => {
      if (value) params.set(key, value);
    });
  } else {
    Object.entries(source || {}).forEach(([key, value]) => {
      if (value != null && value !== '') params.set(key, String(value));
    });
  }
  Object.entries(overrides || {}).forEach(([key, value]) => {
    if (value == null || value === '') params.delete(key);
    else params.set(key, String(value));
  });
  return params;
}

// 由首頁的取餐方式與桌號產生一致的導覽 query：內用鎖定桌號與 tableId，外帶不帶桌號。
export function homeCustomerQuery({ seat, orderType, ref } = {}) {
  const type = normalizeOrderType(orderType);
  const isTakeout = type === ORDER_TYPE.TAKEOUT;
  const params = new URLSearchParams();
  params.set('type', type);
  params.set('mode', isTakeout ? 'takeout' : 'dine-in');
  if (isTakeout) {
    if (ref) params.set('ref', ref);
  } else {
    const table = seat || 'A-00';
    params.set('seat', table);
    params.set('tableId', table);
  }
  return params;
}
