import test from 'node:test';
import assert from 'node:assert/strict';
import { sortOrdersForTab } from '../src/pages/owner/orderSort.js';

const order = (orderId, createdDate, createdAt, paid) => ({
  orderId,
  createdDate,
  createdAt,
  paymentStatus: paid ? 'PAID' : 'UNPAID',
});

test('cancelled 分頁：已付款優先，同組內新→舊', () => {
  const list = [
    order('unpaid-old', '2026-12-22', '08:00', false),
    order('paid-old', '2026-12-22', '09:00', true),
    order('unpaid-new', '2026-12-22', '11:00', false),
    order('paid-new', '2026-12-22', '10:00', true),
  ];
  assert.deepEqual(
    sortOrdersForTab(list, 'cancelled').map((item) => item.orderId),
    ['paid-new', 'paid-old', 'unpaid-new', 'unpaid-old'],
  );
});

test('completed 分頁：未付款優先，同組內新→舊', () => {
  const list = [
    order('paid-new', '2026-12-22', '12:00', true),
    order('unpaid-old', '2026-12-21', '09:00', false),
    order('paid-old', '2026-12-21', '08:00', true),
    order('unpaid-new', '2026-12-22', '10:00', false),
  ];
  assert.deepEqual(
    sortOrdersForTab(list, 'completed').map((item) => item.orderId),
    ['unpaid-new', 'unpaid-old', 'paid-new', 'paid-old'],
  );
});

test('其他分頁維持原本反轉順序（舊→新）', () => {
  const list = [
    order('old', '2026-12-22', '08:00', false),
    order('mid', '2026-12-22', '09:00', true),
    order('new', '2026-12-22', '10:00', false),
  ];
  for (const tabId of ['pending', 'accepted', 'rejected', 'all']) {
    assert.deepEqual(
      sortOrdersForTab(list, tabId).map((item) => item.orderId),
      ['new', 'mid', 'old'],
    );
  }
});
