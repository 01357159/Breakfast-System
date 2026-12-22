// src/data/menuData.js

// 固定選項群組 id，讓預設菜單與線上 migration（20261222_menu_categories_options.sql）一致。
function createFoodOptionGroups(itemId, primaryGroup) {
  return [primaryGroup, {
    id: `opt-group-${itemId}-additions`,
    name: '加料',
    type: 'multi',
    required: false,
    choices: [
      { id: `food-add-egg-${itemId}`, label: '加蛋', priceDelta: 10 },
      { id: `food-add-cheese-${itemId}`, label: '加起司', priceDelta: 10 },
      { id: `food-add-ham-${itemId}`, label: '加火腿', priceDelta: 10 },
    ],
  }];
}

export const DEFAULT_MENU = [
  // ================= 1. 酥脆蛋餅 ================
  { id: 101, category: 'omelet', name: '原味蛋餅', price: 25, description: '經典酥脆蛋餅皮', image: '', available: true, tags: ['招牌'] },
  { id: 102, category: 'omelet', name: '起司蛋餅', price: 35, description: '香濃起司內餡', image: '', available: true },
  { id: 103, category: 'omelet', name: '火腿蛋餅', price: 35, description: '經典火腿片', image: '', available: true },
  { id: 104, category: 'omelet', name: '培根蛋餅', price: 35, description: '香煎培根', image: '', available: true },
  { id: 105, category: 'omelet', name: '玉米蛋餅', price: 40, description: '鮮甜玉米粒', image: '', available: true },
  { id: 106, category: 'omelet', name: '薯餅蛋餅', price: 45, description: '酥餅薯餅包入蛋餅中', image: '', available: true },
  { id: 107, category: 'omelet', name: '蔬菜蛋餅', price: 40, description: '清爽新鮮蔬菜', image: '', available: true, tags: ['素食'] },
  { id: 108, category: 'omelet', name: '鮪魚蛋餅', price: 45, description: '鮮美鮪魚沙拉', image: '', available: true },
  { id: 109, category: 'omelet', name: '豬排蛋餅', price: 50, description: '厚實入味豬排', image: '', available: true },
  { id: 110, category: 'omelet', name: '乳酪蛋餅', price: 45, description: '濃郁乳酪香氣', image: '', available: true },
  { id: 111, category: 'omelet', name: '燻雞蛋餅', price: 50, description: '煙燻雞肉風味', image: '', available: true },

  // ================= 2. 烤土司 =================
  { id: 201, category: 'toast', name: '薄片土司 (奶油/草莓/花生/椰香/巧克力/香蒜)', price: 20, description: '烤至金黃酥脆的美味薄片', image: '', available: true, optionGroups: [] },
  { id: 202, category: 'toast', name: '厚片土司 (奶油/草莓/花生/椰香/巧克力/香蒜)', price: 25, description: '厚實鬆軟口感', image: '', available: true, optionGroups: [] },
  { id: 203, category: 'toast', name: '丹麥土司 (奶油/草莓/花生/椰香/巧克力/香蒜)', price: 30, description: '層次豐富的丹麥酥皮', image: '', available: true, optionGroups: [] },
  { id: 204, category: 'toast', name: '起司磚', price: 35, description: '濃郁起司烤土司', image: '', available: true },

  // ================= 3. 漢堡 / 吐司 =================
  { id: 301, category: 'burger', name: '火腿漢堡', price: 30, description: '經典早餐好滋味', image: '', available: true },
  { id: 302, category: 'burger', name: '培根漢堡', price: 30, description: '香煎培根', image: '', available: true },
  { id: 303, category: 'burger', name: '肉鬆漢堡', price: 30, description: '古早味香酥肉鬆', image: '', available: true },
  { id: 304, category: 'burger', name: '起司漢堡', price: 30, description: '香濃起司片', image: '', available: true },
  { id: 305, category: 'toast', name: '法式(甜)土司', price: 35, description: '法式吐司搭配自選抹醬', image: '', available: true,
    optionGroups: [{
      id: 'opt-group-305-spread', name: '抹醬', type: 'single', required: true,
      choices: [
        { id: 'choice-305-butter', label: '奶油', priceDelta: 0 },
        { id: 'choice-305-strawberry', label: '草莓', priceDelta: 0 },
        { id: 'choice-305-peanut', label: '花生', priceDelta: 0 },
        { id: 'choice-305-coconut', label: '椰香', priceDelta: 0 },
        { id: 'choice-305-chocolate', label: '巧克力', priceDelta: 0 },
      ],
    }] },
  { id: 306, category: 'toast', name: '法式(鹹)土司', price: 40, description: '法式吐司搭配火腿或培根', image: '', available: true,
    optionGroups: createFoodOptionGroups(306, {
      id: 'opt-group-306-flavor', name: '口味', type: 'single', required: true,
      choices: [
        { id: 'choice-306-ham', label: '火腿', priceDelta: 0 },
        { id: 'choice-306-bacon', label: '培根', priceDelta: 0 },
      ],
    }) },
  { id: 307, category: 'burger', name: '豬肉漢堡', price: 35, description: '經典多汁豬肉排', image: '', available: true },
  { id: 308, category: 'burger', name: '大亨堡 (不含蛋)', price: 40, description: '美式熱狗大亨堡', image: '', available: true },
  { id: 309, category: 'burger', name: '照燒漢堡', price: 35, description: '特製日式照燒醬汁', image: '', available: true },
  { id: 310, category: 'burger', name: '玉米蛋漢堡', price: 40, description: '鮮甜玉米煎蛋', image: '', available: true },
  { id: 311, category: 'burger', name: '里肌漢堡', price: 45, description: '鮮嫩里肌肉排', image: '', available: true },
  { id: 312, category: 'burger', name: '雞香漢堡', price: 40, description: '香嫩雞肉排', image: '', available: true },
  { id: 313, category: 'burger', name: '檸檬雞柳漢堡', price: 40, description: '清爽檸檬風味雞柳', image: '', available: true },
  { id: 314, category: 'burger', name: '薯餅漢堡', price: 45, description: '外酥內軟薯餅夾堡', image: '', available: true },
  { id: 315, category: 'burger', name: '牛肉漢堡', price: 40, description: '經典多汁牛肉排', image: '', available: true },
  { id: 316, category: 'burger', name: '鮪魚漢堡', price: 40, description: '鮮美鮪魚', image: '', available: true },
  { id: 317, category: 'burger', name: '蝦香漢堡', price: 40, description: '海味十足蝦排', image: '', available: true },
  { id: 318, category: 'burger', name: '燻雞蛋漢堡', price: 50, description: '煙燻雞肉與雞蛋', image: '', available: true },
  { id: 319, category: 'burger', name: '起司豬排漢堡', price: 50, description: '香濃起司豬排', image: '', available: true },
  { id: 320, category: 'burger', name: '酥炸鱈魚漢堡', price: 55, description: '金黃酥脆鱈魚排', image: '', available: true },
  { id: 321, category: 'toast', name: '總匯(豬肉)蛋', price: 65, description: '澎湃多層次總匯', image: '', available: true },
  { id: 322, category: 'burger', name: '卡啦雞腿漢堡', price: 60, description: '外皮酥脆，肉質鮮嫩', image: '', available: true },
  { id: 323, category: 'toast', name: '總匯(里肌)蛋', price: 70, description: '里肌肉澎湃總匯', image: '', available: true },
  { id: 324, category: 'burger', name: '辣雞腿漢堡', price: 65, description: '香辣夠勁雞腿排', image: '', available: true, tags: ['人氣', '微辣'] },
  { id: 325, category: 'burger', name: '香烤雞腿漢堡', price: 65, description: '鮮嫩多汁香烤雞腿', image: '', available: true },
  { id: 326, category: 'burger', name: '西西里雞腿漢堡', price: 65, description: '義式西西里風味雞腿', image: '', available: true },
  { id: 327, category: 'burger', name: '厚牛起司漢堡', price: 65, description: '多汁厚牛與香濃起司', image: '', available: true },

  // ================= 4. 乳酪餅 =================
  { id: 401, category: 'cheese_pie', name: '果醬乳酪餅 (奶油/草莓/花生/椰香/巧克力)', price: 25, description: '香酥乳酪餅皮搭配抹醬', image: '', available: true, optionGroups: [] },
  { id: 402, category: 'cheese_pie', name: '火腿乳酪餅', price: 35, description: '火腿與乳酪餅', image: '', available: true },
  { id: 403, category: 'cheese_pie', name: '培根乳酪餅', price: 35, description: '培根與乳酪餅', image: '', available: true },
  { id: 404, category: 'cheese_pie', name: '起司乳酪餅', price: 35, description: '雙倍起司濃郁', image: '', available: true },
  { id: 405, category: 'cheese_pie', name: '熱狗乳酪餅', price: 45, description: '經典熱狗', image: '', available: true },
  { id: 406, category: 'cheese_pie', name: '鮪魚乳酪餅', price: 45, description: '鮪魚內餡', image: '', available: true },
  { id: 407, category: 'cheese_pie', name: '豬排乳酪餅', price: 50, description: '厚實豬排乳酪餅', image: '', available: true },
  { id: 408, category: 'cheese_pie', name: '燻雞蛋乳酪餅', price: 50, description: '燻雞與雞蛋', image: '', available: true },
  { id: 409, category: 'cheese_pie', name: '雞排乳酪餅', price: 50, description: '金黃雞排', image: '', available: true },

  // ================= 5. 招牌 / 美寶堡 / 丹麥吐司 =================
  { id: 501, category: 'signature', name: '鐵板麵', price: 40, description: '現點現炒鐵板麵', image: '', available: true,
    optionGroups: createFoodOptionGroups(501, {
      id: 'opt-group-501-flavor', name: '口味', type: 'single', required: true,
      choices: [
        { id: 'choice-501-blackpepper', label: '黑胡椒', priceDelta: 0 },
        { id: 'choice-501-mushroom', label: '蘑菇', priceDelta: 0 },
      ],
    }) },
  { id: 502, category: 'signature', name: '歐姆蛋 (火腿)', price: 35, description: '滑嫩歐姆蛋包火腿', image: '', available: true, optionGroups: [] },
  { id: 503, category: 'signature', name: '歐姆蛋 (培根)', price: 40, description: '滑嫩歐姆蛋包培根', image: '', available: true, optionGroups: [] },
  { id: 504, category: 'signature', name: '歐姆蛋 (燻雞)', price: 45, description: '滑嫩歐姆蛋包燻雞', image: '', available: true, optionGroups: [] },
  { id: 505, category: 'signature', name: '乳酪三明治', price: 45, description: '經典乳酪夾心三明治', image: '', available: true },
  { id: 506, category: 'signature', name: '牛肉捲餅', price: 50, description: '扎實牛肉捲餅', image: '', available: true },
  { id: 507, category: 'signature', name: '美寶堡 (原味豬肉)', price: 35, description: '美式特色堡包豬肉', image: '', available: true },
  { id: 508, category: 'signature', name: '美寶堡 (火腿起司)', price: 40, description: '火腿與起司美寶堡', image: '', available: true },
  { id: 509, category: 'signature', name: '美寶堡 (豬排)', price: 45, description: '豬排美寶堡', image: '', available: true },
  { id: 510, category: 'signature', name: '丹麥吐司 (火腿起司)', price: 40, description: '酥脆丹麥包火腿起司', image: '', available: true },
  { id: 511, category: 'signature', name: '丹麥吐司 (培根起司)', price: 40, description: '香脆培根起司丹麥', image: '', available: true },
  { id: 512, category: 'signature', name: '丹麥吐司 (里肌)', price: 45, description: '里肌肉丹麥吐司', image: '', available: true },
  { id: 513, category: 'signature', name: '丹麥吐司 (鮪魚)', price: 45, description: '鮮美鮪魚丹麥', image: '', available: true },
  { id: 514, category: 'signature', name: '炒泡麵 (大碗)', price: 60, description: '人氣必點大碗香濃炒泡麵', image: '', available: true, tags: ['招牌'] },
  { id: 515, category: 'signature', name: '炒泡麵 (小碗)', price: 40, description: '人氣必點小碗香濃炒泡麵', image: '', available: true },

  // ================= 6. 中式小點 / 炸物 =================
  { id: 601, category: 'snacks', name: '荷包蛋 (全熟)', price: 15, description: '新鮮現煎全熟蛋', image: '', available: true },
  { id: 602, category: 'snacks', name: '荷包蛋 (半熟)', price: 15, description: '新鮮現煎爆漿半熟蛋', image: '', available: true },
  { id: 603, category: 'snacks', name: '煎餃 (8個)', price: 30, description: '金黃酥脆煎餃', image: '', available: true },
  { id: 604, category: 'snacks', name: '湯包 (6個)', price: 30, description: '鮮美多汁小湯包', image: '', available: true },
  { id: 605, category: 'snacks', name: '蔥抓餅', price: 35, description: '外酥內Q蔥抓餅', image: '', available: true },
  { id: 606, category: 'snacks', name: '蘿蔔糕', price: 35, description: '經典港式蘿蔔糕', image: '', available: true },
  { id: 607, category: 'snacks', name: '蔥抓餅加蛋', price: 45, description: '蔥抓餅加新鮮雞蛋', image: '', available: true },
  { id: 608, category: 'snacks', name: '鍋貼 (7個)', price: 35, description: '香煎酥脆鍋貼', image: '', available: true },
  { id: 609, category: 'snacks', name: '熱狗 (3條)', price: 20, description: '小朋友最愛小熱狗', image: '', available: true },
  { id: 610, category: 'snacks', name: '薯餅 (1片)', price: 20, description: '酥脆金黃薯餅', image: '', available: true },
  { id: 611, category: 'snacks', name: '微笑薯餅', price: 30, description: '可愛造型微笑薯餅', image: '', available: true },
  { id: 612, category: 'snacks', name: '大阪雞排', price: 35, description: '日式大阪風味雞排', image: '', available: true },
  { id: 613, category: 'snacks', name: '大阪豬排', price: 35, description: '日式大阪風味豬排', image: '', available: true },
  { id: 614, category: 'snacks', name: '日式蝦排', price: 30, description: '酥脆日式蝦排', image: '', available: true },
  { id: 615, category: 'snacks', name: '黃金脆薯', price: 35, description: '美式金黃脆薯條', image: '', available: true },
  { id: 616, category: 'snacks', name: '麥克雞塊', price: 35, description: '香酥多汁雞塊', image: '', available: true },
  { id: 617, category: 'snacks', name: '檸檬雞柳', price: 35, description: '清爽檸檬風味雞柳條', image: '', available: true },
  { id: 618, category: 'snacks', name: '卡啦單點', price: 35, description: '單點卡啦雞腿排', image: '', available: true },

  // ================= 7. 飲料 =================
  { id: 701, category: 'drinks', name: '紅茶 (大)', price: 20, description: '古早味香甜紅茶', image: '', available: true },
  { id: 702, category: 'drinks', name: '紅茶 (中)', price: 15, description: '古早味香甜紅茶', image: '', available: true },
  { id: 703, category: 'drinks', name: '奶茶 (大)', price: 25, description: '香醇滑順奶茶', image: '', available: true },
  { id: 704, category: 'drinks', name: '奶茶 (中)', price: 20, description: '香醇滑順奶茶', image: '', available: true },
  { id: 705, category: 'drinks', name: '綠茶 (大)', price: 20, description: '清香回甘綠茶', image: '', available: true },
  { id: 706, category: 'drinks', name: '綠茶 (中)', price: 15, description: '清香回甘綠茶', image: '', available: true },
  { id: 707, category: 'drinks', name: '咖啡 (大)', price: 20, description: '香濃經典咖啡', image: '', available: true },
  { id: 708, category: 'drinks', name: '咖啡 (中)', price: 15, description: '香濃經典咖啡', image: '', available: true },
  { id: 709, category: 'drinks', name: '柳橙汁 (大)', price: 20, description: '酸甜柳橙風味', image: '', available: true },
  { id: 710, category: 'drinks', name: '柳橙汁 (中)', price: 15, description: '酸甜柳橙風味', image: '', available: true },
  { id: 711, category: 'drinks', name: '水蜜桃汁 (大)', price: 20, description: '香甜水蜜桃風味', image: '', available: true },
  { id: 712, category: 'drinks', name: '水蜜桃汁 (中)', price: 15, description: '香甜水蜜桃風味', image: '', available: true },
  { id: 713, category: 'drinks', name: '百香果汁 (大)', price: 20, description: '酸甜百香果風味', image: '', available: true },
  { id: 714, category: 'drinks', name: '百香果汁 (中)', price: 15, description: '酸甜百香果風味', image: '', available: true },
  { id: 715, category: 'drinks', name: '豆漿 (大)', price: 25, description: '香濃黃豆漿', image: '', available: true },
  { id: 716, category: 'drinks', name: '豆漿 (中)', price: 20, description: '香濃黃豆漿', image: '', available: true },
  { id: 717, category: 'drinks', name: '豆漿 無糖 (大)', price: 25, description: '健康無糖黃豆漿', image: '', available: true },
  { id: 718, category: 'drinks', name: '豆漿 無糖 (中)', price: 20, description: '健康無糖黃豆漿', image: '', available: true },
  { id: 719, category: 'drinks', name: '紅茶豆漿 (大)', price: 25, description: '經典紅茶調和豆漿', image: '', available: true },
  { id: 720, category: 'drinks', name: '牛奶 (保久乳)', price: 25, description: '營養香醇保久乳', image: '', available: true },
  { id: 721, category: 'drinks', name: '巧克力牛奶 (保久乳)', price: 25, description: '香濃巧克力風味保久乳', image: '', available: true },
  { id: 722, category: 'drinks', name: '紅茶拿鐵 (大)', price: 40, description: '濃郁鮮奶加紅茶', image: '', available: true },
  { id: 723, category: 'drinks', name: '紅茶拿鐵 (中)', price: 30, description: '濃郁鮮奶加紅茶', image: '', available: true }
];

// 項目九：超值套餐（前後台共用，已儲存的預設套餐優先）
export const COMBO_CATEGORY = { id: 'combo', name: '超值套餐' };

export const MENU_COMBOS = [
  {
    id: 9001, category: 'combo', name: '元氣蛋餅套餐', price: 35, originalPrice: 40,
    description: '原味蛋餅 ＋ 紅茶（中）', includes: ['原味蛋餅', '紅茶 (中)'],
    tags: ['超值'], image: '', available: true, isAvailable: true,
  },
  {
    id: 9002, category: 'combo', name: '飽足漢堡套餐', price: 60, originalPrice: 70,
    description: '培根漢堡 ＋ 薯餅 ＋ 奶茶（中）', includes: ['培根漢堡', '薯餅 (1片)', '奶茶 (中)'],
    tags: ['超值'], image: '', available: true, isAvailable: true,
  },
  {
    id: 9003, category: 'combo', name: '豐盛豬排套餐', price: 60, originalPrice: 70,
    description: '豬排蛋餅 ＋ 奶茶（中）', includes: ['豬排蛋餅', '奶茶 (中)'],
    tags: ['超值', '人氣'], image: '', available: true, isAvailable: true,
  },
];

// 項目六：isAvailable 省略時視為可供應；available === false 表示已下架。
export function isItemAvailable(item) {
  return Boolean(item) && item.available !== false && item.isAvailable !== false;
}

export function isItemSoldOut(item) {
  return Boolean(item) && item.isAvailable === false;
}

// 套餐內含品項只要有一項售完或下架，整份套餐就視為售完不可點。
// 飲料合併尺寸後品名為 base name（例如「紅茶」），舊套餐 includes 可能是「紅茶 (中)」，以 base name 對應。
export function isComboAvailable(combo, menuItems) {
  if (!isItemAvailable(combo)) return false;
  const includes = Array.isArray(combo?.includes) ? combo.includes : [];
  if (includes.length === 0) return true;
  const base = (Array.isArray(menuItems) ? menuItems : [])
    .filter((item) => item && item.category !== 'combo');
  return includes.every((name) => {
    const item = base.find((entry) => entry.name === name)
      || base.find((entry) => drinkBaseName(entry.name) === drinkBaseName(name));
    return !item || isItemAvailable(item);
  });
}

// 合併套餐與店家菜單：若套餐 id 與店家品項衝突，替套餐配置另一個未使用的 id，兩者都保留。
export function mergeCombos(items) {
  const base = Array.isArray(items) ? items : [];
  const used = new Set(base.map((item) => item.id));
  const saved = new Set(base.filter(item => item.category === 'combo')
    .map(item => item.presetId ?? item.id));
  const combos = MENU_COMBOS.filter(item => !saved.has(item.id)).map((combo) => {
    if (!used.has(combo.id)) { used.add(combo.id); return combo; }
    let id = combo.id + 1000;
    while (used.has(id)) id += 1000;
    used.add(id);
    return { ...combo, id, presetId: combo.id };
  });
  return [...combos, ...base];
}

export const MENU_CATEGORIES = [
  { id: 'omelet', name: '酥脆蛋餅' },
  { id: 'toast', name: '烤土司' },
  { id: 'burger', name: '漢堡 / 吐司' },
  { id: 'cheese_pie', name: '乳酪餅' },
  { id: 'signature', name: '招牌 / 炒泡麵' },
  { id: 'snacks', name: '小點 / 炸物' },
  { id: 'drinks', name: '精選飲料' },
];

// 依分類提供預設圖示與漸層底色，取代外部 placeholder 圖片。
const CATEGORY_IMAGE_FALLBACKS = {
  omelet: { emoji: '🍳', gradient: 'linear-gradient(135deg, #fff7ed, #fed7aa)' },
  toast: { emoji: '🍞', gradient: 'linear-gradient(135deg, #fefce8, #fde68a)' },
  burger: { emoji: '🍔', gradient: 'linear-gradient(135deg, #fff7ed, #fdba74)' },
  cheese_pie: { emoji: '🥞', gradient: 'linear-gradient(135deg, #fef3c7, #fcd34d)' },
  signature: { emoji: '🍝', gradient: 'linear-gradient(135deg, #fef2f2, #fecaca)' },
  snacks: { emoji: '🍟', gradient: 'linear-gradient(135deg, #fff7ed, #fed7aa)' },
  drinks: { emoji: '🥤', gradient: 'linear-gradient(135deg, #eff6ff, #bfdbfe)' },
  combo: { emoji: '🍱', gradient: 'linear-gradient(135deg, #fff7ed, #fdba74)' },
};

export function getMenuImageFallback(category) {
  return CATEGORY_IMAGE_FALLBACKS[category] || { emoji: '🍽️', gradient: 'linear-gradient(135deg, #f1f5f9, #e2e8f0)' };
}

export function isPlaceholderImage(image) {
  return !image || /via\.placeholder\.com/i.test(String(image));
}

export function getMenu() {
  const saved = localStorage.getItem('breakfast_menu');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {
      console.error("解析本地菜單失敗", e);
    }
  }
  return DEFAULT_MENU;
}

export function saveMenu(newMenu) {
  localStorage.setItem('breakfast_menu', JSON.stringify(newMenu));
}

// ===================== 預設選項群組常數（供 normalizeMenuItems / 後台 / 測試使用）=====================
// 這些是「尚未由老闆自訂 optionGroups」時套用的預設範本；正規化時會複製並產生各品項專屬 id。
export const DEFAULT_OPTION_GROUPS = {
  DRINK_CAPACITY: {
    name: '容量',
    type: 'single',
    required: true,
    choices: [
      { id: 'drink-capacity-mid', label: '中', priceDelta: 0 },
      { id: 'drink-capacity-large', label: '大', priceDelta: 0 }, // 實際價差由 normalizeMenuItems 依大/中杯原價計算
    ],
  },
  DRINK_SWEETNESS: {
    name: '甜度',
    type: 'single',
    required: true,
    choices: [
      { id: 'drink-sweet-normal', label: '正常', priceDelta: 0 },
      { id: 'drink-sweet-half', label: '半糖', priceDelta: 0 },
      { id: 'drink-sweet-light', label: '微糖', priceDelta: 0 },
      { id: 'drink-sweet-none', label: '無糖', priceDelta: 0 },
    ],
  },
  DRINK_ICE: {
    name: '冰塊',
    type: 'single',
    required: true,
    choices: [
      { id: 'drink-ice-normal', label: '正常冰', priceDelta: 0 },
      { id: 'drink-ice-less', label: '少冰', priceDelta: 0 },
      { id: 'drink-ice-none', label: '去冰', priceDelta: 0 },
      { id: 'drink-ice-warm', label: '溫', priceDelta: 0 },
      { id: 'drink-ice-hot', label: '熱', priceDelta: 0 },
    ],
  },
  FOOD_ADDITIONS: {
    name: '加料',
    type: 'multi',
    required: false,
    choices: [
      { id: 'food-add-egg', label: '加蛋', priceDelta: 10 },
      { id: 'food-add-cheese', label: '加起司', priceDelta: 10 },
      { id: 'food-add-ham', label: '加火腿', priceDelta: 10 },
    ],
  },
  // 蛋餅本身已有蛋，預設加料不提供「加蛋」。
  FOOD_ADDITIONS_NO_EGG: {
    name: '加料',
    type: 'multi',
    required: false,
    choices: [
      { id: 'food-add-cheese', label: '加起司', priceDelta: 10 },
      { id: 'food-add-ham', label: '加火腿', priceDelta: 10 },
    ],
  },
};

function cloneOptionGroups(groups) {
  return groups.map((group) => ({
    ...group,
    choices: Array.isArray(group?.choices) ? group.choices.map((choice) => ({ ...choice })) : [],
  }));
}

// 由預設範本產生品項專屬群組（id 加上品項 id，避免不同品項的選項 id 相撞）。
function instantiateGroup(template, itemId, key) {
  return {
    id: `opt-group-${itemId}-${key}`,
    name: template.name,
    type: template.type,
    required: template.required,
    choices: template.choices.map((choice) => ({
      id: `${choice.id}-${itemId}`,
      label: choice.label,
      priceDelta: choice.priceDelta,
    })),
  };
}

export function drinkBaseName(name) {
  return String(name || '').replace(/\s*[（(][大中][）)]\s*/g, ' ').trim();
}

// 飲料分組正規化：
// - 已存在 optionGroups 陣列（老闆存過）→ 原樣保留，不覆蓋。
// - (中)/(大) 合併成單一品項，中杯價為基準、容量「大」選項加價 = 大價 - 中價。
// - 只有單一尺寸或無尺寸（例如牛奶）→ 不產生容量群組，仍補甜度/冰塊。
function normalizeDrinkGroup(drinkItems) {
  const saved = drinkItems.find((item) => Array.isArray(item.optionGroups));
  if (saved) {
    return { ...saved, optionGroups: cloneOptionGroups(saved.optionGroups) };
  }

  const midItem = drinkItems.find((item) => /[（(]中[）)]/.test(String(item.name || '')));
  const largeItem = drinkItems.find((item) => /[（(]大[）)]/.test(String(item.name || '')));
  const referenceItem = midItem || largeItem || drinkItems[0];
  const basePrice = Number(midItem ? midItem.price : referenceItem.price) || 0;

  const optionGroups = [];
  if (midItem && largeItem) {
    const midPrice = Number(midItem.price);
    const largePrice = Number(largeItem.price);
    const largeDelta = Number.isFinite(midPrice) && Number.isFinite(largePrice)
      ? Math.max(0, largePrice - midPrice)
      : 0;
    const capacity = instantiateGroup(DEFAULT_OPTION_GROUPS.DRINK_CAPACITY, referenceItem.id, 'capacity');
    capacity.choices = capacity.choices.map((choice) => (
      choice.label === '大' ? { ...choice, priceDelta: largeDelta } : choice
    ));
    optionGroups.push(capacity);
  }
  optionGroups.push(instantiateGroup(DEFAULT_OPTION_GROUPS.DRINK_SWEETNESS, referenceItem.id, 'sweetness'));
  optionGroups.push(instantiateGroup(DEFAULT_OPTION_GROUPS.DRINK_ICE, referenceItem.id, 'ice'));

  return {
    ...referenceItem,
    name: drinkBaseName(referenceItem.name),
    price: basePrice,
    available: drinkItems.every((item) => item.available !== false),
    optionGroups,
  };
}

// 非飲料：套餐不套食物預設；小點／炸物不加主餐加料（備註框仍可用）；蛋餅預設加料不含「加蛋」；
// 其餘食物只在 optionGroups 為 undefined/null 時套加料。已有陣列（含空陣列）一律保留，尊重老闆設定。
function normalizeFoodItem(item) {
  if (Array.isArray(item.optionGroups)) {
    return { ...item, optionGroups: cloneOptionGroups(item.optionGroups) };
  }
  if (item.category === 'combo') return { ...item };
  if (item.category === 'snacks') return { ...item, optionGroups: [] };
  const template = item.category === 'omelet'
    ? DEFAULT_OPTION_GROUPS.FOOD_ADDITIONS_NO_EGG
    : DEFAULT_OPTION_GROUPS.FOOD_ADDITIONS;
  return {
    ...item,
    optionGroups: [
      instantiateGroup(template, item.id, 'additions'),
    ],
  };
}

/**
 * 對菜單項目進行正規化（不 mutate 輸入，回傳新陣列）：
 * - 飲料：合併 (大)/(中) 為單一品項，套用容量/甜度/冰塊選項群組；已存 optionGroups 者保留。
 * - 食物：未設定 optionGroups 時套用預設加料群組；小點／炸物與套餐不套。
 * - 保留其他欄位（tags/includes/image/available 等）與原順序。
 */
export function normalizeMenuItems(items) {
  if (!Array.isArray(items)) return [];

  const drinkGroups = new Map();
  items.forEach((item) => {
    if (!item || item.category !== 'drinks') return;
    const key = drinkBaseName(item.name);
    if (!drinkGroups.has(key)) drinkGroups.set(key, []);
    drinkGroups.get(key).push(item);
  });

  const result = [];
  const emittedDrinkKeys = new Set();
  items.forEach((item) => {
    if (!item) return;
    if (item.category !== 'drinks') {
      result.push(normalizeFoodItem(item));
      return;
    }
    const key = drinkBaseName(item.name);
    if (emittedDrinkKeys.has(key)) return;
    emittedDrinkKeys.add(key);
    result.push(normalizeDrinkGroup(drinkGroups.get(key) || [item]));
  });
  return result;
}

/**
 * 合併套餐與店家菜單：呼叫 mergeCombos (已存在)
 * 給顧客端／後台載入菜單使用
 *
 * @param {Array} items - 正規化後的菜單項目陣列
 * @returns {Array} 合併套餐後的菜單項目陣列
 */
export function prepareMenuItems(items) {
  return mergeCombos(normalizeMenuItems(items));
}
