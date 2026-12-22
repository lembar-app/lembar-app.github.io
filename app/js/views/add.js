// #/tambah: scan or type an ISBN, or search by title. Saving arrives in Langkah 04.
import { h, icon } from '../dom.js';
import { href } from '../router.js';
import { normalize, problem } from '../logic/isbn.js';
import { finder } from './find.js';

/** ISBN field with its own message; onIsbn gets a valid ISBN-13. */
export function isbnForm(onIsbn) {
  const msg = h('p', { class: 'field-msg', id: 'isbn-msg', role: 'status' });
  const input = h('input', { id: 'isbn', name: 'isbn', type: 'text', inputmode: 'text', autocomplete: 'off', autocapitalize: 'characters', maxlength: '30', placeholder: '978…', 'aria-describedby': 'isbn-msg' });
  const form = h('form', { class: 'stack', novalidate: true, onsubmit: ev => {
    ev.preventDefault();
    const why = problem(input.value);
    msg.textContent = why || '';
    input.setAttribute('aria-invalid', String(Boolean(why)));
    if (why) input.focus();
    else onIsbn(normalize(input.value), msg);
  } },
  h('label', { for: 'isbn' }, 'Ketik ISBN'), input, msg,
  h('button', { class: 'btn btn-line btn-wide', type: 'submit' }, 'Cari ISBN'));
  return form;
}

function titleForm(onSearch) {
  const input = h('input', { id: 'judul', type: 'search', autocomplete: 'off', maxlength: '200', enterkeyhint: 'search' });
  return h('form', { class: 'stack', onsubmit: ev => { ev.preventDefault(); if (input.value.trim()) onSearch(input.value); else input.focus(); } },
    h('label', { for: 'judul' }, 'Cari judul atau penulis'), input,
    h('button', { class: 'btn btn-line btn-wide', type: 'submit' }, 'Cari judul'));
}

export function addView() {
  const byIsbn = finder();
  const byTitle = finder();
  return {
    title: 'Tambah buku',
    body: h('div', { class: 'pad stack stack-l' },
      h('a', { class: 'btn btn-hero btn-wide', href: href('scan') }, icon('scan'), 'Scan barcode ISBN'),
      h('div', { class: 'stack' }, isbnForm(isbn => byIsbn.isbn(isbn)), byIsbn.el),
      h('div', { class: 'stack' }, titleForm(q => byTitle.title(q)), byTitle.el)),
    dispose() { byIsbn.dispose(); byTitle.dispose(); },
  };
}
