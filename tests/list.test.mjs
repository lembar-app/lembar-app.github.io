import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateList, place, gridPlan, LIST_TITLE_MAX } from '../app/js/logic/list.js';

test('F22: name and kind of a list', () => {
  assert.deepEqual(validateList({ title: '  Buku \n favorit ', kind: 'plain', items: ['x'] }), { title: 'Buku favorit', kind: 'plain' });
  for (const bad of [{ title: ' ', kind: 'plain' }, { title: 'a'.repeat(LIST_TITLE_MAX + 1), kind: 'ranked' }, { title: 'a', kind: 'constructor' }, undefined]) assert.throws(() => validateList(bad), { code: 'VALIDATION_FAILED' });
});

test('adding and moving never doubles a book', () => {
  const a = ['1', '2', '3'];
  assert.deepEqual(place(a, '4'), ['1', '2', '3', '4']);
  assert.deepEqual(place(a, '3', 0), ['3', '1', '2']);
  assert.deepEqual(place(a, '1', 1), ['2', '1', '3']);
  assert.deepEqual(place(a, '1', 99), ['2', '3', '1']);
  assert.deepEqual(place(a, '2', -5), ['2', '1', '3']);
  assert.deepEqual(a, ['1', '2', '3']);
});

test('the covers of a plain list fit on the card, whatever their number', () => {
  const [width, height] = [950, 1100];
  for (let n = 1; n <= 200; n++) {
    const p = gridPlan(n, width, height);
    assert.ok(p.columns * p.w + (p.columns - 1) * p.gap <= width, `lebar ${n}`);
    assert.ok(p.rows * p.row - p.gap <= height, `tinggi ${n}`);
    assert.ok(p.shown === n ? p.rows * p.columns >= n : p.shown + 1 === p.rows * p.columns, `jumlah ${n}`);
  }
  assert.equal(gridPlan(12, width, height).shown, 12);
  assert.deepEqual([gridPlan(4, width, height).columns, gridPlan(4, width, height).rows], [2, 2]);
});
