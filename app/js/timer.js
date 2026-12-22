// The one running focus timer (F26). It lives in the database, so it survives closing the app (K11).
import { tx, req } from './store.js';
import { AppError, ErrorCode } from './errors.js';
import * as lib from './library.js';
import { isActive, invalid } from './logic/rules.js';
import { newTimer, timerView, paused, resumed, extended, proposal, isTarget, MINUTE } from './logic/timer.js';

const KEY = 'activeTimer';
const strip = ({ key, ...t }) => t;

async function record() { return (await tx(['meta'], 'readonly', s => req(s.meta.get(KEY)))) ?? null; }

async function change(fn) {
  const next = await tx(['meta'], 'readwrite', async s => {
    const t = await req(s.meta.get(KEY));
    if (!t) throw new AppError(ErrorCode.TIMER_NOT_FOUND);
    const n = fn(t, Date.now());
    await req(s.meta.put(n));
    return n;
  });
  lib.notify();
  return timerView(next, Date.now());
}

/** @returns {Promise<ReturnType<typeof timerView>|null>} */
export async function get() {
  const t = await record();
  return t && timerView(t, Date.now());
}

/** @param {{ mode: 'countdown'|'stopwatch', targetMinutes?: number }} options */
export async function start(readingId, { mode, targetMinutes = null }) {
  if (mode === 'countdown' && !isTarget(targetMinutes)) throw invalid({ targetMinutes: 'harus angka 1–1440' });
  const { reading } = await lib.getReading(readingId);
  if (!isActive(reading)) throw invalid({ reading: 'buku ini sudah selesai dibaca' });
  const t = { key: KEY, ...newTimer(readingId, { mode, targetMinutes }, Date.now()) };
  await tx(['meta'], 'readwrite', async s => {
    const other = await req(s.meta.get(KEY));
    if (other) throw new AppError(ErrorCode.TIMER_ACTIVE, undefined, { readingId: other.readingId });
    await req(s.meta.put(t));
  });
  lib.notify();
  return timerView(t, Date.now());
}

export const pause = () => change(paused);
export const resume = () => change(resumed);
/** Go on after the time is up. */
export const keepReading = () => change(extended);

/** Stop without a session. `undo()` puts the timer back as it was. */
export async function cancel() {
  const t = await tx(['meta'], 'readwrite', async s => {
    const cur = await req(s.meta.get(KEY));
    if (!cur) throw new AppError(ErrorCode.TIMER_NOT_FOUND);
    await req(s.meta.delete(KEY));
    return cur;
  });
  lib.notify();
  return { undo: () => restore(strip(t)) };
}

/** Put a timer back after an undo, unless another one was started meanwhile. */
export async function restore(t) {
  await tx(['meta'], 'readwrite', async s => {
    if (await req(s.meta.get(KEY))) throw new AppError(ErrorCode.TIMER_ACTIVE);
    await req(s.meta.put({ key: KEY, ...t }));
  });
  lib.notify();
}

/** Pause, and return what the session form should start with. */
export async function prepareFinish() {
  await pause();
  const t = await record();
  if (!t) throw new AppError(ErrorCode.TIMER_NOT_FOUND);
  return { readingId: t.readingId, ...proposal(t, Date.now()) };
}

/** Save the session and clear the timer in one transaction (Q11). The result also holds the timer, for undo. */
export async function finish(input) {
  const done = await lib.addTimerSession(input);
  return { ...done, timer: strip(done.timer) };
}

// ---- Alarm at the end of a countdown ----

const LATE_MS = 5 * MINUTE;      // woken up later than this: the screen says when the time was up, without noise
let audio = null;
let timeout = 0;

export const prefs = {
  get: name => { try { return localStorage.getItem(`lembar.${name}`) !== '0'; } catch { return true; } },
  set: (name, on) => { try { localStorage.setItem(`lembar.${name}`, on ? '1' : '0'); } catch { /* stays on for next time */ } },
};

/** Browsers only allow sound after a tap, so this runs on every tap that starts or continues a timer. */
export function allowSound() {
  try { audio ||= new AudioContext(); if (audio.state !== 'running') audio.resume().catch(() => {}); } catch { /* no audio: vibration and text remain */ }
}

function ring() {
  if (!prefs.get('timerSound')) return;
  try { navigator.vibrate?.([300, 150, 300, 150, 500]); } catch { /* not supported */ }
  if (!audio) return;
  audio.resume().catch(() => {});
  [0, 0.35, 0.7].forEach((after, i) => {
    const at = audio.currentTime + after;
    const [tone, gain] = [audio.createOscillator(), audio.createGain()];
    tone.frequency.value = [659, 784, 988][i];
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.35, at + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.6);
    tone.connect(gain).connect(audio.destination);
    tone.start(at);
    tone.stop(at + 0.65);
  });
}

/** Watch the timer on every screen. @param {(view: object) => void} onEnd called when a countdown ends while the app is open */
export function watchAlarm(onEnd) {
  let run = 0;
  const plan = async () => {
    const mine = ++run;
    const v = await get().catch(() => null);
    if (mine !== run) return;
    clearTimeout(timeout);
    if (!v?.running || v.over || v.endsAt === null) return;
    timeout = setTimeout(() => {
      if (Date.now() - v.endsAt < LATE_MS) ring();
      onEnd(v);
    }, Math.max(0, v.endsAt - Date.now()));
  };
  lib.onChange(plan);
  plan();
}
