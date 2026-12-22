// 計算分類標籤列要捲到哪，讓目前 chip 盡量置中；夾在可捲動範圍內，沒有溢出時固定回 0。
export function activeTabScrollLeft({ containerWidth, scrollWidth, chipOffsetLeft, chipWidth }) {
  if (![containerWidth, scrollWidth, chipOffsetLeft, chipWidth].every(Number.isFinite)) return 0;
  if (scrollWidth <= containerWidth) return 0;
  const centered = chipOffsetLeft + chipWidth / 2 - containerWidth / 2;
  const max = scrollWidth - containerWidth;
  return Math.min(Math.max(centered, 0), max);
}
