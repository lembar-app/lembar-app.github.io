import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateBook, validateSession, changeReading, applySessions, newReading, currentOf, ratingOf, convert, progressOf, pagesOf,
  atEnd, isIsoDate, todayLocal, filterBooks, paginate,
} from '../app/js/logic/rules.js';

const today = '2026-12-22';
const fresh = (over = {}) => ({ ...newReading({ id: 'r', bookId: 'b', totalPages: 300, now: 1 }), ...over });
const session = (date, from, to, over = {}) => ({ id: `${date}-${to}`, readingId: 'r', date, unit: 'page', from, to, minutes: null, note: '', createdAt: to, ...over });
const fails = (fn, ...fields) => assert.throws(fn, e => { assert.equal(e.code, 'VALIDATION_FAILED'); assert.deepEqual(Object.keys(e.details.fields).sort(), fields.sort()); return true; });

test('dates are local calendar dates', () => {
  assert.equal(todayLocal(new Date(2026, 11, 5, 0, 10)), '2026-12-05');
  assert.ok(isIsoDate('2028-02-29'));
  for (const bad of ['2026-02-29', '2026-13-01', '22-12-2026', '', null]) assert.ok(!isIsoDate(bad), String(bad));
});

test('book drafts are cleaned and checked', () => {
  const b = validateBook({ title: '  Laut Bercerita ', authors: ['Leila S. Chudori', 'leila s. chudori', ' '], isbn13: '978-602-424-694-5', totalPages: 379, year: 2017, genreHints: ['x'] });
  assert.equal(b.title, 'Laut Bercerita');
  assert.deepEqual(b.authors, ['Leila S. Chudori']);
  assert.equal(b.isbn13, '9786024246945');
  assert.equal(b.source, 'manual');
  assert.equal(b.subtitle, null);
  assert.ok(!('genreHints' in b));
  fails(() => validateBook({ title: ' ', isbn13: '123', totalPages: 0, year: 3000, coverUrl: 'javascript:alert(1)' }), 'title', 'isbn13', 'totalPages', 'year', 'coverUrl');
  assert.deepEqual(validateBook({ totalPages: 200 }, { partial: true }), { totalPages: 200 });
  fails(() => validateBook({ title: '' }, { partial: true }), 'title');
});

test('R3: status fills its dates, and the first session starts the book', () => {
  assert.equal(changeReading(fresh(), { status: 'reading' }, [], { today }).startedOn, today);
  const done = changeReading(fresh(), { status: 'finished' }, [], { today });
  assert.equal(done.finishedOn, today);
  assert.equal(done.startedOn, null);
  const started = applySessions(fresh(), [session('2026-12-01', 0, 20)]);
  assert.deepEqual([started.status, started.startedOn, started.position, started.lastSessionOn], ['reading', '2026-12-01', 20, '2026-12-01']);
  assert.equal(changeReading(done, { status: 'reading' }, [], { today }).finishedOn, null);
});

test('R9: an unknown finish date stays unknown', () => {
  const r = changeReading(fresh(), { status: 'finished', finishedOn: null }, [], { today });
  assert.equal(r.finishedOn, null);
  assert.equal(changeReading(r, { rating: 85 }, [], { today }).finishedOn, null);
});

test('R10: no rating, review or sessions on "want"', () => {
  fails(() => changeReading(fresh(), { rating: 80 }, [], { today }), 'status');
  fails(() => changeReading(fresh({ status: 'reading', startedOn: today }), { status: 'want' }, [session(today, 0, 9)], { today }), 'status');
  fails(() => changeReading(fresh({ status: 'finished' }), { rating: 9 }, [], { today }), 'rating');
  fails(() => changeReading(fresh({ status: 'finished' }), { rating: 85.5 }, [], { today }), 'rating');
});

test('reading dates agree with each other and with the sessions', () => {
  const r = fresh({ status: 'reading', startedOn: '2026-12-01' });
  const s = [session('2026-12-05', 0, 20), session('2026-12-10', 20, 40)];
  fails(() => changeReading(r, { status: 'finished', finishedOn: '2026-11-30' }, [], { today }), 'finishedOn');
  fails(() => changeReading(r, { status: 'finished', finishedOn: '2026-12-08' }, s, { today }), 'finishedOn');
  fails(() => changeReading(r, { startedOn: '2026-12-06' }, s, { today }), 'startedOn');
  fails(() => changeReading(r, { startedOn: '2026-12-23' }, [], { today }), 'startedOn');
  assert.equal(applySessions(r, [session('2026-11-20', 0, 5), ...s]).startedOn, '2026-11-20');
});

test('a review keeps its text; spoiler needs a review', () => {
  const r = changeReading(fresh(), { status: 'finished', review: ' Bagus. ', spoiler: true }, [], { today });
  assert.deepEqual([r.review, r.spoiler], ['Bagus.', true]);
  assert.equal(changeReading(r, { review: '' }, [], { today }).spoiler, false);
  fails(() => changeReading(r, { review: 'x'.repeat(10_001) }, [], { today }), 'review');
});

test('R4: progress follows the latest date, not the latest entry', () => {
  const s = [session('2026-12-01', 0, 50, { createdAt: 9 }), session('2026-12-10', 50, 120, { createdAt: 2 })];
  assert.equal(applySessions(fresh(), s).position, 120);
  assert.equal(applySessions(fresh({ position: 120 }), s.slice(0, 1)).position, 50);
  assert.equal(applySessions(fresh({ status: 'reading', position: 50 }), []).position, 0);
});

test('R5: session positions', () => {
  const r = fresh({ status: 'reading', startedOn: '2026-12-01' });
  const s = [session('2026-12-01', 0, 50), session('2026-12-10', 50, 120)];
  const v = (input, over) => validateSession(input, { ...r, ...over }, s, { today });
  assert.deepEqual(v({ to: 150 }), { date: today, unit: 'page', from: 120, to: 150, minutes: null, note: '' });
  assert.equal(v({ to: 80, date: '2026-12-05' }).from, 50);             // logged late: starts after the session before it
  assert.equal(v({ from: 140, to: 150 }).from, 140);                    // skipped pages are fine
  assert.equal(v({ to: 120, minutes: 25 }).minutes, 25);                // re-read the same part
  fails(() => v({ to: 120 }), 'to');
  fails(() => v({ to: 100 }), 'to');
  fails(() => v({ to: 301 }), 'to');
  fails(() => v({ to: 130.5 }), 'to');
  fails(() => v({ to: 150, date: '2026-12-23', minutes: 0, note: 'x'.repeat(501) }), 'date', 'minutes', 'note');
  fails(() => v({ to: 150 }, { status: 'finished', finishedOn: '2026-12-12' }), 'date');
  assert.equal(validateSession({ to: 900 }, { ...r, totalPages: null }, s, { today }).to, 900);
});

test('R6: switching between pages and percent', () => {
  assert.equal(convert(150, 'page', 'percent', 300), 50);
  assert.equal(convert(299, 'page', 'percent', 300), 99);               // 100% only at the very end
  assert.equal(convert(100, 'percent', 'page', 300), 300);
  assert.equal(convert(10, 'page', 'percent', null), null);
  const s = [session('2026-12-01', 0, 150)];
  const r = applySessions(fresh(), s);
  assert.deepEqual((({ unit, position }) => [unit, position])(changeReading(r, { unit: 'percent' }, s, { today })), ['percent', 50]);
  fails(() => changeReading({ ...r, totalPages: null }, { unit: 'percent' }, s, { today }), 'unit');
  assert.equal(validateSession({ unit: 'percent', to: 60 }, r, s, { today }).from, 50);
  fails(() => validateSession({ unit: 'percent', to: 101 }, r, s, { today }), 'to');
  fails(() => changeReading(r, { totalPages: 100 }, s, { today }), 'totalPages');
});

test('progress, end of book and R7 pages', () => {
  assert.equal(progressOf(fresh({ position: 150 })), 0.5);
  assert.equal(progressOf(fresh({ position: 10, totalPages: null })), null);
  assert.equal(progressOf(fresh({ status: 'finished' })), 1);
  assert.ok(atEnd(fresh({ position: 300 })) && !atEnd(fresh({ position: 300, totalPages: null })));
  assert.equal(pagesOf(session(today, 120, 150)), 30);
  assert.equal(pagesOf(session(today, 10, 20, { unit: 'percent' }), 300), 30);
  assert.equal(pagesOf(session(today, 10, 20, { unit: 'percent' }), null), null);
});

test('R1: the unfinished reading speaks for the book, else the newest', () => {
  const a = fresh({ id: 'a', status: 'finished', createdAt: 1 });
  const b = fresh({ id: 'b', status: 'dropped', createdAt: 5 });
  assert.equal(currentOf([a, b]).id, 'b');
  assert.equal(currentOf([b, fresh({ id: 'c', createdAt: 9 }), a]).id, 'c');
});

test('shelf: search, filters, order and pages', () => {
  const v = (title, author, over = {}, book = {}) => {
    const current = fresh({ status: 'finished', ...over });
    return { book: { title, subtitle: null, authors: [author], isbn13: null, genres: [], ...book }, current, readings: [current], activity: over.updatedAt ?? 1 };
  };
  const all = [
    v('Laut Bercerita', 'Leila S. Chudori', { rating: 92, finishedOn: '2026-03-01', updatedAt: 3 }, { genres: ['Fiksi Sejarah'], isbn13: '9786024246945' }),
    v('Café Paris', 'Ana Émile', { rating: 60, finishedOn: '2025-03-01', updatedAt: 2, liked: true }),
    v('Bumi Manusia', 'Pramoedya Ananta Toer', { status: 'want', updatedAt: 9 }),
  ];
  const titles = (f, s) => filterBooks(all, f, s).map(x => x.book.title);
  assert.deepEqual(titles(), ['Bumi Manusia', 'Laut Bercerita', 'Café Paris']);
  assert.deepEqual(titles({}, 'title'), ['Bumi Manusia', 'Café Paris', 'Laut Bercerita']);
  assert.deepEqual(titles({}, 'rating')[0], 'Laut Bercerita');
  assert.deepEqual(titles({ q: 'cafe emile' }), ['Café Paris']);
  assert.deepEqual(titles({ q: '978-602-424-694-5' }), ['Laut Bercerita']);
  assert.deepEqual(titles({ status: 'want' }), ['Bumi Manusia']);
  assert.deepEqual(titles({ year: 2025 }), ['Café Paris']);
  assert.deepEqual(titles({ genre: 'fiksi sejarah', ratingMin: 90 }), ['Laut Bercerita']);
  assert.deepEqual(titles({ ratingMax: 70 }), ['Café Paris']);
  assert.deepEqual(titles({ liked: true }), ['Café Paris']);
  assert.deepEqual(paginate([1, 2, 3, 4, 5], { page: 9, limit: 2 }), { items: [5], page: 3, limit: 2, total: 5, totalPages: 3 });
});

test('F12: a book that is being read again keeps its last rating on the shelf', () => {
  const old = fresh({ id: 'a', status: 'finished', rating: 70, createdAt: 1 });
  const second = fresh({ id: 'b', status: 'finished', rating: 90, createdAt: 5 });
  const now = fresh({ id: 'c', status: 'reading', createdAt: 9 });
  assert.equal(ratingOf([old, now, second]), 90);
  assert.equal(ratingOf([old, second, { ...now, rating: 50 }]), 50);
  assert.equal(ratingOf([now]), null);
  const view = readings => ({ book: { title: 'x', authors: [], genres: [] }, current: currentOf(readings), readings, activity: 1 });
  const again = view([old, second, now]);
  assert.deepEqual(filterBooks([view([now]), again], { ratingMin: 80 }), [again]);
  assert.deepEqual(filterBooks([view([now]), again], {}, 'rating')[0], again);
});
