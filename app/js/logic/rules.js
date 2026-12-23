// Pure rules for books, readings and sessions: no DOM, no IndexedDB, so they run in Node tests.
// Source: docs/design/04-database-design.md (fields, R1-R21) and 05-api-design.md (validation).
import { AppError, ErrorCode } from '../errors.js';
import { normalize as normalizeIsbn } from './isbn.js';

export const STATUSES = Object.freeze(['want', 'reading', 'finished', 'dropped']);
export const UNITS = Object.freeze(['page', 'percent']);
export const SOURCES = Object.freeze(['openlibrary', 'googlebooks', 'manual']);
export const RATING_MIN = 10;      // tenths: 10-100 is shown as 1,0-10,0
export const RATING_MAX = 100;
export const REVIEW_MAX = 10_000;
export const NOTE_MAX = 500;
export const PAGES_MAX = 50_000;
export const MINUTES_MAX = 1440;

/** S5: covers only come from these hosts, always over https. */
const COVER_HOSTS = new Set(['covers.openlibrary.org', 'books.google.com']);
export function isCoverUrl(url) {
  try { const u = new URL(url); return u.protocol === 'https:' && COVER_HOSTS.has(u.host); } catch { return false; }
}

export const isActive = r => r.status === 'want' || r.status === 'reading';
const isOver = status => status === 'finished' || status === 'dropped';
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const intIn = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

/** @param {Record<string, string>} fields field → reason in Indonesian */
export function invalid(fields) {
  return new AppError(ErrorCode.VALIDATION_FAILED, undefined, { fields });
}
const check = fields => { if (Object.keys(fields).length) throw invalid(fields); };

/** Local calendar date as YYYY-MM-DD (never UTC). */
export function todayLocal(now = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** True when s is a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function dateProblem(value, today) {
  if (!isIsoDate(value)) return 'tanggal tidak valid';
  return value > today ? 'tidak boleh di masa depan' : null;
}

// ---- Books ----

const TEXT_MAX = { title: 500, subtitle: 500, publisher: 200, language: 40, sourceId: 200, coverUrl: 1000 };

function names(value, maxItems) {
  const seen = new Map();
  for (const v of value) {
    const s = String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, 200);
    if (s && !seen.has(s.toLowerCase())) seen.set(s.toLowerCase(), s);
  }
  return [...seen.values()].slice(0, maxItems);
}

/**
 * Validate a book draft (search result or manual form) and keep only the stored fields.
 * @param {{ partial?: boolean, today?: string }} [opts] partial: only the keys present (for updates)
 */
export function validateBook(input, { partial = false, today = todayLocal() } = {}) {
  const src = input || {};
  const out = {};
  const bad = {};
  const wants = k => !partial || has(src, k);

  for (const [k, max] of Object.entries(TEXT_MAX)) {
    if (!wants(k)) continue;
    const text = String(src[k] ?? '').trim();
    if (text.length > max) bad[k] = `maksimal ${max} karakter`;
    else out[k] = text || null;
  }
  if (wants('title') && !out.title && !bad.title) bad.title = 'judul wajib diisi';
  if (out.coverUrl && !isCoverUrl(out.coverUrl)) bad.coverUrl = 'alamat cover tidak dikenal';
  if (wants('isbn13')) {
    out.isbn13 = src.isbn13 ? normalizeIsbn(src.isbn13) : null;
    if (src.isbn13 && !out.isbn13) bad.isbn13 = 'ISBN tidak valid';
  }
  if (wants('authors')) out.authors = names(src.authors || [], 20);
  if (wants('genres')) out.genres = names(src.genres || [], 20);
  if (wants('year')) {
    out.year = src.year ?? null;
    if (out.year !== null && !intIn(out.year, 1000, Number(today.slice(0, 4)) + 1)) bad.year = 'tahun tidak valid';
  }
  if (wants('totalPages')) {
    out.totalPages = src.totalPages ?? null;
    if (out.totalPages !== null && !intIn(out.totalPages, 1, PAGES_MAX)) bad.totalPages = 'harus angka 1–50.000, atau kosong';
  }
  if (wants('source')) {
    out.source = src.source ?? 'manual';
    if (!SOURCES.includes(out.source)) bad.source = 'sumber tidak dikenal';
  }
  check(bad);
  return out;
}

// ---- Progress (R4, R6) ----

/** Convert a position between units. Null when the total is unknown; same unit never needs it. */
export function convert(value, from, to, totalPages) {
  if (from === to) return value;
  if (value === 0) return 0;
  if (!totalPages) return null;
  if (to === 'percent') return value >= totalPages ? 100 : Math.min(99, Math.round((value / totalPages) * 100));
  return Math.min(totalPages, Math.round((value / 100) * totalPages));
}

/** Progress 0–1 for the book edge, or null when it cannot be known (pages without a total). */
export function progressOf(r) {
  if (r.status === 'finished') return 1;
  if (r.unit === 'percent') return r.position / 100;
  if (r.totalPages) return Math.min(1, r.position / r.totalPages);
  return r.position === 0 ? 0 : null;
}

export const atEnd = r => (r.unit === 'percent' ? r.position >= 100 : !!r.totalPages && r.position >= r.totalPages);

export const bySessionOrder = (a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? -1 : 1);

/** Pages read in one session (R7). Null when a percent session has no total to estimate from. */
export function pagesOf(session, totalPages) {
  if (session.unit === 'page') return session.to - session.from;
  return totalPages ? Math.round(((session.to - session.from) / 100) * totalPages) : null;
}

/**
 * Rebuild everything a reading derives from its sessions (R3, R4). Sessions must be in order.
 * The start date moves back when a session is older than it.
 */
export function applySessions(reading, sessions) {
  const last = sessions.at(-1);
  if (!last) return { ...reading, position: 0, lastSessionOn: null };
  const first = sessions[0].date;
  const converted = convert(last.to, last.unit, reading.unit, reading.totalPages);
  return {
    ...reading,
    status: reading.status === 'want' ? 'reading' : reading.status,
    startedOn: !reading.startedOn || first < reading.startedOn ? first : reading.startedOn,
    unit: converted === null ? last.unit : reading.unit,
    position: converted === null ? last.to : converted,
    lastSessionOn: last.date,
  };
}

/** Where a new session on `date` starts: the end of the last session up to that date (R5). */
export function defaultFrom(sessions, date, unit, totalPages) {
  const before = sessions.filter(s => s.date <= date).at(-1);
  return before ? convert(before.to, before.unit, unit, totalPages) : 0;
}

/**
 * Validate one session against its reading.
 * @param {{ to: number, from?: number, unit?: string, date?: string, minutes?: number|null, note?: string }} input
 * @param {object[]} others the reading's other sessions, in order
 */
export function validateSession(input, reading, others, { today = todayLocal() } = {}) {
  const src = input || {};
  const bad = {};
  const unit = src.unit ?? reading.unit;
  const date = src.date ?? today;
  const minutes = src.minutes ?? null;
  const note = String(src.note ?? '').trim();
  const end = unit === 'percent' ? 100 : reading.totalPages ?? PAGES_MAX;

  if (!UNITS.includes(unit)) throw invalid({ unit: 'harus halaman atau persen' });
  const badDate = dateProblem(date, today);
  if (badDate) bad.date = badDate;
  else if (isOver(reading.status) && reading.finishedOn && date > reading.finishedOn) bad.date = 'setelah tanggal selesai';
  if (minutes !== null && !intIn(minutes, 1, MINUTES_MAX)) bad.minutes = `harus kosong atau 1–${MINUTES_MAX} menit`;
  if (note.length > NOTE_MAX) bad.note = `maksimal ${NOTE_MAX} karakter`;

  const from = src.from ?? (bad.date ? 0 : defaultFrom(others, date, unit, reading.totalPages));
  const where = unit === 'percent' ? 'maksimal 100%' : `buku ini ${end} halaman`;
  if (from === null) bad.from = 'isi posisi awal, karena total halaman belum diketahui';
  else if (!intIn(from, 0, end)) bad.from = where;
  if (!Number.isInteger(src.to) || src.to < 0) bad.to = 'harus angka bulat';
  else if (src.to > end) bad.to = where;
  else if (!bad.from && src.to < from) bad.to = `tidak boleh sebelum posisi awal (${from})`;
  else if (!bad.from && src.to === from && minutes === null) bad.to = 'posisi tidak berubah; isi durasi bila membaca ulang';
  check(bad);
  return { date, unit, from, to: src.to, minutes, note };
}

// ---- Readings ----

/**
 * Apply a user's change to a reading and return the whole new reading (R3, R6, R9, R10).
 * Missing dates get their usual value; `finishedOn: null` given on purpose means "not remembered".
 * @param {object} current stored reading, or a fresh one from newReading()
 * @param {object[]} sessions the reading's sessions, in order
 */
export function changeReading(current, patch, sessions = [], { today = todayLocal() } = {}) {
  const p = patch || {};
  const bad = {};
  const next = { ...current };
  for (const k of ['status', 'startedOn', 'finishedOn', 'totalPages', 'rating', 'liked', 'review', 'spoiler']) if (has(p, k)) next[k] = p[k] ?? (k === 'review' ? '' : k === 'liked' || k === 'spoiler' ? false : null);

  if (!STATUSES.includes(next.status)) throw invalid({ status: 'status tidak dikenal' });
  if (next.status === 'want') Object.assign(next, { startedOn: null, finishedOn: null });
  if (next.status === 'reading') {
    next.finishedOn = null;
    if (!next.startedOn && !has(p, 'startedOn')) next.startedOn = today;
  }
  if (isOver(next.status) && !next.finishedOn && !has(p, 'finishedOn') && current.status !== next.status) next.finishedOn = today;

  for (const k of ['startedOn', 'finishedOn']) {
    const problem = next[k] === null ? null : dateProblem(next[k], today);
    if (problem) bad[k] = problem;
  }
  if (!bad.startedOn && !bad.finishedOn) {
    if (next.startedOn && next.finishedOn && next.finishedOn < next.startedOn) bad.finishedOn = 'sebelum tanggal mulai';
    if (sessions.length && next.startedOn && next.startedOn > sessions[0].date) bad.startedOn = `setelah sesi pertama (${sessions[0].date})`;
    if (sessions.length && next.finishedOn && next.finishedOn < sessions.at(-1).date) bad.finishedOn = `sebelum sesi terakhir (${sessions.at(-1).date})`;
  }

  const reached = Math.max(0, ...sessions.filter(s => s.unit === 'page').map(s => s.to));
  if (next.totalPages !== null && !intIn(next.totalPages, 1, PAGES_MAX)) bad.totalPages = 'harus angka 1–50.000, atau kosong';
  else if (next.totalPages !== null && next.totalPages < reached) bad.totalPages = `sudah ada sesi sampai halaman ${reached}`;

  if (next.rating !== null && !intIn(next.rating, RATING_MIN, RATING_MAX)) bad.rating = 'harus kosong atau 1,0–10,0';
  for (const k of ['liked', 'spoiler']) if (typeof next[k] !== 'boolean') bad[k] = 'harus ya atau tidak';
  if (typeof next.review !== 'string') bad.review = 'harus teks';
  else if (next.review.length > REVIEW_MAX) bad.review = `maksimal ${REVIEW_MAX} karakter`;
  else { next.review = next.review.trim(); if (!next.review) next.spoiler = false; }

  if (next.status === 'want' && !bad.review) {
    if (sessions.length) bad.status = 'sudah ada sesi baca';
    else if (next.rating !== null || next.review || next.liked) bad.status = 'sudah ada nilai atau ulasan';
  }

  if (has(p, 'unit') && !UNITS.includes(p.unit)) bad.unit = 'harus halaman atau persen';
  else if (has(p, 'unit') && !bad.totalPages && p.unit !== next.unit) {
    if (convert(next.position, next.unit, p.unit, next.totalPages) === null) bad.unit = 'isi total halaman dulu';
    else next.unit = p.unit;
  }
  check(bad);
  return applySessions(next, sessions);
}

export function newReading({ id, bookId, totalPages, now }) {
  return {
    id, bookId, status: 'want', startedOn: null, finishedOn: null, totalPages, unit: 'page', position: 0, lastSessionOn: null,
    rating: null, liked: false, review: '', spoiler: false, createdAt: now, updatedAt: now,
  };
}

/** The reading a book shows (R1): the unfinished one, else the newest. */
export function currentOf(readings) {
  return readings.find(isActive) || readings.reduce((a, b) => (b.createdAt > a.createdAt ? b : a));
}

/** The rating a book is known by: that of the current reading, else of the newest one that has a rating. */
export function ratingOf(readings) {
  const current = currentOf(readings);
  return current.rating ?? [...readings].sort((a, b) => b.createdAt - a.createdAt).find(r => r.rating !== null)?.rating ?? null;
}

// ---- Shelf ----

export const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const alpha = new Intl.Collator('id', { sensitivity: 'base', numeric: true });

const SORTS = {
  recent: (a, b) => b.activity - a.activity,
  title: (a, b) => alpha.compare(a.book.title, b.book.title),
  author: (a, b) => alpha.compare(a.book.authors[0] || '\uffff', b.book.authors[0] || '\uffff') || SORTS.title(a, b),
  // Unknown finish dates go last.
  finished: (a, b) => (b.current.finishedOn ?? '').localeCompare(a.current.finishedOn ?? '') || SORTS.recent(a, b),
  rating: (a, b) => (ratingOf(b.readings) ?? 0) - (ratingOf(a.readings) ?? 0) || SORTS.recent(a, b),
};

/** @param {object[]} views {book, current, readings, activity} @param {object} [filter] q, status, ratingMin, ratingMax, genre, year, liked */
export function filterBooks(views, filter = {}, sort = 'recent') {
  const words = fold(filter.q).split(/\s+/).filter(Boolean);
  const isbn = filter.q ? normalizeIsbn(filter.q) : null;
  return views.filter(({ book, current, readings }) => {
    if (words.length && !(isbn && book.isbn13 === isbn)) {
      const text = fold([book.title, book.subtitle, ...book.authors, book.isbn13].join(' '));
      if (!words.every(w => text.includes(w))) return false;
    }
    if (filter.status && current.status !== filter.status) return false;
    if (filter.ratingMin != null || filter.ratingMax != null) {
      const rating = ratingOf(readings);
      if (rating === null || rating < (filter.ratingMin ?? 0) || rating > (filter.ratingMax ?? Infinity)) return false;
    }
    if (filter.genre && !book.genres.some(g => fold(g) === fold(filter.genre))) return false;
    if (filter.year && !readings.some(r => r.status === 'finished' && r.finishedOn?.startsWith(`${filter.year}-`))) return false;
    if (filter.liked && !readings.some(r => r.liked)) return false;      // R11
    return true;
  }).sort(SORTS[sort] || SORTS.recent);
}

export function paginate(items, { page = 1, limit = 20 } = {}) {
  const totalPages = Math.max(1, Math.ceil(items.length / limit));
  const n = Math.min(Math.max(1, page), totalPages);
  return { items: items.slice((n - 1) * limit, n * limit), page: n, limit, total: items.length, totalPages };
}

/** "8,5" or "8.5" → 85; empty → null; anything else → NaN. The range is checked by changeReading. */
export function parseRating(text) {
  const s = String(text ?? '').trim();
  if (!s) return null;
  return /^\d{1,2}([.,]\d)?$/.test(s) ? Math.round(Number(s.replace(',', '.')) * 10) : NaN;
}

/** 61 → "6,1"; null → "–". */
export const formatRating = r => (r == null ? '–' : (r / 10).toFixed(1).replace('.', ','));
