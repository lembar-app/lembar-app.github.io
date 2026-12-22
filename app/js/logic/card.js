// Story cards without the drawing: wrapping text, colours, file names (docs/design/12 "Kartu Story"). Pure functions.
// clipText, wrapText and contrast come from Cinescope 2.2.1.
import { dateText } from './format.js';

export const CARD_W = 1080;
export const CARD_H = 1920;
export const SAFE = 250;            // px at the top and bottom that Instagram covers with its own buttons (N9)
export const REVIEW_CLIP = 240;     // characters of a review on its card
export const CARD_NAME_MAX = 30;
export const CARD_COLORS = Object.freeze({ jurnal: 'Warna Jurnal', sampul: 'Warna sampul' });

const oneLine = text => String(text ?? '').replace(/\s+/g, ' ').trim();
const withDots = text => `${text.replace(/[\s.,;:!?…-]+$/, '')}…`;

/** Shorten to `max` characters at a word boundary. */
export function clipText(text, max = REVIEW_CLIP) {
  const t = oneLine(text);
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return withDots(space > max * 0.6 ? cut.slice(0, space) : cut);
}

/**
 * Break text into lines. `measure(text)` gives a width. A word longer than a line is split; line breaks in the text are kept.
 * @returns {{ lines: string[], cut: boolean }} `cut`: more than `maxLines` were needed, and the last one ends with "…"
 */
export function wrapText(text, width, measure, maxLines = Infinity) {
  const lines = [];
  for (const part of String(text ?? '').split('\n').map(oneLine).filter(Boolean)) {
    let line = '';
    for (const word of part.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (measure(next) <= width) { line = next; continue; }
      if (line) lines.push(line);
      line = '';
      for (const c of word) {
        if (line && measure(line + c) > width) { lines.push(line); line = ''; }
        line += c;
      }
    }
    lines.push(line);
  }
  if (lines.length <= maxLines) return { lines, cut: false };
  const kept = lines.slice(0, maxLines);
  kept.push(fitText(`${kept.pop()} ${lines[maxLines]}`, width, measure));
  return { lines: kept, cut: true };
}

/** One line that fits, shortened by whole words first and then by letters. */
export function fitText(text, width, measure) {
  let t = oneLine(text);
  if (measure(t) <= width) return t;
  while (t.includes(' ') && measure(withDots(t)) > width) t = t.slice(0, t.lastIndexOf(' '));
  while (t.length > 1 && measure(withDots(t)) > width) t = [...t].slice(0, -1).join('');
  return withDots(t);
}

// ---------- colours ----------
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => `#${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
const light = hex => rgb(hex).reduce((n, v, i) => { const c = v / 255; return n + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); }, 0);
export function contrast(a, b) {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * The colour that stands out on a picture: similar pixels are counted together, and lively ones count for more than grey or white.
 * @param {ArrayLike<number>} rgba pixels as canvas gives them
 */
export function mainColor(rgba) {
  const groups = new Map();
  for (let i = 0; i < rgba.length; i += 4) {
    const [r, g, b] = [rgba[i], rgba[i + 1], rgba[i + 2]];
    const weight = 0.3 + (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
    const key = (r >> 5 << 6) | (g >> 5 << 3) | b >> 5;
    const sum = groups.get(key) ?? [0, 0, 0, 0];
    [r * weight, g * weight, b * weight, weight].forEach((v, k) => { sum[k] += v; });
    groups.set(key, sum);
  }
  const best = [...groups.values()].reduce((a, b) => (b[3] > a[3] ? b : a));
  return `#${best.slice(0, 3).map(v => Math.round(v / best[3]).toString(16).padStart(2, '0')).join('')}`;
}

/** The cover's colour, darkened only as far as white text needs (4,5:1). */
export function ribbonColor(color) {
  let t = 0;
  while (contrast(mix(color, '#120d14', t), '#ffffff') < 4.5) t += 0.05;
  return mix(color, '#120d14', t);
}

/** `sampul` darkens the cover's colour until white text is easy to read on it, whatever the cover looks like. */
export function cardColors(kind, coverColor) {
  if (kind !== 'sampul') return { bg: '#e6d5f1', ink: '#3d2a3e', edge: '#ad3f5a', paper: '#f6f0fa', sheet: '#cdb7d8' };
  const base = /^#[0-9a-f]{6}$/i.test(coverColor ?? '') ? coverColor : '#5a4764';
  let t = 0.45;
  while (contrast(mix(base, '#120d14', t), '#ffffff') < 7 && t < 0.95) t += 0.05;
  const bg = mix(base, '#120d14', t);
  return { bg, ink: '#ffffff', edge: mix(base, '#ffffff', 0.5), paper: mix(bg, '#ffffff', 0.22), sheet: mix(bg, '#ffffff', 0.38) };
}

/** Dates of a reading, short enough for the card: "5 – 20 Des 2026". */
export function cardDates({ status, startedOn, finishedOn }) {
  if (status === 'reading') return startedOn ? `Dibaca sejak ${dateText(startedOn)}` : 'Sedang dibaca';
  if (status === 'dropped') return finishedOn ? `Berhenti ${dateText(finishedOn)}` : 'Berhenti dibaca';
  if (!finishedOn) return '';
  if (!startedOn || startedOn === finishedOn) return dateText(finishedOn);
  const [d, m, y] = dateText(startedOn).split(' ');
  const [, m2, y2] = dateText(finishedOn).split(' ');
  return `${[d, (m !== m2 || y !== y2) && m, y !== y2 && y].filter(Boolean).join(' ')} – ${dateText(finishedOn)}`;
}

/** `lembar-<title>[-kutipan].png`, in plain letters. */
export function cardFileName(title, suffix = '') {
  const plain = String(title ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-+|-+$/g, '');
  return `lembar-${[plain || 'buku', suffix].filter(Boolean).join('-')}.png`;
}
