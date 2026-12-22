// #/tambah: scan, type an ISBN or title, or fill the book in.
import { h, icon } from '../dom.js';
import { go, href } from '../router.js';
import { normalize, problem } from '../logic/isbn.js';
import { emptyDraft } from '../logic/sources.js';
import { setDraft } from '../drafts.js';
import { finder } from './find.js';
import { field } from './parts.js';

/** Search field. With `onTitle` it takes a title too; without it, only an ISBN. */
export function searchForm({ label, button, onIsbn, onTitle }) {
  const box = field('q', label, { type: 'text', maxlength: '200', enterkeyhint: 'search', placeholder: onTitle ? '978… atau judul buku' : '978…' });
  const input = box.querySelector('input');
  const msg = box.querySelector('.field-msg');
  return h('form', { class: 'stack', novalidate: true, onsubmit: ev => {
    ev.preventDefault();
    const text = input.value.trim();
    const isbn = normalize(text);
    // Mostly digits means an ISBN was meant, so say what is wrong with it instead of searching it as a title.
    const meant = !onTitle || !text || /^(isbn)?[\s:-]*[\dx\s-]{9,}$/i.test(text);
    const why = isbn || !meant ? null : text ? problem(text) : onTitle ? 'Ketik ISBN atau judul dulu.' : problem(text);
    msg.textContent = why ?? '';
    input.setAttribute('aria-invalid', String(Boolean(why)));
    if (why) { input.focus(); return; }
    input.blur();
    isbn ? onIsbn(isbn) : onTitle(text);
  } }, box, h('button', { class: 'btn btn-line btn-wide', type: 'submit' }, button));
}

export function addView() {
  const found = finder();
  return {
    title: 'Tambah buku',
    body: h('div', { class: 'pad stack stack-l' },
      h('a', { class: 'btn btn-hero btn-wide', href: href('scan') }, icon('scan'), 'Scan barcode ISBN'),
      h('div', { class: 'stack' }, searchForm({ label: 'ISBN atau judul', button: 'Cari buku', onIsbn: found.isbn, onTitle: q => found.title(q, found.pick) }), found.el),
      h('div', null, h('h2', null, 'Buku tanpa ISBN?'), h('button', { class: 'link', type: 'button', onclick: () => { setDraft(emptyDraft(), 'manual'); go('manual'); } }, 'Isi sendiri'))),
    dispose: found.dispose,
  };
}
