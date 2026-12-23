// #/putaran/<id>/ulasan: write a long review; it saves itself. #/putaran/<id>/ulasan/slide: its slides, to share or save (F16).
import { h, mount, icon } from '../dom.js';
import { href } from '../router.js';
import * as lib from '../library.js';
import * as covers from '../covers.js';
import * as quotes from '../quotes.js';
import * as longReviews from '../longreviews.js';
import { bodyMeasure, drawAll, plan, WIDE } from '../slides.js';
import { canShare, share, saveAll } from '../share.js';
import { clipText } from '../logic/card.js';
import { formatRating, parseRating, RATING_MIN, RATING_MAX } from '../logic/rules.js';
import { HOOK_MAX, PULL_MAX, TITLE_MAX, SECTIONS_MAX, SECTION_MAX, OWN_MAX, OWN_BODY_MAX, MODES, blankReview, blankSection, blankSlide, fill, planSlides, problem, toOwnSlides, validateLongReview } from '../logic/longreview.js';
import { logError } from '../errorlog.js';
import { colorChoice, coverNote } from './card.js';
import { field, sheet, toast } from './parts.js';

const SAVE_AFTER = 800;
const SHARE_MAX = 10;      // kMaxSharedFileCount in Chromium's source; more are refused
const failed = err => [h('p', null, err.message), h('a', { class: 'btn', href: href('shelf') }, 'Buka rak')];
const notStarted = book => [h('h2', null, book.title), h('p', null, 'Ulasan bisa ditulis setelah buku ini mulai dibaca.'), h('a', { class: 'btn', href: href('book', { bookId: book.id }) }, 'Buka buku')];

export function longReviewView({ readingId }) {
  const body = h('div', { class: 'pad stack stack-l' });
  let gone = false;
  let flush = () => {};

  Promise.all([lib.getReading(readingId), longReviews.get(readingId), bodyMeasure()]).then(async ([{ reading, book }, stored, measure]) => {
    if (gone) return;
    if (reading.status === 'want' && !stored) { mount(body, notStarted(book)); return; }
    const saved = await quotes.list({ bookId: book.id, limit: Infinity });
    if (gone) return;
    const state = stored ? structuredClone(stored) : blankReview();
    const status = h('p', { role: 'status' });
    const count = h('p', { class: 'mute' });
    const list = h('div', { class: 'parts' });
    const add = h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => {
      const items = own() ? state.slides : state.sections;
      items.push(own() ? blankSlide() : blankSection());
      redraw(); changed();
      list.lastElementChild.querySelector('input').focus();
    } });
    const own = () => state.mode === 'slides';
    let timer = 0;
    let dirty = false;
    let writing = Promise.resolve();

    flush = () => {
      clearTimeout(timer);
      if (!dirty) return;
      dirty = false;
      const copy = structuredClone(state);
      writing = writing.then(() => longReviews.save(readingId, copy)).then(
        () => { status.textContent = dirty ? '' : 'Tersimpan'; status.className = ''; },
        err => { logError(err, { where: 'longreview' }); dirty = true; status.textContent = `Belum tersimpan. ${err.message}`; status.className = 'field-msg'; if (gone) toast(status.textContent); });
    };
    const changed = () => { dirty = true; status.textContent = ''; clearTimeout(timer); timer = setTimeout(flush, SAVE_AFTER); tell(); };
    function tell() {
      const slides = planSlides(validateLongReview(state), WIDE, measure);
      const why = problem(slides);
      count.textContent = why || `Menjadi ${slides.length} slide.`;
      count.className = why ? 'over' : 'mute';
    }

    function actions(items, i, what) {
      const act = how => { how(); redraw(); changed(); };
      sheet(`Atur ${what}`, close => {
        const button = (text, on, how) => on && h('button', { class: 'btn btn-line btn-wide', type: 'button', onclick: () => { close(); how(); } }, text);
        const move = to => () => act(() => items.splice(to, 0, ...items.splice(i, 1)));
        return h('div', { class: 'stack' }, h('h2', { tabindex: '-1', autofocus: true }, items[i].title.trim() || `${what} ${i + 1}`),
          button('Naikkan', i > 0, move(i - 1)), button('Turunkan', i < items.length - 1, move(i + 1)),
          button(`Hapus ${what.toLowerCase()}`, true, () => {
            const [old] = items.splice(i, 1);
            redraw(); changed();
            toast(`${what} dihapus`, async () => {
              if (gone) throw new Error('Halaman ulasan sudah ditutup, jadi tidak bisa dikembalikan.');
              act(() => items.splice(i, 0, old));
            });
          }),
          h('button', { class: 'link', type: 'button', onclick: close }, 'Batal'));
      });
    }

    function part(s, i, items) {
      const what = own() ? 'Slide' : 'Bagian';
      const lines = own() && h('p', { class: 'mute' });
      const measureUp = () => {
        if (!lines) return;
        const f = fill(s, WIDE, measure);
        lines.textContent = f.over ? `${f.used} dari ${f.room} baris, kelebihan ${f.over}` : `${f.used} dari ${f.room} baris`;
        lines.className = f.over ? 'over' : 'mute';
      };
      const title = h('input', { value: s.title, maxlength: TITLE_MAX, autocomplete: 'off', placeholder: own() ? 'Judul (boleh kosong)' : 'Judul bagian', 'aria-label': `Judul ${what.toLowerCase()} ${i + 1}`, oninput: () => { s.title = title.value; measureUp(); changed(); } });
      const text = h('textarea', { class: 'long', maxlength: own() ? OWN_BODY_MAX : SECTION_MAX, 'aria-label': `Isi ${what.toLowerCase()} ${i + 1}`, placeholder: 'Tulis di sini. Baris kosong memisahkan paragraf.', oninput: () => { s.body = text.value; measureUp(); changed(); } });
      text.value = s.body;
      const spoiler = h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.spoiler, onchange: ev => { s.spoiler = ev.target.checked; changed(); } }), h('span', null, 'Spoiler'));
      const wrong = h('p', { class: 'field-msg', role: 'alert' });
      const score = !own() && h('input', { type: 'text', inputmode: 'decimal', maxlength: '4', autocomplete: 'off', placeholder: '–', value: s.rating === null ? '' : formatRating(s.rating), oninput: () => {
        const v = parseRating(score.value);
        const fine = v === null || (v >= RATING_MIN && v <= RATING_MAX);
        s.rating = fine ? v : null;
        if (fine) wrong.textContent = '';
        changed();
      }, onblur: () => {
        const v = parseRating(score.value);
        if (s.rating !== null) score.value = formatRating(s.rating);
        else if (v !== null) wrong.textContent = 'Nilai diisi 1,0 sampai 10,0.';
      } });
      measureUp();
      return h('section', { class: 'part', 'aria-label': `${what} ${i + 1}` },
        h('div', { class: 'part-head' }, title, h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Atur ${what.toLowerCase()} ${i + 1}`, onclick: () => actions(items, i, what) }, icon('more'))),
        text, h('div', { class: 'part-foot' }, spoiler, score ? h('label', { class: 'aspect' }, 'Nilai', score) : lines), wrong);
    }
    function redraw() {
      const items = own() ? state.slides : state.sections;
      mount(list, items.map(part));
      mount(add, icon('plus'), own() ? 'Tambah slide' : 'Tambah bagian');
      add.hidden = items.length >= (own() ? OWN_MAX : SECTIONS_MAX);
      about.textContent = own() ? 'Satu kotak menjadi satu slide.' : 'Lembar membagi tulisanmu menjadi slide. Bagian yang ditandai spoiler ditaruh di akhir.';
      tell();
    }
    const about = h('p', { class: 'mute' });
    const modes = h('fieldset', { class: 'choices' }, h('legend', null, 'Cara menulis'), Object.entries(MODES).map(([value, name]) => h('label', null, h('input', { type: 'radio', name: 'mode', value, checked: value === state.mode, onchange: () => {
      state.mode = value;
      if (own() && !state.slides.length) {
        const made = toOwnSlides(validateLongReview(state).sections, WIDE, measure);
        state.slides = made.length ? made.slice(0, OWN_MAX) : [blankSlide()];
        if (made.length) toast(made.length > OWN_MAX ? `Hanya ${OWN_MAX} slide pertama yang disalin. Tulisan per bagian tetap tersimpan.` : 'Tulisan disalin menjadi slide. Tulisan per bagian tetap tersimpan.');
      }
      redraw(); changed();
    } }), h('span', null, name))));

    const hook = field('hook', 'Kalimat pembuka', { maxlength: HOOK_MAX, placeholder: 'Satu kalimat yang membuat orang menggeser', oninput: ev => { state.hook = ev.target.value; changed(); } }, { tag: 'textarea' });
    hook.querySelector('textarea').value = state.hook;
    const pull = field('pull', 'Kutipan', { maxlength: PULL_MAX, placeholder: 'Boleh kosong. Tampil besar di satu slide.', oninput: ev => { state.pullQuote = ev.target.value; changed(); } }, { tag: 'textarea' });
    const pullText = pull.querySelector('textarea');
    pullText.value = state.pullQuote;
    const pick = () => sheet('Pilih kutipan', close => h('div', { class: 'stack' }, h('h2', { tabindex: '-1', autofocus: true }, 'Pilih kutipan'),
      h('div', { class: 'rows' }, saved.items.map(({ quote }) => h('button', { type: 'button', onclick: () => {
        state.pullQuote = pullText.value = quote.text.length > PULL_MAX ? clipText(quote.text, PULL_MAX) : quote.text;
        close(); changed();
      } }, clipText(quote.text, 120)))),
      h('button', { class: 'link', type: 'button', onclick: close }, 'Batal')));

    redraw();
    mount(body, h('div', { class: 'stack' }, h('h2', null, book.title), modes, about), hook, list, add,
      h('div', null, pull, saved.total > 0 && h('button', { class: 'link', type: 'button', onclick: pick }, 'Pilih dari kutipan tersimpan')),
      h('div', { class: 'stack' }, count, status, h('a', { class: 'btn btn-wide', href: href('slides', { readingId }) }, 'Lihat slide')));
  }).catch(err => { if (!gone) mount(body, failed(err)); });

  const hidden = () => { if (document.visibilityState === 'hidden') flush(); };      // Android may close the page right after this
  document.addEventListener('visibilitychange', hidden);
  return { title: 'Ulasan panjang', back: true, body, dispose() { gone = true; document.removeEventListener('visibilitychange', hidden); flush(); } };
}

export function slidesView({ readingId }) {
  const body = h('div', { class: 'pad stack' });
  const row = h('div', { class: 'strip-row', tabindex: '0', role: 'group', 'aria-label': 'Slide, geser ke samping' });
  const status = h('p', { role: 'status' });
  const notes = h('div', { class: 'stack mute' });
  let files = [];
  let urls = [];
  let run = 0;
  let gone = false;
  const drop = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; };
  const store = () => { saveAll(files); toast(`${files.length} gambar disimpan ke Download`); };
  const shareBtn = h('button', { class: 'btn btn-wide', type: 'button', disabled: true, onclick: async () => {
    // Nothing may be waited for before share(): Android only opens its menu straight from a tap.
    try { await share(files); } catch (err) { logError(err, { where: 'slides' }); store(); }
  } }, 'Bagikan');
  const saveBtn = h('button', { class: 'btn btn-line btn-wide', type: 'button', disabled: true, onclick: store }, 'Simpan semua gambar');
  const colors = colorChoice(() => show());
  const edit = h('a', { class: 'link', href: href('longReview', { readingId }) }, 'Ubah ulasan');

  async function draw() {
    const mine = ++run;
    const old = () => gone || mine !== run;
    const [{ book, reading }, review] = await Promise.all([lib.getReading(readingId), longReviews.get(readingId)]);
    if (old()) return;
    if (!review) {
      mount(body, reading.status === 'want' ? notStarted(book) : [h('h2', null, 'Belum ada ulasan panjang'), h('p', null, 'Tulis dulu ulasannya, lalu slide-nya dibuat di sini.'), h('a', { class: 'btn', href: href('longReview', { readingId }) }, 'Tulis ulasan')]);
      return;
    }
    const slides = await plan(review);
    if (old()) return;
    shareBtn.disabled = saveBtn.disabled = true;
    drop();
    const why = problem(slides);
    const images = slides.map(s => h('img', { width: 1080, height: 1920, alt: `Slide ${s.index} dari ${s.total}` }));
    const place = row.scrollLeft;
    mount(row, images.map((img, i) => h('figure', null, img, h('figcaption', null, `${i + 1} dari ${slides.length}`))));
    status.className = why ? 'over' : 'mute';
    status.textContent = why || 'Membuat slide…';
    mount(notes);
    if (!body.contains(row)) mount(body, h('h2', null, book.title), row, colors, status, notes, h('div', { class: 'stack' }, shareBtn, saveBtn, edit));
    row.scrollLeft = place;
    const made = await drawAll(slides, { book, reading, review }, { stop: old, each: (file, i) => { const u = URL.createObjectURL(file); urls.push(u); images[i].src = u; } });
    if (!made || old()) return;
    files = made.files;
    const many = files.length > SHARE_MAX;
    shareBtn.hidden = many || !canShare(files);
    saveBtn.classList.toggle('btn-line', !shareBtn.hidden);
    shareBtn.disabled = saveBtn.disabled = Boolean(why);
    if (!why) status.textContent = `${files.length} slide siap.`;
    mount(notes, !why && many && h('p', null, `HP hanya bisa membagikan ${SHARE_MAX} gambar sekaligus. Simpan semuanya, lalu pilih dari galeri di TikTok.`),
      !why && files.length > 1 && h('p', null, 'Kalau browser bertanya soal mengunduh beberapa file, pilih izinkan.'), !made.picture && coverNote(book));
    if (!made.picture) covers.retry(book);      // when it is found, onChange draws the slides again
  }
  const show = () => draw().catch(err => { if (!gone) mount(body, failed(err)); });
  show();
  const off = lib.onChange(show);
  return { title: 'Slide ulasan', back: true, body, dispose() { gone = true; off(); drop(); } };
}
