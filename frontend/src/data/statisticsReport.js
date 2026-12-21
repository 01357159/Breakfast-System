// MAN-03 月度統計的純函式（不依賴 Supabase，方便以 node:test 驗證）。
// 規則：營收與各餐點銷售額只計 status === 'completed' 的訂單；月份依訂單建立日（created_at / createdDate）判定。

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isValidMonthKey(key) {
  return typeof key === 'string' && MONTH_RE.test(key);
}

export function monthKeyOf(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonth(key, delta) {
  const [year, month] = key.split('-').map(Number);
  const shifted = new Date(year, month - 1 + delta, 1);
  return monthKeyOf(shifted);
}

export function formatMonthLabel(key) {
  const [year, month] = key.split('-').map(Number);
  return `${year} 年 ${month} 月`;
}

export function daysInMonth(key) {
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

// 長條圖 Y 軸上限：取 1／2／5 × 10^n 的「好看」數字，柱高以 0 為基準按比例繪製。
export function niceMax(value) {
  const v = Number(value);
  if (!Number.isFinite(v) || v <= 0) return 100;
  const exp = 10 ** Math.floor(Math.log10(v));
  const f = v / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nice * exp;
}

function emptyDaily(key) {
  return Array.from({ length: daysInMonth(key) }, (_, i) => ({
    date: `${key}-${String(i + 1).padStart(2, '0')}`,
    revenue: 0,
    orders: 0,
    completed: 0,
  }));
}

// 本機模式（未設定 Supabase）：由 localStorage 訂單計算，規則與 monthly_report RPC 相同；沒有按讚資料。
export function buildMonthlyReport(orders, key) {
  const daily = emptyDaily(key);
  const sold = new Map();
  let totalRevenue = 0;
  let orderCount = 0;
  let completedCount = 0;
  (Array.isArray(orders) ? orders : []).forEach((order) => {
    const date = String(order?.createdDate || '');
    if (!date.startsWith(`${key}-`)) return;
    const day = daily.find((entry) => entry.date === date);
    if (!day) return;
    orderCount += 1;
    day.orders += 1;
    if (order.status !== 'completed') return;
    const total = Number(order.totalPrice) || 0;
    completedCount += 1;
    totalRevenue += total;
    day.completed += 1;
    day.revenue += total;
    (Array.isArray(order.items) ? order.items : []).forEach((item) => {
      const name = String(item?.name || '').trim();
      const id = String(item?.id ?? '');
      const mapKey = `${id}|${name}`;
      const qty = Number(item?.qty) || 0;
      const sales = Number(item?.subtotal) || (Number(item?.price) || 0) * qty;
      const prev = sold.get(mapKey) || { id, name, qty: 0, sales: 0 };
      sold.set(mapKey, { ...prev, qty: prev.qty + qty, sales: prev.sales + sales });
    });
  });
  const items = [...sold.values()].sort((a, b) => b.sales - a.sales || a.name.localeCompare(b.name));
  return { month: key, totalRevenue, orderCount, completedCount, daily, items, mostLiked: null, mostLikedCombo: null };
}

// 後端 jsonb 轉成前端固定形狀（數字欄位轉 number，缺漏欄位補預設值）。
export function normalizeReport(data, key) {
  const source = data && typeof data === 'object' ? data : {};
  const daily = Array.isArray(source.daily) && source.daily.length > 0
    ? source.daily.map((entry) => ({
      date: String(entry.date),
      revenue: Number(entry.revenue) || 0,
      orders: Number(entry.orders) || 0,
      completed: Number(entry.completed) || 0,
    }))
    : emptyDaily(key);
  const items = (Array.isArray(source.items) ? source.items : []).map((item) => ({
    id: String(item.id ?? ''),
    name: String(item.name ?? ''),
    qty: Number(item.qty) || 0,
    sales: Number(item.sales) || 0,
  }));
  const liked = source.mostLiked && typeof source.mostLiked === 'object'
    ? { id: String(source.mostLiked.id), name: String(source.mostLiked.name ?? ''), likes: Number(source.mostLiked.likes) || 0 }
    : null;
  const combo = source.mostLikedCombo && typeof source.mostLikedCombo === 'object'
    ? { id: String(source.mostLikedCombo.id), likes: Number(source.mostLikedCombo.likes) || 0 }
    : null;
  return {
    month: key,
    totalRevenue: Number(source.totalRevenue) || 0,
    orderCount: Number(source.orderCount) || 0,
    completedCount: Number(source.completedCount) || 0,
    daily,
    items,
    mostLiked: liked,
    mostLikedCombo: combo,
  };
}

// 該月沒有任何訂單時視為空資料。
export function isEmptyReport(report) {
  return !report || report.orderCount === 0;
}
