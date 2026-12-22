// 訂單取餐方式的共用定義，顧客端與老闆端都使用同一組值。
export const ORDER_TYPE = {
  DINE_IN: 'dine-in',
  TAKEOUT: 'takeout',
};

export const ORDER_TYPE_LABEL = {
  [ORDER_TYPE.DINE_IN]: '內用',
  [ORDER_TYPE.TAKEOUT]: '外帶',
};

// 新版訂單模型使用大寫 mode，舊資料仍以 orderType 儲存，兩者互相對應。
export const ORDER_MODE = {
  DINE_IN: 'DINE_IN',
  TAKEOUT: 'TAKEOUT',
};

export const ORDER_STATUS = {
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
  MAKING: 'MAKING',
  DONE: 'DONE',
};

// 內用以外帶時，資料庫既有的 seat 欄位改用固定值，避免破壞舊資料結構。
export const TAKEOUT_SEAT = '外帶';

export function statusLabel(status) {
  const map = {
    [ORDER_STATUS.PENDING]: '等待接單',
    [ORDER_STATUS.ACCEPTED]: '已接單',
    [ORDER_STATUS.MAKING]: '製作中',
    [ORDER_STATUS.DONE]: '已完成',
    [ORDER_STATUS.REJECTED]: '已婉拒',
    [ORDER_STATUS.CANCELLED]: '已取消',
    pending: '等待接單',
    accepted: '製作中',
    making: '製作中',
    completed: '已完成',
    rejected: '已婉拒',
    cancelled: '已取消',
  };
  return map[status] || status;
}

export function normalizeOrderType(value) {
  if (value === ORDER_TYPE.TAKEOUT || value === ORDER_MODE.TAKEOUT) return ORDER_TYPE.TAKEOUT;
  return ORDER_TYPE.DINE_IN;
}

export function orderTypeLabel(value) {
  return ORDER_TYPE_LABEL[normalizeOrderType(value)];
}

// 付款狀態：沿用後端 UNPAID/PAID，並相容舊資料的 true / 'paid'。
export function normalizePaymentStatus(value) {
  return value === true || String(value ?? '').toLowerCase() === 'paid' ? 'PAID' : 'UNPAID';
}

export function isPaidOrder(order) {
  return normalizePaymentStatus(order?.paymentStatus) === 'PAID';
}

export function normalizeMode(value, fallbackType) {
  if (value === ORDER_MODE.TAKEOUT) return ORDER_MODE.TAKEOUT;
  if (value === ORDER_MODE.DINE_IN) return ORDER_MODE.DINE_IN;
  return normalizeOrderType(value || fallbackType) === ORDER_TYPE.TAKEOUT
    ? ORDER_MODE.TAKEOUT
    : ORDER_MODE.DINE_IN;
}

export function modeLabel(value) {
  return normalizeMode(value) === ORDER_MODE.TAKEOUT ? '外帶' : '內用';
}

// 舊資料（orderType / seat）與新模型（mode / tableId）都吃得下的轉換。
export function orderModeOf(order) {
  if (!order) return ORDER_MODE.DINE_IN;
  if (order.mode) return normalizeMode(order.mode);
  return normalizeMode(order.orderType);
}

export function orderTableIdOf(order) {
  if (!order) return null;
  if (order.mode) return order.tableId || null;
  return normalizeOrderType(order.orderType) === ORDER_TYPE.TAKEOUT ? null : (order.seat || null);
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 訂單卡片與彈窗只顯示短單號，完整 id 仍留給 key 與 API。
export function shortOrderId(id) {
  const raw = String(id ?? '').trim();
  if (!raw) return '';
  if (UUID_PATTERN.test(raw)) {
    return `#${raw.replace(/-/g, '').slice(-6).toUpperCase()}`;
  }
  const stripped = raw.replace(/^#/, '');
  return stripped ? `#${stripped.slice(-6)}` : '';
}

// 每日序號依取餐方式分開：內用 Dine-in D01、外帶 Takeout T01（至少兩位），舊資料退回短 id。
export function formatOrderNo(order) {
  if (order?.dailyNo != null) {
    const prefix = normalizeOrderType(order.orderType ?? order.mode) === ORDER_TYPE.TAKEOUT ? 'T' : 'D';
    return `${prefix}${String(order.dailyNo).padStart(2, '0')}`;
  }
  return shortOrderId(order?.orderId);
}
