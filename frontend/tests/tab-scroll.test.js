import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeTabScrollLeft } from '../src/pages/customer/tabScroll.js';

test('activeTabScrollLeft centers the chip when there is room on both sides', () => {
  // 容器 300、內容 1000；chip 位於 400..500，中心 450，目標 scrollLeft = 450 - 150 = 300
  assert.equal(activeTabScrollLeft({ containerWidth: 300, scrollWidth: 1000, chipOffsetLeft: 400, chipWidth: 100 }), 300);
});

test('activeTabScrollLeft clamps to 0 near the left edge', () => {
  assert.equal(activeTabScrollLeft({ containerWidth: 300, scrollWidth: 1000, chipOffsetLeft: 16, chipWidth: 80 }), 0);
});

test('activeTabScrollLeft clamps to the maximum near the right edge', () => {
  assert.equal(activeTabScrollLeft({ containerWidth: 300, scrollWidth: 1000, chipOffsetLeft: 920, chipWidth: 80 }), 700);
});

test('activeTabScrollLeft returns 0 when there is no horizontal overflow', () => {
  assert.equal(activeTabScrollLeft({ containerWidth: 800, scrollWidth: 800, chipOffsetLeft: 300, chipWidth: 100 }), 0);
  assert.equal(activeTabScrollLeft({ containerWidth: 800, scrollWidth: 600, chipOffsetLeft: 300, chipWidth: 100 }), 0);
});

test('activeTabScrollLeft returns 0 for missing dimensions', () => {
  assert.equal(activeTabScrollLeft({ containerWidth: 300, scrollWidth: 1000, chipOffsetLeft: undefined, chipWidth: 100 }), 0);
});
