// 多口味品項（例如「薄片土司 (奶油/草莓/花生/...)」）的選項解析與購物車 key 工具。

// 從品項名稱的括號內容解析以 / 或 正斜線 分隔的口味選項；沒有多個選項時回傳空陣列。
export function parseFlavorOptions(itemOrName) {
  const name = typeof itemOrName === 'string' ? itemOrName : itemOrName?.name || '';
  const matches = [...name.matchAll(/[（(]([^（）()]*)[）)]/g)];
  const list = matches.map((match) => match[1]).find((content) => /[/／]/.test(content));
  if (!list) return [];
  const options = list.split(/[/／]/).map((option) => option.trim()).filter(Boolean);
  return options.length >= 2 ? options : [];
}

// 將 flavour 字串解析為陣列，支援 / 或 正斜線 分割，相容舊行為。
export function parseFlavorString(flavor) {
  if (!flavor) return [];
  return String(flavor).split(/[/／]/).map((opt) => opt.trim()).filter(Boolean);
}

// 計算品項價格包含選項加價：base price + 所選 optionGroups choices 的 priceDelta 總和。
// 以精確 label 比對；同一 choice 最多加一次；舊口味（不在 choices 內）不加價。
export function itemPriceWithOptions(item, flavor) {
  if (!item) return 0;

  const basePrice = Number(item.price) || 0;
  const selected = new Set(parseFlavorString(flavor));
  if (selected.size === 0 || !Array.isArray(item.optionGroups)) return basePrice;

  let totalDelta = 0;
  for (const group of item.optionGroups) {
    const choices = Array.isArray(group?.choices) ? group.choices : [];
    for (const choice of choices) {
      if (!choice) continue;
      const label = String(choice.label ?? '').trim();
      if (label && selected.has(label)) {
        totalDelta += Number(choice.priceDelta) || 0;
      }
    }
  }
  return basePrice + totalDelta;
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
// 對「紅茶」+ flavor 要產生「紅茶（大／半糖／少冰）」。
export function itemDisplayName(name, flavor) {
  if (!flavor) return name || '';
  const base = String(name || '').replace(/\s*[（(][^（）()]*[/／][^（）()]*[）)]\s*/g, ' ').trim();
  return `${base}（${flavor}）`;
}

// 從歷史訂單品項名稱（由 itemDisplayName 產生）還原選項，供「再點一次／修改訂單」重建購物車。
// 解析最後一組括號內以 / 或 ／ 分隔的多個選項（例如「紅茶（大／半糖／少冰）」「薄片土司（奶油／加蛋）」），
// 逐一驗證為 optionGroups choices label 或品名舊口味；回傳以 ／ 連接的字串。
export function flavorFromOrderItemName(itemName, menuItem) {
  if (!menuItem) return '';

  const allowed = new Set();
  for (const group of menuItem.optionGroups || []) {
    for (const choice of group?.choices || []) {
      const label = String(choice?.label ?? '').trim();
      if (label) allowed.add(label);
    }
  }
  for (const option of parseFlavorOptions(menuItem)) allowed.add(option);
  if (allowed.size === 0) return '';

  const rawName = String(menuItem.name || '');
  const rawBracketContents = new Set(
    [...rawName.matchAll(/[（(]([^（）()]*)[）)]/g)].map((match) => match[1].trim()),
  );

  const name = String(itemName || '');
  const matches = [...name.matchAll(/[（(]([^（）()]*)[）)]/g)];
  for (let i = matches.length - 1; i >= 0; i--) {
    const content = matches[i][1].trim();
    // 品名本身的舊口味清單（未選擇口味）不可誤判為已選選項
    if (rawBracketContents.has(content)) continue;
    const tokens = parseFlavorString(content);
    if (tokens.length > 0 && tokens.every((token) => allowed.has(token))) {
      return tokens.join('／');
    }
  }
  return '';
}

// 相容舊行為：從品項名稱括號內容解析口味（支援 / 和 正斜線）
export function parseFlavorOptionsOld(itemOrName) {
  return parseFlavorOptions(itemOrName);
}
