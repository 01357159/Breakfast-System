// 多口味品項（例如「薄片土司 (奶油/草莓/花生/...)」）的選項解析與購物車 key 工具。

// 從品項名稱的括號內容解析以 / 分隔的口味選項；沒有多個選項時回傳空陣列。
export function parseFlavorOptions(itemOrName) {
  const name = typeof itemOrName === 'string' ? itemOrName : itemOrName?.name || '';
  const matches = [...name.matchAll(/[（(]([^（）()]*)[）)]/g)];
  const list = matches.map((match) => match[1]).find((content) => /[/／]/.test(content));
  if (!list) return [];
  const options = list.split(/[/／]/).map((option) => option.trim()).filter(Boolean);
  return options.length >= 2 ? options : [];
}

// 一般品項使用 id 字串；多口味品項使用 `${id}::${flavor}`，讓不同口味各自成一筆購物車項目。
export function cartItemKey(id, flavor = '') {
  const base = String(id);
  return flavor ? `${base}::${flavor}` : base;
}

export function parseCartItemKey(key) {
  const value = String(key ?? '');
  const separator = value.indexOf('::');
  if (separator === -1) return { id: Number(value), flavor: '' };
  return { id: Number(value.slice(0, separator)), flavor: value.slice(separator + 2) };
}

export function findMenuItemByKey(menuItems, key) {
  const { id } = parseCartItemKey(key);
  return (menuItems || []).find((item) => item.id === id) || null;
}

// 訂單與購物車顯示用：把名稱中的口味清單換成實際選擇的口味。
export function itemDisplayName(name, flavor) {
  if (!flavor) return name || '';
  const base = String(name || '').replace(/\s*[（(][^（）()]*[/／][^（）()]*[）)]\s*/g, ' ').trim();
  return `${base}（${flavor}）`;
}

// 從歷史訂單品項名稱（由 itemDisplayName 產生）還原口味，供「再點一次」重建購物車。
export function flavorFromOrderItemName(itemName, menuItem) {
  const options = parseFlavorOptions(menuItem);
  if (!options.length) return '';
  const matches = [...String(itemName || '').matchAll(/[（(]([^（）()]+)[）)]/g)];
  for (let i = matches.length - 1; i >= 0; i--) {
    const value = matches[i][1].trim();
    if (options.includes(value)) return value;
  }
  return '';
}
