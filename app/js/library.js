// Library module: the only writer of books, readings and sessions (docs/design/03, 04, 05).
// Books and readings are kept in memory after the first load (docs/design/02); sessions are read when needed.
import { tx, req } from './store.js';
import { AppError, ErrorCode } from './errors.js';
import {
  validateBook, validateSession, changeReading, applySessions, newReading, currentOf, progressOf, atEnd,
  isActive, bySessionOrder, pagesOf, filterBooks, paginate, invalid,
} from './logic/rules.js';

export const UNDO_WINDOW_MS = 6000;      // the UI offers undo for 5 s

let days = null;       // Promise<Map<date, number of sessions>>; reading it takes 0.3 s for ten years of sessions,
let dayCounts = null;  // so once read (`dayCounts`) it is adjusted instead of read again
let cache = null;      // Promise<{ books: Map, readings: Map }>
const listeners = new Set();

function load() {
  cache ||= tx(['books', 'readings'], 'readonly', async s => {
    const [books, readings] = await Promise.all([req(s.books.getAll()), req(s.readings.getAll())]);
    return { books: new Map(books.map(b => [b.id, b])), readings: new Map(readings.map(r => [r.id, r])) };
  }).catch(err => { cache = null; throw err; });
  return cache;
}

/** Forget the in-memory copy (after an import or another database). */
export function invalidate() { cache = null; forgetDays(); emit(); }

/** Subscribe to data changes. Returns an unsubscribe function. */
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/** Tell views that something they show changed; also used by the covers module. */
export function notify() { emit(); }
function emit() { for (const fn of listeners) { try { fn(); } catch { /* a view's error must not break a write */ } } }

function forgetDays() { days = null; dayCounts = null; }
/** One session moved from one date to another; null when it was added or deleted. */
function moveDay(before, after) {
  if (!dayCounts) { forgetDays(); return; }      // not read yet, or being read right now
  if (before) dayCounts.get(before) > 1 ? dayCounts.set(before, dayCounts.get(before) - 1) : dayCounts.delete(before);
  if (after) dayCounts.set(after, (dayCounts.get(after) ?? 0) + 1);
}

const notFound = (code, id) => new AppError(code, undefined, { id });
const newId = () => crypto.randomUUID();
const expiry = () => Date.now() + UNDO_WINDOW_MS;
const need = async (store, id, code) => (await req(store.get(id))) || (() => { throw notFound(code, id); })();
const sessionsOf = (store, readingId) => req(store.index('byReading').getAll(IDBKeyRange.bound([readingId], [readingId, []])));
const readingsOf = (store, bookId) => req(store.index('byBook').getAll(bookId));

async function rejectDuplicate(store, isbn13, ownId) {
  const twin = isbn13 && await req(store.index('byIsbn').get(isbn13));
  if (twin && twin.id !== ownId) throw new AppError(ErrorCode.DUPLICATE_ISBN, undefined, { bookId: twin.id });
}
async function rejectSecondActive(store, reading) {
  if (!isActive(reading)) return;
  const other = (await readingsOf(store, reading.bookId)).find(r => r.id !== reading.id && isActive(r));
  if (other) throw new AppError(ErrorCode.READING_ACTIVE, undefined, { readingId: other.id });
}

const lastActivity = readings => Math.max(...readings.map(r => r.updatedAt));
function viewOf(book, readings) {
  const current = currentOf(readings);
  return { book, current, readingCount: readings.length, progress: progressOf(current) };
}
const readingsIn = (c, bookId) => [...c.readings.values()].filter(r => r.bookId === bookId);

/** Every book with its readings, grouped in one pass. */
function shelf(c) {
  const byBook = new Map();
  for (const r of c.readings.values()) byBook.has(r.bookId) ? byBook.get(r.bookId).push(r) : byBook.set(r.bookId, [r]);
  return [...c.books.values()].filter(b => byBook.has(b.id)).map(book => {
    const readings = byBook.get(book.id);
    return { ...viewOf(book, readings), readings, activity: lastActivity(readings) };
  });
}
const publicView = ({ readings, activity, ...view }) => view;

// ---- Books ----

/** Save a book with its first reading in one transaction. `first` may hold status, dates, rating, liked, review, spoiler. */
export async function addBook(draft, first = {}) {
  const c = await load();
  const now = Date.now();
  const book = { id: newId(), ...validateBook(draft), createdAt: now, updatedAt: now };
  const reading = changeReading(newReading({ id: newId(), bookId: book.id, totalPages: book.totalPages, now }), first);
  await tx(['books', 'readings'], 'readwrite', async s => {
    await rejectDuplicate(s.books, book.isbn13);
    await req(s.books.add(book));
    await req(s.readings.add(reading));
  });
  c.books.set(book.id, book);
  c.readings.set(reading.id, reading);
  emit();
  return viewOf(book, [reading]);
}

/** Change a book. A new page total also applies to the unfinished reading. */
export async function updateBook(bookId, patch) {
  const c = await load();
  const fields = validateBook(patch, { partial: true });
  const saved = await tx(['books', 'readings', 'sessions'], 'readwrite', async s => {
    const now = Date.now();
    const book = { ...await need(s.books, bookId, ErrorCode.BOOK_NOT_FOUND), ...fields, updatedAt: now };
    if ('isbn13' in fields) await rejectDuplicate(s.books, book.isbn13, bookId);
    await req(s.books.put(book));
    if (!('totalPages' in fields)) return { book };
    const active = (await readingsOf(s.readings, bookId)).find(isActive);
    if (!active || active.totalPages === book.totalPages) return { book };
    const sessions = await sessionsOf(s.sessions, active.id);
    const reading = { ...changeReading(active, { totalPages: book.totalPages }, sessions), updatedAt: now };
    await req(s.readings.put(reading));
    return { book, reading };
  });
  c.books.set(bookId, saved.book);
  if (saved.reading) c.readings.set(saved.reading.id, saved.reading);
  emit();
  return viewOf(saved.book, readingsIn(c, bookId));
}

/** Delete a book and everything attached to it (R13). `undo()` puts all of it back. */
export async function removeBook(bookId) {
  const c = await load();
  const all = ['books', 'readings', 'sessions', 'quotes', 'longReviews', 'lists', 'covers', 'meta'];
  const gone = await tx(all, 'readwrite', async s => {
    const book = await need(s.books, bookId, ErrorCode.BOOK_NOT_FOUND);
    const readings = await readingsOf(s.readings, bookId);
    const parts = [];
    for (const r of readings) parts.push(await takeReading(s, r));
    const quotes = await req(s.quotes.index('byBook').getAll(bookId));
    for (const q of quotes) await req(s.quotes.delete(q.id));
    const cover = await req(s.covers.get(bookId));
    if (cover) await req(s.covers.delete(bookId));
    const lists = [];
    for (const list of await req(s.lists.getAll())) {
      const index = list.items.indexOf(bookId);
      if (index < 0) continue;
      lists.push({ id: list.id, index });
      await req(s.lists.put({ ...list, items: list.items.filter(id => id !== bookId) }));
    }
    await req(s.books.delete(bookId));
    return { book, parts, quotes, cover, lists };
  });
  c.books.delete(bookId);
  for (const p of gone.parts) c.readings.delete(p.reading.id);
  forgetDays();
  emit();

  const undo = async () => {
    await tx(all, 'readwrite', async s => {
      await rejectDuplicate(s.books, gone.book.isbn13);
      await req(s.books.add(gone.book));
      for (const p of gone.parts) await putBack(s, p);
      for (const q of gone.quotes) await req(s.quotes.add(q));
      if (gone.cover) await req(s.covers.put(gone.cover));
      for (const { id, index } of gone.lists) {
        const list = await req(s.lists.get(id));
        if (list) await req(s.lists.put({ ...list, items: list.items.toSpliced(index, 0, bookId) }));
      }
    });
    const now = await load();
    now.books.set(bookId, gone.book);
    for (const p of gone.parts) now.readings.set(p.reading.id, p.reading);
    forgetDays();
    emit();
  };
  const counts = {
    readings: gone.parts.length, sessions: gone.parts.reduce((n, p) => n + p.sessions.length, 0),
    quotes: gone.quotes.length, lists: gone.lists.length,
  };
  return { undo, expiresAt: expiry(), counts };
}

/** Delete one reading with what hangs on it, and return it all for undo. */
async function takeReading(s, reading) {
  const sessions = await sessionsOf(s.sessions, reading.id);
  for (const x of sessions) await req(s.sessions.delete(x.id));
  const longReview = await req(s.longReviews.get(reading.id));
  if (longReview) await req(s.longReviews.delete(reading.id));
  const running = await req(s.meta.get('activeTimer'));
  const timer = running?.readingId === reading.id ? running : null;
  if (timer) await req(s.meta.delete('activeTimer'));
  await req(s.readings.delete(reading.id));
  return { reading, sessions, longReview, timer };
}
async function putBack(s, { reading, sessions, longReview, timer }) {
  await req(s.readings.add(reading));
  for (const x of sessions) await req(s.sessions.add(x));
  if (longReview) await req(s.longReviews.add(longReview));
  if (timer && !(await req(s.meta.get('activeTimer')))) await req(s.meta.put(timer));
}

export async function getBook(bookId) {
  const c = await load();
  const book = c.books.get(bookId);
  if (!book) throw notFound(ErrorCode.BOOK_NOT_FOUND, bookId);
  const cover = await tx(['covers'], 'readonly', s => req(s.covers.get(bookId)));
  return { book, readings: readingsIn(c, bookId).sort((a, b) => b.createdAt - a.createdAt), cover: cover ?? null };
}

/** When the oldest book was added and when anything last changed, for the backup reminder. */
export async function changeTimes() {
  const { books, readings } = await load();
  const added = [...books.values()].map(b => b.createdAt);
  return { firstAt: added.length ? Math.min(...added) : null, changedAt: Math.max(0, ...[...books.values(), ...readings.values()].map(x => x.updatedAt)) };
}

/** Every book by id, for modules that join on it. Read only. */
export async function allBooks() { return (await load()).books; }

/** Every reading with its book. Read only. */
export async function allReadings() {
  const { books, readings } = await load();
  return [...readings.values()].flatMap(reading => { const book = books.get(reading.bookId); return book ? [{ reading, book }] : []; });
}

export async function findByIsbn(isbn13) {
  return [...(await load()).books.values()].find(b => isbn13 && b.isbn13 === isbn13) ?? null;
}

export async function listBooks({ page, limit, filter, sort } = {}) {
  const result = paginate(filterBooks(shelf(await load()), filter, sort), { page, limit });
  return { ...result, items: result.items.map(publicView) };
}

/** Numbers and choices for the shelf's filters. */
export async function shelfFacets() {
  const all = shelf(await load());
  const counts = { all: all.length, want: 0, reading: 0, finished: 0, dropped: 0 };
  const genres = new Map();
  const years = new Set();
  for (const v of all) {
    counts[v.current.status]++;
    for (const g of v.book.genres) if (!genres.has(g.toLowerCase())) genres.set(g.toLowerCase(), g);
    for (const r of v.readings) if (r.status === 'finished' && r.finishedOn) years.add(r.finishedOn.slice(0, 4));
  }
  return { counts, genres: [...genres.values()].sort((a, b) => a.localeCompare(b, 'id')), years: [...years].sort().reverse() };
}

export async function getReading(readingId) {
  const c = await load();
  const reading = c.readings.get(readingId);
  if (!reading) throw notFound(ErrorCode.READING_NOT_FOUND, readingId);
  return { reading, book: c.books.get(reading.bookId) };
}

/** Books being read, the most recently read first. */
export async function listReading() {
  const key = v => `${v.current.lastSessionOn ?? v.current.startedOn ?? ''} ${String(v.current.updatedAt).padStart(15, '0')}`;
  return shelf(await load()).filter(v => v.current.status === 'reading').sort((a, b) => (key(a) < key(b) ? 1 : -1)).map(publicView);
}

// ---- Readings ----

/** Start another reading of a book (R2: only when the previous one is over). */
export async function startReading(bookId, first = { status: 'reading' }) {
  const c = await load();
  const reading = await tx(['books', 'readings'], 'readwrite', async s => {
    const book = await need(s.books, bookId, ErrorCode.BOOK_NOT_FOUND);
    // Always newer than the book's other readings, even on a clock with coarse steps.
    const now = Math.max(Date.now(), 1 + Math.max(...(await readingsOf(s.readings, bookId)).map(r => r.createdAt)));
    const blank = newReading({ id: newId(), bookId, totalPages: book.totalPages, now });
    await rejectSecondActive(s.readings, blank);
    const r = changeReading(blank, first);
    await req(s.readings.add(r));
    return r;
  });
  c.readings.set(reading.id, reading);
  emit();
  return reading;
}

export async function updateReading(readingId, patch) {
  const c = await load();
  const reading = await tx(['readings', 'sessions'], 'readwrite', async s => {
    const cur = await need(s.readings, readingId, ErrorCode.READING_NOT_FOUND);
    const next = { ...changeReading(cur, patch, await sessionsOf(s.sessions, readingId)), updatedAt: Date.now() };
    await rejectSecondActive(s.readings, next);
    await req(s.readings.put(next));
    return next;
  });
  c.readings.set(readingId, reading);
  emit();
  return reading;
}

/** Delete one reading (R14). A book's only reading cannot go on its own. */
export async function removeReading(readingId) {
  const c = await load();
  const stores = ['readings', 'sessions', 'longReviews', 'meta'];
  const gone = await tx(stores, 'readwrite', async s => {
    const reading = await need(s.readings, readingId, ErrorCode.READING_NOT_FOUND);
    if ((await readingsOf(s.readings, reading.bookId)).length === 1) throw invalid({ reading: 'ini satu-satunya putaran; hapus bukunya' });
    return takeReading(s, reading);
  });
  c.readings.delete(readingId);
  forgetDays();
  emit();
  const undo = async () => {
    await tx([...stores, 'books'], 'readwrite', async s => {
      await need(s.books, gone.reading.bookId, ErrorCode.BOOK_NOT_FOUND);
      await rejectSecondActive(s.readings, gone.reading);
      await putBack(s, gone);
    });
    (await load()).readings.set(readingId, gone.reading);
    forgetDays();
    emit();
  };
  return { undo, expiresAt: expiry() };
}

// ---- Sessions ----

/**
 * Change a reading's sessions and its progress in one transaction (R4).
 * @param {(sessions: object[], reading: object) => { session: object, op: 'add'|'put'|'delete', unit?: string }} change
 * @param {boolean} [endTimer] also clear the running timer; without one nothing is saved (Q11)
 */
async function writeSession(findReadingId, change, endTimer = false) {
  const c = await load();
  const saved = await tx(['readings', 'sessions', ...(endTimer ? ['meta'] : [])], 'readwrite', async s => {
    const timer = endTimer ? await need(s.meta, 'activeTimer', ErrorCode.TIMER_NOT_FOUND) : null;
    if (timer) await req(s.meta.delete('activeTimer'));
    const readingId = await findReadingId(s, timer);
    const reading = await need(s.readings, readingId, ErrorCode.READING_NOT_FOUND);
    const old = await sessionsOf(s.sessions, readingId);
    const { session, op, unit } = change(old, reading);
    const day = [old.find(x => x.id === session.id)?.date ?? null, op === 'delete' ? null : session.date];
    await req(op === 'delete' ? s.sessions.delete(session.id) : s.sessions[op](session));
    const sessions = await sessionsOf(s.sessions, readingId);
    // The latest session decides the unit of the next one (R6).
    const next = applySessions(unit && sessions.at(-1).id === session.id ? { ...reading, unit } : reading, sessions);
    next.updatedAt = Date.now();
    await req(s.readings.put(next));
    return { session, reading: next, timer, day };
  });
  c.readings.set(saved.reading.id, saved.reading);
  moveDay(...saved.day);
  emit();
  return { ...saved, reachedEnd: atEnd(saved.reading) && isActive(saved.reading) };
}
const readingIdOfSession = id => async s => (await need(s.sessions, id, ErrorCode.SESSION_NOT_FOUND)).readingId;

/** Log a session. `reachedEnd` tells the UI to offer "Selesai" (R3). */
export const addSession = (readingId, input) => writeSession(() => readingId, adding(input));
/** The same for the running timer, which is cleared with it. */
export const addTimerSession = input => writeSession((s, timer) => timer.readingId, adding(input), true);

const adding = input => (sessions, reading) => {
  const fields = validateSession(input, reading, sessions);
  const now = Math.max(Date.now(), 1 + Math.max(0, ...sessions.map(x => x.createdAt)));      // keeps same-day order
  return { session: { id: newId(), readingId: reading.id, ...fields, createdAt: now, updatedAt: now }, op: 'add', unit: fields.unit };
};

export function updateSession(sessionId, patch) {
  return writeSession(readingIdOfSession(sessionId), (sessions, reading) => {
    const cur = sessions.find(x => x.id === sessionId);
    const fields = validateSession({ ...cur, ...patch }, reading, sessions.filter(x => x !== cur));
    return { session: { ...cur, ...fields, updatedAt: Date.now() }, op: 'put', unit: fields.unit };
  });
}

export async function removeSession(sessionId) {
  const { session, reading } = await writeSession(readingIdOfSession(sessionId), sessions => ({ session: sessions.find(x => x.id === sessionId), op: 'delete' }));
  const undo = async () => { await writeSession(() => session.readingId, () => ({ session, op: 'add', unit: session.unit })); };
  return { reading, undo, expiresAt: expiry() };
}

/** Every date with at least one session (Q10), as a new Set. */
export async function readingDays() {
  if (!days) {
    const reading = days = tx(['sessions'], 'readonly', s => req(s.sessions.getAll())).then(list => {
      const counts = new Map();
      for (const { date } of list) counts.set(date, (counts.get(date) ?? 0) + 1);
      if (days === reading) dayCounts = counts;
      return counts;
    });
    reading.catch(() => { if (days === reading) forgetDays(); });
  }
  return new Set((await days).keys());
}

/** Sessions between two dates with their book and page count (R7), oldest first. */
export async function sessionsBetween(from, to) {
  const c = await load();
  const list = await tx(['sessions'], 'readonly', s => req(s.sessions.index('byDate').getAll(IDBKeyRange.bound(from, to))));
  return list.sort(bySessionOrder).flatMap(session => {
    const reading = c.readings.get(session.readingId);
    const book = reading && c.books.get(reading.bookId);
    return book ? [{ session, book, pages: pagesOf(session, reading.totalPages) }] : [];
  });
}

/** Sessions of one reading, newest first. */
export async function listSessions(readingId) {
  return (await tx(['sessions'], 'readonly', s => sessionsOf(s.sessions, readingId))).sort((a, b) => bySessionOrder(b, a));
}
