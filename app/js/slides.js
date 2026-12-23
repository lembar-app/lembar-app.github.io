// Slides of a long review, 1080×1920 (F16). TikTok covers the top 220 px, the bottom 500 px and 160 px at the right.
import { DISP, TEXT, EDGE, prepare, start, measure, put, coverSize, drawCover, drawEdge, fonts, cardName, cardColor, toFile } from './cards.js';
import { CARD_W, cardColors, wrapText, fitText, cardDates } from './logic/card.js';
import { formatRating } from './logic/rules.js';
import { bodyLines, planSlides } from './logic/longreview.js';

const LEFT = 80;
export const WIDE = CARD_W - LEFT - 160;
const TOP = 220;
const EDGE_TOP = 1420 - EDGE;
const FLOOR = EDGE_TOP - 25;
const BODY = 42;
const LEAD = 1.38;
const disp = size => `700 ${size}px ${DISP}`;
const text = (size, weight = 400) => `${weight} ${size}px ${TEXT}`;

/** Measures body text as it will be drawn, once its letters are loaded. */
export async function bodyMeasure() {
  await fonts('');
  return measure(document.createElement('canvas').getContext('2d'), text(BODY, 500));
}
export const plan = async review => planSlides(review, WIDE, await bodyMeasure());

/** Text at the left and the right end of one line. */
function ends(ctx, y, left, right) {
  const w = right ? measure(ctx, text(38, 700))(right) : 0;
  if (right) ctx.fillText(right, LEFT + WIDE - w, y);
  if (left) { const line = fitText(left, WIDE - w - 30, measure(ctx, text(38))); ctx.fillText(line, LEFT, y); }
}

function open(ctx, colors, { book, reading, review, picture }) {
  let size = 84;
  let title = wrapText(book.title, WIDE, measure(ctx, disp(size)), 2);
  if (title.cut) { size = 64; title = wrapText(book.title, WIDE, measure(ctx, disp(size)), 3); }
  const author = book.authors.length ? fitText(book.authors.join(', '), WIDE, measure(ctx, text(44))) : '';
  const hook = wrapText(review.hook, WIDE, measure(ctx, text(50, 600)), 5).lines;
  const height = title.lines.length * size * 1.06 + (author ? 66 : 0) + (hook.length ? 34 + hook.length * 66 : 0);
  const foot = FLOOR - 70;
  const score = reading.rating === null ? '' : formatRating(reading.rating);
  const side = score ? measure(ctx, disp(200))(score) : 0;
  const { w, h } = coverSize(picture, WIDE - (side && side + 50), Math.min(640, foot - TOP - height - 44));
  let y = TOP + Math.max(0, (foot - TOP - height - 44 - h) / 2);
  drawCover(ctx, book, picture, LEFT, y, w, h);
  ctx.fillStyle = colors.ink;
  if (score) {
    ctx.font = text(42); ctx.fillText('dari 10', LEFT + w + 50, y + h - 8);
    ctx.font = disp(200); ctx.fillText(score, LEFT + w + 42, y + h - 94);
  }
  y = put(ctx, title.lines, LEFT, y + h + 44, disp(size), size, size * 1.06);
  if (author) y = put(ctx, [author], LEFT, y + 12, text(44), 44, 54);
  put(ctx, hook, LEFT, y + 34, text(50, 600), 50, 66);
  const name = cardName.get();
  ends(ctx, FLOOR - 12, name ? `Ulasan ${name}` : 'Ulasan buku', 'Lembar');
}

function words(ctx, s) {
  let y = TOP;
  if (s.spoiler) y = put(ctx, ['Spoiler'], LEFT, y, text(36, 700), 36, 48);
  if (s.next) y = put(ctx, [fitText(`${s.title}, lanjutan`, WIDE, measure(ctx, text(38)))], LEFT, y, text(38), 38, 54);
  else {
    if (s.title) y = put(ctx, wrapText(s.title, WIDE, measure(ctx, disp(60)), 2).lines, LEFT, y, disp(60), 60, 62);
    if (s.rating !== null) {
      ctx.font = disp(62); const score = formatRating(s.rating); ctx.fillText(score, LEFT, y + 62);
      const x = LEFT + ctx.measureText(score).width + 14;
      ctx.font = text(36); ctx.fillText('dari 10', x, y + 62);
      y += 78;
    }
    if (s.title || s.rating !== null) y += 26;
  }
  // A short text gets larger letters.
  let size = BODY;
  let { lines } = s;
  if (s.body && !s.over) for (const big of [60, 50]) {
    const tried = bodyLines(s.body, WIDE, measure(ctx, text(big, 500)));
    if (tried.length * big * LEAD <= FLOOR - y) { size = big; lines = tried; break; }
  }
  put(ctx, lines, LEFT, y, text(size, 500), size, size * LEAD);
}

function quote(ctx, s, { book }) {
  const room = FLOOR - TOP - 110;
  let fit;
  let size;
  for (size of [96, 82, 70, 60, 52, 46]) {
    fit = wrapText(s.text, WIDE, measure(ctx, `600 ${size}px ${DISP}`), Math.floor(room / (size * 1.22)));
    if (!fit.cut) break;
  }
  put(ctx, fit.lines, LEFT, TOP + (room - fit.lines.length * size * 1.22) / 2, `600 ${size}px ${DISP}`, size, size * 1.22);
  ends(ctx, FLOOR - 12, `Kutipan dari ${book.title}`);
}

function warning(ctx) {
  const y = put(ctx, ['Spoiler'], LEFT - 4, 560, disp(170), 170, 200);
  put(ctx, wrapText('Slide berikutnya membocorkan isi cerita. Belum selesai membaca? Berhenti di sini.', WIDE, measure(ctx, text(52, 600))).lines, LEFT, y, text(52, 600), 52, 70);
}

function close(ctx, colors, s, { book, reading, picture }) {
  const { w, h } = coverSize(picture, 230, 345);
  const foot = FLOOR - 130;
  const rowH = s.aspects.length ? Math.min(92, Math.floor((foot - TOP - h - 56) / s.aspects.length)) : 0;
  const top = TOP + Math.max(0, (foot - TOP - h - (rowH && 56 + rowH * s.aspects.length)) / 2);
  drawCover(ctx, book, picture, LEFT, top, w, h);
  ctx.fillStyle = colors.ink;
  const x = LEFT + w + 45;
  const title = wrapText(book.title, LEFT + WIDE - x, measure(ctx, disp(50)), reading.rating === null ? 5 : 2).lines;
  put(ctx, title, x, top, disp(50), 50, 54);
  if (reading.rating !== null) {
    const score = formatRating(reading.rating);
    ctx.font = disp(180); ctx.fillText(score, x - 6, top + h - 32);
    const after = x + ctx.measureText(score).width + 8;
    ctx.font = text(38); ctx.fillText('dari 10', after, top + h - 32);
    if (reading.liked) { ctx.font = text(38, 700); ctx.fillText('Disukai', after, top + h - 84); }
  }
  const size = Math.min(42, Math.round(rowH * 0.56));
  s.aspects.forEach((a, i) => {
    const y = top + h + 56 + i * rowH;
    ctx.fillStyle = colors.sheet; ctx.fillRect(LEFT, y, WIDE, 2);
    ctx.fillStyle = colors.ink;
    const base = y + rowH / 2 + size * 0.36;
    const score = formatRating(a.rating);
    const wide = measure(ctx, disp(size + 4))(score);
    ctx.fillText(score, LEFT + WIDE - wide, base);
    ctx.fillText(fitText(a.title, WIDE - wide - 30, measure(ctx, text(size, 600))), LEFT, base);
  });
  const name = cardName.get();
  const dates = cardDates(reading);
  if (dates) ends(ctx, FLOOR - 68, dates);
  ends(ctx, FLOOR - 12, name ? `Ulasan ${name}` : 'Ulasan buku', 'Lembar');
}

/**
 * Draw every slide. `each(file, i)` gets them one by one; `stop()` ends the work early.
 * @returns {Promise<{ files: File[], picture: boolean }|null>} null when stopped
 */
export async function drawAll(slides, data, { each = () => {}, stop = () => false } = {}) {
  const { book, review } = data;
  const all = [book.title, book.authors, review.hook, review.pullQuote, cardName.get(), ...slides.flatMap(s => [s.title, ...(s.lines ?? [])])].join(' ');
  const { picture, color } = await prepare(book, all);
  try {
    const colors = cardColors(cardColor.get(), color);
    const files = [];
    for (const s of slides) {
      if (stop()) return null;
      const ctx = start(colors);
      drawEdge(ctx, EDGE_TOP, s.index / s.total, colors);      // the book is read as the slides go by
      ctx.fillStyle = colors.ink;
      const d = { ...data, picture };
      if (s.kind === 'open') open(ctx, colors, d);
      else if (s.kind === 'text') words(ctx, s);
      else if (s.kind === 'quote') quote(ctx, s, d);
      else if (s.kind === 'spoiler') warning(ctx);
      else close(ctx, colors, s, d);
      const file = await toFile(ctx.canvas, book.title, `ulasan-${String(s.index).padStart(2, '0')}`);
      if (stop()) return null;
      files.push(file);
      each(file, files.length - 1);
    }
    return { files, picture: Boolean(picture) };
  } finally { picture?.close(); }
}
