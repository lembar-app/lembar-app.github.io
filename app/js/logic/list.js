// Lists of books (F22; docs/design/04, `lists`): ranked with a podium, or plain. Pure functions. Idea from Cinescope's lists.
import { invalid } from './rules.js';

export const LIST_TITLE_MAX = 60;
export const LIST_MAX = 1000;      // against broken files, not a limit anyone should meet
export const LIST_KINDS = Object.freeze({ ranked: 'Berperingkat', plain: 'Tanpa peringkat' });

/** Keep only the fields a reader fills in. */
export function validateList({ title, kind } = {}) {
  const bad = {};
  const name = String(title ?? '').replace(/\s+/g, ' ').trim();
  if (!name) bad.title = 'nama list wajib diisi';
  else if (name.length > LIST_TITLE_MAX) bad.title = `maksimal ${LIST_TITLE_MAX} karakter`;
  if (!Object.hasOwn(LIST_KINDS, kind)) bad.kind = 'jenis list tidak dikenal';
  if (Object.keys(bad).length) throw invalid(bad);
  return { title: name, kind };
}

/** Put a book at a position; one that is already in the list moves there. Without a position it goes last. */
export function place(items, bookId, index = Infinity) {
  const rest = items.filter(id => id !== bookId);
  return rest.toSpliced(Math.max(0, Math.min(rest.length, index)), 0, bookId);
}

/** Covers of a plain list in rows: as large as lets all of them in, at most six in a row. */
export function gridPlan(count, width, height, { gap = 24, shape = 1.5, most = 420, label = 46 } = {}) {
  let plan;
  for (let columns = Math.min(count, count === 4 ? 2 : 3); columns <= 6; columns++) {
    const rows = Math.ceil(count / columns);
    // Few books: the height may be what limits them.
    const byHeight = columns <= 2 ? Math.floor(((height + gap) / rows - gap - label - 1) / shape) : Infinity;
    const w = Math.min(most, byHeight, Math.floor((width - gap * (columns - 1)) / columns));
    const h = Math.round(w * shape);
    const row = h + (columns <= 3 ? label : 0) + gap;
    const fit = Math.max(1, Math.floor((height + gap) / row));
    plan = { columns, w, h, row, gap, label: columns <= 3, rows: Math.min(rows, fit), shown: rows <= fit ? count : columns * fit - 1 };
    if (rows <= fit) break;
  }
  return plan;      // when not all fit, the last place is for "+N"
}
