// Monthly Reads (F29, F30): one month of readings as ribbons, lists and totals. Pure functions over YYYY-MM-DD strings.
import { monthWeeks } from './streak.js';
import { unloggedPages } from './stats.js';

/**
 * First and last day of a reading's ribbon; null when it has no date to stand on.
 * An unfinished book runs to its last session. Without a start date it is one day: the finish, or the last session.
 */
export function span({ status, startedOn, finishedOn, lastSessionOn }) {
  if (status === 'want') return null;
  const end = (status === 'reading' ? lastSessionOn : finishedOn ?? lastSessionOn) ?? startedOn;
  if (!end) return null;
  const from = startedOn && startedOn <= end ? startedOn : end;
  return { from, to: end };
}

const sum = (list, f) => list.reduce((n, x) => n + (f(x) ?? 0), 0);
const byFinish = (a, b) => a.reading.finishedOn.localeCompare(b.reading.finishedOn) || a.reading.updatedAt - b.reading.updatedAt;

/**
 * @param {{ month: string, readings: { reading: object, book: object }[], sessions: { session: object, pages: number|null }[] }} input
 *   `sessions`: those of this month only
 * @returns `weeks[].read`: days with a session. `weeks[].bars[]`: `from`/`to` are columns 0–6, `row` counts from 0, `before`/`after` say that the ribbon goes on
 *   outside this week, `rating` is set only where a finished or dropped book ends.
 */
export function summary({ month, readings, sessions }) {
  const spans = readings.flatMap(x => { const s = span(x.reading); return s ? [{ ...x, ...s }] : []; })
    .filter(s => s.from <= `${month}-31` && s.to >= `${month}-01`)
    .sort((a, b) => a.from.localeCompare(b.from) || b.to.localeCompare(a.to) || a.reading.createdAt - b.reading.createdAt);

  const weeks = monthWeeks(month).map(days => {
    const first = days.findIndex(Boolean);
    const last = days.findLastIndex(Boolean);
    const free = [];      // per row: the first column that is still empty
    const bars = [];
    for (const { reading, book, from, to } of spans) {
      if (to < days[first] || from > days[last]) continue;
      const a = Math.max(first, days.indexOf(from));
      const z = to > days[last] ? last : days.indexOf(to);
      let row = free.findIndex(col => col <= a);
      if (row < 0) row = free.length;
      free[row] = z + 1;
      const ends = to === days[z] && reading.finishedOn === to && reading.status !== 'reading';
      bars.push({ bookId: book.id, book, reading, from: a, to: z, row, before: from < days[a], after: to > days[z], rating: ends ? reading.rating ?? null : null });
    }
    return { days, bars, rows: free.length };
  });

  const read = new Set(sessions.map(x => x.session.date));
  const ended = status => readings.filter(({ reading: r }) => r.status === status && r.finishedOn?.startsWith(month)).sort(byFinish);
  const finished = ended('finished');
  return {
    weeks: weeks.map(w => ({ ...w, read: new Set(w.days.filter(d => read.has(d))) })),
    finished,
    dropped: ended('dropped'),
    totals: { books: finished.length, pages: sum(sessions, x => x.pages) + sum(finished, unloggedPages), minutes: sum(sessions, x => x.session.minutes), days: read.size },
  };
}

// ---------- the Story card (F30, F31) ----------
export const PHOTOS_MAX = 4;
export const LIST_MAX = 8;
const ROWS_MAX = 3;           // ribbons on top of each other in one week
const GAP = 28;

/** How many lines a list takes, and how many books it shows. The rest is one line "+N lainnya". */
const linesOf = (n, cap) => (n > cap ? cap + 1 : n);

/**
 * Sizes that make a month fit in `room` pixels: large ribbons if they fit, then smaller ones, then shorter lists.
 * @param {{ rows: number[], finished: number, dropped: number, photos: number, room: number }} input `rows`: ribbons on top of each other, per week
 * @returns {{ lane, day, line, photo, cap, rowsMax, columns, lines, sheet, lists, height }} heights in px; `columns`: the finished books stand in two columns
 */
export function cardPlan({ rows, finished, dropped, photos, room }) {
  let plan;
  for (const rowsMax of [ROWS_MAX, 2]) for (const cap of [LIST_MAX, 6, 5, 4, 3, 2]) for (let lane = cap === LIST_MAX ? 66 : 34; lane >= 28; lane -= lane > 34 ? 4 : 3) {
    const day = lane > 34 ? 46 : 38;
    const line = lane > 42 ? 52 : lane > 34 ? 46 : 41;
    const columns = !dropped && finished > 4;
    const lines = columns ? Math.ceil(linesOf(finished, cap) / 2) : Math.max(linesOf(finished, cap), linesOf(dropped, cap));
    const sheet = 62 + rows.reduce((n, r) => n + day + Math.min(r, rowsMax) * lane, 0);
    const lists = lines ? 52 + lines * line : 0;
    const photo = photos ? Math.max(150, lane * 4) : 0;
    const height = sheet + (lists && lists + GAP) + (photo && photo + GAP);
    plan = { lane, day, line, photo, cap, rowsMax, columns, lines, sheet, lists, height };
    if (height <= room) return plan;
  }
  return plan;
}
