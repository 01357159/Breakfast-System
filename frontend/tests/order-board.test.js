import test from 'node:test';
import assert from 'node:assert/strict';
import { splitBoardOrders } from '../src/pages/owner/orderBoard.js';

const order = (orderId, status, createdAt, extra = {}) => ({
  orderId,
  status,
  createdDate: '2026-12-22',
  createdAt,
  orderType: 'dine-in',
  ...extra,
});

test('splitBoardOrders: pending 進左欄，accepted/making 進右欄，其他狀態不進看板', () => {
  // 輸入為新→舊（資料庫回傳順序）
  const list = [
    order('x1', 'cancelled', '13:00'),
    order('r1', 'rejected', '12:00'),
    order('c1', 'completed', '11:00'),
    order('m1', 'making', '10:00'),
    order('a1', 'accepted', '09:00'),
    order('p1', 'pending', '08:00'),
  ];
  const { pending, preparing } = splitBoardOrders(list, 'all');
  assert.deepEqual(pending.map((item) => item.orderId), ['p1']);
  assert.deepEqual(preparing.map((item) => item.orderId), ['a1', 'm1']);
});

test('splitBoardOrders: 取餐方式篩選同時套用在兩欄（含 mode/orderType 新舊欄位）', () => {
  const list = [
    order('p-dine', 'pending', '08:00', { mode: 'DINE_IN' }),
    order('p-take', 'pending', '09:00', { orderType: 'take-out' }),
    order('a-take', 'accepted', '10:00', { mode: 'TAKEOUT' }),
    order('m-dine', 'making', '11:00', { orderType: 'dine-in' }),
  ];
  const dineIn = splitBoardOrders(list, 'dine-in');
  assert.deepEqual(dineIn.pending.map((item) => item.orderId), ['p-dine']);
  assert.deepEqual(dineIn.preparing.map((item) => item.orderId), ['m-dine']);
  const takeout = splitBoardOrders(list, 'takeout');
  assert.deepEqual(takeout.pending.map((item) => item.orderId), ['p-take']);
  assert.deepEqual(takeout.preparing.map((item) => item.orderId), ['a-take']);
});

test('splitBoardOrders: 兩欄維持舊→新排序（反轉輸入順序）', () => {
  // 輸入為新→舊（資料庫回傳順序）
  const list = [
    order('p-new', 'pending', '10:00'),
    order('p-mid', 'pending', '09:00'),
    order('p-old', 'pending', '08:00'),
    order('a-new', 'accepted', '12:00'),
    order('m-old', 'making', '07:00'),
  ];
  const { pending, preparing } = splitBoardOrders(list);
  assert.deepEqual(pending.map((item) => item.orderId), ['p-old', 'p-mid', 'p-new']);
  assert.deepEqual(preparing.map((item) => item.orderId), ['m-old', 'a-new']);
});

test('splitBoardOrders: 空輸入與空篩選值安全回傳空陣列', () => {
  assert.deepEqual(splitBoardOrders(null, 'all'), { pending: [], preparing: [] });
  assert.deepEqual(splitBoardOrders(undefined, 'takeout'), { pending: [], preparing: [] });
  const list = [order('p1', 'pending', '08:00')];
  assert.deepEqual(splitBoardOrders(list, '').pending.map((item) => item.orderId), ['p1']);
});
