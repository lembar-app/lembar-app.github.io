// Story card of a list (F22). Ranked: the first three stand on closed books, the rest follow as rows. Plain: covers side by side.
import * as covers from './covers.js';
import { PAD, INNER, DISP, TEXT, fonts, start, measure, put, spread, drawCover, cardName, cardColor } from './cards.js';
import { CARD_H, SAFE, cardColors, wrapText, fitText } from './logic/card.js';
import { formatRating } from './logic/rules.js';
import { gridPlan } from './logic/list.js';
import { plainColors } from './views/parts.js';

const GAP = 28;
const FOOT = 70;
const ROWS_MIN = 58;

/** @param {{ list: { title: string, kind: string }, entries: { book: object, rating: number|null }[] }} data in the order of the list */
export async function drawList({ list, entries }) {
  const ranked = list.kind === 'ranked';
  const reader = cardName.get();
  const height = CARD_H - SAFE * 2;
  const first = entries.slice(0, ranked ? 3 : 36);
  const [pictures, color] = await Promise.all([
    Promise.all(first.map(async ({ book }) => { const c = await covers.get(book.id).catch(() => null); return c && createImageBitmap(c.blob, { resizeHeight: 660, resizeQuality: 'high' }).catch(() => null); })),
    covers.get(entries[0].book.id).then(c => (c ? covers.colorOf(c) : null)).catch(() => null),
    fonts([list.title, reader, ...entries.slice(0, 40).map(e => e.book.title)].join(' ')),
  ]);
  const colors = cardColors(cardColor.get(), color ?? plainColors(entries[0].book)[0]);
  const ctx = start(colors);

  let size = 96;
  let name = wrapText(list.title, INNER, measure(ctx, `700 ${size}px ${DISP}`), 2);
  if (name.cut) { size = 72; name = wrapText(list.title, INNER, measure(ctx, `700 ${size}px ${DISP}`), 3); }
  let y = put(ctx, name.lines, PAD - 3, SAFE, `700 ${size}px ${DISP}`, size, size * 1.05);
  y = put(ctx, [`${entries.length.toLocaleString('id-ID')} buku`], PAD, y + 8, `400 42px ${TEXT}`, 42, 42) + 40;
  const room = SAFE + height - FOOT - y;
  const drawn = ranked ? podium(ctx, colors, entries, pictures, y, room) : grid(ctx, colors, entries, pictures, y, room);

  ctx.fillStyle = colors.ink;
  spread(ctx, CARD_H - SAFE - 12, reader ? [[reader, true], ['Lembar', true]] : [['List buku'], ['Lembar', true]]);
  for (const p of pictures) p?.close();
  return { canvas: ctx.canvas, picture: true, cut: false, missing: pictures.slice(0, drawn).filter(p => !p).length };
}

/** A pile of pages seen from the side, with the place on a bookmark. */
function step(ctx, colors, place, x, y, w, h) {
  ctx.fillStyle = place ? colors.paper : colors.edge;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = place ? colors.sheet : colors.bg;
  for (let line = y + 9; line < y + h; line += 12) ctx.fillRect(x, line, w, 3);
  const [bw, bh] = [84, Math.min(104, h - 14)];
  const left = x + (w - bw) / 2;
  ctx.fillStyle = colors.ink;
  ctx.beginPath();
  ctx.moveTo(left, y - 6); ctx.lineTo(left + bw, y - 6); ctx.lineTo(left + bw, y + bh); ctx.lineTo(left + bw / 2, y + bh - 20); ctx.lineTo(left, y + bh);
  ctx.fill();
  ctx.fillStyle = colors.bg;
  ctx.font = `700 58px ${DISP}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(place + 1), x + w / 2, y + 54);
  ctx.textAlign = 'left';
}

function podium(ctx, colors, entries, pictures, top, room) {
  const best = entries.slice(0, 3);
  const rest = entries.slice(3);
  const big = !rest.length;
  const colW = Math.floor((INNER - 2 * GAP) / 3);
  const steps = big ? [250, 180, 130] : [150, 118, 96];
  const [nameSize, scoreSize] = big ? [34, 52] : [28, 38];
  const nameFont = `700 ${nameSize}px ${TEXT}`;
  const scoreFont = `700 ${scoreSize}px ${DISP}`;
  let columns;
  let tall;
  let rows = 0;
  // Smaller covers when that lets more of the other places in.
  for (const scale of [1, 0.9, 0.8, 0.7]) {
    columns = best.map(({ book, rating }, i) => {
      const w = Math.round((big ? [colW, 250, 250] : [230, 186, 186])[i] * scale);
      const lines = wrapText(book.title, colW, measure(ctx, nameFont), 2).lines;
      const words = lines.length * nameSize * 1.2 + (rating === null ? 0 : scoreSize + 12);
      return { book, rating, lines, w, h: Math.round(w * 1.5), total: Math.round(w * 1.5) + 22 + words + 20 + steps[i] };
    });
    tall = Math.max(...columns.map(c => c.total));
    rows = Math.min(rest.length, Math.max(0, Math.floor((room - tall - GAP) / ROWS_MIN)));
    if (rows === rest.length) break;
  }
  const row = rows ? Math.min(84, Math.floor((room - tall - GAP) / rows)) : 0;
  const floor = Math.round(top + (room - tall - (rows ? GAP + rows * row : 0)) / 2 + tall);

  const order = best.length === 3 ? [1, 0, 2] : best.map((_, i) => i).reverse();
  const left = PAD + (INNER - order.length * colW - (order.length - 1) * GAP) / 2;
  order.forEach((place, i) => {
    const { book, rating, lines, w, h } = columns[place];
    const x = left + i * (colW + GAP);
    let y = floor - steps[place] - 20;
    step(ctx, colors, place, x, floor - steps[place], colW, steps[place]);
    ctx.fillStyle = colors.ink;
    ctx.textAlign = 'center';
    if (rating !== null) { ctx.font = scoreFont; ctx.fillText(formatRating(rating), x + colW / 2, y - scoreSize * 0.12); y -= scoreSize + 12; }
    ctx.font = nameFont;
    for (const line of [...lines].reverse()) { ctx.fillText(line, x + colW / 2, y - nameSize * 0.3); y -= nameSize * 1.2; }
    ctx.textAlign = 'left';
    drawCover(ctx, book, pictures[place], x + (colW - w) / 2, y - 22 - h, w, h);
  });

  const all = rows === rest.length;
  const listed = all ? rest : rest.slice(0, Math.max(0, rows - 1));
  const text = Math.min(42, Math.round(row * 0.62));
  const bold = `700 ${text}px ${DISP}`;
  const plain = `600 ${text}px ${TEXT}`;
  const base = i => floor + GAP + i * row + row / 2 + text * 0.35;
  listed.forEach(({ book, rating }, i) => {
    ctx.fillStyle = colors.ink;
    ctx.font = bold;
    ctx.fillText(String(i + 4), PAD, base(i));
    const score = rating === null ? '' : formatRating(rating);
    const wide = score ? measure(ctx, bold)(score) : 0;
    if (score) ctx.fillText(score, PAD + INNER - wide, base(i));
    ctx.fillText(fitText(book.title, INNER - 84 - (wide && wide + 24), measure(ctx, plain)), PAD + 84, base(i));
    ctx.fillStyle = colors.sheet;
    ctx.fillRect(PAD, floor + GAP + (i + 1) * row - 1, INNER, 2);
  });
  if (!all && rows) { ctx.fillStyle = colors.ink; ctx.font = plain; ctx.fillText(`+${rest.length - listed.length} lainnya`, PAD + 84, base(rows - 1)); }
  return best.length;
}

function grid(ctx, colors, entries, pictures, top, room) {
  const p = gridPlan(entries.length, INNER, room);
  const y0 = top + Math.max(0, (room - p.rows * p.row + p.gap) / 2);
  const font = `700 28px ${TEXT}`;
  const spot = i => {
    const line = Math.floor(i / p.columns);
    const inLine = line === p.rows - 1 ? Math.min(entries.length, p.rows * p.columns) - line * p.columns : p.columns;
    return [PAD + (INNER - inLine * p.w - (inLine - 1) * p.gap) / 2 + (i % p.columns) * (p.w + p.gap), y0 + line * p.row];
  };
  entries.slice(0, p.shown).forEach(({ book }, i) => {
    const [x, y] = spot(i);
    drawCover(ctx, book, pictures[i], x, y, p.w, p.h);
    if (!p.label) return;
    ctx.fillStyle = colors.ink;
    ctx.textAlign = 'center';
    const line = fitText(book.title, p.w, measure(ctx, font));
    ctx.fillText(line, x + p.w / 2, y + p.h + 38);
    ctx.textAlign = 'left';
  });
  if (p.shown < entries.length) {
    const [x, y] = spot(p.shown);
    ctx.fillStyle = colors.sheet;
    ctx.beginPath(); ctx.roundRect(x, y, p.w, p.h, 10); ctx.fill();
    ctx.fillStyle = colors.ink;
    ctx.textAlign = 'center';
    ctx.font = `700 44px ${DISP}`;
    ctx.fillText(`+${entries.length - p.shown}`, x + p.w / 2, y + p.h / 2 + 16);
    ctx.textAlign = 'left';
  }
  return p.shown;
}
