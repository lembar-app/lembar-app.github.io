import { test } from 'node:test';
import assert from 'node:assert/strict';
import { span, summary, cardPlan } from '../app/js/logic/monthly.js';
import { ribbonColor, contrast, mainColor } from '../app/js/logic/card.js';

let n = 0;
const read = (title, startedOn, finishedOn, more = {}) => ({
  book: { id: title, title },
  reading: { id: `r-${title}`, status: 'finished', startedOn, finishedOn, lastSessionOn: null, rating: null, createdAt: ++n, updatedAt: n, ...more },
});
const month = (readings, sessions = [], m = '2026-12') => summary({ month: m, readings, sessions });
const bars = r => r.weeks.map(w => w.bars.map(b => `${b.bookId}${b.before ? '<' : ''}${b.from}-${b.to}${b.after ? '>' : ''}@${b.row}`).join(' '));

test('which days a ribbon covers', () => {
  const s = (status, startedOn, finishedOn, lastSessionOn = null) => { const x = span({ status, startedOn, finishedOn, lastSessionOn }); return x && `${x.from}/${x.to}`; };
  assert.equal(s('finished', '2026-12-05', '2026-12-20'), '2026-12-05/2026-12-20');
  assert.equal(s('finished', null, '2026-12-20'), '2026-12-20/2026-12-20');                      // cover on the finish date only
  assert.equal(s('finished', '2026-12-05', null, '2026-12-09'), '2026-12-05/2026-12-09');       // finish date not remembered
  assert.equal(s('reading', '2026-12-05', null, '2026-12-09'), '2026-12-05/2026-12-09');
  assert.equal(s('reading', '2026-12-05', null), '2026-12-05/2026-12-05');
  assert.equal(s('dropped', null, null), null);
  assert.equal(s('want', null, null), null);
});

test('ribbons go on over weeks and months, with the rating where they end', () => {
  const r = month([read('A', '2026-11-20', '2026-12-08', { rating: 92 })]);      // December 2026 starts on a Tuesday
  assert.deepEqual(bars(r), ['A<1-6>@0', 'A<0-1@0', '', '', '']);
  assert.deepEqual(r.weeks.map(w => w.bars[0]?.rating), [null, 92, undefined, undefined, undefined]);
  const nov = month([read('A', '2026-11-20', '2026-12-08', { rating: 92 })], [], '2026-11');
  assert.deepEqual(bars(nov), ['', '', '', 'A4-6>@0', 'A<0-6>@0', 'A<0-0>@0']);      // six weeks
  assert.deepEqual([nov.finished.length, r.finished.length], [0, 1]);
});

test('ribbons that share a day are stacked, and a free row is used again', () => {
  const r = month([read('C', '2026-12-10', '2026-12-13'), read('A', '2026-12-07', '2026-12-09'), read('B', '2026-12-08', '2026-12-12'), read('D', '2026-12-09', '2026-12-09')]);
  assert.equal(bars(r)[1], 'A0-2@0 B1-5@1 D2-2@2 C3-6@0');
  assert.equal(r.weeks[1].rows, 3);
});

test('a book still being read has a ribbon but no rating and no place in the lists', () => {
  const r = month([read('A', '2026-12-01', null, { status: 'reading', lastSessionOn: '2026-12-03', rating: 80 })]);
  assert.deepEqual([bars(r)[0], r.weeks[0].bars[0].rating, r.finished, r.dropped], ['A1-3@0', null, [], []]);
});

test('lists and totals', () => {
  const r = month([read('B', '2026-12-03', '2026-12-20'), read('A', null, '2026-12-04'), read('S', '2026-12-01', '2026-12-06', { status: 'dropped' }), read('Lama', '2026-10-01', '2026-10-06')],
    [{ session: { date: '2026-12-03', minutes: 20 }, pages: 12 }, { session: { date: '2026-12-03', minutes: null }, pages: null }, { session: { date: '2026-12-04', minutes: 5 }, pages: 3 }]);
  assert.deepEqual(r.finished.map(x => x.book.id), ['A', 'B']);
  assert.deepEqual(r.dropped.map(x => x.book.id), ['S']);
  assert.deepEqual(r.totals, { books: 2, pages: 15, minutes: 25, days: 2 });
  assert.deepEqual(month([]).totals, { books: 0, pages: 0, minutes: 0, days: 0 });
});

test('white text is readable on every ribbon', () => {
  for (const c of ['#ffffff', '#ffee00', '#7a2e4d', '#000000', '#88aa99']) assert.ok(contrast(ribbonColor(c), '#ffffff') >= 4.5, c);
  assert.equal(ribbonColor('#7a2e4d'), '#7a2e4d');      // dark enough already
});

test('the main colour of a cover', () => {
  const px = (...parts) => parts.flatMap(([n, ...c]) => Array.from({ length: n }, () => [...c, 255])).flat();
  assert.equal(mainColor(px([60, 28, 79, 107], [40, 242, 215, 160])), '#1c4f6b');
  assert.equal(mainColor(px([75, 250, 250, 250], [25, 200, 30, 40])), '#c81e28');      // a red title on a white cover
  assert.equal(mainColor(px([100, 250, 250, 250])), '#fafafa');
});

test('days with a session are marked per week', () => {
  const r = month([], [{ session: { date: '2026-12-03', minutes: 20 }, pages: 12 }]);
  assert.deepEqual(r.weeks.map(w => [...w.read]), [['2026-12-03'], [], [], [], []]);
});

test('every month fits on the card', () => {
  const room = 1920 - 500 - 196 - 70;      // as monthcard.js uses it
  for (const weeks of [4, 5, 6]) for (let r = 0; r <= 7; r++) for (const finished of [0, 1, 4, 5, 8, 9, 30]) for (const dropped of [0, 1, 8, 20]) for (let photos = 0; photos <= 4; photos++) {
    const p = cardPlan({ rows: Array(weeks).fill(r), finished, dropped, photos, room });
    assert.ok(p.height <= room, JSON.stringify({ weeks, r, finished, dropped, photos, height: p.height }));
  }
  const usual = cardPlan({ rows: [1, 2, 2, 1, 1], finished: 4, dropped: 1, photos: 0, room });
  assert.ok(usual.lane >= 58 && usual.cap === 8, JSON.stringify(usual));
  const full = cardPlan({ rows: [1, 2, 2, 2, 2, 1], finished: 8, dropped: 0, photos: 4, room });      // six weeks, eight books, four photos
  assert.ok(full.cap === 8 && full.columns, JSON.stringify(full));
});
