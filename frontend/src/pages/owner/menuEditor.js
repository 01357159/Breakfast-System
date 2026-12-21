export function editFields(item = {}) {
  return {
    name: item.name ?? '', category: item.category ?? 'omelet',
    price: String(item.price ?? ''), description: item.description ?? '',
    image: item.image ?? '', imagePath: item.imagePath ?? '',
    tags: Array.isArray(item.tags) ? item.tags.join('、') : '',
    isAvailable: item.isAvailable !== false,
    includes: Array.isArray(item.includes) ? item.includes : [],
    originalPrice: String(item.originalPrice ?? ''),
  };
}

export function prepareMenu(items, form, id) {
  const old = items.find(item => item.id === id);
  const name = form.name.trim();
  const price = Number(form.price);
  if (!name || items.some(item => item.id !== id && item.name === name)) {
    throw new Error('請輸入不重複的餐點名稱');
  }
  if (form.price === '' || !Number.isSafeInteger(price) || price < 0) {
    throw new Error('請輸入有效的餐點價格');
  }
  const entry = {
    available: true, ...old, ...form, id, name, price,
    description: form.description.trim(),
    tags: [...new Set(form.tags.split(/[,，、]/).map(tag => tag.trim()).filter(Boolean))],
  };
  if (entry.category === 'combo') {
    entry.originalPrice = Number(form.originalPrice);
    if (!form.originalPrice || !Number.isSafeInteger(entry.originalPrice) || entry.originalPrice < price) {
      throw new Error('原價不得低於優惠價');
    }
    const names = new Set(items.filter(item => item.category !== 'combo').map(item => item.name));
    if (!entry.includes.length || entry.includes.some(part => !names.has(part) || part === name)) {
      throw new Error('請選擇有效的套餐品項');
    }
  } else {
    delete entry.originalPrice;
    delete entry.includes;
  }
  if (!old) return [...items, entry];
  // Customer availability checks match ingredients by name.
  return items.map(item => {
    if (item.id === id) return entry;
    if (item.category !== 'combo' || !item.includes?.includes(old.name)) return item;
    if (entry.category === 'combo') throw new Error('請先從其他套餐移除此品項');
    return { ...item, includes: item.includes.map(part => part === old.name ? name : part) };
  });
}
