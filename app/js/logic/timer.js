// Focus timer arithmetic (R15–R17, R21; docs/design/07 K11–K14). Pure functions over the stored record:
// { readingId, mode, targetMinutes, startedAt, pausedAt, pausedMs }. Time comes from the start time, never from ticks.
import { todayLocal, MINUTES_MAX } from './rules.js';

export const MINUTE = 60_000;
export const LONG_MS = 4 * 60 * MINUTE;       // R17: longer than this looks forgotten
const DAY_MS = 24 * 60 * MINUTE;

export const isTarget = n => Number.isInteger(n) && n >= 1 && n <= MINUTES_MAX;

export function newTimer(readingId, { mode, targetMinutes = null }, now) {
  return { readingId, mode, targetMinutes: mode === 'countdown' ? targetMinutes : null, startedAt: now, pausedAt: null, pausedMs: 0 };
}

/** What a screen needs to know about a timer at one moment. */
export function timerView(t, now) {
  const elapsedMs = (t.pausedAt ?? now) - t.startedAt - t.pausedMs;
  const targetMs = t.mode === 'countdown' ? t.targetMinutes * MINUTE : null;
  const over = targetMs !== null && elapsedMs >= targetMs;
  return {
    readingId: t.readingId, mode: t.mode, targetMinutes: t.targetMinutes, startedAt: t.startedAt,
    running: t.pausedAt === null, elapsedMs, over,
    endsAt: targetMs === null || (t.pausedAt !== null && !over) ? null : t.startedAt + t.pausedMs + targetMs,
  };
}

export const paused = (t, now) => (t.pausedAt === null ? { ...t, pausedAt: now } : t);
export function resumed(t, now) {
  // A clock set back during the pause must not add negative time.
  return t.pausedAt === null ? t : { ...t, pausedAt: null, pausedMs: t.pausedMs + Math.max(0, now - t.pausedAt) };
}
/** "Lanjut membaca" after the time is up (R16): from here on the real duration counts. */
export const extended = (t, now) => ({ ...resumed(t, now), mode: 'stopwatch', targetMinutes: null });

/**
 * Session fields to propose when the timer ends.
 * @returns {{ minutes: number|null, date: string, check: null|'long'|'clock' }} `check` asks the reader to look at the minutes
 */
export function proposal(t, now) {
  const v = timerView(t, now);
  const today = todayLocal(new Date(now));
  const started = todayLocal(new Date(t.startedAt));
  const date = started > today ? today : started;
  if (v.elapsedMs < 0 || (!v.over && v.elapsedMs > DAY_MS)) return { minutes: null, date, check: 'clock' };
  if (v.over) return { minutes: t.targetMinutes, date, check: null };
  return { minutes: Math.max(1, Math.round(v.elapsedMs / MINUTE)), date, check: v.elapsedMs > LONG_MS ? 'long' : null };
}

/** 754000 → "12:34"; from one hour "1:02:03". A countdown rounds up, so it starts at the full time and ends at 00:00. */
export function clockText(ms, up = false) {
  const s = Math.max(0, up ? Math.ceil(ms / 1000) : Math.floor(ms / 1000));
  const two = n => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return `${h ? `${h}:` : ''}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

/** Sheets in the pile: one per minute, at most 60. Without a target the pile starts again every hour. */
export function pile({ elapsedMs, targetMinutes, over }) {
  const total = Math.min(targetMinutes ?? 60, 60);
  if (over) return { total, filled: total };
  const each = targetMinutes ? (targetMinutes * MINUTE) / total : MINUTE;
  return { total, filled: Math.floor(Math.max(0, elapsedMs) / each) % (targetMinutes ? total + 1 : 60) };
}
