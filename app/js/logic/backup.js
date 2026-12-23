// Backup file: format, validation and merging (docs/design/05, part C). Pure: no DOM, no IndexedDB.
// S3: the file is untrusted. Only known fields are copied into new objects, every field is checked, and a bad
// record is skipped and reported instead of failing the whole import. Approach from Cinescope 2.2.1.
import { AppError, ErrorCode } from '../errors.js';
import { validateBook, validateSession, changeReading, applySessions, newReading, isActive, isCoverUrl, bySessionOrder, todayLocal } from './rules.js';
import { validateQuote } from './quotes.js';
import { validateList, LIST_MAX } from './list.js';
import { validateLongReview } from './longreview.js';
import { addDays } from './streak.js';

export const BACKUP_FORMAT = 'lembar-backup';
export const MAX_FILE_BYTES = 200 * 1024 * 1024;
export const MAX_RECORDS = 200_000;                       // per kind; ten years of heavy use is about 20,000 sessions
export const MAX_PHOTO_CHARS = 8 * 1024 * 1024;           // base64; stored photos are at most 1200 px
export const REMIND_AFTER_MS = 14 * 24 * 60 * 60 * 1000;
export const KINDS = Object.freeze(['books', 'readings', 'sessions', 'quotes', 'lists', 'longReviews']);
const keyOf = x => x.id ?? x.readingId;                 // a long review has no id of its own
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ID = /^[\w-]{1,64}$/;

/** 2026-12-22T21:30:00+07:00 */
export function localIso(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  const off = -d.getTimezoneOffset();
  const zone = `${off < 0 ? '-' : '+'}${p(Math.floor(Math.abs(off) / 60))}:${p(Math.abs(off) % 60)}`;
  return `${todayLocal(d)}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}${zone}`;
}
export const backupFileName = (d = new Date()) => `lembar-${todayLocal(d)}.json`;

/** The object written to the file, without its photos. `covers` comes last, so photos can be appended one by one. */
export function buildBackup({ books, readings, sessions, quotes, longReviews = [], lists = [], yearGoals = {} }, { schemaVersion, appVersion, now = new Date() }) {
  return {
    format: BACKUP_FORMAT, schemaVersion, appVersion, exportedAt: localIso(now),
    data: { books, readings, sessions, quotes, longReviews, lists, yearGoals, covers: [] },
  };
}

// ---- Reading a file ----

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => (isObj(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const broken = (cause, message) => new AppError(ErrorCode.IMPORT_INVALID_FILE, message, { cause });
class Skip extends Error {}
const refuse = why => { throw new Skip(why); };

/** Text or empty; anything else (a number, an object) makes the record invalid. */
function text(raw, key) {
  const v = own(raw, key);
  return v == null || typeof v === 'string' ? v ?? null : refuse(`${key} bukan teks`);
}
const texts = (raw, key) => { const v = own(raw, key); return Array.isArray(v) ? v.slice(0, 100).filter(x => typeof x === 'string') : []; };
const link = (raw, key) => { const v = own(raw, key); return typeof v === 'string' && ID.test(v) ? v : refuse('id tidak valid'); };

/** Times are never later than now, or a wrong clock would win every later merge. */
function times(raw, now) {
  const ms = v => (Number.isFinite(v) && v > 0 ? Math.min(Math.round(v), now) : null);
  const createdAt = ms(own(raw, 'createdAt')) ?? now;
  return { createdAt, updatedAt: ms(own(raw, 'updatedAt')) ?? createdAt };
}

const cleaners = {
  books(raw, { now, today }) {
    const coverUrl = own(raw, 'coverUrl');
    const fields = validateBook({
      title: text(raw, 'title'), subtitle: text(raw, 'subtitle'), publisher: text(raw, 'publisher'), language: text(raw, 'language'), sourceId: text(raw, 'sourceId'),
      coverUrl: typeof coverUrl === 'string' && isCoverUrl(coverUrl) ? coverUrl : null,      // S5: the book stays, a foreign address does not
      isbn13: text(raw, 'isbn13'), authors: texts(raw, 'authors'), genres: texts(raw, 'genres'),
      year: own(raw, 'year'), totalPages: own(raw, 'totalPages'), source: text(raw, 'source'),
    }, { today });
    return { id: link(raw, 'id'), ...fields, ...times(raw, now) };
  },
  readings(raw, { now, today, seen }) {
    const id = link(raw, 'id');
    const bookId = link(raw, 'bookId');
    if (!seen.books.has(bookId)) refuse('bukunya tidak ada di file');
    const blank = { ...newReading({ id, bookId, totalPages: null, now }), ...times(raw, now), unit: own(raw, 'unit') === 'percent' ? 'percent' : 'page' };
    // The progress is not read from the file: it is worked out again from the sessions.
    return changeReading(blank, {
      status: own(raw, 'status'), startedOn: own(raw, 'startedOn') ?? null, finishedOn: own(raw, 'finishedOn') ?? null, totalPages: own(raw, 'totalPages'),
      rating: own(raw, 'rating'), liked: own(raw, 'liked'), review: text(raw, 'review'), spoiler: own(raw, 'spoiler'),
    }, [], { today });
  },
  sessions(raw, { now, today, seen }) {
    const readingId = link(raw, 'readingId');
    const reading = seen.readings.get(readingId) ?? refuse('bacaannya tidak ada di file');
    if (!Number.isInteger(own(raw, 'from'))) refuse('posisi awal tidak valid');
    const fields = validateSession({ date: text(raw, 'date'), unit: own(raw, 'unit'), from: own(raw, 'from'), to: own(raw, 'to'), minutes: own(raw, 'minutes'), note: text(raw, 'note') }, reading, [], { today });
    return { id: link(raw, 'id'), readingId, ...fields, ...times(raw, now) };
  },
  quotes(raw, { now, seen }) {
    const bookId = link(raw, 'bookId');
    if (!seen.books.has(bookId)) refuse('bukunya tidak ada di file');
    const at = own(raw, 'location');
    return { id: link(raw, 'id'), bookId, ...validateQuote({ text: text(raw, 'text'), note: text(raw, 'note'), location: at == null ? null : { unit: own(at, 'unit'), value: own(at, 'value') } }), ...times(raw, now) };
  },
  lists(raw, { now, seen }) {
    const items = own(raw, 'items');
    if (!Array.isArray(items)) refuse('isi list tidak valid');
    // A book that is not in the file is left out; the list itself stays.
    return { id: link(raw, 'id'), ...validateList({ title: text(raw, 'title'), kind: own(raw, 'kind') }), items: [...new Set(items)].filter(id => seen.books.has(id)).slice(0, LIST_MAX), ...times(raw, now) };
  },
  longReviews(raw, { now, seen }) {
    const readingId = link(raw, 'readingId');
    if (!seen.readings.has(readingId)) refuse('bacaannya tidak ada di file');
    return { readingId, ...validateLongReview(raw), ...times(raw, now) };
  },
  covers(raw, { seen }) {
    const bookId = link(raw, 'bookId');
    if (!seen.books.has(bookId)) refuse('bukunya tidak ada di file');
    const type = own(raw, 'type');
    const data = own(raw, 'data');
    if (!PHOTO_TYPES.has(type)) refuse('jenis gambar tidak didukung');
    if (typeof data !== 'string' || !data || data.length > MAX_PHOTO_CHARS) refuse('gambar rusak atau terlalu besar');
    return { id: bookId, bookId, type, data };
  },
};

/**
 * Read a backup file's text into clean records.
 * @returns {{ exportedAt: string|null, appVersion: string|null, books: object[], readings: object[], sessions: object[], quotes: object[], lists: object[], longReviews: object[], covers: object[], skipped: { kind: string, reason: string }[] }}
 * @throws {AppError} IMPORT_INVALID_FILE, IMPORT_UNSUPPORTED_VERSION
 */
export function parseBackup(source, { schemaVersion, now = Date.now() }) {
  let root;
  try { root = JSON.parse(source); } catch { throw broken('json'); }
  if (own(root, 'format') !== BACKUP_FORMAT) throw broken('format');
  const version = own(root, 'schemaVersion');
  if (!Number.isInteger(version) || version < 1) throw broken('schemaVersion');
  if (version > schemaVersion) throw new AppError(ErrorCode.IMPORT_UNSUPPORTED_VERSION, undefined, { fileVersion: version });
  const data = own(root, 'data');
  if (!isObj(data)) throw broken('data');
  const list = kind => {
    const v = own(data, kind) ?? [];
    if (!Array.isArray(v)) throw broken(kind);
    if (v.length > MAX_RECORDS) throw broken(kind, 'Isi file ini terlalu banyak untuk Lembar.');
    return v;
  };

  const skipped = [];
  const seen = {};
  // A day of slack: the file may come from a device in another time zone.
  const ctx = { now, today: addDays(todayLocal(new Date(now)), 1), seen };
  for (const kind of [...KINDS, 'covers']) {
    const found = seen[kind] = new Map();
    for (const raw of list(kind)) {
      let reason = 'tertulis dua kali di file';
      try {
        const x = isObj(raw) ? cleaners[kind](raw, ctx) : refuse('bukan data yang dikenal');
        if (!found.has(keyOf(x))) { found.set(keyOf(x), x); continue; }
      } catch (err) {
        if (err instanceof Skip) reason = err.message;
        else if (err.code === ErrorCode.VALIDATION_FAILED) reason = Object.values(err.details.fields).join(', ');
        else throw err;
      }
      skipped.push({ kind, reason });
    }
  }
  const isbns = new Set();
  for (const b of seen.books.values()) {
    if (!b.isbn13) continue;
    if (isbns.has(b.isbn13)) { b.isbn13 = null; skipped.push({ kind: 'isbn', reason: 'ISBN dipakai dua buku di file' }); } else isbns.add(b.isbn13);
  }

  const exportedAt = own(root, 'exportedAt');
  const appVersion = own(root, 'appVersion');
  return {
    exportedAt: typeof exportedAt === 'string' && exportedAt.length < 40 && !Number.isNaN(Date.parse(exportedAt)) ? exportedAt : null,
    appVersion: typeof appVersion === 'string' ? appVersion.slice(0, 20) : null,
    ...Object.fromEntries([...KINDS, 'covers'].map(k => [k, [...seen[k].values()]])),
    skipped,
  };
}

// ---- Merging ----

/** Make a reading agree with sessions that may come from two devices. */
function settle(reading, sessions) {
  const reached = Math.max(0, ...sessions.filter(s => s.unit === 'page').map(s => s.to));
  const next = applySessions(reading.totalPages !== null && reached > reading.totalPages ? { ...reading, totalPages: reached } : reading, sessions);
  if (next.finishedOn && next.lastSessionOn > next.finishedOn) next.finishedOn = next.lastSessionOn;
  return next;
}

/**
 * What an import writes. The newest version of a record wins; "replace" is the same with nothing stored.
 * @param {Record<'books'|'readings'|'sessions'|'quotes'|'lists'|'longReviews', object[]>} stored
 * @param {ReturnType<typeof parseBackup>} file
 * @param {{ newId: () => string, now?: number }} opts
 * @returns {{ write: Record<string, object[]>, added: Record<string, number>, updated: Record<string, number>, skipped: object[], bookIdOf: Map<string, string> }}
 *   `bookIdOf`: book id in the file → id it has here
 */
export function planImport(stored, file, { newId, now = Date.now() }) {
  const had = Object.fromEntries(KINDS.map(k => [k, new Map(stored[k].map(x => [keyOf(x), x]))]));
  const all = Object.fromEntries(KINDS.map(k => [k, new Map(had[k])]));
  const changed = Object.fromEntries(KINDS.map(k => [k, new Set()]));
  const skipped = [...file.skipped];
  const take = (kind, x) => { all[kind].set(keyOf(x), x); changed[kind].add(keyOf(x)); };
  const isNewer = (kind, x) => !all[kind].has(keyOf(x)) || x.updatedAt > all[kind].get(keyOf(x)).updatedAt;

  // Books already here go first, so that a new book is compared with the ISBNs as they will be.
  const isbnOwner = new Map(stored.books.filter(b => b.isbn13).map(b => [b.isbn13, b.id]));
  const bookIdOf = new Map();
  for (const b of file.books.filter(x => had.books.has(x.id))) {
    bookIdOf.set(b.id, b.id);
    if (!isNewer('books', b)) continue;
    const old = had.books.get(b.id);
    let { isbn13 } = b;
    if (isbn13 && (isbnOwner.get(isbn13) ?? b.id) !== b.id) { isbn13 = old.isbn13; skipped.push({ kind: 'isbn', reason: 'ISBN sudah dipakai buku lain' }); }
    if (old.isbn13) isbnOwner.delete(old.isbn13);
    if (isbn13) isbnOwner.set(isbn13, b.id);
    take('books', { ...b, isbn13 });
  }
  for (const b of file.books.filter(x => !had.books.has(x.id))) {
    const twin = b.isbn13 && isbnOwner.get(b.isbn13);
    bookIdOf.set(b.id, twin || b.id);
    if (twin) continue;
    if (b.isbn13) isbnOwner.set(b.isbn13, b.id);
    take('books', b);
  }

  // One unfinished reading per book (R2). Finished ones go first: they may free the place of an unfinished one.
  const activeOf = new Map(stored.readings.filter(isActive).map(r => [r.bookId, r.id]));
  for (const r of [...file.readings].sort((a, b) => isActive(a) - isActive(b) || b.updatedAt - a.updatedAt)) {
    if (!isNewer('readings', r)) continue;
    const next = { ...r, bookId: had.readings.get(r.id)?.bookId ?? bookIdOf.get(r.bookId) };
    const active = activeOf.get(next.bookId);
    if (isActive(next)) {
      if (active && active !== r.id) { skipped.push({ kind: 'readings', reason: 'buku ini sudah punya bacaan yang belum selesai' }); continue; }
      activeOf.set(next.bookId, r.id);
    } else if (active === r.id) activeOf.delete(next.bookId);
    take('readings', next);
  }

  const touched = new Set(changed.readings);
  for (const x of file.sessions) {
    if (!all.readings.has(x.readingId)) { skipped.push({ kind: 'sessions', reason: 'bacaannya dilewati' }); continue; }
    if (!isNewer('sessions', x)) continue;
    touched.add(x.readingId);
    if (had.sessions.has(x.id)) touched.add(had.sessions.get(x.id).readingId);
    take('sessions', x);
  }
  const sessionsOf = new Map([...touched].map(id => [id, []]));
  for (const x of all.sessions.values()) sessionsOf.get(x.readingId)?.push(x);
  for (const [id, sessions] of sessionsOf) {
    const reading = all.readings.get(id);
    const next = settle(reading, sessions.sort(bySessionOrder));
    if (changed.readings.has(id) || Object.keys(next).some(k => next[k] !== reading[k])) take('readings', next);
  }

  for (const q of file.quotes) if (isNewer('quotes', q)) take('quotes', { ...q, bookId: had.quotes.get(q.id)?.bookId ?? bookIdOf.get(q.bookId) });

  for (const l of file.lists) if (isNewer('lists', l)) take('lists', { ...l, items: [...new Set(l.items.map(id => bookIdOf.get(id)))] });

  for (const l of file.longReviews) {
    if (!all.readings.has(l.readingId)) skipped.push({ kind: 'longReviews', reason: 'bacaannya dilewati' });
    else if (isNewer('longReviews', l)) take('longReviews', l);
  }

  // A book is only shown through a reading, so one whose reading was unusable gets a fresh one.
  const withReading = new Set([...all.readings.values()].map(r => r.bookId));
  for (const id of changed.books) if (!withReading.has(id)) take('readings', newReading({ id: newId(), bookId: id, totalPages: all.books.get(id).totalPages, now }));

  const count = isOld => Object.fromEntries(KINDS.map(k => [k, [...changed[k]].filter(id => had[k].has(id) === isOld).length]));
  return { write: Object.fromEntries(KINDS.map(k => [k, [...changed[k]].map(id => all[k].get(id))])), added: count(false), updated: count(true), skipped, bookIdOf };
}

/**
 * Time to remind (K2): 14 days after the last backup when something changed since, or 14 days after the first book.
 * @param {{ lastBackupAt: number|null, firstAt: number|null, changedAt: number }} data firstAt: when the oldest book was added
 */
export function needsReminder({ lastBackupAt, firstAt, changedAt }, now = Date.now()) {
  if (firstAt === null) return false;
  if (lastBackupAt === null) return now - firstAt > REMIND_AFTER_MS;
  return now - lastBackupAt > REMIND_AFTER_MS && changedAt > lastBackupAt;
}
