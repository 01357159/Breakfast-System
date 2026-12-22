import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoAcceptAfterPayment, nextPrintableOrder } from '../src/pages/owner/autoPrint.js';

const order = (orderId, status, extra = {}) => ({ orderId, status, ...extra });

test('nextPrintableOrder: 空佇列不回傳訂單', () => {
  const result = nextPrintableOrder([order('o1', 'accepted')], []);
  assert.equal(result.order, null);
  assert.deepEqual(result.queue, []);
  assert.deepEqual(nextPrintableOrder(undefined, undefined), { order: null, queue: [] });
});

test('nextPrintableOrder: 訂單仍為 pending 時不印且保留佇列', () => {
  const result = nextPrintableOrder([order('o1', 'pending')], ['o1']);
  assert.equal(result.order, null);
  assert.deepEqual(result.queue, ['o1']);
});

test('nextPrintableOrder: accepted 後回傳刷新後的訂單並移除佇列', () => {
  const fresh = order('o1', 'accepted', { pickupNo: 7 });
  const result = nextPrintableOrder([fresh], ['o1']);
  assert.equal(result.order, fresh);
  assert.deepEqual(result.queue, []);
});

test('nextPrintableOrder: 找不到的 id 被跳過，繼續印下一筆', () => {
  const fresh = order('o2', 'accepted');
  const result = nextPrintableOrder([fresh], ['gone', 'o2']);
  assert.equal(result.order, fresh);
  assert.deepEqual(result.queue, []);
});

test('nextPrintableOrder: 已婉拒或已取消的訂單被跳過不印', () => {
  const orders = [order('o1', 'rejected'), order('o2', 'cancelled'), order('o3', 'accepted')];
  const result = nextPrintableOrder(orders, ['o1', 'o2', 'o3', 'o4']);
  assert.equal(result.order.orderId, 'o3');
  assert.deepEqual(result.queue, ['o4']);
});

test('nextPrintableOrder: 多筆依佇列順序一筆一筆回傳', () => {
  const orders = [order('o1', 'accepted'), order('o2', 'accepted'), order('o3', 'making')];
  let queue = ['o1', 'o2', 'o3'];
  const printed = [];
  for (;;) {
    const step = nextPrintableOrder(orders, queue);
    queue = step.queue;
    if (!step.order) break;
    printed.push(step.order.orderId);
  }
  assert.deepEqual(printed, ['o1', 'o2', 'o3']);
  assert.deepEqual(queue, []);
});

test('nextPrintableOrder: 第一筆 pending 時不跳過它先印後面那筆', () => {
  const orders = [order('o1', 'pending'), order('o2', 'accepted')];
  const result = nextPrintableOrder(orders, ['o1', 'o2']);
  assert.equal(result.order, null);
  assert.deepEqual(result.queue, ['o1', 'o2']);
});

test('nextPrintableOrder: 跳過 pending 前的失聯 id 後停在 pending', () => {
  const orders = [order('o2', 'pending'), order('o3', 'accepted')];
  const result = nextPrintableOrder(orders, ['gone', 'o2', 'o3']);
  assert.equal(result.order, null);
  assert.deepEqual(result.queue, ['o2', 'o3']);
});

test('autoAcceptAfterPayment: pending 訂單呼叫 accepted，成功回傳 true 以觸發自動列印', async () => {
  const calls = [];
  const result = await autoAcceptAfterPayment(order('o1', 'pending'), async (id, status) => {
    calls.push([id, status]);
    return true;
  });
  assert.equal(result, true);
  assert.deepEqual(calls, [['o1', 'accepted']]);
});

test('autoAcceptAfterPayment: 非 pending 訂單（已接受／製作中／已完成）不改狀態', async () => {
  for (const status of ['accepted', 'making', 'completed', 'rejected', 'cancelled']) {
    let called = false;
    const result = await autoAcceptAfterPayment(order('o1', status), async () => { called = true; return true; });
    assert.equal(result, false, status);
    assert.equal(called, false, status);
  }
  assert.equal(await autoAcceptAfterPayment(null, async () => true), false);
});

test('autoAcceptAfterPayment: 接受失敗（回 false 或丟錯）不排列印也不拋出', async () => {
  assert.equal(await autoAcceptAfterPayment(order('o1', 'pending'), async () => false), false);
  assert.equal(
    await autoAcceptAfterPayment(order('o1', 'pending'), async () => { throw new Error('網路錯誤'); }),
    false,
  );
});
