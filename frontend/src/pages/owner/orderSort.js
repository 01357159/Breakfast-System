import { isPaidOrder } from '../../data/orderTypes.js';

function sortKey(order) {
  return `${order?.createdDate || ''} ${order?.createdAt || ''}`;
}

// 依 createdDate + createdAt 字串新→舊
function byNewestFirst(a, b) {
  const ka = sortKey(a);
  const kb = sortKey(b);
  if (ka === kb) return 0;
  return ka < kb ? 1 : -1;
}

// 已取消分頁：已付款排前面；已完成分頁：未付款排前面；同組內新→舊。
// 其他分頁維持原本行為（反轉輸入順序，舊→新）。
export function sortOrdersForTab(orders, tabId) {
  const list = [...(orders || [])];
  if (tabId !== 'cancelled' && tabId !== 'completed') return list.reverse();
  const paidFirst = tabId === 'cancelled';
  return list.sort((a, b) => {
    const aPriority = isPaidOrder(a) === paidFirst ? 0 : 1;
    const bPriority = isPaidOrder(b) === paidFirst ? 0 : 1;
    return aPriority - bPriority || byNewestFirst(a, b);
  });
}
