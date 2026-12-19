import { supabase, rpc } from '../lib/supabase';
import { readLocalOrders } from './orderService';
import { buildMonthlyReport, normalizeReport, isValidMonthKey } from './statisticsReport';

export {
  monthKeyOf, shiftMonth, formatMonthLabel, niceMax, isEmptyReport,
} from './statisticsReport';

// MAN-03 / IF-31：取得指定月份（'YYYY-MM'）的月度報表。
// 有 Supabase 時呼叫 monthly_report RPC（店家限定）；未設定時由本機訂單計算（SDD 1.5 離線展示）。
export async function fetchMonthlyReport(monthKey) {
  if (!isValidMonthKey(monthKey)) throw new Error('月份無效');
  if (!supabase) return buildMonthlyReport(readLocalOrders(), monthKey);
  const data = await rpc('monthly_report', { p_month: `${monthKey}-01` });
  return normalizeReport(data, monthKey);
}
