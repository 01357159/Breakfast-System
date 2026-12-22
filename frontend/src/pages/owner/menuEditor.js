import { drinkBaseName } from '../../data/menuData.js';

// 後台餐點列表的搜尋與分類篩選；'all' 或空字串代表全部分類、空搜尋代表全部餐點。
export function filterAdminMenuItems(items, { query = '', category = 'all' } = {}) {
  const list = Array.isArray(items) ? items : [];
  const keyword = String(query ?? '').trim().toLowerCase();
  const targetCategory = category && category !== 'all' ? category : '';
  return list.filter((item) => {
    if (!item) return false;
    if (targetCategory && item.category !== targetCategory) return false;
    if (!keyword) return true;
    const haystack = `${item.name ?? ''} ${item.description ?? ''}`.toLowerCase();
    return haystack.includes(keyword);
  });
}

export function editFields(item = {}) {
  return {
    name: item.name ?? '', category: item.category ?? 'omelet',
    price: String(item.price ?? ''), description: item.description ?? '',
    image: item.image ?? '', imagePath: item.imagePath ?? '',
    tags: Array.isArray(item.tags) ? item.tags.join('、') : '',
    isAvailable: item.isAvailable !== false,
    includes: Array.isArray(item.includes) ? item.includes : [],
    originalPrice: String(item.originalPrice ?? ''),
    // 深拷貝，避免編輯表單時直接改到菜單資料
    optionGroups: Array.isArray(item.optionGroups)
      ? item.optionGroups.map((group) => ({
          ...group,
          choices: Array.isArray(group.choices) ? group.choices.map((choice) => ({ ...choice })) : [],
        }))
      : [],
  };
}

function cleanOptionGroups(rawGroups, itemId) {
  if (!Array.isArray(rawGroups)) return [];
  return rawGroups.map((group, gi) => {
    const groupName = String(group?.name ?? '').trim();
    if (!groupName) throw new Error('選項群組必須有名稱');
    if (group.type !== 'single' && group.type !== 'multi') {
      throw new Error(`選項群組 "${groupName}" 的類型必須是單選或複選`);
    }
    if (typeof group.required !== 'boolean') {
      throw new Error(`選項群組 "${groupName}" 的必選設定必須是布林值`);
    }
    if (!Array.isArray(group.choices) || group.choices.length === 0) {
      throw new Error(`選項群組 "${groupName}" 至少需要一個選項`);
    }

    const seenLabels = new Set();
    const choices = group.choices.map((choice, ci) => {
      const label = String(choice?.label ?? '').trim();
      if (!label) {
        throw new Error(`選項群組 "${groupName}" 中的選項第 ${ci + 1} 項不可為空白`);
      }
      if (seenLabels.has(label)) {
        throw new Error(`選項群組 "${groupName}" 中的選項不可重複：${label}`);
      }
      seenLabels.add(label);

      const rawDelta = choice?.priceDelta;
      let priceDelta = 0;
      if (rawDelta !== undefined && rawDelta !== null && !(typeof rawDelta === 'string' && rawDelta.trim() === '')) {
        if (typeof rawDelta !== 'number' && typeof rawDelta !== 'string') {
          throw new Error(`選項群組 "${groupName}" 的「${label}」加價必須是非負整數`);
        }
        priceDelta = Number(rawDelta);
      }
      if (!Number.isSafeInteger(priceDelta) || priceDelta < 0) {
        throw new Error(`選項群組 "${groupName}" 的「${label}」加價必須是非負整數`);
      }

      return { id: choice.id || `choice-${itemId}-${gi}-${ci}`, label, priceDelta };
    });

    return {
      id: group.id || `opt-group-${itemId}-${gi}`,
      name: groupName,
      type: group.type,
      required: group.required,
      choices,
    };
  });
}

export function prepareMenu(items, form, id) {
  const old = items.find(item => item.id === id);
  const name = form.name.trim();
  const price = Number(form.price);
  if (!name || items.some(item => item.id !== id && item.name === name)) {
    throw new Error('請輸入不重複的餐點名稱');
  }
  if (form.price === '' || !Number.isSafeInteger(price) || price < 1) {
    throw new Error('餐點價格必須大於 0');
  }
  // 尊重老闆設定：不自動補飲料預設群組；未設定 optionGroups 的品項由 normalizeMenuItems 套用預設。
  const optionGroups = cleanOptionGroups(form.optionGroups, id);

  const entry = {
    available: true, ...old, ...form, id, name, price,
    description: form.description.trim(),
    tags: [...new Set(form.tags.split(/[,，、]/).map(tag => tag.trim()).filter(Boolean))],
    optionGroups,
  };
  if (entry.category === 'combo') {
    entry.originalPrice = Number(form.originalPrice);
    if (!form.originalPrice || !Number.isSafeInteger(entry.originalPrice) || entry.originalPrice < price) {
      throw new Error('原價不得低於優惠價');
    }
    const parts = items.filter(item => item.category !== 'combo');
    const isKnownPart = (part) => parts.some(item => (
      item.name === part || drinkBaseName(item.name) === drinkBaseName(part)
    ));
    if (!entry.includes.length || entry.includes.some(part => part === name || !isKnownPart(part))) {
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
