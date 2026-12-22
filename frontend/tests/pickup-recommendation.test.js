import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findNextAvailableSlot, estimateWaitMinutes, orderPrepMinutes, estimateWorkloadMinutes } from '../src/data/pickupSlots.js';

test('findNextAvailableSlot returns the earliest slot with remaining capacity', () => {
  assert.equal(findNextAvailableSlot(undefined), null);
  assert.equal(findNextAvailableSlot([]), null);
  assert.equal(findNextAvailableSlot([{ time: '10:00', remaining: 0 }]), null);

  const slots = [
    { time: '10:00', remaining: 0 },
    { time: '10:10', remaining: 2 },
    { time: '10:20', remaining: 5 },
  ];
  assert.deepEqual(findNextAvailableSlot(slots), { time: '10:10', remaining: 2 });
});

test('estimated wait minutes use base prep time plus per-order time', () => {
  assert.equal(estimateWaitMinutes(0), 15);
  assert.equal(estimateWaitMinutes(2), 25);
  assert.equal(estimateWaitMinutes(undefined), 15);
});

test('orderPrepMinutes is 5 + ceil(total qty / 3)', () => {
  assert.equal(orderPrepMinutes([]), 5);
  assert.equal(orderPrepMinutes(undefined), 5);
  assert.equal(orderPrepMinutes('not-an-array'), 5);
  assert.equal(orderPrepMinutes([{ qty: 2 }]), 6);
  assert.equal(orderPrepMinutes([{ qty: 5 }]), 7);
  assert.equal(orderPrepMinutes([{ qty: 10 }, { qty: 20 }]), 15);
  assert.equal(orderPrepMinutes([{ qty: 30 }, { qty: 40 }]), 29);
  assert.equal(orderPrepMinutes([{ qty: 'bad' }, { qty: 2 }]), 6);
});

test('estimateWorkloadMinutes adds every active order prep time to base 15 minutes', () => {
  assert.equal(estimateWorkloadMinutes([]), 15);
  assert.equal(estimateWorkloadMinutes(undefined), 15);
  const orders = [
    { status: 'pending', items: [{ qty: 2 }] }, // 6
    { status: 'accepted', items: [{ qty: 5 }] }, // 7
    { status: 'making', items: [{ qty: 30 }] }, // 15
    { status: 'completed', items: [{ qty: 60 }] }, // 不算
    { status: 'rejected', items: [{ qty: 60 }] }, // 不算
  ];
  assert.equal(estimateWorkloadMinutes(orders), 15 + 6 + 7 + 15);
});
