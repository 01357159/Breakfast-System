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
