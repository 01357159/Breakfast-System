import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { cancelGuestOrderLocal, localOrdersKey } from '../src/data/guestCheckout.js';
import { buildRestoreCart, restoreCartTarget } from '../src/data/orderHistory.js';

function memoryStorage() {
  const values = new Map();
  return { getItem: k => values.get(k) || null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) };
}

test('local orders can only be cancelled while pending', () => {
  const storage = memoryStorage();
  const orders = [
    { orderId: 'ORD-1', status: 'pending', items: [] },
    { orderId: 'ORD-2', status: 'accepted', items: [] },
  ];
  storage.setItem(localOrdersKey, JSON.stringify(orders));

  const cancelled = cancelGuestOrderLocal({ orderId: 'ORD-1', storage });
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(JSON.parse(storage.getItem(localOrdersKey))[0].status, 'cancelled');

  assert.throws(() => cancelGuestOrderLocal({ orderId: 'ORD-1', storage }), /無法取消/);
  assert.throws(() => cancelGuestOrderLocal({ orderId: 'ORD-2', storage }), /無法取消/);
  assert.throws(() => cancelGuestOrderLocal({ orderId: 'missing', storage }), /找不到訂單/);
});

test('restore cart keeps flavors, item notes, order note and skips unavailable items', () => {
  const menu = [
    { id: 1, name: '薄片土司 (奶油/草莓)', available: true },
    { id: 2, name: '蛋餅', available: true },
    { id: 3, name: '已售完', isAvailable: false },
  ];
  const { cart, itemNotes, orderNote, skipped } = buildRestoreCart({
    orderNote: '餐具兩份',
    items: [
      { id: 1, name: '薄片土司（草莓）', qty: 2, note: '去邊' },
      { id: 2, name: '蛋餅', qty: 1 },
      { id: 3, name: '已售完', qty: 1 },
    ],
  }, menu);
  assert.deepEqual(cart, { '1::草莓': 2, 2: 1 });
  assert.deepEqual(itemNotes, { '1::草莓': '去邊' });
  assert.equal(orderNote, '餐具兩份');
  assert.deepEqual(skipped, ['已售完']);
});

test('modify restores remote takeout sub orders to sub cart without ownerSeat', () => {
  // Supabase order_json 沒有 ownerSeat；在內用頁仍須判定為外帶子單
  const remoteTakeoutSub = { orderType: 'takeout', seat: '外帶', parentOrderId: 'main-1' };
  assert.equal(restoreCartTarget(remoteTakeoutSub, { isTakeout: false }), 'sub');
  assert.equal(restoreCartTarget({ orderType: 'takeout', seat: '外帶' }, { isTakeout: false }), 'sub');
  assert.equal(restoreCartTarget(remoteTakeoutSub, { isTakeout: true }), 'main');
  assert.equal(restoreCartTarget({ orderType: 'dine-in', seat: 'A-01' }, { isTakeout: false }), 'main');
  assert.equal(restoreCartTarget(null, { isTakeout: false }), 'main');
});

test('schema allows cancelling or updating only pending guest orders with a valid receipt', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create table auth.identities (user_id uuid, provider text);
      create function auth.uid() returns uuid language sql as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
    await db.exec(await readFile(new URL('../../supabase/schema.sql', import.meta.url), 'utf8'));
    await db.exec('reset role');
    await db.exec('set role anon');

    const id = (n) => `50000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    const receipt = 'c'.repeat(64);
    const rpc = async (name, args) => (await db.query(
      `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) as data`, args)).rows[0].data;
    const submit = (n, items) => rpc('submit_guest_order', [
      id(n), receipt, 'A-01', '10:30', items, 'dine-in', null, 'asap',
    ]);

    await submit(1, [{ id: 101, name: '蛋餅', price: 25, qty: 1 }]);
    await submit(2, [{ id: 101, name: '蛋餅', price: 25, qty: 1 }]);
    await submit(3, [{ id: 101, name: '蛋餅', price: 25, qty: 1 }]);

    await assert.rejects(() => rpc('cancel_guest_order', [id(1), 'd'.repeat(64)]), /找不到訂單或收據無效/);
    await assert.rejects(() => rpc('update_guest_order', [id(1), 'd'.repeat(64), JSON.stringify([{ name: '蛋餅', price: 25, qty: 1 }])]), /找不到訂單或收據無效/);

    const updated = await rpc('update_guest_order', [
      id(1), receipt,
      JSON.stringify([{ id: 102, name: '豆漿', price: 20, qty: 2, note: '少冰' }]),
      '趕時間',
    ]);
    assert.equal(updated.totalPrice, 40);
    assert.equal(updated.orderNote, '趕時間');
    assert.equal(updated.items[0].note, '少冰');
    assert.equal(updated.items[0].subtotal, 40);

    // 省略 p_note 可清空整筆備註
    const cleared = await rpc('update_guest_order', [
      id(1), receipt, JSON.stringify([{ id: 102, name: '豆漿', price: 20, qty: 1 }]),
    ]);
    assert.equal(cleared.orderNote, null);
    assert.equal(cleared.totalPrice, 20);

    await assert.rejects(() => rpc('update_guest_order', [
      id(1), receipt, JSON.stringify([{ id: 102, name: '豆漿', price: 20, qty: 100 }]),
    ]), /餐點資料無效/);
    await assert.rejects(() => rpc('update_guest_order', [
      id(1), receipt, JSON.stringify([{ id: 102, name: '豆漿', price: 20, qty: 1, note: '記'.repeat(51) }]),
    ]), /餐點資料無效/);
    await assert.rejects(() => rpc('update_guest_order', [
      id(1), receipt, JSON.stringify([]),
    ]), /請選擇餐點/);
    await assert.rejects(() => rpc('update_guest_order', [
      id(1), receipt, JSON.stringify([{ id: 102, name: '豆漿', price: 20, qty: 1 }]), '記'.repeat(101),
    ]), /訂單資料無效/);

    const cancelled = await rpc('cancel_guest_order', [id(2), receipt]);
    assert.equal(cancelled.status, 'cancelled');
    await assert.rejects(() => rpc('cancel_guest_order', [id(2), receipt]), /無法取消/);
    await assert.rejects(() => rpc('update_guest_order', [
      id(2), receipt, JSON.stringify([{ id: 102, name: '豆漿', price: 20, qty: 1 }]),
    ]), /無法取消或修改/);

    await db.exec('reset role');
    await db.query("update private.orders set status = 'accepted' where id = $1", [id(3)]);
    await db.exec('set role anon');
    await assert.rejects(() => rpc('cancel_guest_order', [id(3), receipt]), /無法取消/);
    await assert.rejects(() => rpc('update_guest_order', [
      id(3), receipt, JSON.stringify([{ id: 102, name: '豆漿', price: 20, qty: 1 }]),
    ]), /無法取消或修改/);
  } finally {
    await db.close();
  }
});
