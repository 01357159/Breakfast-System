const MAX_DIGITS = 7;

function normalize(value) {
  return String(value ?? '')
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, MAX_DIGITS);
}

// 螢幕數字鍵盤：value 為目前實收金額字串，key 為數字、'00'、'backspace' 或 'clear'。
// 不收 leading zero（'0' 再按數字直接取代；空字串或 '0' 按 '00' 維持原值）。
export function applyPosKeypad(value, key) {
  const current = normalize(value);
  if (key === 'clear') return '';
  if (key === 'backspace') return current.slice(0, -1);
  if (key === '00') {
    if (current === '' || current === '0') return current;
    return (current + '00').slice(0, MAX_DIGITS);
  }
  if (key === '0') {
    return current === '0' ? '0' : (current + '0').slice(0, MAX_DIGITS);
  }
  if (/^[1-9]$/.test(key)) {
    return ((current === '0' ? '' : current) + key).slice(0, MAX_DIGITS);
  }
  return current;
}
