// Text for people: dates, statuses, lists typed with commas. Pure functions.
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export const STATUS_NAME = Object.freeze({ want: 'Ingin dibaca', reading: 'Sedang dibaca', finished: 'Selesai', dropped: 'Berhenti' });

/** "2026-12-05" → "5 Des 2026" */
export function dateText(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`;
}
/** "2026-12-05" → "Desember 2026" */
export const monthText = iso => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

/** Dates of a reading in one line. */
export function readingDates({ status, startedOn, finishedOn }) {
  if (status === 'want') return 'Belum dimulai';
  const from = startedOn && dateText(startedOn);
  if (status === 'reading') return from ? `Sejak ${from}` : 'Tanggal mulai tidak diisi';
  const to = finishedOn && dateText(finishedOn);
  if (from && to) return from === to ? to : `${from} – ${to}`;
  return to || (from ? `Mulai ${from}` : 'Tanpa tanggal');
}

export const splitList = text => String(text ?? '').split(/[,;\n]/).map(s => s.trim()).filter(Boolean);

/** Typed whole number → number, empty → null, anything else → NaN so that validation refuses it. */
export function numberOrNull(text) {
  const s = String(text ?? '').trim();
  return s === '' ? null : /^\d{1,9}$/.test(s) ? Number(s) : NaN;
}
