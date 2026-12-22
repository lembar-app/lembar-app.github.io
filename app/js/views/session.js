// Sheet for logging or changing one reading session (F8, F9), and the offer to finish a book (R3).
import { h } from '../dom.js';
import * as lib from '../library.js';
import * as timer from '../timer.js';
import { go } from '../router.js';
import { convert, defaultFrom, todayLocal, PAGES_MAX } from '../logic/rules.js';
import { dateText, sessionRange, durationText, numberOrNull } from '../logic/format.js';
import { logError } from '../errorlog.js';
import { sheet, field, showErrors, toast } from './parts.js';

const place = (value, unit) => (unit === 'percent' ? `${value}%` : `halaman ${value}`);

/** One session in a list; tapping it opens the sheet. */
export function sessionRow(session, { totalPages, title = null }) {
  const pages = session.unit === 'page' ? session.to - session.from : null;
  return h('button', { type: 'button', onclick: () => openSession(session.readingId, session.id) },
    h('b', null, title ?? dateText(session.date)), h('span', { class: 'mute' }, session.minutes ? durationText(session.minutes) : ''),
    h('span', null, sessionRange(session)), h('span', { class: 'mute' }, pages ? `${pages} halaman` : session.unit === 'percent' && !totalPages ? '' : null),
    session.note && h('small', { class: 'mute' }, session.note));
}

/** Offer to finish the book after its last page. Never done silently. */
function offerFinish(book, reading) {
  sheet('Tandai selesai?', close => {
    // The book was finished on the day of its last session, which need not be today.
    const finish = async rate => {
      close();
      try {
        await lib.updateReading(reading.id, { status: 'finished', finishedOn: reading.lastSessionOn });
        toast('Ditandai selesai');
        if (rate) go('review', { readingId: reading.id });
      } catch (err) { toast(err.message); }
    };
    return h('div', { class: 'stack' },
      h('h2', { tabindex: '-1', autofocus: true }, 'Halaman terakhir. Tandai selesai?'),
      h('p', null, book.title),
      h('button', { class: 'btn btn-wide', type: 'button', onclick: () => finish(true) }, 'Selesai, beri nilai'),
      h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => finish(false) }, 'Selesai saja'),
      h('button', { class: 'link', type: 'button', onclick: close }, 'Belum dulu'));
  });
}

/**
 * @param {string|null} [sessionId] the session to change; without it a new one is logged
 * @param {{ minutes: number|null, date: string, notice: string|null, saving: (on: boolean) => void, saved: () => Promise<void> }} [timed]
 *   the running timer's proposal; saving also ends the timer
 */
export async function openSession(readingId, sessionId = null, timed = null) {
  let data;
  try {
    const [{ reading, book }, list] = await Promise.all([lib.getReading(readingId), lib.listSessions(readingId)]);
    data = { reading, book, current: list.find(s => s.id === sessionId) ?? null, others: list.filter(s => s.id !== sessionId).reverse() };
  } catch (err) { toast(err.message); return; }
  const { reading, book, current, others } = data;
  const total = reading.totalPages;
  const today = todayLocal();
  let unit = current?.unit ?? reading.unit;
  let ownFrom = Boolean(current);      // the start follows the date until the user types one

  sheet(current ? 'Ubah sesi' : 'Catat sesi', close => {
    const heading = h('h2', { tabindex: '-1', autofocus: true });     // read aloud first; opening must not raise the keyboard
    const line = h('p', { class: 'mute' });
    const to = h('input', { name: 'to', id: 'f-to', type: 'text', inputmode: 'numeric', maxlength: '5', autocomplete: 'off', 'aria-describedby': 'm-to' });
    const slide = h('input', { type: 'range', 'aria-label': 'Geser posisi terakhir' });
    const live = h('p', { class: 'mute', 'aria-live': 'polite' });
    const date = field('date', 'Tanggal', { type: 'date', max: today, value: current?.date ?? timed?.date ?? today, required: true });
    const minutes = field('minutes', 'Menit', { type: 'text', inputmode: 'numeric', maxlength: '4', placeholder: 'opsional', value: current?.minutes ?? timed?.minutes });
    const from = field('from', 'Mulai dari', { type: 'text', inputmode: 'numeric', maxlength: '5' });
    const note = field('note', 'Catatan', { type: 'text', maxlength: '500', value: current?.note });
    const [dateInput, fromInput] = [date, from].map(f => f.querySelector('input'));
    const general = h('p', { class: 'field-msg', role: 'alert' });
    const save = h('button', { class: 'btn btn-wide', type: 'submit' }, current ? 'Simpan perubahan' : 'Simpan sesi');
    const end = () => (unit === 'percent' ? 100 : total);

    const startsAt = () => defaultFrom(others, dateInput.value || today, unit, total);
    function describe() {
      const [a, b] = [numberOrNull(fromInput.value), numberOrNull(to.value)];
      const left = end() === null ? null : end() - b;
      live.textContent = b === null || Number.isNaN(b) || !(b > a) ? 'Geser atau ketik posisi terakhir yang dibaca.'
        : [unit === 'percent' ? `${b - a}% dibaca` : `${b - a} halaman`, left !== null && left >= 0 && (left ? `sisa ${left}${unit === 'percent' ? '%' : ''}` : 'sampai akhir buku')].filter(Boolean).join(', ');
    }
    function setTo(v, typed) {
      if (!typed) to.value = v;
      if (Number.isInteger(v)) slide.value = v;
      describe();
    }
    /** Refill everything that depends on the unit or the start. */
    function refresh(position) {
      heading.textContent = unit === 'percent' ? 'Sampai berapa persen?' : 'Sampai halaman berapa?';
      to.setAttribute('aria-label', unit === 'percent' ? 'Persen terakhir' : 'Halaman terakhir');
      const start = ownFrom ? numberOrNull(fromInput.value) : startsAt();
      if (!ownFrom) fromInput.value = start ?? '';
      line.textContent = start === null ? book.title : `${book.title}, ${start ? `terakhir di ${place(start, unit)}` : 'dari awal'}`;
      slide.hidden = end() === null;
      slide.min = Number.isInteger(start) ? Math.min(start, end() ?? 0) : 0;
      slide.max = end() ?? PAGES_MAX;
      setTo(position ?? start ?? 0);
    }
    const step = n => { const v = numberOrNull(to.value); setTo(Math.max(0, Math.min(end() ?? PAGES_MAX, (Number.isInteger(v) ? v : 0) + n))); };
    to.addEventListener('input', () => setTo(numberOrNull(to.value), true));
    to.addEventListener('focus', () => to.select());
    slide.addEventListener('input', () => setTo(Number(slide.value)));
    fromInput.addEventListener('input', () => { ownFrom = true; describe(); });
    dateInput.addEventListener('change', () => { if (!ownFrom) refresh(); });

    const pick = next => {
      const [a, b] = [numberOrNull(fromInput.value), numberOrNull(to.value)];
      const move = v => (Number.isInteger(v) ? convert(v, unit, next, total) : null);
      const [newFrom, newTo] = [move(a), move(b)];
      unit = next;
      if (ownFrom) fromInput.value = newFrom ?? '';
      refresh(newTo);
    };
    const units = h('fieldset', { class: 'choices units' }, h('legend', null, 'Catat dalam'), [['page', 'Halaman'], ['percent', 'Persen']].map(([v, name]) =>
      h('label', null, h('input', { type: 'radio', name: 'unit', value: v, checked: v === unit, onchange: () => pick(v) }), h('span', null, name))));

    async function submit(ev) {
      ev.preventDefault();
      save.disabled = true;
      general.textContent = '';
      const input = { to: numberOrNull(to.value) ?? NaN, unit, date: dateInput.value, minutes: numberOrNull(minutes.querySelector('input').value), note: note.querySelector('input').value };
      // Without a typed start the library works it out, and reports when it cannot.
      if (ownFrom || fromInput.value.trim()) input.from = numberOrNull(fromInput.value) ?? NaN;
      timed?.saving(true);
      try {
        const done = current ? await lib.updateSession(current.id, input) : timed ? await timer.finish(input) : await lib.addSession(readingId, input);
        const undo = current
          ? () => lib.updateSession(current.id, current)
          : async () => {
            await lib.removeSession(done.session.id);
            // The first session also started the book; undoing it puts that back too.
            if (reading.status === 'want') await lib.updateReading(readingId, { status: 'want' });
            if (timed) await timer.restore(done.timer);      // the measured time is not lost
          };
        close();
        await timed?.saved();
        toast(current ? 'Perubahan tersimpan' : 'Sesi tersimpan', undo);
        if (done.reachedEnd) offerFinish(book, done.reading);
      } catch (err) {
        timed?.saving(false);
        if (err.code !== 'VALIDATION_FAILED') logError(err, { where: 'session' });
        showErrors(form, err, general);
        save.disabled = false;
      }
    }
    async function remove() {
      try { const { undo } = await lib.removeSession(current.id); close(); toast('Sesi dihapus', undo); } catch (err) { general.textContent = err.message; }
    }

    const form = h('form', { class: 'stack form', novalidate: true, onsubmit: submit },
      h('div', null, heading, line),
      timed?.notice && h('p', { class: 'field-msg' }, timed.notice),
      h('div', { class: 'field' },
        h('div', { class: 'count' }, h('button', { type: 'button', 'aria-label': 'Kurangi satu', onclick: () => step(-1) }, '−'), to, h('button', { type: 'button', 'aria-label': 'Tambah satu', onclick: () => step(1) }, '+')),
        slide, live, h('p', { class: 'field-msg', id: 'm-to', role: 'alert' })),
      h('div', { class: 'pair' }, date, minutes),
      h('details', { open: Boolean(current?.note) }, h('summary', null, 'Lainnya'), h('div', { class: 'stack' }, units, from, note)),
      general, save,
      h('div', { class: current && 'pair' }, current && h('button', { class: 'link', type: 'button', onclick: remove }, 'Hapus sesi'), h('button', { class: 'link', type: 'button', onclick: close }, 'Batal')));
    if (current) fromInput.value = current.from;
    refresh(current?.to);
    return form;
  });
}
