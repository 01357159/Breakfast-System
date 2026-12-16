import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findNextAvailableSlot, estimateWaitMinutes } from '../src/data/pickupSlots.js';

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
