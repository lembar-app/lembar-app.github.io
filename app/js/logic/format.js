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

/** What a session covered. `from` means "done up to here", so 120 to 150 is shown as pages 121–150. */
export function sessionRange({ unit, from, to }) {
  if (unit === 'percent') return from === to ? `${to}%, dibaca ulang` : `${from}%–${to}%`;
  if (from === to) return `hlm. ${to}, dibaca ulang`;
  return from + 1 === to ? `hlm. ${to}` : `hlm. ${from + 1}–${to}`;
}

/** Clock time as written in Indonesian: "14.05" */
export function timeText(ms) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 135 → "2 jam 15 menit" */
export function durationText(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h.toLocaleString('id-ID')} jam`, (m || !h) && `${m} menit`].filter(Boolean).join(' ');
}

export const splitList = text => String(text ?? '').split(/[,;\n]/).map(s => s.trim()).filter(Boolean);

/** Typed whole number → number, empty → null, anything else → NaN so that validation refuses it. */
export function numberOrNull(text) {
  const s = String(text ?? '').trim();
  return s === '' ? null : /^\d{1,9}$/.test(s) ? Number(s) : NaN;
}
