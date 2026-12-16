import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { isPaidOrder, normalizePaymentStatus, statusLabel } from '../src/data/orderTypes.js';
import { averageRating, latestReviews } from '../src/reviews/reviewSummary.js';
import { isComboAvailable, MENU_COMBOS } from '../src/data/menuData.js';

const schemaUrl = new URL('../../supabase/schema.sql', import.meta.url);
const migrationUrl = new URL('../../supabase/migrations/20261219_customer_features.sql', import.meta.url);

test('payment helpers normalize backend/local values and cancel/reject labels stay distinct', () => {
  assert.equal(normalizePaymentStatus('PAID'), 'PAID');
  assert.equal(normalizePaymentStatus('paid'), 'PAID');
  assert.equal(normalizePaymentStatus(true), 'PAID');
  assert.equal(normalizePaymentStatus('UNPAID'), 'UNPAID');
  assert.equal(normalizePaymentStatus(undefined), 'UNPAID');
  assert.equal(isPaidOrder({ paymentStatus: 'PAID' }), true);
  assert.equal(isPaidOrder({ paymentStatus: 'paid' }), true);
  assert.equal(isPaidOrder({ paymentStatus: true }), true);
  assert.equal(isPaidOrder({ paymentStatus: 'UNPAID' }), false);
  assert.equal(isPaidOrder({}), false);
  assert.equal(statusLabel('cancelled'), '已取消');
  assert.equal(statusLabel('rejected'), '已婉拒');
  assert.equal(statusLabel('CANCELLED'), '已取消');
  assert.equal(statusLabel('REJECTED'), '已婉拒');
});

test('menu review summary averages ratings and keeps the latest two reviews', () => {
  assert.equal(averageRating([]), null);
  assert.equal(averageRating([{ rating: 5 }, { rating: 4 }]), 4.5);
  assert.equal(averageRating([{ rating: 5 }, { rating: 4 }, { rating: 5 }]), 4.7);
  const latest = latestReviews([
    { id: 'old', rating: 3, created_at: '2026-12-01T00:00:00Z' },
    { id: 'new', rating: 5, created_at: '2026-12-03T00:00:00Z' },
    { id: 'mid', rating: 4, created_at: '2026-12-02T00:00:00Z' },
  ]);
  assert.deepEqual(latest.map((review) => review.id), ['new', 'mid']);
});

test('combos become unavailable when any included item is sold out or taken down', () => {
  const combo = MENU_COMBOS[0];
  const omelet = { id: 1, name: '原味蛋餅', category: 'omelet', available: true, isAvailable: true };
  const drink = { id: 2, name: '紅茶 (中)', category: 'drinks', available: true, isAvailable: true };
  const baseMenu = [omelet, drink, { ...combo }];
  assert.equal(isComboAvailable(combo, baseMenu), true);
  assert.equal(isComboAvailable(combo, [omelet, { ...drink, isAvailable: false }, { ...combo }]), false);
  assert.equal(isComboAvailable(combo, [{ ...omelet, available: false }, drink, { ...combo }]), false);
  assert.equal(isComboAvailable({ ...combo, available: false }, baseMenu), false);
});

test('schema and migration provide account orders, payment status and like counts', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create table auth.identities (user_id uuid, provider text);
      create function auth.uid() returns uuid language sql as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
    await db.exec(await readFile(schemaUrl, 'utf8'));
    // 新 migration 需可在 schema.sql 之上重複套用
    const migration = await readFile(migrationUrl, 'utf8');
    await db.exec(migration);
    await db.exec(migration);

    const uuid = (n) => `70000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    const clientUuid = (n) => `71000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    const owner = uuid(1);
    const userA = uuid(2);
    const userB = uuid(3);
    const noGoogle = uuid(4);
    const order1 = uuid(11);
    const order2 = uuid(12);
    const receipt = 'b'.repeat(64);
    const items = JSON.stringify([{ id: 101, name: '蛋餅', price: 25, qty: 1 }]);

    await db.exec('reset role');
    await db.query('insert into auth.users values ($1),($2),($3),($4)', [owner, userA, userB, noGoogle]);
    await db.query("insert into auth.identities values ($1,'google'),($2,'google'),($3,'google')", [userA, userB, owner]);
    await db.query('insert into private.owners values ($1)', [owner]);

    const asUser = async (role, id = '') => {
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
      await db.exec(`set role ${role}`);
    };
    const rpc = async (name, args = []) => (await db.query(
      `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) as data`, args)).rows[0].data;

    // 以匿名顧客建立兩筆訂單，再歸到顧客 A 名下
    await asUser('anon');
    await rpc('submit_guest_order', [order1, receipt, 'A-01', '10:30', items, 'dine-in', null, 'asap']);
    await rpc('submit_guest_order', [order2, receipt, 'A-01', '10:30', items, 'dine-in', null, 'asap']);
    assert.equal((await rpc('guest_order', [order1, receipt])).paymentStatus, 'UNPAID');

    await asUser('anon');
    await assert.rejects(() => rpc('my_orders'));
    await db.exec('reset role');
    await db.query("update private.orders set customer_id=$1, created_at='2026-12-16T01:00:00Z' where id=$2", [userA, order1]);
    await db.query("update private.orders set customer_id=$1, created_at='2026-12-16T02:00:00Z' where id=$2", [userA, order2]);

    await asUser('authenticated', userA);
    const mine = await rpc('my_orders');
    assert.equal(mine.length, 2);
    assert.equal(mine[0].orderId, order2);
    await assert.rejects(() => rpc('set_payment_status', [order1, 'PAID']), /需要店家權限/);

    await asUser('authenticated', userB);
    assert.deepEqual(await rpc('my_orders'), []);

    await asUser('authenticated', noGoogle);
    await assert.rejects(() => rpc('my_orders'), /請使用顧客 Google 帳號登入/);

    await asUser('authenticated', owner);
    await assert.rejects(() => rpc('my_orders'), /請使用顧客 Google 帳號登入/);
    await rpc('set_payment_status', [order1, 'PAID']);
    await assert.rejects(() => rpc('set_payment_status', [order1, 'DONE']), /付款狀態無效/);
    await assert.rejects(() => rpc('set_payment_status', [uuid(99), 'PAID']), /找不到訂單/);
    await asUser('anon');
    assert.equal((await rpc('guest_order', [order1, receipt])).paymentStatus, 'PAID');

    // 按讚：匿名可讀計數與切換，跨 client 累加
    assert.deepEqual(await rpc('like_counts', [['menu:101', 'review:x']]), {});
    assert.deepEqual(await rpc('toggle_like', ['menu:101', clientUuid(1)]), { liked: true, count: 1 });
    assert.deepEqual(await rpc('toggle_like', ['menu:101', clientUuid(2)]), { liked: true, count: 2 });
    assert.deepEqual(await rpc('toggle_like', ['menu:101', clientUuid(1)]), { liked: false, count: 1 });
    assert.deepEqual(await rpc('like_counts', [['menu:101', 'review:x']]), { 'menu:101': 1 });
    await assert.rejects(() => rpc('toggle_like', ['', clientUuid(1)]), /按讚資料無效/);
    await assert.rejects(() => rpc('toggle_like', ['x'.repeat(101), clientUuid(1)]), /按讚資料無效/);
    await assert.rejects(() => db.query('select * from private.likes'), /permission denied/i);

    await asUser('authenticated', userA);
    assert.deepEqual(await rpc('toggle_like', ['review:x', clientUuid(3)]), { liked: true, count: 1 });
    assert.deepEqual(await rpc('like_counts', [['menu:101', 'review:x']]), { 'menu:101': 1, 'review:x': 1 });
    await assert.rejects(() => db.query('select * from private.likes'), /permission denied/i);
  } finally {
    await db.close();
  }
});
