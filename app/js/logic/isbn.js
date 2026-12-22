// ISBN rules (F1, F2, S6). Pure functions, no DOM.

const digitsOf = text => String(text ?? '').replace(/^\s*ISBN(?:-1[03])?:?/i, '').replace(/[\s\u2010-\u2015-]/g, '').toUpperCase();

function check13(first12) {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(first12[i]) * (i % 2 ? 3 : 1);
  return String((10 - (sum % 10)) % 10);
}

function valid10(s) {
  if (!/^\d{9}[\dX]$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) sum += (s[i] === 'X' ? 10 : Number(s[i])) * (10 - i);
  return sum % 11 === 0;
}

const valid13 = s => /^97[89]\d{10}$/.test(s) && check13(s) === s[12];

/** Typed text (dashes, spaces, "ISBN" prefix, ISBN-10 allowed) → ISBN-13, or null when invalid. */
export function normalize(text) {
  const s = digitsOf(text);
  if (valid13(s)) return s;
  if (valid10(s)) { const body = `978${s.slice(0, 9)}`; return body + check13(body); }
  return null;
}

export const isValid = text => normalize(text) !== null;

/** Barcode content → ISBN-13. Stricter than normalize(): only a plain EAN-13 that starts with 978/979. */
export function fromBarcode(raw) {
  return typeof raw === 'string' && valid13(raw) ? raw : null;
}

/** Why typed text is not an ISBN, as a sentence for the user. Null when it is valid. */
export function problem(text) {
  const s = digitsOf(text);
  if (!s) return 'Ketik ISBN dulu.';
  if (normalize(s)) return null;
  if (!/^[\dX]+$/.test(s)) return 'ISBN hanya berisi angka (ISBN-10 bisa berakhir dengan X).';
  if (s.length !== 10 && s.length !== 13) return `ISBN terdiri dari 10 atau 13 angka. Ini ${s.length}.`;
  if (s.length === 13 && !/^97[89]/.test(s)) return 'ISBN-13 selalu diawali 978 atau 979.';
  return 'Ada angka yang salah ketik. Cek lagi di sampul belakang.';
}
