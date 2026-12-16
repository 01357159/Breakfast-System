import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseFlavorOptions,
  cartItemKey,
  parseCartItemKey,
  itemDisplayName,
  flavorFromOrderItemName,
} from '../src/data/menuOptions.js';
import { buildReorderCart } from '../src/data/orderHistory.js';
import { buildCustomerQuery, homeCustomerQuery } from '../src/data/customerNav.js';

test('parseFlavorOptions extracts slash-separated options from item names', () => {
  assert.deepEqual(
    parseFlavorOptions('薄片土司 (奶油/草莓/花生/椰香/巧克力/香蒜)'),
    ['奶油', '草莓', '花生', '椰香', '巧克力', '香蒜'],
  );
  assert.deepEqual(parseFlavorOptions({ name: '果醬乳酪餅 (奶油／草莓)' }), ['奶油', '草莓']);
  assert.deepEqual(parseFlavorOptions('原味蛋餅'), []);
  assert.deepEqual(parseFlavorOptions('法式(甜)土司'), []);
});

test('cart keys keep different flavors as separate lines', () => {
  const cream = cartItemKey(201, '奶油');
  const strawberry = cartItemKey(201, '草莓');
  assert.equal(cream, '201::奶油');
  assert.notEqual(cream, strawberry);
  assert.equal(cartItemKey(101), '101');
  assert.deepEqual(parseCartItemKey(cream), { id: 201, flavor: '奶油' });
  assert.deepEqual(parseCartItemKey('101'), { id: 101, flavor: '' });
});

test('flavor display name round-trips through order history reorder', () => {
  const item = { id: 201, name: '薄片土司 (奶油/草莓/花生/椰香/巧克力/香蒜)', available: true };
  assert.equal(itemDisplayName(item.name, '奶油'), '薄片土司（奶油）');
  assert.equal(flavorFromOrderItemName('薄片土司（草莓）', item), '草莓');
  assert.equal(flavorFromOrderItemName('原味蛋餅', item), '');

  const order = {
    items: [
      { id: 201, name: '薄片土司（奶油）', qty: 1 },
      { id: 201, name: '薄片土司（草莓）', qty: 2 },
      { id: 101, name: '原味蛋餅', qty: 1 },
    ],
  };
  const menu = [item, { id: 101, name: '原味蛋餅', available: true }];
  const { cart } = buildReorderCart(order, menu);
  assert.deepEqual(cart, { '201::奶油': 1, '201::草莓': 2, 101: 1 });
});

test('customer query helpers preserve navigation parameters', () => {
  const original = new URLSearchParams('seat=A-00&type=dine-in&mode=dine-in&tableId=A-00&ref=123');
  const params = buildCustomerQuery(original, { extra: 'x' });
  assert.equal(params.get('seat'), 'A-00');
  assert.equal(params.get('type'), 'dine-in');
  assert.equal(params.get('mode'), 'dine-in');
  assert.equal(params.get('tableId'), 'A-00');
  assert.equal(params.get('ref'), '123');
  assert.equal(params.get('extra'), 'x');

  const takeout = homeCustomerQuery({ orderType: 'takeout', ref: '王小明' });
  assert.equal(takeout.get('mode'), 'takeout');
  assert.equal(takeout.get('ref'), '王小明');
  assert.equal(takeout.get('seat'), null);

  const dineIn = homeCustomerQuery({ seat: 'A-03', orderType: 'dine-in' });
  assert.equal(dineIn.get('seat'), 'A-03');
  assert.equal(dineIn.get('tableId'), 'A-03');
});
