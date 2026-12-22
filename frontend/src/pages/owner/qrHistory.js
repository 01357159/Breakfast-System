import { DINE_IN_PATH, TAKEOUT_PATH } from '../../data/tables.js';

export const QR_HISTORY_KEY = 'breakfast_qr_history_v1';
// 外帶 QR 用固定標籤存進歷史，跟內用桌號（A-xx）區分；與 orderTypes.js 的 TAKEOUT_SEAT 同字。
export const TAKEOUT_LABEL = '外帶';

export function qrUrl(origin, label) {
  return label === TAKEOUT_LABEL
    ? `${origin}${TAKEOUT_PATH}`
    : `${origin}${DINE_IN_PATH(label)}`;
}

// New items go first; generating an existing table label replaces it in place.
export function upsertQrItem(list, item) {
  const label = String(item?.label ?? '').trim();
  if (!label) return list;
  const next = { ...item, label };
  const index = list.findIndex((existing) => existing.label === label);
  if (index === -1) return [next, ...list];
  const copy = list.slice();
  copy[index] = next;
  return copy;
}

export function removeQrItem(list, label) {
  const target = String(label ?? '').trim();
  return list.filter((item) => item.label !== target);
}

// Tolerates corrupt/legacy storage: keeps only non-empty unique string labels.
export function parseQrLabels(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    const labels = [];
    for (const value of parsed) {
      if (typeof value !== 'string') continue;
      const label = value.trim();
      if (!label || seen.has(label)) continue;
      seen.add(label);
      labels.push(label);
    }
    return labels;
  } catch {
    return [];
  }
}
