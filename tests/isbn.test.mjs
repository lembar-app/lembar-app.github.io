import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, isValid, fromBarcode, problem } from '../app/js/logic/isbn.js';

test('ISBN-13 with or without separators', () => {
  assert.equal(normalize('9789792248616'), '9789792248616');
  assert.equal(normalize(' 978-979-22-4861-6 '), '9789792248616');
  assert.equal(normalize('ISBN-13: 978 0 14 032872 1'), '9780140328721');
  assert.equal(normalize('978\u2013979\u201322\u20134861\u20136'), '9789792248616');
});

test('ISBN-10 becomes ISBN-13, including check digit X', () => {
  assert.equal(normalize('0140328726'), '9780140328721');
  assert.equal(normalize('0-8044-2957-x'), '9780804429573');
});

test('every single wrong digit is rejected', () => {
  const good = '9789792248616';
  for (let i = 3; i < 13; i++) for (let d = 0; d < 10; d++) {
    if (String(d) !== good[i]) assert.equal(isValid(good.slice(0, i) + d + good.slice(i + 1)), false);
  }
});

test('bad input is null, never an exception', () => {
  for (const v of [null, undefined, '', 'abc', '978', '9789792248617', '8991234567890', '0140328727', {}, 12]) assert.equal(normalize(v), null);
});

test('barcode content must be a plain 978/979 EAN-13 (S6)', () => {
  assert.equal(fromBarcode('9789792248616'), '9789792248616');
  for (const v of ['8992761111113', '0140328726', '978-979-22-4861-6', 'https://contoh.id', 9789792248616, null]) assert.equal(fromBarcode(v), null);
});

test('problem() explains what is wrong', () => {
  assert.equal(problem('9789792248616'), null);
  assert.match(problem(''), /Ketik/);
  assert.match(problem('97897922'), /Ini 8/);
  assert.match(problem('8992761111113'), /978 atau 979/);
  assert.match(problem('9789792248617'), /salah ketik/);
  assert.match(problem('laskar pelangi'), /hanya berisi angka/);
});
