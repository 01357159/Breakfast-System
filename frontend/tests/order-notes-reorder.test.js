import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { submitGuestOrder } from '../src/data/guestCheckout.js';
import { buildReorderCart, addRecentOrders, readRecentOrders, saveReorderCart } from '../src/data/orderHistory.js';
import { isItemAvailable, isItemSoldOut, MENU_COMBOS } from '../src/data/menuData.js';

function memoryStorage() {
  const values = new Map();
  return { getItem: k => values.get(k) || null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) };
}

test('order notes are sent as p_note and on each item', async () => {
  const storage = memoryStorage();
  let submitted;
  const order = {
    seat: 'A-01', pickupTime: '10:30', orderNote: '餐具兩份',
    items: [{ id: 101, name: '原味蛋餅', price: 25, qty: 1, note: '加蛋' }],
  };
  await submitGuestOrder({
    storage, order, randomId: () => 'order-note-1', randomToken: () => 'receipt',
    call: async (_name, args) => { submitted = args; return { orderId: args.p_id }; },
  });
  assert.equal(submitted.p_note, '餐具兩份');
  assert.equal(submitted.p_items[0].note, '加蛋');
});

test('reorder keeps available items with original quantities and skips unavailable ones', () => {
  const menu = [
    { id: 101, name: '原味蛋餅', available: true },
    { id: 106, name: '薯餅蛋餅', available: true, isAvailable: false },
    { id: 514, name: '炒泡麵', available: false },
    { id: 702, name: '紅茶', available: true },
  ];
  const order = {
    items: [
      { id: 101, name: '原味蛋餅', qty: 2 },
      { id: 106, name: '薯餅蛋餅', qty: 1 },
      { id: 514, name: '炒泡麵', qty: 1 },
      { id: 702, name: '紅茶', qty: 3 },
      { id: 999, name: '已停售餐點', qty: 1 },
    ],
  };
  const { cart, skipped } = buildReorderCart(order, menu);
  assert.deepEqual(cart, { 101: 2, 702: 3 });
  assert.deepEqual(skipped, ['薯餅蛋餅', '炒泡麵', '已停售餐點']);

  const storage = memoryStorage();
  assert.equal(saveReorderCart({ orderType: 'dine-in', seat: 'A-01', cart }, storage), true);
  assert.equal(storage.getItem('breakfast_cart_v1:DINE_IN:A-01'), JSON.stringify(cart));
  assert.ok(Number(storage.getItem('breakfast_cart_v1:DINE_IN:A-01:updatedAt')) > 0);
});

test('item availability defaults to true and sold-out requires isAvailable false', () => {
  assert.equal(isItemAvailable({ id: 1 }), true);
  assert.equal(isItemAvailable({ id: 1, isAvailable: true }), true);
  assert.equal(isItemAvailable({ id: 1, isAvailable: false }), false);
  assert.equal(isItemAvailable({ id: 1, available: false }), false);
  assert.equal(isItemSoldOut({ id: 1 }), false);
  assert.equal(isItemSoldOut({ id: 1, isAvailable: false }), true);
});

test('recent orders keep the latest five completed orders without duplicates', () => {
  const storage = memoryStorage();
  const completed = Array.from({ length: 7 }, (_, i) => ({
    orderId: `ORD-${i}`, status: i === 0 ? 'pending' : 'completed',
    items: [{ id: 101, name: '原味蛋餅', price: 25, qty: 1 }], totalPrice: 25,
  }));
  const saved = addRecentOrders(completed, storage);
  assert.equal(saved.length, 5);
  assert.ok(!saved.some(o => o.orderId === 'ORD-0'));
  const again = addRecentOrders([completed[1]], storage);
  assert.equal(again.length, 5);
  assert.equal(again.filter(o => o.orderId === 'ORD-1').length, 1);
  assert.equal(readRecentOrders(storage)[0].items[0].name, '原味蛋餅');
});

test('combo menu items carry included items, original price and discounted price', () => {
  assert.ok(MENU_COMBOS.length > 0);
  MENU_COMBOS.forEach((combo) => {
    assert.ok(combo.id && combo.name);
    assert.ok(Array.isArray(combo.includes) && combo.includes.length > 0);
    assert.ok(combo.price < combo.originalPrice);
  });
});

test('schema accepts order notes, rejects overlong notes and keeps old 9-arg calls working', async () => {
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

    const receipt = 'a'.repeat(64);
    const id = '40000000-0000-4000-8000-000000000001';
    const items = JSON.stringify([{ id: 101, name: '蛋餅', price: 25, qty: 1, note: '加蛋' }]);
    const res = await db.query(
      "select public.submit_guest_order($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11) as data",
      [id, receipt, 'A-01', '10:30', items, 'dine-in', null, 'asap', null, null, '餐具兩份'],
    );
    const data = res.rows[0].data;
    assert.equal(data.orderNote, '餐具兩份');
    assert.equal(data.items[0].note, '加蛋');

    // 舊 9 參數呼叫仍可用，orderNote 為 null
    const legacyId = '40000000-0000-4000-8000-000000000002';
    const legacy = await db.query(
      "select public.submit_guest_order($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9) as data",
      [legacyId, receipt, 'A-02', '10:30', items, 'dine-in', null, 'asap', null],
    );
    assert.equal(legacy.rows[0].data.orderNote, null);

    const tooLongNote = JSON.stringify([{ id: 101, name: '蛋餅', price: 25, qty: 1, note: '記'.repeat(51) }]);
    await assert.rejects(() => db.query(
      "select public.submit_guest_order($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11)",
      ['40000000-0000-4000-8000-000000000003', receipt, 'A-03', '10:30', tooLongNote, 'dine-in', null, 'asap', null, null, null],
    ), /餐點資料無效/);

    await assert.rejects(() => db.query(
      "select public.submit_guest_order($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11)",
      ['40000000-0000-4000-8000-000000000004', receipt, 'A-04', '10:30', items, 'dine-in', null, 'asap', null, null, '記'.repeat(101)],
    ), /訂單資料無效/);
  } finally {
    await db.close();
  }
});
