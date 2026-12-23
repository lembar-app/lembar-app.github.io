// Statistics (F10, F23, F28): totals of a year or of all time, and the pages of one book over time. Pure functions.
import { addDays, addMonths, summary as streakOf } from './streak.js';
import { pagesOf } from './rules.js';

/** Pages of a finished book that has no sessions, such as an old one typed in later. They count on its finish date (R8). */
export const unloggedPages = ({ reading, book }) => (reading.status === 'finished' && reading.finishedOn && !reading.lastSessionOn ? reading.totalPages ?? book.totalPages ?? 0 : 0);

/** Most frequent first; names that differ only in capitals are one. */
function tally(lists) {
  const all = new Map();
  for (const names of lists) for (const name of names) {
    const key = name.toLowerCase();
    const seen = all.get(key);
    seen ? seen.count++ : all.set(key, { name, count: 1 });
  }
  return [...all.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'id'));
}

/** Years with a session or a finished book, newest first. */
export function yearsOf(days, readings) {
  const years = new Set([...days].map(d => d.slice(0, 4)));
  for (const { reading } of readings) if (reading.status === 'finished' && reading.finishedOn) years.add(reading.finishedOn.slice(0, 4));
  return [...years].sort().reverse();
}

/**
 * @param {{ year: string|null, readings: { reading: object, book: object }[], sessions: { session: object, pages: number|null }[], today: string }} input
 *   `year` null means all time; `sessions` are those of that period. A book that was read twice counts twice.
 * @returns `parts`: one entry per month of the year, or per year; `ratings`: from the highest whole number down to the lowest one given;
 *   `speed`: pages per hour from the sessions that have both, or null
 */
export function summary({ year, readings, sessions, today }) {
  const finished = readings.filter(({ reading: r }) => r.status === 'finished' && r.finishedOn && (!year || r.finishedOn.startsWith(year)))
    .sort((a, b) => a.reading.finishedOn.localeCompare(b.reading.finishedOn));
  const size = year ? 7 : 4;
  const parts = new Map();
  const blank = key => ({ key, books: 0, pages: 0, minutes: 0 });
  const at = date => { const key = date.slice(0, size); if (!parts.has(key)) parts.set(key, blank(key)); return parts.get(key); };
  if (year) for (let m = `${year}-01`; m.startsWith(year) && m <= today.slice(0, 7); m = addMonths(m, 1)) at(m);

  const days = new Set();
  const timed = { sessions: 0, days: new Set(), pages: 0, minutes: 0 };
  for (const { session: s, pages } of sessions) {
    const part = at(s.date);
    part.pages += pages ?? 0;
    part.minutes += s.minutes ?? 0;
    days.add(s.date);
    if (!s.minutes) continue;
    timed.sessions++;
    timed.days.add(s.date);
    if (pages) { timed.pages += pages; timed.minutes += s.minutes; }
  }
  for (const x of finished) { const part = at(x.reading.finishedOn); part.books++; part.pages += unloggedPages(x); }
  if (!year && parts.size) {      // years without any reading are shown as well
    const keys = [...parts.keys()].map(Number);
    for (let y = Math.min(...keys); y <= Math.max(...keys); y++) at(String(y));
  }
  const list = [...parts.values()].sort((a, b) => a.key.localeCompare(b.key));
  const total = k => list.reduce((n, p) => n + p[k], 0);

  const rated = finished.filter(x => x.reading.rating !== null);
  const counts = Array(11).fill(0);
  for (const x of rated) counts[Math.floor(x.reading.rating / 10)]++;
  const lowest = counts.findIndex(Boolean);
  return {
    books: finished.length, pages: total('pages'), minutes: total('minutes'), days: days.size, longest: streakOf(days, today).longest,
    parts: list,
    speed: timed.minutes ? Math.round(timed.pages / timed.minutes * 60) : null,
    timed: { sessions: timed.sessions, of: sessions.length, perDay: timed.days.size ? Math.round(total('minutes') / timed.days.size) : null },
    average: rated.length ? Math.round(rated.reduce((n, x) => n + x.reading.rating, 0) / rated.length) : null,
    rated: rated.length,
    ratings: lowest < 0 ? [] : counts.map((count, value) => ({ value, count })).slice(lowest).reverse(),
    best: [...rated].sort((a, b) => b.reading.rating - a.reading.rating || b.reading.finishedOn.localeCompare(a.reading.finishedOn)).slice(0, 3),
    genres: tally(finished.map(x => x.book.genres)),
    authors: tally(finished.map(x => x.book.authors)).filter(x => x.count > 1),
  };
}

const COLUMNS = 35;      // more than this would be too thin to tap on a phone

/**
 * What was read of one book over time, days without reading included. Long readings are grouped by week, then by month.
 * @param {object[]} sessions of one reading, in any order
 * @returns {{ step: 'day'|'week'|'month', unit: 'page'|'percent', columns: { from: string, to: string, value: number }[] } | null}
 *   null when there is nothing to compare: fewer than two days
 */
export function progressColumns(sessions, totalPages) {
  const unit = !totalPages && sessions.every(s => s.unit === 'percent') ? 'percent' : 'page';
  const known = sessions.map(s => ({ date: s.date, value: unit === 'percent' ? s.to - s.from : pagesOf(s, totalPages) })).filter(x => x.value !== null).sort((a, b) => a.date.localeCompare(b.date));
  if (!known.length || known[0].date === known.at(-1).date) return null;
  const [first, last] = [known[0].date, known.at(-1).date];
  const monthEnd = d => addDays(`${addMonths(d.slice(0, 7), 1)}-01`, -1);
  const cut = (step, endOf) => {
    const columns = [];
    for (let from = first; from <= last; from = addDays(columns.at(-1).to, 1)) {
      const to = endOf(from);
      columns.push({ from, to: to < last ? to : last, value: 0 });
    }
    return { step, unit, columns };
  };
  let made = cut('day', d => d);
  if (made.columns.length > COLUMNS) made = cut('week', d => addDays(d, 6));
  if (made.columns.length > COLUMNS) made = cut('month', monthEnd);
  let i = 0;
  for (const { date, value } of known) { while (made.columns[i].to < date) i++; made.columns[i].value += value; }
  return made;
}
