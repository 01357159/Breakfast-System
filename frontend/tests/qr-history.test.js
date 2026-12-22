import test from 'node:test';
import assert from 'node:assert/strict';
import { TAKEOUT_LABEL, parseQrLabels, qrUrl, removeQrItem, upsertQrItem } from '../src/pages/owner/qrHistory.js';

const qr = (label, src = `src-${label}`) => ({ label, url: `https://x/dine-in/${label}`, src });

test('upsertQrItem：新桌號插到最前面', () => {
  const list = upsertQrItem([qr('A-1')], qr('B-2'));
  assert.deepEqual(list.map((item) => item.label), ['B-2', 'A-1']);
});

test('upsertQrItem：既有桌號更新內容、不重複', () => {
  const list = upsertQrItem([qr('A-1'), qr('B-2')], qr('B-2', 'new-src'));
  assert.deepEqual(list.map((item) => item.label), ['A-1', 'B-2']);
  assert.equal(list[1].src, 'new-src');
});

test('upsertQrItem：空桌號不動清單', () => {
  const list = [qr('A-1')];
  assert.equal(upsertQrItem(list, { label: '  ' }), list);
});

test('removeQrItem：移除指定桌號，其餘保留', () => {
  const list = removeQrItem([qr('A-1'), qr('B-2')], 'A-1');
  assert.deepEqual(list.map((item) => item.label), ['B-2']);
  assert.deepEqual(removeQrItem(list, 'NOPE').map((item) => item.label), ['B-2']);
});

test('qrUrl：外帶固定標籤導向 /takeout，其餘走內用桌號路徑', () => {
  assert.equal(qrUrl('https://x', TAKEOUT_LABEL), 'https://x/takeout');
  assert.equal(qrUrl('https://x', 'A-13'), 'https://x/t/A-13');
  assert.equal(qrUrl('https://x', 'A 13'), 'https://x/t/A%2013');
});

test('parseQrLabels：容錯壞資料、去重、trim', () => {
  assert.deepEqual(parseQrLabels('["A-1"," B-2 ","A-1","",3,null]'), ['A-1', 'B-2']);
  assert.deepEqual(parseQrLabels('not json'), []);
  assert.deepEqual(parseQrLabels('{"a":1}'), []);
  assert.deepEqual(parseQrLabels(null), []);
});
