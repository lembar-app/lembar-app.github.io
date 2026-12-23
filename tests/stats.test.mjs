import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summary, yearsOf, progressColumns, unloggedPages } from '../app/js/logic/stats.js';
import { summary as monthOf } from '../app/js/logic/monthly.js';

const today = '2026-12-23';
const read = (title, finishedOn, more = {}, book = {}) => ({
  reading: { id: `r-${title}`, status: 'finished', startedOn: null, finishedOn, lastSessionOn: finishedOn, rating: null, totalPages: 100, createdAt: 1, updatedAt: 1, ...more },
  book: { id: title, title, genres: [], authors: [], totalPages: 100, ...book },
});
const ses = (date, pages, minutes = null) => ({ session: { date, minutes }, pages });
const year = (readings, sessions = [], y = '2026') => summary({ year: y, readings, sessions, today });

test('totals and months of a year', () => {
  const s = year([read('A', '2026-02-03'), read('B', '2025-12-31'), read('C', null)], [ses('2026-02-01', 30, 20), ses('2026-02-02', 20), ses('2026-03-01', null, 10)]);
  assert.deepEqual([s.books, s.pages, s.minutes, s.days, s.longest], [1, 50, 30, 3, 2]);
  assert.equal(s.parts.length, 12);
  assert.deepEqual(s.parts[1], { key: '2026-02', books: 1, pages: 50, minutes: 20 });
  assert.equal(summary({ year: '2026', readings: [], sessions: [], today: '2026-03-05' }).parts.length, 3);      // no months that are still to come
});

test('R8: a finished book without sessions counts its pages once, on the finish date', () => {
  const old = read('A', '2026-02-03', { lastSessionOn: null, totalPages: null }, { totalPages: 250 });
  assert.equal(unloggedPages(old), 250);
  assert.equal(unloggedPages(read('B', '2026-02-03')), 0);
  assert.equal(unloggedPages(read('C', '2026-02-03', { lastSessionOn: null, status: 'dropped' })), 0);
  assert.deepEqual([year([old]).pages, year([old]).days, year([old]).parts[1].pages], [250, 0, 250]);
  assert.deepEqual(monthOf({ month: '2026-02', readings: [old], sessions: [ses('2026-02-01', 5)] }).totals, { books: 1, pages: 255, minutes: 0, days: 1 });
});

test('all time is shown per year, empty years included', () => {
  const s = year([read('A', '2023-05-01'), read('B', '2026-01-01')], [ses('2026-01-01', 10)], null);
  assert.deepEqual(s.parts.map(p => [p.key, p.books]), [['2023', 1], ['2024', 0], ['2025', 0], ['2026', 1]]);
  assert.deepEqual(yearsOf(new Set(['2026-01-01', '2024-05-05']), [read('A', '2023-05-01'), read('D', '2020-01-01', { status: 'dropped' })]), ['2026', '2024', '2023']);
});

test('F28: speed only from sessions that have pages and minutes', () => {
  const s = year([], [ses('2026-01-01', 30, 60), ses('2026-01-01', 0, 60), ses('2026-01-02', 90), ses('2026-01-03', null, 30)]);
  assert.equal(s.speed, 30);
  assert.deepEqual(s.timed, { sessions: 3, of: 4, perDay: 75 });
  assert.equal(year([], [ses('2026-01-01', 30)]).speed, null);
});

test('ratings, genres and authors', () => {
  const s = year([read('A', '2026-01-01', { rating: 100 }, { genres: ['Fiksi', 'Sejarah'], authors: ['X'] }), read('B', '2026-01-02', { rating: 89 }, { genres: ['fiksi'], authors: ['X'] }), read('C', '2026-01-03', { rating: 80 }, { authors: ['Y'] }), read('D', '2026-01-04')]);
  assert.deepEqual(s.ratings, [{ value: 10, count: 1 }, { value: 9, count: 0 }, { value: 8, count: 2 }]);
  assert.deepEqual([s.average, s.rated], [90, 3]);
  assert.deepEqual(s.best.map(x => x.book.id), ['A', 'B', 'C']);
  assert.deepEqual(s.genres, [{ name: 'Fiksi', count: 2 }, { name: 'Sejarah', count: 1 }]);
  assert.deepEqual(s.authors, [{ name: 'X', count: 2 }]);
  assert.deepEqual([year([]).ratings, year([]).average], [[], null]);
});

test('F10: what was read of one book over time', () => {
  const page = (date, from, to) => ({ date, unit: 'page', from, to });
  assert.equal(progressColumns([page('2026-01-01', 0, 10), page('2026-01-01', 10, 20)], 100), null);
  const d = progressColumns([page('2026-01-04', 20, 50), page('2026-01-01', 0, 10), page('2026-01-01', 10, 20)], 100);
  assert.deepEqual([d.step, d.unit, d.columns.map(c => c.value)], ['day', 'page', [20, 0, 0, 30]]);
  const w = progressColumns([page('2026-01-01', 0, 10), page('2026-01-07', 10, 15), page('2026-02-20', 15, 50)], 100);
  assert.deepEqual([w.step, w.columns.length, w.columns[0].value, w.columns.at(-1).value], ['week', 8, 15, 35]);
  assert.equal(w.columns.at(-1).to, '2026-02-20');
  const m = progressColumns([page('2025-01-15', 0, 10), page('2026-01-07', 10, 15)], 100);
  assert.deepEqual([m.step, m.columns.length, m.columns[1].from, m.columns.at(-1).value], ['month', 13, '2025-02-01', 5]);
  const p = progressColumns([{ date: '2026-01-01', unit: 'percent', from: 0, to: 10 }, { date: '2026-01-02', unit: 'percent', from: 10, to: 30 }], null);
  assert.deepEqual([p.unit, p.columns.map(c => c.value)], ['percent', [10, 20]]);
});
