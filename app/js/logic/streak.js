// Reading days: the streak (R18–R21) and the month grid. Pure functions over YYYY-MM-DD strings.

/** Calendar arithmetic in UTC, so a daylight-saving change can never skip or repeat a day. */
export function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/**
 * @param {Iterable<string>} dates days with at least one session, in any order
 * @returns {{ current: number, longest: number, readToday: boolean }} yesterday's streak still counts until today is over (R19)
 */
export function summary(dates, today) {
  const days = [...new Set(dates)].filter(d => d <= today).sort();
  let run = 0;
  let longest = 0;
  let last = null;
  for (const d of days) {
    run = last !== null && addDays(last, 1) === d ? run + 1 : 1;
    longest = Math.max(longest, run);
    last = d;
  }
  const readToday = last === today;
  return { current: readToday || last === addDays(today, -1) ? run : 0, longest, readToday };
}

export const isMonth = s => /^\d{4}-(0[1-9]|1[0-2])$/.test(s ?? '');

/** "2026-12" plus n months */
export function addMonths(month, n) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/** Weeks of a month, Monday first; days outside the month are null. */
export function monthWeeks(month) {
  const [y, m] = month.split('-').map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}
