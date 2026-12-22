import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const schemaUrl = new URL('../../supabase/schema.sql', import.meta.url);
const migrationsUrl = new URL('../../supabase/migrations/', import.meta.url);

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

async function migrationFiles() {
  return (await readdir(migrationsUrl)).filter(name => name.endsWith('.sql')).sort();
}

const uuid = (n) => `60000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const pgArray = (values) => `{${values.join(',')}}`;

test('migrations apply in filename order on top of schema, are rerunnable, and expose menu/guest_orders/cancelled', async () => {
  const db = await createBaseDb();
  try {
    await db.exec(await readFile(schemaUrl, 'utf8'));
    const files = await migrationFiles();
    assert.ok(files.indexOf('20261216_order_notes.sql') < files.indexOf('20261217_guest_cancel_modify.sql'));
    assert.ok(files.indexOf('20261217_guest_cancel_modify.sql') < files.indexOf('20261218_guest_orders_batch.sql'));
    assert.ok(files.indexOf('20261218_guest_orders_batch.sql') <= files.indexOf('20261218_menu_storage.sql'));

    const migrations = await Promise.all(files.map(name => readFile(new URL(name, migrationsUrl), 'utf8')));
    for (const sql of migrations) await db.exec(sql);
    // 可重複套用
    for (const sql of migrations) await db.exec(sql);

    const fnExists = async (signature) => Boolean((await db.query(
      'select to_regprocedure($1) as fn', [signature])).rows[0].fn);
    for (const signature of [
      'public.guest_orders(uuid[],text[])',
      'public.get_menu()',
      'public.save_menu(jsonb)',
      'public.cancel_guest_order(uuid,text)',
      'public.pay_guest_order(uuid,text)',
      'public.update_guest_order(uuid,text,jsonb,text)',
      'public.submit_guest_order(uuid,text,text,text,jsonb,text,text,text,text,uuid,text)',
    ]) {
      assert.equal(await fnExists(signature), true, signature);
    }

    const rpc = async (name, args) => (await db.query(
      `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) as data`, args)).rows[0].data;
    await db.exec('reset role');
    await db.exec('set role anon');

    assert.deepEqual(await rpc('get_menu', []), []);

    const items = JSON.stringify([{ id: 101, name: '蛋餅', price: 25, qty: 1, available: true }]);
    const receipt = 'e'.repeat(64);
    const submit = (n, itemsArg, type = 'dine-in', parent = null) => rpc('submit_guest_order', [
      uuid(n), receipt, type === 'takeout' ? '外帶' : 'A-01', '10:30', itemsArg, type, null, 'asap', null, parent,
    ]);

    await submit(1, items);
    await submit(2, items, 'takeout', uuid(1));
    await db.exec('reset role');
    await db.query("update private.orders set order_note = '測試' where id = $1", [uuid(1)]);
    await db.exec('set role anon');

    // 批次查詢：只回傳收據正確的訂單，且保留內用主單／外帶子單欄位
    const batch = await rpc('guest_orders', [
      pgArray([uuid(1), uuid(2), uuid(3)]),
      pgArray([receipt, 'f'.repeat(64), 'e'.repeat(64)]),
    ]);
    assert.equal(batch.length, 1);
    assert.equal(batch[0].orderId, uuid(1));
    assert.deepEqual(await rpc('guest_orders', [pgArray([]), pgArray([])]), []);
    await assert.rejects(() => rpc('guest_orders', [
      pgArray([uuid(1)]), pgArray([receipt, receipt]),
    ]), /訂單資料無效/);

    const all = await rpc('guest_orders', [
      pgArray([uuid(1), uuid(2)]), pgArray([receipt, receipt]),
    ]);
    assert.equal(all.length, 2);
    assert.equal(all[1].orderType, 'takeout');
    assert.equal(all[1].seat, '外帶');
    assert.equal(all[1].parentOrderId, uuid(1));

    await rpc('update_guest_order', [uuid(1), receipt, items, '少醬']);
    const saved = await rpc('guest_order', [uuid(1), receipt]);
    // 注意：guest_orders / guest_order 皆回傳 orderNote
    assert.equal(saved.orderNote, '少醬');

    const cancelled = await rpc('cancel_guest_order', [uuid(1), receipt]);
    assert.equal(cancelled.status, 'cancelled');

    // 店家端：婉拒仍是 rejected、已取消訂單不能再改狀態、菜單儲存／讀取
    await db.exec('reset role');
    const ownerId = uuid(99);
    await db.query('insert into auth.users(id) values ($1)', [ownerId]);
    await db.query('insert into private.owners(user_id) values ($1)', [ownerId]);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerId]);

    await db.exec('set role authenticated');
    await submit(4, items);
    await rpc('set_order_status', [uuid(4), 'rejected']);
    await assert.rejects(() => rpc('set_order_status', [uuid(1), 'accepted']), /狀態已變更/);
    await rpc('save_menu', [items]);
    assert.equal((await rpc('get_menu', [])).length, 1);
    await db.exec('reset role');
    await db.exec('set role anon');
    assert.equal((await rpc('get_menu', [])).length, 1);
    assert.equal((await rpc('guest_order', [uuid(4), receipt])).status, 'rejected');
    await assert.rejects(() => rpc('save_menu', [items]));

    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
    await db.exec('set role authenticated');
    await assert.rejects(() => rpc('save_menu', [items]), /需要店家權限/);
  } finally {
    await db.close();
  }
});

test('pay_guest_order marks paid, accepts pending takeout with pickup no, rejects cancelled', async () => {
  const db = await createBaseDb();
  try {
    await db.exec(await readFile(schemaUrl, 'utf8'));
    await db.exec('reset role');
    await db.exec('set role anon');
    const rpc = async (name, args = []) => (await db.query(
      `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) as data`, args)).rows[0].data;
    const receipt = 'c'.repeat(64);
    const items = JSON.stringify([{ id: 101, name: '蛋餅', price: 25, qty: 1 }]);
    await rpc('submit_guest_order', [uuid(21), receipt, '外帶', '10:30', items, 'takeout', null, 'asap']);
    const paid = await rpc('pay_guest_order', [uuid(21), receipt]);
    assert.equal(paid.status, 'accepted');
    assert.equal(paid.paymentStatus, 'PAID');
    assert.equal(paid.pickupNo, '001');
    // 已接受的訂單再次付款只更新付款狀態，取餐序號不變
    const again = await rpc('pay_guest_order', [uuid(21), receipt]);
    assert.equal(again.status, 'accepted');
    assert.equal(again.pickupNo, '001');
    // 已取消訂單不能再付款；收據錯誤找不到訂單
    await rpc('submit_guest_order', [uuid(22), receipt, 'A-01', '10:30', items, 'dine-in', null, 'asap']);
    await rpc('cancel_guest_order', [uuid(22), receipt]);
    await assert.rejects(() => rpc('pay_guest_order', [uuid(22), receipt]), /訂單已無法付款/);
    await assert.rejects(() => rpc('pay_guest_order', [uuid(21), 'f'.repeat(64)]), /找不到訂單或收據無效/);
  } finally {
    await db.close();
  }
});

test('schema.sql alone supports guest_orders, get_menu/save_menu, and cancelled status', async () => {
  const db = await createBaseDb();
  try {
    await db.exec(await readFile(schemaUrl, 'utf8'));
    await db.exec('reset role');
    await db.exec('set role anon');
    const rpc = async (name, args = []) => (await db.query(
      `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) as data`, args)).rows[0].data;
    assert.deepEqual(await rpc('get_menu'), []);

    const receipt = 'd'.repeat(64);
    const items = JSON.stringify([{ id: 101, name: '蛋餅', price: 25, qty: 1 }]);
    await rpc('submit_guest_order', [uuid(11), receipt, 'A-01', '10:30', items, 'dine-in', null, 'asap']);
    const batch = await rpc('guest_orders', [pgArray([uuid(11)]), pgArray([receipt])]);
    assert.equal(batch.length, 1);
    assert.equal((await rpc('cancel_guest_order', [uuid(11), receipt])).status, 'cancelled');
  } finally {
    await db.close();
  }
});
