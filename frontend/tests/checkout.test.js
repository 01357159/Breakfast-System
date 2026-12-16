import { test } from 'node:test';
import assert from 'node:assert/strict';
import { submitGuestOrder, submitCombinedOrders } from '../src/data/guestCheckout.js';

function memoryStorage() {
  const values = new Map();
  return { getItem: k => values.get(k) || null, setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k) };
}
const order = { seat: 'A-01', pickupTime: '10:30', items: [{ name:'蛋餅',price:35,qty:1 }] };
test('a definitive validation failure permits corrected checkout', async () => {
  const storage = memoryStorage();
  const options = { storage, randomId: () => 'order-1', randomToken: () => 'receipt' };
  await assert.rejects(submitGuestOrder({ ...options, order: { ...order, items:[{...order.items[0],qty:100}] },
    call: async () => { throw Object.assign(new Error('invalid quantity'),{code:'P0001'}); },
  }));
  let submitted;
  await submitGuestOrder({ ...options, order, call: async (_name,args) => { submitted=args; return {orderId:args.p_id}; } });
  assert.equal(submitted.p_items[0].qty,1);
});
test('lost responses reuse the receipt and preserve a different current cart', async () => {
  const storage = memoryStorage();
  let submitted;
  let requests = 0;
  const options = { storage, randomId: () => 'order-1', randomToken: () => 'receipt', call: async (_name,args) => {
    requests++;
    if (!submitted) submitted=args;
    assert.deepEqual(args,submitted);
    if (requests===1) throw new Error('network disconnected after server accepted');
    return {orderId:args.p_id};
  } };
  await assert.rejects(submitGuestOrder({...options,order}));
  const result = await submitGuestOrder({...options,order:{...order,seat:'A-02'}});
  assert.equal(result.recoveredPrevious,true);
  assert.equal(requests,2);
});
test('takeout orders send the order type, pickup mode and reference', async () => {
  const storage = memoryStorage();
  let submitted;
  const takeout = {
    orderType:'takeout', seat:'外帶', pickupType:'scheduled', pickupRef:'王小明',
    pickupTime:'10:30', items:order.items,
  };
  const result = await submitGuestOrder({ storage, order: takeout, randomId: () => 'order-2', randomToken: () => 'receipt',
    call: async (_name,args) => { submitted=args; return { orderId:args.p_id }; },
  });
  assert.equal(submitted.p_type,'takeout');
  assert.equal(submitted.p_mode,'scheduled');
  assert.equal(submitted.p_ref,'王小明');
  assert.equal(submitted.p_seat,'外帶');
  assert.equal(result.recoveredPrevious,false);
});
test('combined checkout clears main before sub failure and retry never resubmits main', async () => {
  const calls = [];
  let mainResult = null;
  let subAttempts = 0;
  const submitMain = async () => { calls.push('main'); return { orderId: 'main-1', orderType: 'dine-in' }; };
  const submitSub = async (main) => {
    calls.push('sub');
    subAttempts++;
    if (subAttempts === 1) throw new Error('network down');
    return { orderId: 'sub-1', parentOrderId: main?.orderId };
  };
  const onMainSubmitted = (main) => { mainResult = main; return true; };

  const first = await submitCombinedOrders({ submitMain, submitSub, onMainSubmitted });
  assert.equal(first.main.orderId, 'main-1');
  assert.ok(first.subError);
  assert.equal(first.sub, null);
  assert.equal(mainResult.orderId, 'main-1');
  assert.deepEqual(calls, ['main', 'sub']);

  // 重試時主單已送出（submitMain = null），只會補送外帶子單
  const retry = await submitCombinedOrders({ submitMain: null, submitSub, onMainSubmitted });
  assert.equal(retry.sub.orderId, 'sub-1');
  assert.equal(retry.main, null);
  assert.deepEqual(calls, ['main', 'sub', 'sub']);
  assert.equal(calls.filter(c => c === 'main').length, 1);
});

test('combined checkout stops before sub when recovered previous order is reported', async () => {
  let subCalled = false;
  const result = await submitCombinedOrders({
    submitMain: async () => ({ orderId: 'old-1', recoveredPrevious: true }),
    submitSub: async () => { subCalled = true; return { orderId: 'sub-1' }; },
    onMainSubmitted: () => false,
  });
  assert.equal(result.stopped, true);
  assert.equal(subCalled, false);
});

test('storage failure stops submission before network activity', async () => {
  let called = false;
  const storage = {getItem:()=>null,setItem:()=>{throw new Error('quota exceeded');}};
  await assert.rejects(submitGuestOrder({storage,order,randomId:()=> 'id',randomToken:()=> 'receipt',call:async()=>{called=true;}}));
  assert.equal(called,false);
});
