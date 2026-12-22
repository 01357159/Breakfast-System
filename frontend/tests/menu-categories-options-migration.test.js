import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const schemaUrl = new URL('../../supabase/schema.sql', import.meta.url);
const migrationUrl = new URL('../../supabase/migrations/20261222_menu_categories_options.sql', import.meta.url);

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

const seedItems = [
  { id: 101, category: 'omelet', name: '原味蛋餅', price: 25, optionGroups: [additions(101)] },
  { id: 305, category: 'burger', name: '法式(甜)土司', price: 35, description: '抹醬：奶油/草莓/花生/椰香/巧克力', optionGroups: [additions(305)] },
  { id: 306, category: 'burger', name: '法式(鹹)土司', price: 40, description: '火腿或培根', optionGroups: [additions(306)] },
  { id: 321, category: 'burger', name: '總匯(豬肉)蛋', price: 65 },
  { id: 323, category: 'burger', name: '總匯(里肌)蛋', price: 70 },
  { id: 501, category: 'signature', name: '鐵板麵', price: 40, description: '黑胡椒/蘑菇鐵板麵', optionGroups: [additions(501)] },
  { id: 601, category: 'snacks', name: '荷包蛋 (全熟)', price: 15, optionGroups: [additions(601)] },
  { id: 99999, category: 'burger', name: '別人的測試品項', price: 10 },
];

test('menu categories/options migration updates id=1 only, preserves order and is rerunnable', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create table auth.identities (user_id uuid, provider text);
      create function auth.uid() returns uuid language sql as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
    await db.exec(await readFile(schemaUrl, 'utf8'));
    // 模擬線上已有資料（含其他品項）
    await db.query('insert into private.menu_document(id, items) values (1, $1)', [JSON.stringify(seedItems)]);

    const migration = await readFile(migrationUrl, 'utf8');
    await db.exec(migration);
    const first = (await db.query('select items from private.menu_document where id = 1')).rows[0].items;
    await db.exec(migration);
    const items = (await db.query('select items from private.menu_document where id = 1')).rows[0].items;
    assert.deepEqual(items, first, '重跑結果需一致');
    assert.equal((await db.query('select count(*)::int as n from private.menu_document')).rows[0].n, 1);

    assert.deepEqual(items.map((item) => String(item.id)), seedItems.map((item) => String(item.id)));
    const byId = Object.fromEntries(items.map((item) => [String(item.id), item]));

    for (const id of ['305', '306', '321', '323']) {
      assert.equal(byId[id].category, 'toast', id);
    }
    assert.equal(byId['101'].category, 'omelet');
    assert.deepEqual(byId['101'].optionGroups, [additions(101)]);
    assert.deepEqual(byId['99999'], { id: 99999, category: 'burger', name: '別人的測試品項', price: 10 });

    assert.equal('optionGroups' in byId['601'], false, 'snacks 移除 optionGroups');
    assert.equal(byId['321'].optionGroups, undefined);

    const expectedGroups = {
      501: {
        groupId: 'opt-group-501-flavor', name: '口味',
        choices: [
          ['choice-501-blackpepper', '黑胡椒'], ['choice-501-mushroom', '蘑菇'],
        ],
        description: '現點現炒鐵板麵',
      },
      305: {
        groupId: 'opt-group-305-spread', name: '抹醬',
        choices: [
          ['choice-305-butter', '奶油'], ['choice-305-strawberry', '草莓'],
          ['choice-305-peanut', '花生'], ['choice-305-coconut', '椰香'],
          ['choice-305-chocolate', '巧克力'],
        ],
        description: '法式吐司搭配自選抹醬',
      },
      306: {
        groupId: 'opt-group-306-flavor', name: '口味',
        choices: [['choice-306-ham', '火腿'], ['choice-306-bacon', '培根']],
        description: '法式吐司搭配火腿或培根',
      },
    };
    for (const [id, config] of Object.entries(expectedGroups)) {
      const item = byId[id];
      assert.equal(item.description, config.description, id);
      assert.equal(item.optionGroups.length, 2, `${id} 重跑不可重複群組`);
      const [flavorGroup, additionsGroup] = item.optionGroups;
      assert.equal(flavorGroup.id, config.groupId);
      assert.equal(flavorGroup.name, config.name);
      assert.equal(flavorGroup.type, 'single');
      assert.equal(flavorGroup.required, true);
      assert.deepEqual(
        flavorGroup.choices.map((c) => [c.id, c.label, c.priceDelta]),
        config.choices.map(([choiceId, label]) => [choiceId, label, 0]),
      );
      assert.deepEqual(additionsGroup, additions(Number(id)));
    }
  } finally {
    await db.close();
  }
});
