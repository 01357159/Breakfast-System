import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearGuestCheckoutData, receiptKey } from '../src/data/guestCheckout.js';
import { readSavedCartCount, saveReorderCart } from '../src/data/orderHistory.js';
import { isEscapeKey } from '../src/utils/useEscapeKey.js';

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: k => (values.has(k) ? values.get(k) : null),
    setItem: (k, v) => values.set(k, v),
    removeItem: k => values.delete(k),
    has: k => values.has(k),
  };
}

test('isEscapeKey only matches the Escape key', () => {
  assert.equal(isEscapeKey({ key: 'Escape' }), true);
  assert.equal(isEscapeKey({ key: 'Enter' }), false);
  assert.equal(isEscapeKey(null), false);
});

test('clearGuestCheckoutData removes receipts and pending checkout without touching other keys', () => {
  const storage = memoryStorage({
    [receiptKey]: '{broken',
    breakfast_pending_checkout_v1: '{"order":{}}',
    'breakfast_cart_v1:DINE_IN:A-01': '{"101":1}',
  });
  assert.equal(clearGuestCheckoutData(storage), true);
  assert.equal(storage.has(receiptKey), false);
  assert.equal(storage.has('breakfast_pending_checkout_v1'), false);
  assert.equal(storage.getItem('breakfast_cart_v1:DINE_IN:A-01'), '{"101":1}');

  assert.equal(clearGuestCheckoutData(null), false);
  const throwing = { removeItem: () => { throw new Error('denied'); } };
  assert.equal(clearGuestCheckoutData(throwing), false);
});

test('readSavedCartCount counts saved items for the matching mode and seat', () => {
  const storage = memoryStorage();
  assert.equal(readSavedCartCount({ orderType: 'dine-in', seat: 'A-01' }, storage), 0);

  saveReorderCart({ orderType: 'dine-in', seat: 'A-01', cart: { 101: 2, '102::hot': 1 } }, storage);
  assert.equal(readSavedCartCount({ orderType: 'dine-in', seat: 'A-01' }, storage), 3);
  assert.equal(readSavedCartCount({ orderType: 'dine-in', seat: 'A-02' }, storage), 0);
  assert.equal(readSavedCartCount({ orderType: 'takeout', seat: 'A-01' }, storage), 0);

  storage.setItem('breakfast_cart_v1:TAKEOUT:外帶', '{damaged');
  assert.equal(readSavedCartCount({ orderType: 'takeout', seat: '外帶' }, storage), 0);
  storage.setItem('breakfast_cart_v1:TAKEOUT:外帶', '[]');
  assert.equal(readSavedCartCount({ orderType: 'takeout', seat: '外帶' }, storage), 0);
});
