// Story card of one month (F30, F31): name, totals, the calendar with its ribbons, two lists, and photos from the gallery.
import * as covers from './covers.js';
import { PAD, INNER, DISP, TEXT, fonts, start, measure, put, spread, cardName, cardColor } from './cards.js';
import { CARD_H, SAFE, cardColors, fitText, ribbonColor } from './logic/card.js';
import { cardPlan } from './logic/monthly.js';
import { formatRating } from './logic/rules.js';
import { durationText } from './logic/format.js';
import { plainColors } from './views/parts.js';

const INK = '#3d2a3e';
const MUTE = '#715b76';
const READ = '#ad3f5a';
const GAP = 28;
const FOOT = 70;          // line with the names, and the space above it
const count = n => n.toLocaleString('id-ID');

/** Fill a box with the middle of a picture. */
function fill(ctx, picture, x, y, w, h, radius) {
  const k = Math.max(w / picture.width, h / picture.height);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.clip();
  ctx.drawImage(picture, x + (w - picture.width * k) / 2, y + (h - picture.height * k) / 2, picture.width * k, picture.height * k);
  ctx.restore();
}

/** The favourite of the month gives the card its colour. */
const best = ({ finished, weeks }) => [...finished].sort((a, b) => (b.reading.rating ?? 0) - (a.reading.rating ?? 0))[0]?.book ?? weeks.find(w => w.bars.length).bars[0].book;

/**
 * @param {object} data what logic/monthly.js `summary` returns, with the `name` of the month
 * @param {ImageBitmap[]} photos at most four; the caller closes them
 */
export async function drawMonth({ name, weeks, finished, dropped, totals }, photos = []) {
  const reader = cardName.get();
  const books = new Map(weeks.flatMap(w => w.bars).map(b => [b.bookId, b.book]));
  const looks = new Map();      // book id → { picture, color }
  await Promise.all([fonts([name, reader, ...[...books.values()].map(b => b.title)].join(' ')), ...[...books.values()].map(async book => {
    const stored = await covers.get(book.id).catch(() => null);
    const picture = stored && await createImageBitmap(stored.blob, { resizeHeight: 200, resizeQuality: 'high' }).catch(() => null);
    looks.set(book.id, { picture, color: picture ? await covers.colorOf(stored) : plainColors(book)[0] });
  })]);
  const colors = cardColors(cardColor.get(), looks.get(best({ finished, weeks }).id)?.color);
  const ctx = start(colors);

  // ---- name of the month and totals ----
  const heading = `700 112px ${DISP}`;
  const facts = [`${totals.books} buku selesai`, totals.pages && `${count(totals.pages)} halaman`, totals.days && `${totals.days} hari membaca`, totals.minutes && durationText(totals.minutes)].filter(Boolean);
  let factSize = 44;
  while (factSize > 30 && measure(ctx, `600 ${factSize}px ${TEXT}`)(facts.join(', ')) > INNER) factSize -= 2;
  const top = 112 + 62 + 22;
  const room = CARD_H - SAFE * 2 - top - FOOT;
  const plan = cardPlan({ rows: weeks.map(w => w.rows), finished: finished.length, dropped: dropped.length, photos: photos.length, room });
  // Space that is left makes the photos and the weeks taller; the rest is shared above and below.
  let left = Math.max(0, room - plan.height);
  const photoMore = plan.photo ? Math.min(left, 440 - plan.photo) : 0;
  left -= photoMore;
  const air = Math.floor(Math.min(34, left / weeks.length));
  left -= air * weeks.length;

  let y = SAFE + left / 2;
  put(ctx, [fitText(name, INNER, measure(ctx, heading))], PAD - 4, y, heading, 112, 112);
  put(ctx, [facts.join(', ')], PAD, y + 122, `600 ${factSize}px ${TEXT}`, factSize, factSize);
  y += top;

  // ---- calendar ----
  const sheet = plan.sheet + air * weeks.length;
  ctx.fillStyle = '#fffdfe';
  ctx.beginPath(); ctx.roundRect(PAD - 20, y, INNER + 40, sheet, 22); ctx.fill();
  const col = INNER / 7;
  const x0 = i => PAD + i * col;
  const num = plan.day > 40 ? 30 : 27;
  ctx.fillStyle = MUTE;
  ctx.font = `600 ${num - 2}px ${TEXT}`;
  ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].forEach((d, i) => ctx.fillText(d, x0(i) + 6, y + 38));
  let w0 = y + 52;
  for (const week of weeks) {
    ctx.fillStyle = '#dccbe4';
    ctx.fillRect(PAD, w0, INNER, 2);
    week.days.forEach((d, i) => {
      if (!d) return;
      const read = week.read.has(d);
      ctx.fillStyle = read ? READ : MUTE;
      ctx.font = `${read ? 800 : 500} ${num}px ${TEXT}`;
      ctx.fillText(Number(d.slice(8)), x0(i) + 6, w0 + num + 3);
    });
    const hidden = week.bars.filter(b => b.row >= plan.rowsMax).length;
    if (hidden) { ctx.fillStyle = INK; ctx.font = `700 ${num}px ${TEXT}`; ctx.textAlign = 'right'; ctx.fillText(`+${hidden}`, PAD + INNER - 4, w0 + num + 3); ctx.textAlign = 'left'; }
    for (const b of week.bars) if (b.row < plan.rowsMax) drawRibbon(ctx, b, looks.get(b.bookId), x0(b.from), w0 + plan.day + b.row * plan.lane, (b.to - b.from + 1) * col, plan.lane);
    w0 += plan.day + Math.min(week.rows, plan.rowsMax) * plan.lane + air;
  }
  y += sheet;

  // ---- lists ----
  if (plan.lists) {
    y += GAP;
    const half = (INNER - 50) / 2;
    const wide = dropped.length ? (INNER - 50) * 0.6 : INNER;
    if (finished.length) list(ctx, 'Selesai', finished, { x: PAD, y, w: dropped.length ? wide : plan.columns ? half : INNER, plan, colors, columns: plan.columns, step: half + 50 });
    if (dropped.length) list(ctx, 'Berhenti', dropped, { x: finished.length ? PAD + wide + 50 : PAD, y, w: finished.length ? INNER - wide - 50 : INNER, plan, colors });
    y += plan.lists;
  }

  // ---- photos ----
  if (photos.length) {
    y += GAP;
    const w = (INNER - 14 * (photos.length - 1)) / photos.length;
    photos.forEach((p, i) => fill(ctx, p, PAD + i * (w + 14), y, w, plan.photo + photoMore, 14));
  }

  ctx.fillStyle = colors.ink;
  spread(ctx, CARD_H - SAFE - 12, reader ? [[reader, true], ['Lembar', true]] : [['Jejak Baca'], ['Lembar', true]]);
  const missing = [...looks.values()].filter(l => !l.picture).length;
  for (const l of looks.values()) l.picture?.close();
  return { canvas: ctx.canvas, picture: true, cut: false, missing };
}

/** One ribbon in one week: cover where the book starts, title when there is room, rating where it ends. */
function drawRibbon(ctx, { book, before, after, rating, from, to }, { picture, color }, x, y, w, lane) {
  const thick = Math.min(44, lane - 6);
  const mid = y + lane / 2;
  const size = Math.round(thick * 0.72);
  const [a, z] = [x + (before ? 0 : 4), x + w - (after ? 0 : 4)];
  const r = thick / 2;
  ctx.fillStyle = ribbonColor(color);
  ctx.beginPath(); ctx.roundRect(a, mid - thick / 2, z - a, thick, [before ? 0 : r, after ? 0 : r, after ? 0 : r, before ? 0 : r]); ctx.fill();
  let left = a + 12;
  if (!before) {
    const h = lane - 2;
    const cw = Math.round(h * 2 / 3);
    ctx.beginPath(); ctx.roundRect(a, mid - h / 2, cw, h, 4); ctx.fill();
    if (picture) fill(ctx, picture, a, mid - h / 2, cw, h, 4);
    // An outline, so that a white cover stands out from the sheet and a plain one from its ribbon.
    ctx.beginPath(); ctx.roundRect(a + 1, mid - h / 2 + 1, cw - 2, h - 2, 4);
    ctx.strokeStyle = picture ? 'rgb(61 42 62 / .35)' : 'rgb(255 255 255 / .6)'; ctx.lineWidth = 2; ctx.stroke();
    left = a + cw + 8;
  }
  ctx.fillStyle = '#ffffff';
  let right = z - 10;
  if (rating !== null) {
    const text = formatRating(rating);
    const font = `800 ${size}px ${TEXT}`;
    right -= measure(ctx, font)(text);
    ctx.fillText(text, right, mid + size * 0.35);
    right -= 12;
  }
  const font = `700 ${size}px ${TEXT}`;
  if (right - left > size * 4 || (before && from === to && right - left > size * 2)) ctx.fillText(fitText(book.title, right - left, measure(ctx, font)), left, mid + size * 0.35);
}

function list(ctx, title, items, { x, y, w, plan, colors, columns = false, step = 0 }) {
  const size = Math.round(plan.line * 0.79);
  ctx.fillStyle = colors.ink;
  ctx.font = `700 40px ${DISP}`;
  ctx.fillText(title, x, y + 34);
  const lines = items.slice(0, plan.cap).map(({ book, reading }) => [book.title, reading.rating === null ? '' : formatRating(reading.rating)]);
  if (items.length > plan.cap) lines.push([`+${items.length - plan.cap} lainnya`, '']);
  const plain = `500 ${size}px ${TEXT}`;
  const bold = `800 ${size}px ${TEXT}`;
  lines.forEach(([name, score], i) => {
    const left = x + (columns && i >= plan.lines ? step : 0);
    const base = y + 52 + (columns ? i % plan.lines : i) * plan.line + size * 0.95;
    const wide = score ? measure(ctx, bold)(score) : 0;
    ctx.font = bold;
    if (score) ctx.fillText(score, left + w - wide, base);
    ctx.fillText(fitText(name, w - (wide && wide + 20), measure(ctx, plain)), left, base);
  });
}
