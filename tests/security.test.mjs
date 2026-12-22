import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { findViolations } from '../scripts/check-security.mjs';
import { redact, routeShape } from '../app/js/errorlog.js';

const app = f => new URL(`../app/${f}`, import.meta.url);

test('app code has no HTML-parsing or string-eval APIs (S1)', async () => {
  assert.deepEqual(await findViolations(), []);
});

test('index.html: strict CSP, no-referrer, no inline script or style (S2, S14)', async () => {
  const html = await readFile(app('index.html'), 'utf8');
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1] || '';
  for (const rule of ["default-src 'self'", "script-src 'self'", "style-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"]) assert.ok(csp.split('; ').includes(rule), rule);
  assert.doesNotMatch(csp, /unsafe|\*(?!\.us\.archive\.org)/);
  assert.match(html, /<meta name="referrer" content="no-referrer">/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>|<style|\sstyle=/);
});

test('the only vendored library is the pinned one (S7)', async () => {
  assert.deepEqual(await readdir(app('vendor')), ['zxing']);
  assert.deepEqual((await readdir(app('vendor/zxing'))).sort(), ['LICENSE.txt', 'zxing-0.23.0.min.js']);
  const hash = createHash('sha256').update(await readFile(app('vendor/zxing/zxing-0.23.0.min.js'))).digest('hex');
  assert.equal(hash, '3ede94153fb0c5b67a12d7adff6decd827c2b22714fdc6faecf27a8f20937ea6');
});

test('error log drops keys, addresses and ids (S10, S12)', () => {
  assert.equal(redact('gagal https://www.googleapis.com/books/v1/volumes?q=isbn:978&key=abc'), 'gagal [alamat]');
  assert.ok(!redact('key AIzaSyA1234567890abcdef').includes('AIza'));
  assert.equal(routeShape('#/buku/0b7f3c1e-1111-4222-8333-444455556666/ubah?q=x'), '#/buku/:id/ubah');
});
