import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import {
  buildMonthlyReport, normalizeReport, niceMax, shiftMonth, isEmptyReport, daysInMonth,
} from '../src/data/statisticsReport.js';

const schemaUrl = new URL('../../supabase/schema.sql', import.meta.url);
const migrationUrl = new URL('../../supabase/migrations/20261220_monthly_report.sql', import.meta.url);

const uuid = (n) => `80000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const clientUuid = (n) => `81000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('monthly_report counts completed revenue only, uses Taipei created_at months and owner-only access', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create table auth.identities (user_id uuid, provider text);
      create function auth.uid() returns uuid language sql as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
    await db.exec(await readFile(schemaUrl, 'utf8'));
    // migration 需可在 schema.sql 之上重複套用
    const migration = await readFile(migrationUrl, 'utf8');
    await db.exec(migration);
    await db.exec(migration);

    const owner = uuid(1);
    const customer = uuid(2);
    const receipt = 'a'.repeat(64);
    await db.exec('reset role');
    await db.query('insert into auth.users values ($1),($2)', [owner, customer]);
    await db.query('insert into private.owners values ($1)', [owner]);

    const asUser = async (role, id = '') => {
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
      await db.exec(`set role ${role}`);
    };
    const rpc = async (name, args = []) => (await db.query(
      `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) as data`, args)).rows[0].data;

    const eggs = (qty) => JSON.stringify([{ id: 101, name: '蛋餅', price: 25, qty }]);
    const mixed = JSON.stringify([
      { id: 101, name: '蛋餅', price: 25, qty: 1 },
      { id: 702, name: '紅茶 (中)', price: 15, qty: 2 },
    ]);

    await asUser('anon');
    const submit = (n, items) => rpc('submit_guest_order', [uuid(10 + n), receipt, 'A-01', '10:30', items, 'dine-in', null, 'asap']);
    await submit(1, eggs(2));   // 50, completed, Dec 10
    await submit(2, mixed);     // 55, completed, Dec 10
    await submit(3, eggs(1));   // 25, pending,   Dec 11
    await submit(4, eggs(1));   // 25, rejected,  Dec 12
    await submit(5, eggs(1));   // 25, completed, 2026-12-31T16:00Z = Jan 1 Taipei
    await submit(6, eggs(1));   // 25, completed, 2026-11-30T16:30Z = Dec 1 Taipei

    await db.exec('reset role');
    const setOrder = (n, status, createdAt) => db.query(
      'update private.orders set status = $1, created_at = $2 where id = $3', [status, createdAt, uuid(10 + n)]);
    await setOrder(1, 'completed', '2026-12-10T02:00:00Z');
    await setOrder(2, 'completed', '2026-12-10T03:00:00Z');
    await setOrder(3, 'pending', '2026-12-11T02:00:00Z');
    await setOrder(4, 'rejected', '2026-12-12T02:00:00Z');
    await setOrder(5, 'completed', '2026-12-31T16:00:00Z');
    await setOrder(6, 'completed', '2026-11-30T16:30:00Z');

    // 菜單（一般餐點 101、702）與按讚：套餐 9001 不在菜單內，另列 mostLikedCombo
    await asUser('authenticated', owner);
    await rpc('save_menu', [JSON.stringify([{ id: 101, name: '蛋餅' }, { id: 702, name: '紅茶 (中)' }])]);
    await asUser('anon');
    const like = (key, n) => rpc('toggle_like', [key, clientUuid(n)]);
    await like('menu:101', 1); await like('menu:101', 2); await like('menu:101', 3);
    await like('menu:702', 1);
    await like('menu:9001', 1); await like('menu:9001', 2); await like('menu:9001', 3);
    await db.exec('reset role');
    await db.query("update private.likes set created_at = '2026-12-15T04:00:00Z'");
    await db.query("update private.likes set created_at = '2026-12-31T17:00:00Z' where target_key = 'menu:101' and client_id = $1", [clientUuid(3)]);

    // 權限：匿名無法執行、非店家被拒
    await asUser('anon');
    await assert.rejects(() => rpc('monthly_report', ['2026-12-15']));
    await asUser('authenticated', customer);
    await assert.rejects(() => rpc('monthly_report', ['2026-12-15']), /需要店家權限/);

    await asUser('authenticated', owner);
    await assert.rejects(() => db.query('select public.monthly_report($1::date)', [null]), /月份無效/);

    const dec = await rpc('monthly_report', ['2026-12-15']);
    assert.equal(dec.month, '2026-12');
    assert.equal(Number(dec.totalRevenue), 130); // 50 + 55 + 25；pending／rejected 不計
    assert.equal(dec.orderCount, 5);
    assert.equal(dec.completedCount, 3);
    assert.equal(dec.daily.length, 31);
    assert.equal(Number(dec.daily[0].revenue), 25);   // Dec 1（Taipei）
    assert.equal(Number(dec.daily[9].revenue), 105);  // Dec 10
    assert.equal(Number(dec.daily[10].revenue), 0);   // pending 不計
    assert.equal(dec.daily[10].orders, 1);
    assert.equal(dec.items[0].name, '蛋餅');
    assert.equal(Number(dec.items[0].qty), 4);
    assert.equal(Number(dec.items[0].sales), 100);
    assert.equal(dec.items[1].name, '紅茶 (中)');
    assert.equal(Number(dec.items[1].sales), 30);
    assert.deepEqual(dec.mostLiked, { id: '101', name: '蛋餅', likes: 2 }); // 第三個讚在 1 月
    assert.deepEqual(dec.mostLikedCombo, { id: '9001', likes: 3 });

    const jan = await rpc('monthly_report', ['2027-01-01']);
    assert.equal(Number(jan.totalRevenue), 25);
    assert.equal(jan.orderCount, 1);
    assert.deepEqual(jan.mostLiked, { id: '101', name: '蛋餅', likes: 1 });
    assert.equal(jan.mostLikedCombo, null);

    const nov = await rpc('monthly_report', ['2026-11-20']);
    assert.equal(nov.orderCount, 0);
    assert.equal(Number(nov.totalRevenue), 0);
    assert.equal(nov.daily.length, 30);
    assert.deepEqual(nov.items, []);
    assert.equal(nov.mostLiked, null);
  } finally {
    await db.close();
  }
});

test('report helpers: niceMax, month math, local fallback and empty detection', () => {
  assert.equal(niceMax(0), 100);
  assert.equal(niceMax(130), 200);
  assert.equal(niceMax(480), 500);
  assert.equal(niceMax(5000), 5000);
  assert.equal(niceMax(5001), 10000);
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(daysInMonth('2026-02'), 28);

  const orders = [
    { createdDate: '2026-12-10', status: 'completed', totalPrice: 50, items: [{ id: 101, name: '蛋餅', qty: 2, subtotal: 50 }] },
    { createdDate: '2026-12-10', status: 'pending', totalPrice: 25, items: [{ id: 101, name: '蛋餅', qty: 1, subtotal: 25 }] },
    { createdDate: '2026-11-30', status: 'completed', totalPrice: 99, items: [] },
  ];
  const report = buildMonthlyReport(orders, '2026-12');
  assert.equal(report.totalRevenue, 50);
  assert.equal(report.orderCount, 2);
  assert.equal(report.completedCount, 1);
  assert.equal(report.daily.length, 31);
  assert.equal(report.daily[9].revenue, 50);
  assert.deepEqual(report.items, [{ id: '101', name: '蛋餅', qty: 2, sales: 50 }]);
  assert.equal(isEmptyReport(buildMonthlyReport([], '2026-12')), true);
  assert.equal(isEmptyReport(report), false);

  const normalized = normalizeReport({ totalRevenue: '130', orderCount: 3, items: [{ id: 1, name: 'x', qty: '2', sales: '10' }] }, '2026-12');
  assert.equal(normalized.totalRevenue, 130);
  assert.equal(normalized.daily.length, 31);
  assert.equal(normalized.items[0].sales, 10);
  assert.equal(normalized.mostLiked, null);
});
