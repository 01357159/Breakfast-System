import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const schemaUrl = new URL('../../supabase/schema.sql', import.meta.url);
const migrationUrl = new URL('../../supabase/migrations/20261222_menu_option_cleanup.sql', import.meta.url);

const additions = (id) => ({
  id: `opt-group-${id}-additions`,
  name: '加料',
  type: 'multi',
  required: false,
  choices: [
    { id: `food-add-egg-${id}`, label: '加蛋', priceDelta: 10 },
    { id: `food-add-cheese-${id}`, label: '加起司', priceDelta: 10 },
    { id: `food-add-ham-${id}`, label: '加火腿', priceDelta: 10 },
  ],
});

const spread = (id) => ({
  id: `opt-group-${id}-spread`,
  name: '抹醬',
  type: 'single',
  required: true,
  choices: [{ id: `choice-${id}-butter`, label: '奶油', priceDelta: 0 }],
});

const seedItems = [
  { id: 101, category: 'omelet', name: '原味蛋餅', price: 25, optionGroups: [additions(101)] },
  { id: 201, category: 'toast', name: '薄片土司', price: 20, optionGroups: [additions(201)] },
  { id: 202, category: 'toast', name: '厚片土司', price: 25 },
  { id: 203, category: 'toast', name: '丹麥土司', price: 30, optionGroups: [additions(203)] },
  { id: 305, category: 'toast', name: '法式(甜)土司', price: 35, optionGroups: [spread(305), additions(305)] },
  { id: 306, category: 'toast', name: '法式(鹹)土司', price: 40, optionGroups: [additions(306)] },
  { id: 401, category: 'cheese_pie', name: '果醬乳酪餅', price: 25, optionGroups: [additions(401)] },
  { id: 501, category: 'signature', name: '鐵板麵', price: 40, optionGroups: [additions(501)] },
  { id: 502, category: 'signature', name: '歐姆蛋 (火腿)', price: 35, optionGroups: [additions(502)] },
  { id: 503, category: 'signature', name: '歐姆蛋 (培根)', price: 40, optionGroups: [additions(503)] },
  { id: 504, category: 'signature', name: '歐姆蛋 (燻雞)', price: 45, optionGroups: [additions(504)] },
  { id: 99999, category: 'burger', name: '別人的測試品項', price: 10, optionGroups: [additions(99999)] },
];

test('menu option cleanup migration is idempotent and only touches target items', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create table auth.identities (user_id uuid, provider text);
      create function auth.uid() returns uuid language sql as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
    await db.exec(await readFile(schemaUrl, 'utf8'));
    await db.query('insert into private.menu_document(id, items) values (1, $1)', [JSON.stringify(seedItems)]);

    const migration = await readFile(migrationUrl, 'utf8');
    await db.exec(migration);
    const first = (await db.query('select items from private.menu_document where id = 1')).rows[0].items;
    await db.exec(migration);
    const items = (await db.query('select items from private.menu_document where id = 1')).rows[0].items;
    assert.deepEqual(items, first, '重跑結果需一致');

    assert.deepEqual(items.map((item) => String(item.id)), seedItems.map((item) => String(item.id)));
    const byId = Object.fromEntries(items.map((item) => [String(item.id), item]));

    for (const id of ['201', '202', '203', '401', '502', '503', '504']) {
      assert.deepEqual(byId[id].optionGroups, [], id);
    }
    assert.equal(byId['305'].optionGroups.length, 1);
    assert.equal(byId['305'].optionGroups[0].name, '抹醬');

    const omelet = byId['101'].optionGroups[0];
    assert.equal(omelet.name, '加料');
    assert.deepEqual(omelet.choices.map((c) => c.label), ['加起司', '加火腿']);

    assert.deepEqual(byId['306'].optionGroups, [additions(306)], '306 保留加料');
    assert.deepEqual(byId['501'].optionGroups, [additions(501)], '501 保留加料');
    assert.deepEqual(byId['99999'], seedItems.at(-1), '非目標品項不動');
  } finally {
    await db.close();
  }
});
