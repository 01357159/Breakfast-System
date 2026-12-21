import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { formatOrderNo, shortOrderId } from '../src/data/orderTypes.js';

const schemaUrl = new URL('../../supabase/schema.sql', import.meta.url);
const migrationUrl = new URL('../../supabase/migrations/20261222_daily_order_no.sql', import.meta.url);

async function createBaseDb() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create table auth.identities (user_id uuid, provider text);
    create function auth.uid() returns uuid language sql as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
  return db;
}

const uuid = (n) => `70000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const pgArray = (values) => `{${values.join(',')}}`;
const items = JSON.stringify([{ id: 101, name: '蛋餅', price: 25, qty: 1 }]);

const rpc = (db) => async (name, args = []) => (await db.query(
  `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) as data`, args)).rows[0].data;

function submitArgs(n, receipt, pickup = '10:30') {
  return [uuid(n), receipt, 'A-01', pickup, items, 'dine-in', null, 'asap'];
}

test('schema.sql: 每日單號從 1 遞增，重試不重複配號，owner_orders/guest_order 都回傳 dailyNo', async () => {
  const db = await createBaseDb();
  try {
    await db.exec(await readFile(schemaUrl, 'utf8'));
    await db.exec('reset role');
    await db.exec('set role anon');
    const call = rpc(db);
    const receiptA = 'a'.repeat(64);
    const receiptB = 'b'.repeat(64);
    const receiptC = 'c'.repeat(64);

    const first = await call('submit_guest_order', submitArgs(1, receiptA));
    const second = await call('submit_guest_order', submitArgs(2, receiptB));
    assert.equal(first.dailyNo, 1);
    assert.equal(second.dailyNo, 2);

    // 同一收據重試回傳原訂單與原單號，不佔用下一個號碼
    const retry = await call('submit_guest_order', submitArgs(1, receiptA));
    assert.equal(retry.dailyNo, 1);
    const third = await call('submit_guest_order', submitArgs(3, receiptC));
    assert.equal(third.dailyNo, 3);

    assert.equal((await call('guest_order', [uuid(2), receiptB])).dailyNo, 2);
    const batch = await call('guest_orders', [
      pgArray([uuid(1), uuid(2)]), pgArray([receiptA, receiptB]),
    ]);
    assert.deepEqual(batch.map((o) => o.dailyNo), [1, 2]);

    await db.exec('reset role');
    const ownerId = uuid(99);
    await db.query('insert into auth.users(id) values ($1)', [ownerId]);
    await db.query('insert into private.owners(user_id) values ($1)', [ownerId]);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerId]);
    await db.exec('set role authenticated');
    const owned = await call('owner_orders');
    assert.deepEqual(owned.map((o) => o.dailyNo).sort(), [1, 2, 3]);
  } finally {
    await db.close();
  }
});

test('migration: 回填既有訂單（依台北日期分組排序）、更新計數器且可重複套用', async () => {
  const db = await createBaseDb();
  try {
    await db.exec(await readFile(schemaUrl, 'utf8'));
    const migration = await readFile(migrationUrl, 'utf8');

    // 造出舊資料（daily_no 為 null）：昨天兩筆、今天兩筆，含同時間以 id 決定順序
    await db.query(
      `insert into private.orders(id,receipt_hash,seat,pickup_time,items,total,mode,daily_no,created_at) values
        ($1,'r1','A-01','10:00','[]',25,'DINE_IN',null,'2025-01-01 09:00:00+08'),
        ($2,'r2','A-02','10:00','[]',25,'DINE_IN',null,'2025-01-01 08:00:00+08'),
        ($3,'r3','A-03','10:00','[]',25,'DINE_IN',null,'2025-01-02 08:00:00+08'),
        ($4,'r4','A-04','10:00','[]',25,'DINE_IN',null,'2025-01-02 08:00:00+08')`,
      [uuid(11), uuid(12), uuid(13), uuid(14)],
    );

    await db.exec(migration);
    const rows = (await db.query(
      'select id, daily_no from private.orders where id = any($1) order by id',
      [[uuid(11), uuid(12), uuid(13), uuid(14)]],
    )).rows;
    assert.deepEqual(rows.map((r) => r.daily_no), [2, 1, 1, 2]);
    const counters = (await db.query(
      'select day::text as day, last_no from private.daily_counters order by day',
    )).rows;
    assert.deepEqual(counters, [
      { day: '2025-01-01', last_no: 2 },
      { day: '2025-01-02', last_no: 2 },
    ]);

    // 可重複套用，不重複編號、不歸零
    await db.exec(migration);
    const again = (await db.query(
      'select daily_no from private.orders where id = any($1) order by id',
      [[uuid(11), uuid(12), uuid(13), uuid(14)]],
    )).rows;
    assert.deepEqual(again.map((r) => r.daily_no), [2, 1, 1, 2]);
    const counterAgain = (await db.query(
      "select last_no from private.daily_counters where day = '2025-01-02'",
    )).rows[0].last_no;
    assert.equal(counterAgain, 2);

    // migration 後的新訂單從當日計數器接續（今天不是 2025-01-0x，應從 1 開始）
    await db.exec('reset role');
    await db.exec('set role anon');
    const created = await rpc(db)('submit_guest_order', submitArgs(21, 'e'.repeat(64)));
    assert.equal(created.dailyNo, 1);
  } finally {
    await db.close();
  }
});

test('formatOrderNo: 有 dailyNo 顯示 #N，沒有時退回 shortOrderId', () => {
  assert.equal(formatOrderNo({ dailyNo: 12, orderId: uuid(1) }), '#12');
  assert.equal(formatOrderNo({ dailyNo: 0, orderId: uuid(1) }), '#0');
  const legacy = { orderId: '5bb5fb2c-ba76-418f-ace1-b4cd6204dc14' };
  assert.equal(formatOrderNo(legacy), shortOrderId(legacy.orderId));
  assert.equal(formatOrderNo({ orderId: 'ORD-841764zu1' }), '#764zu1');
  assert.equal(formatOrderNo(null), '');
});
