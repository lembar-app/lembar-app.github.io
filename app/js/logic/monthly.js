// Monthly Reads (F29, F30): one month of readings as ribbons, lists and totals. Pure functions over YYYY-MM-DD strings.
import { monthWeeks } from './streak.js';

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
 * @returns `weeks[].bars[]`: `from`/`to` are columns 0–6, `row` counts from 0, `before`/`after` say that the ribbon goes on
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

  const ended = status => readings.filter(({ reading: r }) => r.status === status && r.finishedOn?.startsWith(month)).sort(byFinish);
  const finished = ended('finished');
  return {
    weeks,
    finished,
    dropped: ended('dropped'),
    totals: { books: finished.length, pages: sum(sessions, x => x.pages), minutes: sum(sessions, x => x.session.minutes), days: new Set(sessions.map(x => x.session.date)).size },
  };
}
