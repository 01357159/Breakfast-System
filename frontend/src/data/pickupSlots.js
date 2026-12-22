// 排隊過長時推薦最近一個仍可預約的時段；沒有可預約時段時回傳 null。
export function findNextAvailableSlot(slots) {
  if (!Array.isArray(slots)) return null;
  return slots.find(slot => slot && slot.remaining > 0) || null;
}

// 預估等待時間規則：基本備餐 15 分鐘 + 每筆進行中訂單 5 分鐘（與 pickup_schedule 相同基準）。
export const PREP_MINUTES = 15;
export const MINUTES_PER_ORDER = 5;

export function estimateWaitMinutes(count) {
  const orders = Math.max(0, Number(count) || 0);
  return PREP_MINUTES + orders * MINUTES_PER_ORDER;
}

const ACTIVE_ORDER_STATUSES = ['pending', 'accepted', 'making'];

// 每筆訂單備餐時間：5 + ceil(總數量 / 3)；沒有 items 或非 array 時總數量視為 0（5 分鐘）。
export function orderPrepMinutes(items) {
  const total = Array.isArray(items)
    ? items.reduce((sum, item) => {
        const qty = Number(item?.qty);
        return sum + (Number.isFinite(qty) ? qty : 0);
      }, 0)
    : 0;
  return 5 + Math.ceil(total / 3);
}

// 佇列預估：15 分鐘基本備餐 + 各進行中訂單的備餐分鐘（與後端 pickup_estimate 相同公式）。
export function estimateWorkloadMinutes(orders) {
  const list = Array.isArray(orders) ? orders : [];
  const prep = list
    .filter(order => ACTIVE_ORDER_STATUSES.includes(order?.status))
    .reduce((sum, order) => sum + orderPrepMinutes(order.items), 0);
  return PREP_MINUTES + prep;
}
