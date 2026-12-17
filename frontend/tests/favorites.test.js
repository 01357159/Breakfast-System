import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FAVORITES_KEY,
  readFavorites,
  saveFavorites,
  toggleFavorite,
  isFavorite,
  filterFavoriteItems,
} from '../src/utils/favorites.js';

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
    dump: () => Object.fromEntries(map),
  };
}

test('favorites use the dedicated favorite_menu_ids key', () => {
  assert.equal(FAVORITES_KEY, 'favorite_menu_ids');
});

test('readFavorites returns [] when missing, corrupt or not an array', () => {
  assert.deepEqual(readFavorites(fakeStorage()), []);
  assert.deepEqual(readFavorites(fakeStorage({ favorite_menu_ids: '{broken' })), []);
  assert.deepEqual(readFavorites(fakeStorage({ favorite_menu_ids: '{"101":true}' })), []);
  assert.deepEqual(readFavorites(null), []);
  const throwing = { getItem: () => { throw new Error('denied'); } };
  assert.deepEqual(readFavorites(throwing), []);
});

test('readFavorites drops invalid and duplicate ids', () => {
  const raw = JSON.stringify([101, '101', '  ', null, {}, true, 202]);
  const storage = fakeStorage({ favorite_menu_ids: raw });
  assert.deepEqual(readFavorites(storage), [101, 202]);
});

test('saveFavorites writes only favorite_menu_ids and keeps likes untouched', () => {
  const storage = fakeStorage({ breakfast_likes_v1: JSON.stringify({ 'menu:101': true }) });
  assert.equal(saveFavorites([101, 202], storage), true);
  const dump = storage.dump();
  assert.equal(dump.favorite_menu_ids, JSON.stringify([101, 202]));
  assert.equal(dump.breakfast_likes_v1, JSON.stringify({ 'menu:101': true }));
  assert.equal(dump['menu:101'], undefined);
  assert.deepEqual(readFavorites(storage), [101, 202]);
  assert.equal(saveFavorites([101], null), false);
  const failing = { setItem: () => { throw new Error('quota'); } };
  assert.equal(saveFavorites([101], failing), false);
});

test('toggleFavorite adds then removes without mutating the input list', () => {
  const current = [101];
  assert.deepEqual(toggleFavorite(202, current), [101, 202]);
  assert.deepEqual(current, [101]);
  assert.deepEqual(toggleFavorite('101', current), []);
  assert.deepEqual(toggleFavorite(101, undefined), [101]);
});

test('isFavorite matches ids by string value', () => {
  assert.equal(isFavorite(101, [101, 202]), true);
  assert.equal(isFavorite('101', [101]), true);
  assert.equal(isFavorite(303, [101, 202]), false);
  assert.equal(isFavorite(101, null), false);
});

test('filterFavoriteItems keeps only favorites still on the menu, in menu order', () => {
  const menuItems = [
    { id: 101, name: '原味蛋餅', category: 'omelet' },
    { id: 102, name: '起司蛋餅', category: 'omelet' },
    { id: 201, name: '薄片土司', category: 'toast' },
  ];
  const result = filterFavoriteItems(menuItems, [201, 999, '101']);
  assert.deepEqual(result.map((item) => item.id), [101, 201]);
  assert.deepEqual(filterFavoriteItems(menuItems, []), []);
  assert.deepEqual(filterFavoriteItems(menuItems, null), []);
  assert.deepEqual(filterFavoriteItems(null, [101]), []);
});
