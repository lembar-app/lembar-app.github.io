import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clipText, wrapText, fitText, cardColors, contrast, cardDates, cardFileName } from '../app/js/logic/card.js';

const width = t => [...t].length;      // every letter is 1 wide

test('a review is cut between words', () => {
  assert.equal(clipText('  pendek\n saja '), 'pendek saja');
  const t = clipText('kata '.repeat(100));
  assert.ok(t.length <= 240 && t.endsWith('kata…'));
  assert.equal(clipText('a'.repeat(300)).length, 240);
  assert.equal(clipText(null), '');
});

test('lines never exceed the width, and no word is lost', () => {
  const text = 'Laut tidak pernah menolak sungai mana pun yang datang kepadanya';
  const { lines, cut } = wrapText(text, 16, width);
  assert.ok(lines.every(l => width(l) <= 16) && !cut);
  assert.equal(lines.join(' '), text);
  assert.deepEqual(wrapText('satu\n\ndua tiga', 20, width).lines, ['satu', 'dua tiga']);
  assert.deepEqual(wrapText('abcdefghij kl', 4, width).lines, ['abcd', 'efgh', 'ij', 'kl']);
  assert.deepEqual(wrapText('', 10, width), { lines: [], cut: false });
});

test('too many lines end with dots inside the width', () => {
  const { lines, cut } = wrapText('satu dua tiga empat lima enam', 9, width, 2);
  assert.equal(cut, true);
  assert.deepEqual(lines, ['satu dua', 'tiga…']);
  assert.ok(width(fitText('namayangpanjangsekali', 8, width)) <= 8);
  assert.equal(fitText('pas', 3, width), 'pas');
});

test('text is readable on every cover colour', () => {
  for (const c of ['#ffffff', '#000000', '#ffee00', '#ff0000', '#00ffff', '#7a2e4d', null, 'rusak']) {
    const { bg, ink } = cardColors('sampul', c);
    assert.ok(contrast(bg, ink) >= 7, `${c}: ${contrast(bg, ink)}`);
  }
  const j = cardColors('jurnal', '#ffffff');
  assert.ok(contrast(j.bg, j.ink) >= 7);
});

test('dates are written once where they are the same', () => {
  const f = (startedOn, finishedOn, status = 'finished') => cardDates({ status, startedOn, finishedOn });
  assert.equal(f('2026-12-05', '2026-12-20'), '5 – 20 Des 2026');
  assert.equal(f('2026-11-28', '2026-12-20'), '28 Nov – 20 Des 2026');
  assert.equal(f('2025-12-28', '2026-01-03'), '28 Des 2025 – 3 Jan 2026');
  assert.equal(f('2026-12-05', '2026-12-05'), '5 Des 2026');
  assert.equal(f(null, '2026-12-05'), '5 Des 2026');
  assert.equal(f(null, null), '');
  assert.equal(f('2026-12-05', '2026-12-09', 'dropped'), 'Berhenti 9 Des 2026');
  assert.equal(f('2026-12-05', null, 'reading'), 'Dibaca sejak 5 Des 2026');
});

test('file names use plain letters', () => {
  assert.equal(cardFileName('Café: Ditemani Hujan!', 'kutipan'), 'lembar-cafe-ditemani-hujan-kutipan.png');
  assert.equal(cardFileName('日本'), 'lembar-buku.png');
});
