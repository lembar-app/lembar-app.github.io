// #/tambah: scan or type an ISBN. Searching and saving arrive in Langkah 03 and 04.
import { h, icon } from '../dom.js';
import { href } from '../router.js';
import { normalize, problem } from '../logic/isbn.js';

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
  h('button', { class: 'btn btn-line btn-wide', type: 'submit' }, 'Periksa ISBN'));
  return form;
}

export function addView() {
  return {
    title: 'Tambah buku',
    body: h('div', { class: 'pad stack stack-l' },
      h('a', { class: 'btn btn-hero btn-wide', href: href('scan') }, icon('scan'), 'Scan barcode ISBN'),
      isbnForm((isbn, msg) => { msg.textContent = `ISBN ${isbn} valid. Mencari bukunya dibuat di Langkah 03.`; })),
  };
}
