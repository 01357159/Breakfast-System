// 預估取餐倒數計時：純函式、無副作用，UI 每秒以 Date.now() 重算即可。
const PREPARING_STATUSES = new Set(['preparing', 'making', 'accepted']);
const TERMINAL_STATUSES = new Set(['completed', 'done', 'cancelled', 'rejected']);

export const URGENT_TEXT = '餐點即將完成，請留意叫號／通知';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;

function normalizeStatus(status) {
  return typeof status === 'string' ? status.trim().toLowerCase() : '';
}

export function isPreparingStatus(status) {
  return PREPARING_STATUSES.has(normalizeStatus(status));
}

export function isTerminalStatus(status) {
  return TERMINAL_STATUSES.has(normalizeStatus(status));
}

// 接受 ISO 字串、毫秒 timestamp 數字或純數字字串；其他一律視為無效。
function toTimestamp(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.getTime() : null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d+$/.test(trimmed)) {
      const numeric = Number(trimmed);
      return Number.isFinite(numeric) ? numeric : null;
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

// "14:35" 這種純時刻（後端 order_json 的 pickupTime / createdAt 格式）。
function parseTimeOfDay(value) {
  if (typeof value !== 'string') return null;
  const match = TIME_RE.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3] || 0);
  if (hours > 23 || minutes > 59 || seconds > 59) return null;
  return { hours, minutes, seconds };
}

// "YYYY-MM-DD" → 本地日期欄位；無效回 null。
function parseLocalDate(value) {
  if (typeof value !== 'string') return null;
  const match = DATE_RE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(year, month - 1, day);
  if (probe.getFullYear() !== year || probe.getMonth() !== month - 1 || probe.getDate() !== day) return null;
  return { year, month, day };
}

function todayLocalYmd() {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

// 明確以本地時區組日期，避免 Date.parse("YYYY-MM-DDTHH:MM") 被當成 UTC 或依引擎而異。
function combineLocal(ymd, time) {
  const date = new Date(ymd.year, ymd.month - 1, ymd.day, time.hours, time.minutes, time.seconds);
  return Number.isFinite(date.getTime()) ? date : null;
}

// 解析可能為 "HH:MM" 或 ISO／timestamp 的時間基準；"HH:MM" 缺日期時用今天本地日期。
function resolveBaseMs(value, ymd) {
  const time = parseTimeOfDay(value);
  if (time) return combineLocal(ymd || todayLocalYmd(), time)?.getTime() ?? null;
  return toTimestamp(value);
}

// 解析純時刻目標：與 createdDate（缺則今天本地）組成本地時間；
// 若早於基準時間（例如 createdAt 23:50、pickupTime 00:10），視為隔日。
function resolveClockMs(value, ymd, baseMs) {
  const time = parseTimeOfDay(value);
  if (!time) return null;
  const date = combineLocal(ymd || todayLocalYmd(), time);
  if (!date) return null;
  if (baseMs != null && date.getTime() < baseMs) date.setDate(date.getDate() + 1);
  return date.getTime();
}

export function getCountdownTarget(order) {
  if (!order || typeof order !== 'object') return null;

  const ymd = parseLocalDate(order.createdDate);
  // readyAt / orderedAt 是舊版或外部來源的相容欄位，目前 schema 只回 createdAt；保留以維持相容。
  const baseMs = resolveBaseMs(order.createdAt, ymd) ?? resolveBaseMs(order.orderedAt, ymd);

  // 優先順序：estimatedReadyAt → pickupTime → readyAt（可為 ISO 或 "HH:MM"）。
  for (const candidate of [order.estimatedReadyAt, order.pickupTime, order.readyAt]) {
    if (candidate == null || candidate === '') continue;
    const clockMs = resolveClockMs(candidate, ymd, baseMs);
    if (clockMs != null) return { targetMs: clockMs };
    const explicit = toTimestamp(candidate);
    if (explicit != null) return { targetMs: explicit };
  }

  const rawMinutes = order.estimatedMinutes ?? order.estimatedWaitMinutes;
  const minutes = Number(rawMinutes);
  if (rawMinutes == null || rawMinutes === '' || !Number.isFinite(minutes) || minutes <= 0) return null;
  if (baseMs == null) return null;
  return { targetMs: baseMs + minutes * 60000 };
}

export function getCountdownText(order, now = Date.now()) {
  if (!order || isTerminalStatus(order.status) || !isPreparingStatus(order.status)) return null;
  const target = getCountdownTarget(order);
  if (!target) return null;

  const secondsLeft = Math.ceil((target.targetMs - now) / 1000);
  if (secondsLeft <= 0) return { secondsLeft: 0, text: URGENT_TEXT };

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  return { secondsLeft, text: `距離預計取餐還有 ${minutes} 分 ${seconds} 秒` };
}
