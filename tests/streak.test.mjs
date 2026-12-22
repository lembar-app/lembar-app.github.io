import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, addMonths, summary, isMonth, monthWeeks } from '../app/js/logic/streak.js';
import { sessionRange, durationText } from '../app/js/logic/format.js';

const today = '2026-12-22';
const back = (...n) => n.map(x => addDays(today, -x));

test('days and months roll over', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29');
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.ok(isMonth('2026-12') && !isMonth('2026-13') && !isMonth('2026-1') && !isMonth(undefined));
});

test('R18-R20: the streak', () => {
  assert.deepEqual(summary([], today), { current: 0, longest: 0, readToday: false });
  assert.deepEqual(summary(back(0), today), { current: 1, longest: 1, readToday: true });
  assert.deepEqual(summary(back(2, 0, 1, 1), today), { current: 3, longest: 3, readToday: true });      // any order, twice a day
  assert.deepEqual(summary(back(1, 2), today), { current: 2, longest: 2, readToday: false });           // today is not over yet
  assert.deepEqual(summary(back(2, 3, 4), today), { current: 0, longest: 3, readToday: false });        // a full day was missed
  assert.deepEqual(summary(back(0, 1, 5, 6, 7), today), { current: 2, longest: 3, readToday: true });
  assert.equal(summary([...back(0, 2), ...back(1)], today).current, 3);                                 // logged late closes the gap
});

test('month grid starts on Monday', () => {
  const dec = monthWeeks('2026-12');
  assert.deepEqual(dec[0], [null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  assert.equal(dec.length, 5);
  assert.equal(dec.flat().filter(Boolean).length, 31);
  assert.equal(monthWeeks('2027-02').length, 4);
  assert.equal(monthWeeks('2027-05').length, 6);
});

test('session text: pages start after the last page read', () => {
  assert.equal(sessionRange({ unit: 'page', from: 120, to: 150 }), 'hlm. 121–150');
  assert.equal(sessionRange({ unit: 'page', from: 120, to: 121 }), 'hlm. 121');
  assert.equal(sessionRange({ unit: 'page', from: 120, to: 120 }), 'hlm. 120, dibaca ulang');
  assert.equal(sessionRange({ unit: 'percent', from: 10, to: 25 }), '10%–25%');
  assert.equal(durationText(45), '45 menit');
  assert.equal(durationText(60), '1 jam');
  assert.equal(durationText(135), '2 jam 15 menit');
});
