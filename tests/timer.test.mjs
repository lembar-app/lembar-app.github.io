import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newTimer, timerView, paused, resumed, extended, proposal, clockText, pile, isTarget, MINUTE } from '../app/js/logic/timer.js';

const t0 = new Date(2026, 11, 22, 20, 0).getTime();
const at = min => t0 + min * MINUTE;
const count = m => newTimer('r1', { mode: 'countdown', targetMinutes: m }, t0);
const watch = () => newTimer('r1', { mode: 'stopwatch' }, t0);

test('duration comes from the clock, without the pauses', () => {
  let t = watch();
  assert.equal(timerView(t, at(10)).elapsedMs, 10 * MINUTE);
  t = paused(t, at(10));
  assert.equal(timerView(t, at(50)).elapsedMs, 10 * MINUTE);
  assert.equal(paused(t, at(20)), t);                                   // a second pause changes nothing
  t = resumed(t, at(50));
  assert.equal(timerView(t, at(55)).elapsedMs, 15 * MINUTE);
  assert.equal(resumed(paused(t, at(60)), at(30)).pausedMs, t.pausedMs); // clock set back while paused
});

test('countdown: end time moves with a pause and stays known once over', () => {
  let t = count(25);
  assert.equal(timerView(t, at(0)).endsAt, at(25));
  t = paused(t, at(10));
  assert.equal(timerView(t, at(12)).endsAt, null);
  t = resumed(t, at(15));
  assert.equal(timerView(t, at(16)).endsAt, at(30));
  assert.equal(timerView(t, at(29)).over, false);
  assert.equal(timerView(t, at(30)).over, true);
  assert.equal(timerView(paused(t, at(40)), at(90)).endsAt, at(30));
});

test('R16: proposal is the target, or the real time after "Lanjut membaca"', () => {
  assert.equal(proposal(count(25), at(25)).minutes, 25);
  assert.equal(proposal(count(25), at(600)).minutes, 25);
  assert.equal(proposal(count(25), at(12.4)).minutes, 12);
  assert.equal(proposal(extended(count(25), at(26)), at(40)).minutes, 40);
  const waited = extended(paused(count(25), at(30)), at(45));           // the form was open for 15 minutes
  assert.equal(proposal(waited, at(50)).minutes, 35);
});

test('R17, K14: odd durations ask for a check', () => {
  assert.equal(proposal(watch(), at(0.1)).minutes, 1);
  assert.equal(proposal(watch(), at(240)).check, null);
  assert.deepEqual(proposal(watch(), at(241)), { minutes: 241, date: '2026-12-22', check: 'long' });
  assert.equal(proposal(watch(), at(25 * 60)).minutes, null);
  assert.deepEqual(proposal(watch(), at(-5)), { minutes: null, date: '2026-12-22', check: 'clock' });
  assert.equal(proposal(watch(), at(-24 * 60)).date, '2026-12-21');      // never a date in the future
});

test('R21: past midnight counts for the day it started', () => {
  assert.equal(proposal(watch(), at(300)).date, '2026-12-22');
});

test('clock and pile', () => {
  assert.equal(clockText(0), '00:00');
  assert.equal(clockText(754_900), '12:34');
  assert.equal(clockText(754_100, true), '12:35');
  assert.equal(clockText(3_723_000), '1:02:03');
  assert.equal(clockText(-5000), '00:00');
  assert.deepEqual(pile(timerView(count(25), at(7.5))), { total: 25, filled: 7 });
  assert.deepEqual(pile(timerView(count(25), at(25))), { total: 25, filled: 25 });
  assert.deepEqual(pile(timerView(count(120), at(30))), { total: 60, filled: 15 });
  assert.deepEqual(pile(timerView(watch(), at(61))), { total: 60, filled: 1 });
  assert.ok(isTarget(1) && isTarget(1440) && !isTarget(0) && !isTarget(1441) && !isTarget(1.5) && !isTarget(null));
});
