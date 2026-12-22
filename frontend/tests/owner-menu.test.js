import test from 'node:test';
import assert from 'node:assert/strict';
import { editFields, prepareMenu } from '../src/pages/owner/menuEditor.js';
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
