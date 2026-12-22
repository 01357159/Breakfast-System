// 接受訂單後自動列印的佇列推進：從前端取出下一筆可印訂單。
// - 找不到的 id、已婉拒／已取消 → 丟棄該筆繼續往後找
// - 仍為 pending（refreshOrders 還沒回來）→ 保留原佇列，等 orders 更新
// - accepted／making／completed → 回傳最新訂單並從佇列移除，由呼叫端列印
const PRINTABLE_STATUSES = new Set(['accepted', 'making', 'completed']);

export function nextPrintableOrder(orders, queue) {
  const remaining = [...(queue || [])];
  const list = orders || [];
  while (remaining.length > 0) {
    const order = list.find((entry) => entry.orderId === remaining[0]);
    if (!order) {
      remaining.shift();
      continue;
    }
    if (order.status === 'pending') {
      return { order: null, queue: remaining };
    }
    remaining.shift();
    if (PRINTABLE_STATUSES.has(order.status)) {
      return { order, queue: remaining };
    }
  }
  return { order: null, queue: remaining };
}

// 收款成功後若訂單仍是 pending（等待接單）就自動接受；成功回傳 true 表示要排入自動列印。
// 自動接受失敗（丟錯或回 false）不影響已完成的收款，訂單留在 pending 讓店家手動接受。
export async function autoAcceptAfterPayment(order, updateStatus) {
  if (!order || order.status !== 'pending') return false;
  try {
    return (await updateStatus(order.orderId, 'accepted')) === true;
  } catch (error) {
    console.error('自動接受訂單失敗：', error);
    return false;
  }
}
