import test from 'node:test';
import assert from 'node:assert/strict';
import { editFields, prepareMenu, filterAdminMenuItems } from '../src/pages/owner/menuEditor.js';
import { mergeCombos, isComboAvailable } from '../src/data/menuData.js';

const tea = { id: 1, category: 'drinks', name: '茶', price: 15 };
const form = { ...editFields(), category: 'combo', name: '早餐', price: '12',
  originalPrice: '15', tags: ' 特價、特價,新品 ', includes: ['茶'] };

test('combo JSON, tags, component rename and sold-out status', () => {
  const menu = JSON.parse(JSON.stringify(prepareMenu([tea], form, 2)));
  assert.deepEqual(menu[1].tags, ['特價', '新品']);
  assert.equal(menu[1].price, 12);
  assert.equal(menu[1].originalPrice, 15);
  assert.equal(isComboAvailable(menu[1], menu), true);
  const next = prepareMenu(menu, { ...editFields(tea), name: '紅茶', isAvailable: false }, 1);
  assert.deepEqual(next[1].includes, ['紅茶']);
  assert.equal(isComboAvailable(next[1], next), false);
  assert.equal(isComboAvailable(menu[1], menu), true);
});
test('reject invalid prices and missing parts', () => {
  for (const patch of [{ originalPrice: '10' }, { includes: [] }, { includes: ['咖啡'] }]) {
    assert.throws(() => prepareMenu([tea], { ...form, ...patch }, 2));
  }
});
test('price must be greater than 0', () => {
  const base = { ...editFields(tea), name: '豆漿', price: '0' };
  assert.throws(() => prepareMenu([tea], base, 2), /餐點價格必須大於 0/);
  const saved = prepareMenu([tea], { ...base, price: '1' }, 2);
  assert.equal(saved.find(item => item.id === 2).price, 1);
});
test('saving edited presets does not duplicate combos even after an ID collision', () => {
  const menu = mergeCombos([{ ...tea, id: 9001 }]);
  const saved = menu.map(item => item === menu[0] ? { ...item, name: '特餐', isAvailable: false } : item);
  assert.deepEqual(mergeCombos(saved), saved);
});

const adminItems = [
  { id: 1, category: 'omelet', name: '原味蛋餅', description: '酥脆餅皮' },
  { id: 2, category: 'toast', name: '火腿吐司', description: '香煎火腿與蛋' },
  { id: 3, category: 'drinks', name: '紅茶', description: '古早味紅茶' },
];

test('filterAdminMenuItems: empty query/category returns all items', () => {
  assert.equal(filterAdminMenuItems(adminItems, {}).length, 3);
  assert.equal(filterAdminMenuItems(adminItems, { query: '', category: 'all' }).length, 3);
  assert.equal(filterAdminMenuItems(adminItems, { query: '   ', category: '' }).length, 3);
  assert.deepEqual(filterAdminMenuItems(null, {}), []);
});

test('filterAdminMenuItems: matches name or description', () => {
  assert.deepEqual(filterAdminMenuItems(adminItems, { query: '紅茶' }).map(i => i.id), [3]);
  assert.deepEqual(filterAdminMenuItems(adminItems, { query: '火腿' }).map(i => i.id), [2]);
  assert.deepEqual(filterAdminMenuItems(adminItems, { query: '酥脆' }).map(i => i.id), [1]);
  assert.deepEqual(filterAdminMenuItems(adminItems, { query: '  蛋餅 ' }).map(i => i.id), [1]);
});

test('filterAdminMenuItems: filters by category and returns empty when nothing matches', () => {
  assert.deepEqual(filterAdminMenuItems(adminItems, { category: 'drinks' }).map(i => i.id), [3]);
  assert.deepEqual(filterAdminMenuItems(adminItems, { category: 'toast', query: '火腿' }).map(i => i.id), [2]);
  assert.deepEqual(filterAdminMenuItems(adminItems, { category: 'toast', query: '紅茶' }), []);
  assert.deepEqual(filterAdminMenuItems(adminItems, { query: '不存在的餐點' }), []);
});
