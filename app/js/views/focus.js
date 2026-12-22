// #/fokus/<readingId> sets a timer up; #/fokus shows the running one (F26).
import { h, mount } from '../dom.js';
import { go, href } from '../router.js';
import * as lib from '../library.js';
import * as timer from '../timer.js';
import { clockText, pile, LONG_MS } from '../logic/timer.js';
import { timeText, numberOrNull, durationText } from '../logic/format.js';
import { openSession } from './session.js';
import { coverSet, field, showErrors, toast } from './parts.js';

const PRESETS = [15, 25, 45, 60];

function toggle(name, label, onchange) {
  return h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: timer.prefs.get(name), onchange: ev => { timer.prefs.set(name, ev.target.checked); onchange?.(); } }), h('span', null, label));
}
const message = (title, text, link) => h('div', { class: 'pad stack' }, h('h2', null, title), text && h('p', null, text), link);

export function focusSetupView({ readingId }) {
  const covers = coverSet();
  const body = h('div');
  let gone = false;

  async function draw() {
    const [{ reading, book }, active] = await Promise.all([lib.getReading(readingId), timer.get()]);
    if (gone) return;
    if (active?.readingId === readingId) { go('focus', {}, { replace: true }); return; }
    if (active) {
      const { book: other } = await lib.getReading(active.readingId);
      if (!gone) mount(body, message('Timer lain masih berjalan', `Selesaikan atau batalkan dulu timer untuk ${other.title}.`, h('a', { class: 'btn', href: href('focus') }, 'Buka timer')));
      return;
    }
    const general = h('p', { class: 'field-msg', role: 'alert' });
    let busy = false;
    const begin = async options => {
      if (busy) return;
      busy = true;
      timer.allowSound();
      try { await timer.start(readingId, options); go('focus', {}, { replace: true }); } catch (err) { busy = false; showErrors(form, err, general); }
    };
    const custom = field('targetMinutes', 'Waktu lain, dalam menit', { type: 'text', inputmode: 'numeric', maxlength: '4', autocomplete: 'off' });
    const form = h('form', { class: 'form', novalidate: true, onsubmit: ev => { ev.preventDefault(); begin({ mode: 'countdown', targetMinutes: numberOrNull(custom.querySelector('input').value) ?? NaN }); } },
      h('div', { class: 'custom' }, custom, h('button', { class: 'btn btn-line', type: 'submit' }, 'Mulai')), general);
    const where = reading.unit === 'percent' ? `${reading.position}%` : `halaman ${reading.position}`;
    mount(body, h('div', { class: 'pad stack stack-l' },
      h('div', { class: 'also' }, covers.of(book), h('span', null, h('h2', null, book.title), h('span', { class: 'mute' }, reading.position ? `Terakhir di ${where}` : 'Mulai dari awal'))),
      h('section', { class: 'stack' }, h('h2', null, 'Mau membaca berapa lama?'),
        h('div', { class: 'spans' }, PRESETS.map(m => h('button', { type: 'button', onclick: () => begin({ mode: 'countdown', targetMinutes: m }) }, h('b', null, m), ' menit')),
          h('button', { type: 'button', class: 'open', onclick: () => begin({ mode: 'stopwatch' }) }, h('strong', null, 'Tanpa batas'), 'hitung maju')),
        form),
      h('section', null, toggle('keepAwake', 'Layar tetap menyala'), toggle('timerSound', 'Bunyi dan getar saat waktu habis'),
        h('p', { class: 'mute' }, 'Bila HP dikunci, durasi tetap benar, tetapi bunyinya bisa terlambat.'))));
  }
  draw().catch(err => { if (!gone) mount(body, message(err.message, null, h('a', { class: 'btn', href: href('home') }, 'Ke Beranda'))); });
  return { title: 'Fokus', back: true, body, dispose() { gone = true; covers.dispose(); } };
}

/** Keeps the screen on while wanted. The browser drops the lock when the app is hidden; `update` asks again. */
function wakeLock() {
  let lock = null;
  let asking = false;
  let wanted = false;
  async function update(want) {
    wanted = want;
    if (!want) { lock?.release().catch(() => {}); lock = null; return; }
    if (lock || asking || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    asking = true;
    try {
      const got = await navigator.wakeLock.request('screen');
      if (!wanted) { got.release().catch(() => {}); return; }
      lock = got;
      got.addEventListener('release', () => { if (lock === got) lock = null; });
    } catch { wanted = false; /* battery saver: the duration stays right (docs/design/03) */ } finally { asking = false; }
  }
  return { update };
}

export function focusView() {
  const body = h('div', { class: 'run' });
  const awake = wakeLock();
  let gone = false;
  let leaving = false;      // finished or cancelled here: do not flash "no timer" before the next page
  let interval = 0;
  let load = 0;

  /** Wait for the page change, so that what opens next is not closed by it. */
  const leave = () => new Promise(done => { addEventListener('hashchange', () => done(), { once: true }); go('home', {}, { replace: true }); });
  const attempt = async fn => { try { await fn(); } catch (err) { leaving = false; toast(err.message); draw(); } };

  async function finish() {
    const ready = await timer.prepareFinish();
    await openSession(ready.readingId, null, {
      ...ready,
      notice: ready.check === 'long' ? `Timer berjalan ${durationText(ready.minutes)}. Periksa dulu menitnya.` : ready.check === 'clock' ? 'Durasinya tidak wajar, mungkin jam HP berubah. Isi menitnya sendiri.' : null,
      saving: on => { leaving = on; }, saved: leave,
    });
  }
  async function cancel() {
    leaving = true;
    const { undo } = await timer.cancel();
    await leave();
    toast('Timer dibatalkan', undo);
  }

  async function draw() {
    const mine = ++load;
    const v = await timer.get();
    if (gone || leaving || mine !== load) return;
    clearInterval(interval);
    if (!v) {
      awake.update(false);
      mount(body, message('Tidak ada timer yang berjalan', 'Mulai dari buku yang sedang kamu baca.', h('a', { class: 'btn', href: href('home') }, 'Ke Beranda')));
      return;
    }
    const { book } = await lib.getReading(v.readingId);
    if (gone || leaving || mine !== load) return;

    const sheets = Array.from({ length: pile(v).total }, () => h('i'));
    const clock = h('p', { class: 'clock', role: 'timer' });
    const note = h('p', { class: 'mute', role: 'status' });
    const second = h('button', { class: 'btn btn-line', type: 'button' });
    const loadedAt = Date.now();
    const show = () => {
      // The stored view plus the time since it was read; a clock change is picked up on the next load.
      const elapsedMs = v.elapsedMs + (v.running ? Date.now() - loadedAt : 0);
      const target = v.targetMinutes && v.targetMinutes * 60_000;
      const over = Boolean(target) && elapsedMs >= target;
      clock.textContent = target ? clockText(over ? 0 : target - elapsedMs, true) : clockText(elapsedMs);
      const { filled } = pile({ ...v, elapsedMs, over });
      sheets.forEach((s, i) => s.classList.toggle('on', i < filled));
      const text = over ? `Waktu ${durationText(v.targetMinutes)} habis pukul ${timeText(v.endsAt ?? Date.now())}.` : !v.running ? 'Dijeda' : v.targetMinutes > 60 ? `Selesai pukul ${timeText(v.endsAt)}` : 'Satu lembar untuk setiap menit';
      if (note.textContent !== text) note.textContent = text;
      const label = over ? 'Lanjut membaca' : v.running ? 'Jeda' : 'Lanjut';
      if (second.textContent !== label) second.textContent = label;
      second.onclick = () => { timer.allowSound(); attempt(over ? timer.keepReading : v.running ? timer.pause : timer.resume); };
      awake.update(v.running && !over && elapsedMs < LONG_MS && timer.prefs.get('keepAwake'));
    };
    show();
    mount(body, h('h2', null, book.title), h('div', { class: 'pile', 'aria-hidden': 'true' }, sheets), clock, note,
      h('div', { class: 'pair' }, second, h('button', { class: 'btn', type: 'button', onclick: () => attempt(finish) }, 'Selesai')),
      h('button', { class: 'link', type: 'button', onclick: () => attempt(cancel) }, 'Batalkan timer'),
      toggle('keepAwake', 'Layar tetap menyala', show));
    if (v.running && document.visibilityState === 'visible') interval = setInterval(show, 1000);
  }
  const again = () => draw().catch(err => { if (!gone) mount(body, message(err.message)); });
  const onShow = () => { if (document.visibilityState === 'visible') again(); else clearInterval(interval); };
  again();
  const off = lib.onChange(again);
  document.addEventListener('visibilitychange', onShow);
  return { title: 'Fokus', back: true, immersive: true, body, dispose() { gone = true; clearInterval(interval); awake.update(false); off(); document.removeEventListener('visibilitychange', onShow); } };
}
