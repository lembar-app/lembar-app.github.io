// Pieces shared by several pages: book edge, covers, toast, field messages.
import { h, mount } from '../dom.js';
import * as covers from '../covers.js';

const shown = new Map();      // reading id → the progress last drawn
/**
 * Book edge (the app's signature, docs/design/12): `value` is 0–1; `pages` gives its thickness; `ribbon` marks the last page.
 * With an `id` the edge moves from the progress it last showed to the new one.
 */
export function edge(value, { pages = null, ribbon = null, tall = false, id = null } = {}) {
  const thick = pages ? Math.min(80, Math.round(12 + pages / (ribbon === null ? 28 : 9))) : null;
  const now = `${(value ?? 0) * 100}%`;
  const before = id && shown.get(id);
  if (id) shown.set(id, now);
  const el = h('div', { class: ['edge', tall && 'edge-tall', ribbon !== null && 'edge-rib'], style: { '--p': before ?? now, ...(thick && { '--h': `${thick}px` }) }, 'aria-hidden': 'true' },
    h('i'), ribbon !== null && h('u', null, ribbon));
  if (before && before !== now) requestAnimationFrame(() => requestAnimationFrame(() => el.style.setProperty('--p', now)));
  return el;
}

const COLORS = [['#7a2e4d', '#ffe3ea'], ['#3b3560', '#efe6ff'], ['#2f5d62', '#e2f4f1'], ['#8a4b2a', '#ffeedd'], ['#4f5b2e', '#f1f4d8'], ['#5a4764', '#f6eaf5']];
/** Background and text colour of the stand-in cover, always the same for the same title. */
export function plainColors(book) {
  let n = 0;
  for (const c of book.title) n = (n * 31 + c.codePointAt(0)) >>> 0;
  return COLORS[n % COLORS.length];
}
/** Stand-in cover: title and author on one of the theme's colours. */
function plainCover(book) {
  const [bg, ink] = plainColors(book);
  return h('span', { class: 'cover-plain', style: { background: bg, color: ink } }, h('b', null, book.title || 'Tanpa judul'), h('small', null, book.authors[0] ?? ''));
}

/**
 * Covers for one page. A stored picture is read only when it nears the screen and let go when it leaves (docs/design/06, B4).
 * `dispose()` frees everything.
 */
export function coverSet() {
  const urls = new Map();      // element → object URL
  const books = new Map();     // element → book
  const drop = el => { const u = urls.get(el); if (u) { URL.revokeObjectURL(u); urls.delete(el); } el.querySelector('img')?.remove(); };
  const image = (el, src) => { const img = h('img', { src, alt: '', referrerpolicy: 'no-referrer' }); img.addEventListener('error', () => img.remove()); el.append(img); };
  const seen = new IntersectionObserver(entries => entries.forEach(async ({ target: el, isIntersecting }) => {
    if (!isIntersecting) { drop(el); return; }
    const book = books.get(el);
    const stored = await covers.get(book.id).catch(() => null);
    if (!books.has(el) || el.querySelector('img')) return;
    if (stored) { const u = URL.createObjectURL(stored.blob); urls.set(el, u); image(el, u); }
    else if (book.source === 'googlebooks' && book.coverUrl) image(el, book.coverUrl);      // display only, online only
    // A cover that did not come along with a restored backup. A book added just now is still fetching its own.
    else if (book.coverUrl && Date.now() - book.createdAt > 60_000) {
      const found = await covers.retry(book, { quiet: true });
      if (found && books.has(el) && !el.querySelector('img')) { const u = URL.createObjectURL(found.blob); urls.set(el, u); image(el, u); }
    }
  }), { rootMargin: '300px' });
  return {
    of(book) { const el = h('span', { class: 'cover', 'aria-hidden': 'true' }, plainCover(book)); books.set(el, book); seen.observe(el); return el; },
    clear() { seen.disconnect(); for (const el of books.keys()) drop(el); books.clear(); },
    dispose() { this.clear(); },
  };
}

/** Picture chosen in a form, before it is saved. */
export function picture(book, src) {
  return h('span', { class: 'cover', 'aria-hidden': 'true' }, plainCover(book), src && h('img', { src, alt: '', referrerpolicy: 'no-referrer' }));
}

/**
 * Bottom sheet. Closes with Batal, the Back button, or a tap beside it.
 * @param {(close: () => void) => any} build returns the content
 */
export function sheet(label, build) {
  const el = h('dialog', { class: 'sheet', 'aria-label': label });
  const close = () => el.close();
  el.append(h('div', { class: 'sheet-in' }, build(close)));
  el.addEventListener('click', ev => { if (ev.target === el) close(); });
  el.addEventListener('close', () => { removeEventListener('hashchange', close); el.remove(); });
  addEventListener('hashchange', close);
  document.body.append(el);
  el.showModal();
  return el;
}

const bar = h('div', { class: 'toast', role: 'status', hidden: true });
let hide = 0;
/** Short message above the menu. `undo` adds an Urungkan button for 5 seconds. */
export function toast(text, undo) {
  if (!bar.isConnected) document.body.append(bar);
  clearTimeout(hide);
  const close = () => { bar.hidden = true; };
  mount(bar, h('span', null, text), undo && h('button', { type: 'button', onclick: async () => {
    close();
    try { await undo(); toast('Dikembalikan'); } catch (err) { toast(err.message); }
  } }, 'Urungkan'));
  bar.hidden = false;
  hide = setTimeout(close, undo ? 5000 : 3000);
}

/** Says that unsaved input came back, and lets the reader drop it. */
export function restored(discard) {
  return h('p', { class: 'restored', role: 'status' }, 'Isian yang belum disimpan dikembalikan.', h('button', { class: 'link', type: 'button', onclick: discard }, 'Buang'));
}

/** One labelled input with room for its own message. */
export function field(name, label, attrs = {}, { hint, tag = 'input' } = {}) {
  const input = h(tag, { id: `f-${name}`, name, 'aria-describedby': `m-${name}`, autocomplete: 'off', ...attrs });
  return h('div', { class: 'field' }, h('label', { for: `f-${name}` }, label), input, hint && h('p', { class: 'mute' }, hint), h('p', { class: 'field-msg', id: `m-${name}`, role: 'alert' }));
}

/** Show an error in a form: next to its fields when they are named, else in `general`. */
export function showErrors(form, err, general) {
  const fields = err.details?.fields ?? {};
  let first = null;
  const rest = [];
  form.querySelectorAll('.field').forEach(f => { f.querySelector('.field-msg').textContent = ''; f.querySelector('[name]').removeAttribute('aria-invalid'); });
  for (const [name, why] of Object.entries(fields)) {
    const input = form.elements.namedItem(name);
    const msg = form.querySelector(`#m-${CSS.escape(name)}`);
    if (!msg) { rest.push(why); continue; }
    msg.textContent = `${why[0].toUpperCase()}${why.slice(1)}.`;
    input.setAttribute('aria-invalid', 'true');
    const box = input.closest('details');
    if (box) box.open = true;
    first ||= input;
  }
  general.textContent = Object.keys(fields).length ? rest.join('. ') : err.message;
  first?.focus();
}
