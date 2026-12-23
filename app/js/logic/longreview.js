// Long review as a row of slides (F16; docs/design/04, `longReviews`): validation and planning. Pure functions. From Cinescope 2.3.0, simplified.
import { invalid, RATING_MIN, RATING_MAX } from './rules.js';
import { wrapText } from './card.js';

export const HOOK_MAX = 140;
export const PULL_MAX = 300;
export const TITLE_MAX = 40;
export const SECTIONS_MAX = 8;
export const SECTION_MAX = 3000;      // characters of one section
export const OWN_MAX = 16;            // slides written one by one: 20 minus opening, quote, warning and closing
export const OWN_BODY_MAX = 1500;
export const SLIDES_MAX = 20;
export const LINES = 17;              // lines of text on a slide
export const LINES_TITLED = 14;       // and on one that also has a title
export const MODES = Object.freeze({ sections: 'Per bagian', slides: 'Per slide' });
export const FIRST_TITLES = Object.freeze(['Alur', 'Karakter', 'Gaya bahasa', 'Kesimpulan']);

export const blankSection = (title = '') => ({ title, body: '', rating: null, spoiler: false });
export const blankSlide = () => ({ title: '', body: '', spoiler: false });
export const blankReview = () => ({ mode: 'sections', hook: '', sections: FIRST_TITLES.map(blankSection), slides: [], pullQuote: '' });

/** Keep only known fields. Both ways of writing are kept, so switching between them loses nothing. */
export function validateLongReview(input = {}) {
  const bad = {};
  const text = (v, max, name) => {
    const t = v == null ? '' : typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim() : null;
    if (t === null) bad[name] = 'bukan teks';
    else if (t.length > max) bad[name] = `maksimal ${max} karakter`;
    return t;
  };
  const rows = (v, max, name, build) => {
    if (v == null) return [];
    if (!Array.isArray(v) || v.length > max) { bad[name] = `maksimal ${max} bagian`; return []; }
    return v.map((x, i) => build(x ?? {}, `${name}.${i}`));
  };
  const sections = rows(input.sections, SECTIONS_MAX, 'sections', (s, at) => {
    const rating = s.rating ?? null;
    if (rating !== null && !(Number.isInteger(rating) && rating >= RATING_MIN && rating <= RATING_MAX)) bad[`${at}.rating`] = 'harus kosong atau 1,0–10,0';
    return { title: text(s.title, TITLE_MAX, `${at}.title`), body: text(s.body, SECTION_MAX, `${at}.body`), rating, spoiler: s.spoiler === true };
  });
  const slides = rows(input.slides, OWN_MAX, 'slides', (s, at) => ({ title: text(s.title, TITLE_MAX, `${at}.title`), body: text(s.body, OWN_BODY_MAX, `${at}.body`), spoiler: s.spoiler === true }));
  const out = { mode: input.mode === 'slides' ? 'slides' : 'sections', hook: text(input.hook, HOOK_MAX, 'hook'), sections, slides, pullQuote: text(input.pullQuote, PULL_MAX, 'pullQuote') };
  if (Object.keys(bad).length) throw invalid(bad);
  return out;
}

const written = s => Boolean(s.body.trim() || s.rating != null);
/** Nothing written yet: a title alone does not count, for the first ones are filled in already. */
export const isEmpty = r => !r.hook.trim() && !r.pullQuote.trim() && !r.sections.some(written) && !r.slides.some(s => s.body.trim() || s.title.trim());

/** Wrapped lines; paragraphs are kept apart by an empty one. `measure(text)` gives a width. */
export function bodyLines(body, width, measure) {
  return String(body ?? '').split(/\n\s*\n/).filter(p => p.trim()).flatMap((p, i) => [...(i ? [''] : []), ...wrapText(p, width, measure).lines]);
}

/** Lines over slides: `first` on the first, `rest` on the others. None starts or ends with an empty line. */
export function pages(lines, first = LINES_TITLED, rest = LINES) {
  const out = [];
  for (let i = 0; i < lines.length;) {
    if (!lines[i]) { i++; continue; }
    const page = lines.slice(i, i + (out.length ? rest : first));
    i += page.length;
    while (!page.at(-1)) page.pop();
    out.push(page);
  }
  return out;
}

/** How full one slide written by hand is. */
export function fill({ title, body }, width, measure) {
  const lines = bodyLines(body, width, measure);
  const room = title.trim() ? LINES_TITLED : LINES;
  return { lines, used: lines.length, room, over: Math.max(0, lines.length - room) };
}

/**
 * The slides in order: opening, text, closing. The quote follows the first text, and one warning comes before the first spoiler.
 * Written per section, spoilers go last; written per slide, the order is the reader's own.
 * @returns {object[]} each with `index` (from 1) and `total`; `over`: lines that do not fit, `body`: the text when it fills one slide
 */
export function planSlides(review, width, measure) {
  let groups;
  if (review.mode === 'slides') {
    groups = review.slides.filter(s => s.body.trim() || s.title.trim()).map(s => {
      const f = fill(s, width, measure);
      return { spoiler: s.spoiler, slides: [{ kind: 'text', title: s.title, rating: null, spoiler: s.spoiler, body: s.body, lines: f.lines.slice(0, f.room), over: f.over }] };
    });
  } else {
    const filled = review.sections.filter(written);
    groups = [...filled.filter(s => !s.spoiler), ...filled.filter(s => s.spoiler)].map(s => {
      const parts = pages(bodyLines(s.body, width, measure));
      if (!parts.length) parts.push([]);
      const title = s.title || 'Ulasan';
      return { spoiler: s.spoiler, slides: parts.map((lines, i) => ({ kind: 'text', title, rating: s.rating, spoiler: s.spoiler, body: parts.length === 1 ? s.body : null, lines, over: 0, next: i > 0 })) };
    });
  }
  const quote = review.pullQuote ? [{ kind: 'quote', text: review.pullQuote }] : [];
  const early = !groups.length || groups[0].spoiler;
  const out = [{ kind: 'open' }, ...(early ? quote : [])];
  let warned = false;
  groups.forEach((g, i) => {
    if (g.spoiler && !warned) { out.push({ kind: 'spoiler' }); warned = true; }
    out.push(...g.slides);
    if (i === 0 && !early) out.push(...quote);
  });
  out.push({ kind: 'close', aspects: review.mode === 'slides' ? [] : review.sections.filter(s => s.rating !== null).map(({ title, rating }) => ({ title: title || 'Ulasan', rating })) });
  return out.map((s, i) => ({ ...s, index: i + 1, total: out.length }));
}

/** Why these slides cannot be shared yet; empty when they can. */
export function problem(slides) {
  if (slides.length > SLIDES_MAX) return `Ada ${slides.length} slide, padahal paling banyak ${SLIDES_MAX}. Pendekkan ulasannya dulu.`;
  const full = slides.filter(s => s.over).map(s => s.index);
  return full.length ? `Teks di slide ${full.join(', ')} tidak muat. Pendekkan, atau pindahkan sebagian ke slide baru.` : '';
}

/** Start for "Per slide": every section, cut exactly where its slides are cut now. The text itself is not changed. */
export function toOwnSlides(sections, width, measure) {
  return sections.filter(written).flatMap(s => {
    let at = 0;
    const parts = pages(bodyLines(s.body, width, measure)).map(lines => {
      const from = at;
      for (let left = lines.join('').replace(/\s/g, '').length; left > 0; at++) if (!/\s/.test(s.body[at])) left--;
      return s.body.slice(from, at).trim();
    });
    return (parts.length ? parts : ['']).map((body, i) => ({ title: i ? '' : s.title, body, spoiler: s.spoiler }));
  });
}
