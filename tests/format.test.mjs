import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateText, monthText, readingDates, splitList, numberOrNull } from '../app/js/logic/format.js';

test('dates for people', () => {
  assert.equal(dateText('2026-12-05'), '5 Des 2026');
  assert.equal(monthText('2026-08-31'), 'Agustus 2026');
  const d = (status, startedOn, finishedOn) => readingDates({ status, startedOn, finishedOn });
  assert.equal(d('want', null, null), 'Belum dimulai');
  assert.equal(d('reading', '2026-12-01', null), 'Sejak 1 Des 2026');
  assert.equal(d('finished', '2026-12-01', '2026-12-05'), '1 Des 2026 – 5 Des 2026');
  assert.equal(d('finished', '2026-12-05', '2026-12-05'), '5 Des 2026');
  assert.equal(d('finished', null, null), 'Tanpa tanggal');
  assert.equal(d('dropped', '2026-12-01', null), 'Mulai 1 Des 2026');
});

test('typed lists and numbers', () => {
  assert.deepEqual(splitList(' Fiksi, Sejarah ;, '), ['Fiksi', 'Sejarah']);
  assert.equal(numberOrNull(' '), null);
  assert.equal(numberOrNull('379'), 379);
  for (const bad of ['12a', '-3', '1.5']) assert.ok(Number.isNaN(numberOrNull(bad)), bad);
});
