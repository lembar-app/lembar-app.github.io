// Rules for quotes (F17; docs/design/04, `quotes`). Pure functions.
import { invalid, fold, PAGES_MAX, UNITS } from './rules.js';

export const QUOTE_MAX = 2000;
export const QUOTE_NOTE_MAX = 1000;

/**
 * Keep only the stored fields of a quote.
 * @param {{ text: string, location?: { unit: 'page'|'percent', value: number }|null, note?: string }} input
 * @param {number|null} [totalPages] of the book, when known
 */
export function validateQuote(input, totalPages = null) {
  const src = input || {};
  const bad = {};
  const text = String(src.text ?? '').replace(/\r\n?/g, '\n').trim();
  const note = String(src.note ?? '').replace(/\r\n?/g, '\n').trim();
  if (!text) bad.text = 'kutipan wajib diisi';
  else if (text.length > QUOTE_MAX) bad.text = `maksimal ${QUOTE_MAX} karakter`;
  if (note.length > QUOTE_NOTE_MAX) bad.note = `maksimal ${QUOTE_NOTE_MAX} karakter`;
  let location = null;
  if (src.location != null) {
    const { unit, value } = src.location;
    location = { unit, value };
    const max = unit === 'percent' ? 100 : totalPages ?? PAGES_MAX;
    if (!UNITS.includes(unit)) bad.location = 'harus halaman atau persen';
    else if (!Number.isInteger(value) || value < (unit === 'percent' ? 0 : 1)) bad.location = 'harus angka, atau kosong';
    else if (value > max) bad.location = unit === 'percent' ? 'maksimal 100%' : totalPages ? `buku ini ${totalPages} halaman` : `maksimal ${PAGES_MAX}`;
  }
  if (Object.keys(bad).length) throw invalid(bad);
  return { text, location, note };
}

/** Quotes whose text, note, title or author holds every word, newest first. @param {{ quote: object, book: object }[]} views */
export function filterQuotes(views, q = '') {
  const words = fold(q).split(/\s+/).filter(Boolean);
  return views.filter(({ quote, book }) => {
    const text = words.length ? fold([quote.text, quote.note, book.title, ...book.authors].join(' ')) : '';
    return words.every(w => text.includes(w));
  }).sort((a, b) => b.quote.createdAt - a.quote.createdAt);
}

export const locationText = l => (!l ? '' : l.unit === 'percent' ? `${l.value}%` : `hlm. ${l.value}`);
