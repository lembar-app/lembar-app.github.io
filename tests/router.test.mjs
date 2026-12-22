import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, href } from '../app/js/router.js';

test('every route parses back to itself', () => {
  for (const n of ['home', 'shelf', 'add', 'scan', 'month', 'quotes', 'settings']) assert.deepEqual(parseRoute(href(n)), { name: n, params: {}, redirected: false });
});

test('unknown and empty addresses go to Beranda', () => {
  for (const x of ['', '#', '#/', '#/tidak-ada', '#/tambah/scan/x', null]) assert.deepEqual(parseRoute(x), { name: 'home', params: {}, redirected: true });
  assert.equal(parseRoute('#/rak/?x=1').name, 'shelf');
  assert.throws(() => href('constructor'));
});
