import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMenuItems, DEFAULT_OPTION_GROUPS, isComboAvailable } from '../src/data/menuData.js';
import {
  itemPriceWithOptions,
  flavorFromOrderItemName,
  itemDisplayName,
} from '../src/data/menuOptions.js';
import { editFields, prepareMenu } from '../src/pages/owner/menuEditor.js';
import { buildRestoreCart } from '../src/data/orderHistory.js';

const RAW_DRINKS = [
  { id: 701, category: 'drinks', name: '紅茶 (大)', price: 20, description: '古早味', available: true, tags: ['招牌'] },
  { id: 702, category: 'drinks', name: '紅茶 (中)', price: 15, description: '古早味', available: true, tags: ['招牌'] },
];

const RAW_TOAST = {
  id: 201,
  category: 'toast',
  name: '薄片土司 (奶油/草莓/花生/椰香/巧克力/香蒜)',
  price: 20,
  available: true,
};

test('normalizeMenuItems 合併大/中飲料並產生容量、甜度、冰塊群組', () => {
  const snapshot = JSON.stringify(RAW_DRINKS);
  const menu = normalizeMenuItems(RAW_DRINKS);
  assert.equal(menu.length, 1);
  const tea = menu[0];
  assert.equal(tea.name, '紅茶');
  assert.equal(tea.price, 15);
  assert.equal(tea.id, 702);
  assert.equal(tea.available, true);
  assert.deepEqual(tea.tags, ['招牌']);

  const byName = Object.fromEntries(tea.optionGroups.map((group) => [group.name, group]));
  assert.deepEqual(byName['容量'].choices.map((c) => [c.label, c.priceDelta]), [['中', 0], ['大', 5]]);
  assert.equal(byName['容量'].type, 'single');
  assert.equal(byName['容量'].required, true);
  assert.deepEqual(byName['甜度'].choices.map((c) => c.label), ['正常', '半糖', '微糖', '無糖']);
  assert.deepEqual(byName['冰塊'].choices.map((c) => c.label), ['正常冰', '少冰', '去冰', '溫', '熱']);
  assert.equal(byName['甜度'].required, true);
  assert.equal(byName['冰塊'].required, true);
  assert.equal(JSON.stringify(RAW_DRINKS), snapshot, '輸入 items 不可被 mutate');
});

test('normalizeMenuItems 支援全形與半形括號尺寸，且任一杯不可用即不可用', () => {
  const mixed = normalizeMenuItems([
    { id: 1, category: 'drinks', name: '綠茶(大)', price: 20, available: true },
    { id: 2, category: 'drinks', name: '綠茶（中）', price: 15, available: true },
    { id: 3, category: 'drinks', name: '奶茶（大）', price: 25, available: false },
    { id: 4, category: 'drinks', name: '奶茶（中）', price: 20, available: true },
  ]);
  assert.equal(mixed.length, 2);
  const green = mixed.find((item) => item.name === '綠茶');
  assert.equal(green.price, 15);
  assert.deepEqual(
    green.optionGroups.find((g) => g.name === '容量').choices.map((c) => [c.label, c.priceDelta]),
    [['中', 0], ['大', 5]],
  );
  const milkTea = mixed.find((item) => item.name === '奶茶');
  assert.equal(milkTea.available, false);
});

test('normalizeMenuItems 保留既有 optionGroups（不覆蓋老闆設定）', () => {
  const savedGroups = [{
    id: 'g1', name: '容量', type: 'single', required: true,
    choices: [{ id: 'c1', label: '大', priceDelta: 3 }],
  }];
  const menu = normalizeMenuItems([
    { id: 10, category: 'drinks', name: '紅茶', price: 20, optionGroups: savedGroups },
  ]);
  assert.deepEqual(menu[0].optionGroups, savedGroups);
  assert.notEqual(menu[0].optionGroups, savedGroups);
  assert.notEqual(menu[0].optionGroups[0].choices, savedGroups[0].choices);
});

test('normalizeMenuItems 單一尺寸或無尺寸飲料不產生容量群組、不產生 NaN', () => {
  const noSize = normalizeMenuItems([
    { id: 720, category: 'drinks', name: '牛奶 (保久乳)', price: 25 },
  ])[0];
  assert.equal(noSize.name, '牛奶 (保久乳)');
  assert.equal(noSize.price, 25);
  assert.deepEqual(noSize.optionGroups.map((g) => g.name), ['甜度', '冰塊']);

  const onlyLarge = normalizeMenuItems([
    { id: 5, category: 'drinks', name: '豆漿 (大)', price: 25 },
  ])[0];
  assert.equal(onlyLarge.name, '豆漿');
  assert.equal(onlyLarge.price, 25);
  assert.deepEqual(onlyLarge.optionGroups.map((g) => g.name), ['甜度', '冰塊']);

  for (const item of [noSize, onlyLarge]) {
    for (const group of item.optionGroups) {
      for (const choice of group.choices) {
        assert.equal(Number.isSafeInteger(choice.priceDelta), true);
        assert.ok(choice.priceDelta >= 0);
        assert.ok(choice.id);
      }
    }
  }
});

test('normalizeMenuItems 食物預設只有加料（不要改由備註填寫）、已有陣列保留、套餐不套', () => {
  const food = normalizeMenuItems([{ id: 101, category: 'omelet', name: '原味蛋餅', price: 25 }])[0];
  assert.deepEqual(food.optionGroups.map((g) => [g.name, g.type, g.required]), [
    ['加料', 'multi', false],
  ]);
  assert.deepEqual(food.optionGroups[0].choices.map((c) => [c.label, c.priceDelta]), [
    ['加蛋', 10], ['加起司', 10], ['加火腿', 10],
  ]);
  assert.equal(food.optionGroups.some((g) => g.name === '不要'), false);

  const emptyGroups = normalizeMenuItems([
    { id: 102, category: 'omelet', name: '起司蛋餅', price: 35, optionGroups: [] },
  ])[0];
  assert.deepEqual(emptyGroups.optionGroups, []);

  const customGroups = [{
    id: 'g', name: '辣度', type: 'single', required: true,
    choices: [{ id: 'c', label: '小辣', priceDelta: 0 }],
  }];
  const custom = normalizeMenuItems([
    { id: 103, category: 'omelet', name: '辣蛋餅', price: 35, optionGroups: customGroups },
  ])[0];
  assert.deepEqual(custom.optionGroups, customGroups);

  const combo = normalizeMenuItems([
    { id: 9001, category: 'combo', name: '套餐', price: 50, includes: ['原味蛋餅'] },
  ])[0];
  assert.equal(combo.optionGroups, undefined);

  assert.ok(DEFAULT_OPTION_GROUPS.DRINK_SWEETNESS.choices.some((c) => c.label === '正常'));
  assert.ok(!DEFAULT_OPTION_GROUPS.DRINK_SWEETNESS.choices.some((c) => c.label === '正常冰'));
});

test('套餐 includes 舊飲料尺寸名稱仍能對應合併後的飲料品項', () => {
  const menu = normalizeMenuItems([
    ...RAW_DRINKS,
    { id: 9001, category: 'combo', name: '紅茶套餐', price: 30, includes: ['紅茶 (中)'] },
  ]);
  const combo = menu.find((item) => item.category === 'combo');
  assert.equal(isComboAvailable(combo, menu), true);
  const soldOutMenu = menu.map((item) => (item.name === '紅茶' ? { ...item, isAvailable: false } : item));
  assert.equal(isComboAvailable(soldOutMenu.find((item) => item.category === 'combo'), soldOutMenu), false);
});

test('itemPriceWithOptions 精確比對 label 並加總多選與飲料容量價差', () => {
  const tea = normalizeMenuItems(RAW_DRINKS)[0];
  assert.equal(itemPriceWithOptions(tea, '大／半糖／少冰'), 20);
  assert.equal(itemPriceWithOptions(tea, '中／正常／正常冰'), 15);
  assert.equal(itemPriceWithOptions(tea, ''), 15);

  const food = normalizeMenuItems([{ id: 101, category: 'omelet', name: '原味蛋餅', price: 25 }])[0];
  assert.equal(itemPriceWithOptions(food, '加蛋'), 35);
  assert.equal(itemPriceWithOptions(food, '加蛋／加起司'), 45);
  assert.equal(itemPriceWithOptions(food, '加蛋／加蛋'), 35, '重複 label 只加一次');
  assert.equal(itemPriceWithOptions(food, '不要蔥'), 25, '不在 options 的備註字詞不加價');
  assert.equal(itemPriceWithOptions(food, '蛋'), 25, '不可用 includes 模糊比對');

  const toast = normalizeMenuItems([RAW_TOAST])[0];
  assert.equal(itemPriceWithOptions(toast, '奶油'), 20, '舊口味不加價');
  assert.equal(itemPriceWithOptions(toast, '奶油／加蛋'), 30);
});

test('flavorFromOrderItemName 解析訂單名稱多選項與舊單口味', () => {
  const tea = normalizeMenuItems(RAW_DRINKS)[0];
  const toast = normalizeMenuItems([RAW_TOAST])[0];

  assert.equal(itemDisplayName(tea.name, '大／半糖／少冰'), '紅茶（大／半糖／少冰）');
  assert.equal(flavorFromOrderItemName('紅茶（大／半糖／少冰）', tea), '大／半糖／少冰');
  assert.equal(flavorFromOrderItemName(itemDisplayName(tea.name, '大／半糖／少冰'), tea), '大／半糖／少冰');
  assert.equal(flavorFromOrderItemName('薄片土司（奶油／加蛋）', toast), '奶油／加蛋');
  assert.equal(flavorFromOrderItemName(itemDisplayName(toast.name, '奶油／加蛋'), toast), '奶油／加蛋');
  assert.equal(flavorFromOrderItemName('薄片土司（草莓）', toast), '草莓');
  assert.equal(flavorFromOrderItemName(RAW_TOAST.name, toast), '', '未選口味的原始品名不可誤判');
  assert.equal(flavorFromOrderItemName('原味蛋餅', tea), '');
  assert.equal(flavorFromOrderItemName('紅茶（大／不存在的選項）', tea), '');
});

test('prepareMenu 驗證 optionGroups 並保留合法設定、choice id 不共用 group.id', () => {
  const base = { ...editFields(), category: 'omelet', name: '測試餐點', price: '30' };
  const validGroups = [{
    id: 'g1', name: ' 加料 ', type: 'multi', required: false,
    choices: [
      { id: 'c1', label: ' 加蛋 ', priceDelta: '10' },
      { id: 'c2', label: '加起司', priceDelta: '' },
    ],
  }];
  const menu = prepareMenu([], { ...base, optionGroups: validGroups }, 500);
  const saved = menu[0].optionGroups;
  assert.equal(saved[0].name, '加料');
  assert.equal(saved[0].type, 'multi');
  assert.equal(saved[0].required, false);
  assert.deepEqual(saved[0].choices.map((c) => [c.id, c.label, c.priceDelta]), [
    ['c1', '加蛋', 10],
    ['c2', '加起司', 0],
  ]);

  const generated = prepareMenu([], {
    ...base,
    optionGroups: [{
      name: '群組', type: 'single', required: true,
      choices: [{ label: 'A', priceDelta: 0 }, { label: 'B', priceDelta: 0 }],
    }],
  }, 501);
  const generatedChoices = generated[0].optionGroups[0].choices;
  assert.notEqual(generatedChoices[0].id, generated[0].optionGroups[0].id);
  assert.notEqual(generatedChoices[0].id, generatedChoices[1].id);

  const drinkSaved = prepareMenu([], { ...base, category: 'drinks', optionGroups: [] }, 502);
  assert.deepEqual(drinkSaved[0].optionGroups, [], '空 optionGroups 不自動補飲料預設');

  const sourceGroups = [{
    id: 'g', name: 'G', type: 'single', required: true,
    choices: [{ id: 'c', label: 'A', priceDelta: 0 }],
  }];
  const fields = editFields({ id: 1, name: 'x', price: 10, optionGroups: sourceGroups });
  assert.deepEqual(fields.optionGroups, sourceGroups);
  assert.notEqual(fields.optionGroups, sourceGroups);
  assert.notEqual(fields.optionGroups[0], sourceGroups[0]);
  assert.notEqual(fields.optionGroups[0].choices, sourceGroups[0].choices);
});

test('prepareMenu 拒絕不合法的 optionGroups', () => {
  const base = { ...editFields(), category: 'omelet', name: '測試餐點', price: '30' };
  const invalidCases = [
    [{ name: ' ', type: 'single', required: true, choices: [{ label: 'A', priceDelta: 0 }] }],
    [{ name: 'G', type: 'single', required: true, choices: [] }],
    [{ name: 'G', type: 'single', required: true, choices: [{ label: '', priceDelta: 0 }] }],
    [{ name: 'G', type: 'single', required: true, choices: [{ label: 'A', priceDelta: 0 }, { label: 'A', priceDelta: 5 }] }],
    [{ name: 'G', type: 'single', required: true, choices: [{ label: 'A', priceDelta: -1 }] }],
    [{ name: 'G', type: 'single', required: true, choices: [{ label: 'A', priceDelta: 1.5 }] }],
    [{ name: 'G', type: 'single', required: true, choices: [{ label: 'A', priceDelta: 'abc' }] }],
    [{ name: 'G', type: 'double', required: true, choices: [{ label: 'A', priceDelta: 0 }] }],
    [{ name: 'G', type: 'single', required: 'yes', choices: [{ label: 'A', priceDelta: 0 }] }],
  ];
  for (const optionGroups of invalidCases) {
    assert.throws(() => prepareMenu([], { ...base, optionGroups }, 600));
  }
});

test('buildRestoreCart 依訂單名稱還原選項 cart key', () => {
  const menu = [
    ...normalizeMenuItems(RAW_DRINKS),
    ...normalizeMenuItems([RAW_TOAST]),
  ];
  const order = {
    items: [
      { id: 702, name: '紅茶（大／半糖／少冰）', qty: 2 },
      { id: 201, name: '薄片土司（奶油／加蛋）', qty: 1 },
    ],
  };
  const restored = buildRestoreCart(order, menu);
  assert.deepEqual(restored.cart, {
    '702::大／半糖／少冰': 2,
    '201::奶油／加蛋': 1,
  });
  assert.deepEqual(restored.skipped, []);
});
