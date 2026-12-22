export const QR_HISTORY_KEY = 'breakfast_qr_history_v1';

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
