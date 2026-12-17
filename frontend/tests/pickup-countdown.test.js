import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isPreparingStatus,
  isTerminalStatus,
  getCountdownTarget,
  getCountdownText,
  URGENT_TEXT,
} from '../src/utils/pickupCountdown.js';

test('status helpers recognize preparing and terminal statuses case-insensitively', () => {
  for (const status of ['preparing', 'making', 'accepted', 'PREPARING', 'Making', 'ACCEPTED']) {
    assert.equal(isPreparingStatus(status), true, status);
  }
  for (const status of ['pending', 'completed', 'done', 'cancelled', 'rejected', null, undefined, '']) {
    assert.equal(isPreparingStatus(status), false, String(status));
  }
  for (const status of ['completed', 'done', 'cancelled', 'rejected', 'COMPLETED', 'Done', 'CANCELLED', 'REJECTED']) {
    assert.equal(isTerminalStatus(status), true, status);
  }
  for (const status of ['preparing', 'making', 'accepted', 'pending', null, undefined, '']) {
    assert.equal(isTerminalStatus(status), false, String(status));
  }
});

// readyAt / orderedAt 不屬於目前後端 order_json 格式，保留此測試作為相容性（fallback）說明。
test('getCountdownTarget follows estimatedReadyAt > pickupTime > readyAt > minutes + baseline priority', () => {
  const base = '2026-12-17T10:00:00.000Z';
  const baseMs = Date.parse(base);
  const readyMs = baseMs + 10 * 60000;

  assert.equal(getCountdownTarget(null), null);
  assert.equal(getCountdownTarget({}), null);
  assert.equal(getCountdownTarget({ estimatedMinutes: 15 }), null);

  assert.deepEqual(
    getCountdownTarget({ estimatedReadyAt: '2026-12-17T10:20:00.000Z', readyAt: readyMs }),
    { targetMs: baseMs + 20 * 60000 },
  );
  assert.deepEqual(
    getCountdownTarget({ estimatedReadyAt: baseMs + 1800000, readyAt: readyMs }),
    { targetMs: baseMs + 1800000 },
  );
  assert.deepEqual(getCountdownTarget({ readyAt: readyMs }), { targetMs: readyMs });
  assert.deepEqual(getCountdownTarget({ createdAt: base, estimatedMinutes: 12 }), { targetMs: baseMs + 12 * 60000 });
  assert.deepEqual(getCountdownTarget({ orderedAt: base, estimatedWaitMinutes: 8 }), { targetMs: baseMs + 8 * 60000 });
});

test('getCountdownText formats remaining time, zero state, terminal and missing target', () => {
  const now = Date.parse('2026-12-17T10:00:00.000Z');
  const target = now + (12 * 60 + 30) * 1000;

  assert.deepEqual(
    getCountdownText({ status: 'making', estimatedReadyAt: target }, now),
    { secondsLeft: 750, text: '距離預計取餐還有 12 分 30 秒' },
  );
  assert.deepEqual(
    getCountdownText({ status: 'ACCEPTED', estimatedMinutes: 5, createdAt: now }, now),
    { secondsLeft: 300, text: '距離預計取餐還有 5 分 0 秒' },
  );
  // 歸零但尚未標記完成：顯示提醒文字
  assert.deepEqual(
    getCountdownText({ status: 'preparing', estimatedReadyAt: now - 5000 }, now),
    { secondsLeft: 0, text: URGENT_TEXT },
  );
  // 終止狀態不顯示倒數
  for (const status of ['completed', 'done', 'cancelled', 'rejected', 'COMPLETED']) {
    assert.equal(getCountdownText({ status, estimatedReadyAt: target }, now), null, status);
  }
  // 非製作中、無目標時間不顯示
  assert.equal(getCountdownText({ status: 'pending', estimatedReadyAt: target }, now), null);
  assert.equal(getCountdownText({ status: 'making' }, now), null);
  assert.equal(getCountdownText(null, now), null);
});

test('real order_json shape: pickupTime + createdDate + createdAt (HH:MM)', () => {
  const order = { status: 'making', pickupTime: '14:35', createdDate: '2026-12-17', createdAt: '14:05' };
  const now = new Date(2026, 11, 17, 14, 20, 0).getTime();
  assert.deepEqual(getCountdownTarget(order), { targetMs: new Date(2026, 11, 17, 14, 35, 0).getTime() });
  assert.deepEqual(getCountdownText(order, now), { secondsLeft: 900, text: '距離預計取餐還有 15 分 0 秒' });
});

test('cross-midnight pickupTime is treated as next day when earlier than createdAt', () => {
  const order = { status: 'making', pickupTime: '00:10', createdDate: '2026-12-17', createdAt: '23:50' };
  const expected = new Date(2026, 11, 18, 0, 10, 0).getTime();
  assert.deepEqual(getCountdownTarget(order), { targetMs: expected });
  const now = new Date(2026, 11, 17, 23, 55, 0).getTime();
  assert.deepEqual(getCountdownText(order, now), { secondsLeft: 900, text: '距離預計取餐還有 15 分 0 秒' });
});

test('local mode shape: estimatedReadyAt as HH:MM', () => {
  const order = { status: 'making', estimatedReadyAt: '14:35', createdDate: '2026-12-17', createdAt: '14:05' };
  const now = new Date(2026, 11, 17, 14, 20, 0).getTime();
  assert.deepEqual(getCountdownTarget(order), { targetMs: new Date(2026, 11, 17, 14, 35, 0).getTime() });
  assert.deepEqual(getCountdownText(order, now), { secondsLeft: 900, text: '距離預計取餐還有 15 分 0 秒' });
});

test('HH:MM baseline with estimatedMinutes and without createdDate falls back to today local date', () => {
  const order = { status: 'making', pickupTime: '14:35' };
  const target = getCountdownTarget(order);
  const today = new Date();
  assert.deepEqual(target, { targetMs: new Date(today.getFullYear(), today.getMonth(), today.getDate(), 14, 35, 0).getTime() });

  const minutesOrder = { estimatedMinutes: 10, createdAt: '14:05' };
  const expectedBase = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 14, 5, 0).getTime();
  assert.deepEqual(getCountdownTarget(minutesOrder), { targetMs: expectedBase + 10 * 60000 });
});

test('invalid time values return null instead of Invalid Date or NaN', () => {
  assert.equal(getCountdownTarget({ pickupTime: '25:99' }), null);
  assert.equal(getCountdownTarget({ pickupTime: 'not-a-time' }), null);
  assert.equal(getCountdownTarget({ estimatedReadyAt: 'bad', pickupTime: 'bad' }), null);
  assert.equal(getCountdownTarget({ createdAt: 'bad', estimatedMinutes: 10 }), null);
  assert.equal(getCountdownTarget('bad'), null);
});
