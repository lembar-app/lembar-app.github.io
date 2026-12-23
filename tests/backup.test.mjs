import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBackup, parseBackup, planImport, needsReminder, localIso, backupFileName, MAX_RECORDS } from '../app/js/logic/backup.js';

const NOW = new Date(2026, 11, 22, 12).getTime();
const EMPTY = { books: [], readings: [], sessions: [], quotes: [], lists: [], longReviews: [] };
const at = { createdAt: 1000, updatedAt: 1000 };
const book = (id, x = {}) => ({ id, title: `Buku ${id}`, subtitle: null, publisher: null, language: null, sourceId: null, coverUrl: null, isbn13: null, authors: ['A'], genres: [], year: 2020, totalPages: 300, source: 'manual', ...at, ...x });
const reading = (id, bookId, x = {}) => ({ id, bookId, status: 'reading', startedOn: '2026-12-01', finishedOn: null, totalPages: 300, unit: 'page', position: 0, lastSessionOn: null, rating: null, liked: false, review: '', spoiler: false, ...at, ...x });
const session = (id, readingId, x = {}) => ({ id, readingId, date: '2026-12-02', unit: 'page', from: 0, to: 40, minutes: 30, note: '', ...at, ...x });
const quote = (id, bookId, x = {}) => ({ id, bookId, text: 'Kalimat', location: { unit: 'page', value: 5 }, note: '', ...at, ...x });

const fileOf = (data, root = {}) => JSON.stringify({ ...buildBackup({ ...EMPTY, ...data }, { schemaVersion: 1, appVersion: '1.0.0', now: new Date(NOW) }), ...root });
const read = (data, root) => parseBackup(fileOf(data, root), { schemaVersion: 1, now: NOW });
let n = 0;
const plan = (stored, file) => planImport({ ...EMPTY, ...stored }, file, { newId: () => `baru${++n}`, now: NOW });
const after = (stored, p) => Object.fromEntries(Object.keys(EMPTY).map(k => [k, [...new Map([...(stored[k] ?? []), ...p.write[k]].map(x => [x.id, x])).values()]]));
const code = fn => { try { fn(); return null; } catch (e) { return e.code; } };

test('a backup read back is the same data, and importing it twice changes nothing', () => {
  const data = {
    books: [book('b1', { isbn13: '9780140328721', source: 'openlibrary', coverUrl: 'https://covers.openlibrary.org/b/id/1-L.jpg' }), book('b2')],
    readings: [reading('r1', 'b1', { position: 40, lastSessionOn: '2026-12-02' }), reading('r2', 'b2', { status: 'finished', finishedOn: '2026-12-05', rating: 85, liked: true, review: 'Bagus\nsekali', spoiler: true })],
    sessions: [session('s1', 'r1')],
    quotes: [quote('q1', 'b2')],
    lists: [{ id: 'l1', title: 'Favorit', kind: 'ranked', items: ['b2', 'b1'], ...at }],
    longReviews: [{ readingId: 'r2', mode: 'sections', hook: 'Baca ini', sections: [{ title: 'Alur', body: 'Rapi\n\nsekali', rating: 90, spoiler: false }], slides: [], pullQuote: '', ...at }],
  };
  const p = plan({}, read(data));
  p.write.readings.sort((a, b) => (a.id < b.id ? -1 : 1));      // written in another order
  assert.deepEqual(p.write, data);
  assert.deepEqual(p.skipped, []);
  assert.deepEqual(p.added, { books: 2, readings: 2, sessions: 1, quotes: 1, lists: 1, longReviews: 1 });
  const again = plan(data, read(data));
  assert.deepEqual(again.write, EMPTY);
});

test('files that are not a usable backup are refused', () => {
  const parse = s => code(() => parseBackup(s, { schemaVersion: 1, now: NOW }));
  for (const s of ['', '{', 'null', '[]', '{}', '{"format":"cinescope-backup","schemaVersion":1,"data":{}}', '{"format":"lembar-backup","schemaVersion":0,"data":{}}', '{"format":"lembar-backup","schemaVersion":1}', '{"format":"lembar-backup","schemaVersion":1,"data":{"books":{}}}']) assert.equal(parse(s), 'IMPORT_INVALID_FILE', s);
  assert.equal(parse('{"format":"lembar-backup","schemaVersion":2,"data":{}}'), 'IMPORT_UNSUPPORTED_VERSION');
  assert.equal(parse(JSON.stringify({ format: 'lembar-backup', schemaVersion: 1, data: { quotes: Array(MAX_RECORDS + 1).fill(0) } })), 'IMPORT_INVALID_FILE');
});

test('hostile records are cleaned or skipped (S3–S5)', () => {
  const text = fileOf({
    books: [
      { ...book('b1'), title: '<script>alert(1)</script>', coverUrl: 'https://jahat.example/x.jpg', extra: 'x' },
      { ...book('b2'), title: { toString: 'x' } }, { ...book('b3'), title: 'x'.repeat(501) }, { ...book('../b4') }, { ...book('b5'), totalPages: '300' }, 7, null, book('b1'),
    ],
    readings: [reading('r1', 'b1', { position: 299 }), reading('r2', 'b2'), reading('r3', 'b1', { rating: 9000 }), reading('r4', 'b1', { status: 'admin' }), reading('r5', 'b1', { review: ['x'] })],
    sessions: [session('s1', 'r1', { to: 301 }), session('s2', 'r1', { date: '2999-01-01' }), session('s3', 'tidak-ada'), session('s4', 'r1', { from: null })],
    quotes: [quote('q1', 'b1', { text: 'x'.repeat(2001) }), quote('q2', 'b1', { location: 'hlm 5' })],
  }).replace('"id":"b1"', '"__proto__":{"jahat":true},"id":"b1"');
  const f = parseBackup(text, { schemaVersion: 1, now: NOW });
  assert.deepEqual(f.books.map(b => b.id), ['b1']);
  assert.equal(f.books[0].title, '<script>alert(1)</script>');      // kept as text; the app never parses HTML
  assert.equal(f.books[0].coverUrl, null);
  assert.ok(!('extra' in f.books[0]) && !('jahat' in f.books[0]) && !('jahat' in {}));
  assert.deepEqual(f.readings.map(r => [r.id, r.position]), [['r1', 0]]);
  assert.deepEqual([f.sessions, f.quotes], [[], []]);
  assert.equal(f.skipped.length, 7 + 4 + 4 + 2);
});

test('photos: only real image types, and only for books in the file', () => {
  const covers = [{ bookId: 'b1', type: 'image/jpeg', data: 'AAAA' }, { bookId: 'b2', type: 'image/svg+xml', data: 'AAAA' }, { bookId: 'b9', type: 'image/png', data: 'AAAA' }, { bookId: 'b2', type: 'image/png', data: '' }];
  const root = JSON.parse(fileOf({ books: [book('b1'), book('b2')] }));
  root.data.covers = covers;
  const f = parseBackup(JSON.stringify(root), { schemaVersion: 1, now: NOW });
  assert.deepEqual(f.covers.map(c => c.bookId), ['b1']);
  assert.equal(f.skipped.length, 3);
});

test('merge: the newest version wins, sessions from both devices are kept, progress is worked out again', () => {
  const here = { books: [book('b1', { title: 'Lama' })], readings: [reading('r1', 'b1', { position: 40, lastSessionOn: '2026-12-02', updatedAt: 5000, review: 'dari HP' })], sessions: [session('s1', 'r1')], quotes: [quote('q1', 'b1', { updatedAt: 9000 })] };
  const file = read({
    books: [book('b1', { title: 'Baru', updatedAt: 2000 })],
    readings: [reading('r1', 'b1', { updatedAt: 4000, review: 'dari file' })],
    sessions: [session('s1', 'r1'), session('s2', 'r1', { date: '2026-12-10', from: 40, to: 90 }), session('s3', 'r1', { date: '2026-11-20', from: 0, to: 10 })],
    quotes: [quote('q1', 'b1', { text: 'Lama' })],
  });
  const p = plan(here, file);
  const now = after(here, p);
  assert.equal(now.books[0].title, 'Baru');
  assert.deepEqual([now.readings[0].review, now.readings[0].position, now.readings[0].startedOn, now.readings[0].lastSessionOn], ['dari HP', 90, '2026-11-20', '2026-12-10']);
  assert.equal(now.quotes[0].text, 'Kalimat');
  assert.deepEqual([p.added, p.updated], [{ books: 0, readings: 0, sessions: 2, quotes: 0, lists: 0, longReviews: 0 }, { books: 1, readings: 1, sessions: 0, quotes: 0, lists: 0, longReviews: 0 }]);
});

test('merge: a finish date or page total never contradicts sessions from the other device', () => {
  const here = { books: [book('b1')], readings: [reading('r1', 'b1')], sessions: [session('s1', 'r1', { date: '2026-12-20', from: 0, to: 280 })] };
  const p = plan(here, read({ books: [book('b1')], readings: [reading('r1', 'b1', { status: 'finished', finishedOn: '2026-12-15', totalPages: 250, updatedAt: 9000 })] }));
  const [r] = p.write.readings;
  assert.deepEqual([r.status, r.finishedOn, r.totalPages, r.position], ['finished', '2026-12-20', 280, 280]);
});

test('merge: same ISBN is the same book', () => {
  const isbn13 = '9780140328721';
  const here = { books: [book('b1', { isbn13 })], readings: [reading('r1', 'b1', { status: 'finished' })] };
  const p = plan(here, read({ books: [book('x1', { isbn13 })], readings: [reading('x2', 'x1')], sessions: [session('x3', 'x2')], quotes: [quote('x4', 'x1')] }));
  assert.deepEqual(p.write.books, []);
  assert.deepEqual([p.write.readings[0].bookId, p.write.quotes[0].bookId, p.bookIdOf.get('x1')], ['b1', 'b1', 'b1']);
});

test('merge: ISBNs stay unique, also when two books swap theirs', () => {
  const [a, b] = ['9780140328721', '9780306406157'];
  const readings = [reading('r1', 'b1'), reading('r2', 'b2')];
  const taken = plan({ books: [book('b1', { isbn13: a }), book('b2', { isbn13: b })], readings }, read({ books: [book('b2', { isbn13: a, updatedAt: 9000 })], readings: [reading('r2', 'b2')] }));
  assert.equal(taken.write.books[0].isbn13, b);
  assert.equal(taken.skipped.length, 1);
  const moved = { books: [book('b1', { isbn13: a }), book('b2')], readings };
  const p = plan(moved, read({ books: [book('b1', { updatedAt: 9000 }), book('b2', { isbn13: a, updatedAt: 9000 })], readings }));
  assert.deepEqual(after(moved, p).books.map(x => x.isbn13), [null, a]);
});

test('merge: one unfinished reading per book (R2)', () => {
  const here = { books: [book('b1')], readings: [reading('r1', 'b1')], sessions: [session('s1', 'r1')] };
  const p = plan(here, read({ books: [book('b1')], readings: [reading('r2', 'b1')], sessions: [session('s2', 'r2')] }));
  assert.deepEqual([p.write.readings, p.write.sessions], [[], []]);
  assert.deepEqual(p.skipped.map(s => s.kind), ['readings', 'sessions']);
  // The file finished r1 before starting r2: both fit.
  const ok = plan(here, read({ books: [book('b1')], readings: [reading('r2', 'b1', { updatedAt: 9000 }), reading('r1', 'b1', { status: 'finished', finishedOn: '2026-12-09', updatedAt: 8000 })] }));
  assert.deepEqual(after(here, ok).readings.map(r => r.status), ['finished', 'reading']);
});

test('a book whose reading is unusable still appears', () => {
  const p = plan({}, read({ books: [book('b1')], readings: [reading('r1', 'b1', { status: 'x' })], quotes: [quote('q1', 'b1')] }));
  assert.deepEqual(p.write.readings.map(r => [r.bookId, r.status, r.totalPages]), [['b1', 'want', 300]]);
});

test('long reviews: one per reading in the file, checked field by field, the newest wins', () => {
  const long = (readingId, more = {}) => ({ readingId, mode: 'slides', hook: 'h', sections: [], slides: [], pullQuote: '', createdAt: 1000, updatedAt: 2000, ...more });
  const both = { books: [book('b1')], readings: [reading('r1', 'b1')] };
  const file = read({ ...both, longReviews: [long('r1', { theme: 'x' }), long('r1'), long('r9'), {}, long('r1', { hook: 5 })] });
  assert.deepEqual(file.longReviews, [long('r1')]);
  assert.equal(file.skipped.length, 4);
  assert.deepEqual(plan({ ...both, longReviews: [long('r1', { updatedAt: 3000 })] }, file).write.longReviews, []);
  assert.deepEqual(plan({ ...both, longReviews: [long('r1', { updatedAt: 1500 })] }, file).updated.longReviews, 1);
});

test('lists: only known fields and books, the newest wins, and a merged book keeps its place', () => {
  const list = (id, items, more = {}) => ({ id, title: 'Favorit', kind: 'ranked', items, createdAt: 1000, updatedAt: 2000, ...more });
  const file = read({ books: [book('b1'), book('b2')], lists: [list('l1', ['b2', 'x', 'b1', 'b2'], { extra: 1 }), list('l2', 'b1'), list('l3', [], { title: ' ' }), list('l4', [], { kind: 'podium' })] });
  assert.deepEqual(file.lists, [list('l1', ['b2', 'b1'])]);
  assert.deepEqual(file.skipped.map(s => s.kind), ['lists', 'lists', 'lists']);
  assert.deepEqual(plan({ books: [book('b1'), book('b2')], lists: [list('l1', ['b1'], { updatedAt: 3000 })] }, file).write.lists, []);
  const isbn13 = '9780140328721';
  const merged = plan({ books: [book('b1', { isbn13 })] }, read({ books: [book('x1', { isbn13 }), book('b2')], lists: [list('l1', ['b2', 'x1'])] }));
  assert.deepEqual(merged.write.lists[0].items, ['b2', 'b1']);
});

test('reminder: 14 days, and only when something changed (K2)', () => {
  const day = 864e5;
  const r = (lastBackupAt, firstAt, changedAt) => needsReminder({ lastBackupAt, firstAt, changedAt }, 100 * day);
  assert.equal(r(null, null, 0), false);
  assert.equal(r(null, 90 * day, 99 * day), false);
  assert.equal(r(null, 80 * day, 80 * day), true);
  assert.equal(r(80 * day, 10 * day, 79 * day), false);
  assert.equal(r(80 * day, 10 * day, 81 * day), true);
  assert.equal(r(90 * day, 10 * day, 99 * day), false);
});

test('file name and time are local', () => {
  assert.equal(backupFileName(new Date(2026, 0, 5, 0, 10)), 'lembar-2026-01-05.json');
  assert.match(localIso(new Date(2026, 0, 5, 0, 10)), /^2026-01-05T00:10:00[+-]\d\d:\d\d$/);
});
