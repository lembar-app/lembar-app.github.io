import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, href } from '../app/js/router.js';

test('every route parses back to itself', () => {
  for (const n of ['home', 'shelf', 'add', 'scan', 'manual', 'month', 'quotes', 'settings']) assert.deepEqual(parseRoute(href(n)), { name: n, params: {}, redirected: false });
});

test('unknown and empty addresses go to Beranda', () => {
  for (const x of ['', '#', '#/', '#/tidak-ada', '#/tambah/scan/x', null]) assert.deepEqual(parseRoute(x), { name: 'home', params: {}, redirected: true });
  assert.equal(parseRoute('#/rak/?x=1').name, 'shelf');
  assert.throws(() => href('constructor'));
});

test('the card of a month', () => {
  assert.deepEqual(parseRoute(href('monthCard', { month: '2026-12' })), { name: 'monthCard', params: { month: '2026-12' }, redirected: false });
  assert.equal(parseRoute('#/bulan/2026-12').name, 'monthOf');
});

test('pages of one book or reading carry its id', () => {
  const bookId = '3f2c0a51-0000-4000-8000-000000000001';
  assert.deepEqual(parseRoute(href('editBook', { bookId })), { name: 'editBook', params: { bookId }, redirected: false });
  assert.equal(parseRoute(href('book', { bookId })).name, 'book');
  assert.equal(parseRoute('#/putaran/r1/ubah').params.readingId, 'r1');
  assert.deepEqual(parseRoute('#/putaran/r1'), { name: 'reading', params: { readingId: 'r1' }, redirected: false });
  for (const x of ['#/buku', '#/buku/', '#/buku/a b', '#/buku/%2e%2e/ubah', '#/buku/x/hapus']) assert.ok(parseRoute(x).redirected, x);
  assert.throws(() => href('book', { bookId: '../x' }));
  assert.throws(() => href('book'));
});
