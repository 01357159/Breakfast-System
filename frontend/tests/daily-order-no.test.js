import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { formatOrderNo, shortOrderId } from '../src/data/orderTypes.js';

const schemaUrl = new URL('../../supabase/schema.sql', import.meta.url);
const migrationUrl = new URL('../../supabase/migrations/20261222_type_daily_order_no.sql', import.meta.url);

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

function submitArgs(n, receipt, type = 'dine-in', pickup = '10:30') {
  return [uuid(n), receipt, type === 'takeout' ? '外帶' : 'A-01', pickup, items, type, null, 'asap', null, null];
}

test('schema.sql: 內用／外帶每日單號各自從 1 遞增，重試不重複配號，owner_orders/guest_order 都回傳 dailyNo', async () => {
  const db = await createBaseDb();
  try {
    await db.exec(await readFile(schemaUrl, 'utf8'));
    await db.exec('reset role');
    await db.exec('set role anon');
    const call = rpc(db);
    const receiptA = 'a'.repeat(64);
    const receiptB = 'b'.repeat(64);
    const receiptC = 'c'.repeat(64);
    const receiptT = 'd'.repeat(64);

    const first = await call('submit_guest_order', submitArgs(1, receiptA));
    const second = await call('submit_guest_order', submitArgs(2, receiptB));
    const takeout = await call('submit_guest_order', submitArgs(4, receiptT, 'takeout'));
    assert.equal(first.dailyNo, 1);
    assert.equal(second.dailyNo, 2);
    assert.equal(takeout.dailyNo, 1);

    // 同一收據重試回傳原訂單與原單號，不佔用下一個號碼
    const retry = await call('submit_guest_order', submitArgs(1, receiptA));
    assert.equal(retry.dailyNo, 1);
    const takeoutRetry = await call('submit_guest_order', submitArgs(4, receiptT, 'takeout'));
    assert.equal(takeoutRetry.dailyNo, 1);
    const third = await call('submit_guest_order', submitArgs(3, receiptC));
    assert.equal(third.dailyNo, 3);

    assert.equal((await call('guest_order', [uuid(2), receiptB])).dailyNo, 2);
    const batch = await call('guest_orders', [
      pgArray([uuid(1), uuid(2), uuid(4)]), pgArray([receiptA, receiptB, receiptT]),
    ]);
    assert.deepEqual(batch.map((o) => o.dailyNo), [1, 2, 1]);

    await db.exec('reset role');
    const ownerId = uuid(99);
    await db.query('insert into auth.users(id) values ($1)', [ownerId]);
    await db.query('insert into private.owners(user_id) values ($1)', [ownerId]);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerId]);
    await db.exec('set role authenticated');
    const owned = await call('owner_orders');
    assert.deepEqual(owned.map((o) => o.dailyNo).sort(), [1, 1, 2, 3]);
  } finally {
    await db.close();
  }
});

test('migration: 回填既有訂單（依台北日期與 order_type 分組排序）、更新計數器且可重複套用', async () => {
  const db = await createBaseDb();
  try {
    await db.exec(await readFile(schemaUrl, 'utf8'));
    const migration = await readFile(migrationUrl, 'utf8');

    // 造出舊資料（daily_no 為 null）：昨天兩筆內用、今天兩筆內用＋一筆外帶，含同時間以 id 決定順序
    await db.query(
      `insert into private.orders(id,receipt_hash,seat,pickup_time,items,total,mode,order_type,daily_no,created_at) values
        ($1,'r1','A-01','10:00','[]',25,'DINE_IN','dine-in',null,'2025-01-01 09:00:00+08'),
        ($2,'r2','A-02','10:00','[]',25,'DINE_IN','dine-in',null,'2025-01-01 08:00:00+08'),
        ($3,'r3','A-03','10:00','[]',25,'DINE_IN','dine-in',null,'2025-01-02 08:00:00+08'),
        ($4,'r4','A-04','10:00','[]',25,'DINE_IN','dine-in',null,'2025-01-02 08:00:00+08'),
        ($5,'r5','外帶','10:00','[]',25,'TAKEOUT','takeout',null,'2025-01-02 08:00:00+08')`,
      [uuid(11), uuid(12), uuid(13), uuid(14), uuid(15)],
    );

    const ids = [uuid(11), uuid(12), uuid(13), uuid(14), uuid(15)];
    const readNos = async () => (await db.query(
      'select daily_no from private.orders where id = any($1) order by id', [ids],
    )).rows.map((r) => r.daily_no);

    await db.exec(migration);
    assert.deepEqual(await readNos(), [2, 1, 1, 2, 1]);
    const counters = (await db.query(
      'select day::text as day, order_type, last_no from private.daily_type_counters order by day, order_type',
    )).rows;
    assert.deepEqual(counters, [
      { day: '2025-01-01', order_type: 'dine-in', last_no: 2 },
      { day: '2025-01-02', order_type: 'dine-in', last_no: 2 },
      { day: '2025-01-02', order_type: 'takeout', last_no: 1 },
    ]);

    // 可重複套用，不重複編號、不歸零
    await db.exec(migration);
    assert.deepEqual(await readNos(), [2, 1, 1, 2, 1]);
    const counterAgain = (await db.query(
      "select order_type, last_no from private.daily_type_counters where day = '2025-01-02' order by order_type",
    )).rows;
    assert.deepEqual(counterAgain, [
      { order_type: 'dine-in', last_no: 2 },
      { order_type: 'takeout', last_no: 1 },
    ]);

    // migration 後的新訂單從各類型當日計數器接續（今天不是 2025-01-0x，應各自從 1 開始）
    await db.exec('reset role');
    await db.exec('set role anon');
    const created = await rpc(db)('submit_guest_order', submitArgs(21, 'e'.repeat(64)));
    assert.equal(created.dailyNo, 1);
    const createdTakeout = await rpc(db)('submit_guest_order', submitArgs(22, 'f'.repeat(64), 'takeout'));
    assert.equal(createdTakeout.dailyNo, 1);
    const createdDineIn = await rpc(db)('submit_guest_order', submitArgs(23, '1'.repeat(64)));
    assert.equal(createdDineIn.dailyNo, 2);
  } finally {
    await db.close();
  }
});

test('formatOrderNo: 有 dailyNo 依類型顯示 D01／T01，沒有時退回 shortOrderId', () => {
  assert.equal(formatOrderNo({ dailyNo: 12, orderId: uuid(1) }), 'D12');
  assert.equal(formatOrderNo({ dailyNo: 5, orderType: 'takeout' }), 'T05');
  assert.equal(formatOrderNo({ dailyNo: 1, mode: 'DINE_IN' }), 'D01');
  assert.equal(formatOrderNo({ dailyNo: 123, mode: 'TAKEOUT' }), 'T123');
  assert.equal(formatOrderNo({ dailyNo: 0, orderId: uuid(1) }), 'D00');
  const legacy = { orderId: '5bb5fb2c-ba76-418f-ace1-b4cd6204dc14' };
  assert.equal(formatOrderNo(legacy), shortOrderId(legacy.orderId));
  assert.equal(formatOrderNo({ orderId: 'ORD-841764zu1' }), '#764zu1');
  assert.equal(formatOrderNo(null), '');
});
