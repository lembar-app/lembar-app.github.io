// Story cards, drawn on a 1080×1920 canvas in this browser (F19, F20; docs/design/12 "Kartu Story").
// The background fills the card; everything to read stays out of the 250 px that Instagram covers at the top and bottom.
import * as covers from './covers.js';
import { CARD_W, CARD_H, SAFE, CARD_NAME_MAX, CARD_COLORS, clipText, wrapText, fitText, cardColors, cardDates, cardFileName } from './logic/card.js';
import { formatRating, progressOf } from './logic/rules.js';
import { locationText } from './logic/quotes.js';
import { plainColors } from './views/parts.js';

export const PAD = 65;
export const INNER = CARD_W - PAD * 2;
export const DISP = '"Grandstander", system-ui, sans-serif';
export const TEXT = '"Nunito", system-ui, sans-serif';
const SMALL = 39;
export const EDGE = 65;                // height of the book edge

const pref = (key, fallback, ok) => ({
  get() { try { const v = localStorage.getItem(key); return v !== null && ok(v) ? v : fallback; } catch { return fallback; } },
  set(v) { try { v ? localStorage.setItem(key, v) : localStorage.removeItem(key); } catch { /* used until the page closes */ } },
});
/** Name on the card; empty when the reader wants none. */
export const cardName = pref('lembar.cardName', '', v => v.length <= CARD_NAME_MAX);
export const cardColor = pref('lembar.cardColor', 'jurnal', v => Object.hasOwn(CARD_COLORS, v));

let canvas = null;              // one canvas for every card

/** Load the letters that a card is going to need. */
export const fonts = words => Promise.all([`700 80px ${DISP}`, `400 40px ${TEXT}`, `700 40px ${TEXT}`].map(f => document.fonts.load(f, words).catch(() => {})));

/** Everything that has to be waited for comes first; the drawing after it is not interrupted by another card. */
export async function prepare(book, words) {
  const [stored] = await Promise.all([covers.get(book.id).catch(() => null), fonts(words)]);
  const picture = stored && await createImageBitmap(stored.blob).catch(() => null);
  return { picture, color: picture ? await covers.colorOf(stored) : plainColors(book)[0] };
}

export function start(colors) {
  if (!canvas) { canvas = document.createElement('canvas'); canvas.width = CARD_W; canvas.height = CARD_H; }
  const ctx = canvas.getContext('2d');
  ctx.reset?.();
  ctx.textBaseline = 'alphabetic';
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = colors.ink;
  return ctx;
}
export const measure = (ctx, font) => { ctx.font = font; return text => ctx.measureText(text).width; };

/** Draw lines from `top` and return the y below them. */
export function put(ctx, lines, x, top, font, size, lead) {
  ctx.font = font;
  lines.forEach((line, i) => ctx.fillText(line, x, top + size * 0.8 + i * lead));
  return top + lines.length * lead;
}

/** Size of the cover: its own shape, no larger than `maxW`×`maxH`, and a small picture is not blown up until it blurs. */
export function coverSize(picture, maxW, maxH) {
  const shape = picture ? Math.min(0.8, Math.max(0.6, picture.width / picture.height)) : 2 / 3;
  const w = Math.min(maxW, maxH * shape, picture ? Math.max(260, picture.width * 2) : Infinity);
  return { w: Math.round(w), h: Math.round(w / shape) };
}

export function drawCover(ctx, book, picture, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.save();
  ctx.shadowColor = 'rgb(20 8 22 / .4)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 12;
  ctx.fillStyle = plainColors(book)[0];
  ctx.fill();
  ctx.restore();
  ctx.clip();
  if (picture) {
    const k = Math.max(w / picture.width, h / picture.height);
    ctx.drawImage(picture, x + (w - picture.width * k) / 2, y + (h - picture.height * k) / 2, picture.width * k, picture.height * k);
  } else {
    const [bg, ink] = plainColors(book);
    ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = ink;
    const [left, inner, size, small] = [x + w * 0.12, w * 0.79, w * 0.13, w * 0.085];
    const title = `700 ${size}px ${DISP}`;
    put(ctx, wrapText(book.title, inner, measure(ctx, title), 6).lines, left, y + w * 0.1, title, size, size * 1.12);
    const author = `400 ${small}px ${TEXT}`;
    if (book.authors[0]) { const line = fitText(book.authors[0], inner, measure(ctx, author)); ctx.fillText(line, left, y + h - w * 0.09); }
  }
  ctx.restore();
}

/** The pages of the closed book, read up to `value` (docs/design/12, the app's signature). */
export function drawEdge(ctx, y, value, colors) {
  const read = Math.round(CARD_W * value);
  const strip = (from, to, page, line) => {
    ctx.fillStyle = page; ctx.fillRect(from, y, to - from, EDGE);
    ctx.fillStyle = line;
    for (let x = Math.ceil(from / 12) * 12; x < to; x += 12) ctx.fillRect(x, y, 3, EDGE);
  };
  strip(0, CARD_W, colors.paper, colors.sheet);
  if (read) strip(0, read, colors.edge, colors.bg);
}

/** A line with its first text at the left and its last at the right. */
export function spread(ctx, y, parts) {
  const texts = parts.filter(([t]) => t);
  const fontOf = bold => `${bold ? 700 : 400} ${SMALL}px ${TEXT}`;
  const gap = 36;
  const widths = texts.map(([t, bold]) => measure(ctx, fontOf(bold))(t));
  const room = INNER - gap * (texts.length - 1);
  // Only a name can be too long; the other parts have a known length.
  if (widths.reduce((a, b) => a + b, 0) > room) {
    widths[0] = room - widths.slice(1).reduce((a, b) => a + b, 0);
    texts[0] = [fitText(texts[0][0], widths[0], measure(ctx, fontOf(texts[0][1]))), texts[0][1]];
  }
  const free = texts.length > 1 ? (INNER - widths.reduce((a, b) => a + b, 0)) / (texts.length - 1) : 0;
  let x = PAD;
  texts.forEach(([t, bold], i) => { ctx.font = fontOf(bold); ctx.fillText(t, x, y); x += widths[i] + free; });
}

/** Card of one reading: cover, rating, title, review, dates. A review marked as spoiler never appears (S13). */
export async function drawReading({ book, reading }) {
  const name = cardName.get();
  const review = reading.spoiler ? '' : clipText(reading.review);
  const { picture, color } = await prepare(book, `${book.title} ${book.authors} ${review} ${name}`);
  const colors = cardColors(cardColor.get(), color);
  const ctx = start(colors);

  // From the bottom up: names and dates, the edge, then whatever is left is for the book.
  const total = reading.totalPages ?? book.totalPages;
  const pages = total ? `${total} halaman` : '';
  const dates = cardDates(reading);
  let y = CARD_H - SAFE - 12;
  spread(ctx, y, name ? [[name, true], ['Lembar', true]] : [['Lembar', true], [pages], [dates]]);
  if (name && (pages || dates)) { y -= 58; spread(ctx, y, [[pages], [dates]]); }
  const edgeTop = y - SMALL - 26 - EDGE;
  drawEdge(ctx, edgeTop, reading.status === 'finished' ? 1 : progressOf(reading) ?? 0, colors);
  ctx.fillStyle = colors.ink;

  // Text first: it is what has to stay readable. The cover takes the height that remains.
  let titleSize = 91;
  let title = wrapText(book.title, INNER, measure(ctx, `700 ${titleSize}px ${DISP}`), 2);
  if (title.cut) { titleSize = 70; title = wrapText(book.title, INNER, measure(ctx, `700 ${titleSize}px ${DISP}`), 3); }
  const authorFont = `400 48px ${TEXT}`;
  const author = book.authors.length ? fitText(book.authors.join(', '), INNER, measure(ctx, authorFont)) : '';
  const size = review.length > 160 ? 46 : review.length > 90 ? 54 : 61;
  const reviewFont = `500 ${size}px ${TEXT}`;
  const text = wrapText(review, INNER, measure(ctx, reviewFont)).lines;
  const height = title.lines.length * titleSize * 1.04 + (author ? 74 : 0) + (text.length ? 38 + text.length * size * 1.36 : 0);
  const room = edgeTop - 46 - SAFE;
  const score = reading.rating === null ? '' : formatRating(reading.rating);
  const scoreFont = `700 227px ${DISP}`;
  const side = Math.max(score ? measure(ctx, scoreFont)(score) + 10 : 0, reading.liked ? 200 : 0);
  const { w, h } = coverSize(picture, INNER - (side && side + PAD), Math.min(780, room - height - 48));

  let top = SAFE + Math.max(0, (room - height - 48 - h) / 2);
  drawCover(ctx, book, picture, PAD, top, w, h);
  ctx.fillStyle = colors.ink;
  const x = PAD + w + PAD;
  let base = top + h;
  if (reading.liked) { ctx.font = `700 48px ${TEXT}`; ctx.fillText('Disukai', x, base - 8); base -= 72; }
  if (score) {
    ctx.font = `400 45px ${TEXT}`; ctx.fillText('dari 10', x, base - 8);
    ctx.font = scoreFont; ctx.fillText(score, x - 8, base - 102);      // room for the tail of the comma
  }
  top = put(ctx, title.lines, PAD, top + h + 48, `700 ${titleSize}px ${DISP}`, titleSize, titleSize * 1.04);
  if (author) top = put(ctx, [author], PAD, top + 14, authorFont, 48, 60);
  put(ctx, text, PAD, top + 38, reviewFont, size, size * 1.36);
  picture?.close();
  return { canvas, picture: Boolean(picture), cut: false };
}

/** Card of one quote with its book and page. */
export async function drawQuote({ book, quote }) {
  const name = cardName.get();
  const { picture, color } = await prepare(book, `${book.title} ${book.authors} ${quote.text} ${name}`);
  const colors = cardColors(cardColor.get(), color);
  const ctx = start(colors);
  spread(ctx, SAFE + 36, [[name ? `Kutipan pilihan ${name}` : 'Kutipan'], ['Lembar', true]]);

  const { w, h } = coverSize(picture, 216, 324);
  const bottom = CARD_H - SAFE;
  drawCover(ctx, book, picture, PAD, bottom - h, w, h);
  ctx.fillStyle = colors.ink;
  const x = PAD + w + 43;
  const wide = CARD_W - PAD - x;
  const bold = `700 45px ${TEXT}`;
  const plain = `400 42px ${TEXT}`;
  const title = wrapText(book.title, wide, measure(ctx, bold), 2).lines;
  const rest = [book.authors.join(', '), locationText(quote.location).replace('hlm.', 'Halaman')].filter(Boolean).map(t => fitText(t, wide, measure(ctx, plain)));
  const y = put(ctx, title, x, bottom - title.length * 56 - rest.length * 56, bold, 45, 56);
  put(ctx, rest, x, y, plain, 42, 56);

  // The largest letters that let the whole quote in.
  const from = SAFE + 90;
  const room = bottom - Math.max(h, (title.length + rest.length) * 56) - 70 - from;
  let fit;
  let size;
  for (size of [108, 91, 78, 66, 56, 48, 42]) {
    fit = wrapText(quote.text, INNER, measure(ctx, `600 ${size}px ${DISP}`), Math.floor(room / (size * 1.2)));
    if (!fit.cut) break;
  }
  put(ctx, fit.lines, PAD, from + (room - fit.lines.length * size * 1.2) / 2, `600 ${size}px ${DISP}`, size, size * 1.2);
  picture?.close();
  return { canvas, picture: Boolean(picture), cut: fit.cut };
}

/** PNG made from the pixels only, so it holds no location or other hidden data (S9). */
export function toFile(card, title, suffix) {
  return new Promise((resolve, reject) => card.toBlob(b => (b ? resolve(new File([b], cardFileName(title, suffix), { type: 'image/png' })) : reject(new Error('Gambar kartu tidak bisa dibuat.'))), 'image/png'));
}
