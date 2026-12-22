import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runBatchStatusUpdate } from '../src/pages/owner/batchOrderStatus.js';

test('runBatchStatusUpdate: 全部成功時回傳所有 succeeded 且 failed 為空', async () => {
  const calls = [];
  const result = await runBatchStatusUpdate(
    ['o1', 'o2', 'o3'],
    'accepted',
    async (id, status) => { calls.push([id, status]); },
  );
  assert.equal(result.skipped, false);
  assert.deepEqual(result.succeeded, ['o1', 'o2', 'o3']);
  assert.deepEqual(result.failed, []);
  assert.deepEqual(calls, [
    ['o1', 'accepted'],
    ['o2', 'accepted'],
    ['o3', 'accepted'],
  ]);
});

test('runBatchStatusUpdate: 部分失敗時保留失敗訂單與錯誤訊息，成功的照常完成', async () => {
  const result = await runBatchStatusUpdate(
    ['o1', 'o2', 'o3'],
    'completed',
    async (id) => {
      if (id === 'o2') throw new Error('網路錯誤');
      if (id === 'o3') throw '同步錯誤';
    },
  );
  assert.equal(result.skipped, false);
  assert.deepEqual(result.succeeded, ['o1']);
  assert.equal(result.failed.length, 2);
  assert.deepEqual(result.failed[0], { orderId: 'o2', message: '網路錯誤' });
  assert.deepEqual(result.failed[1], { orderId: 'o3', message: '同步錯誤' });
});

test('runBatchStatusUpdate: 空選取時不呼叫任何更新', async () => {
  let called = false;
  const result = await runBatchStatusUpdate([], 'accepted', async () => { called = true; });
  assert.equal(result.skipped, true);
  assert.deepEqual(result.succeeded, []);
  assert.deepEqual(result.failed, []);
  assert.equal(called, false);
  const none = await runBatchStatusUpdate(null, 'rejected', async () => { called = true; });
  assert.equal(none.skipped, true);
  assert.equal(called, false);
});
