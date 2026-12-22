// Turn Open Library and Google Books answers into BookDrafts (docs/design/05, part D). Pure functions.
// Answers are untrusted: every field is type-checked, trimmed and capped, so a draft always passes validateBook().
import { normalize } from './isbn.js';
import { isCoverUrl, PAGES_MAX } from './rules.js';

const text = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ').slice(0, max) : null);
const list = v => (Array.isArray(v) ? v : []);
const texts = (v, max, count) => list(v).map(x => text(x, max)).filter(Boolean).slice(0, count);
const pages = v => (Number.isInteger(v) && v > 0 && v <= PAGES_MAX ? v : null);
const cover = v => { const url = typeof v === 'string' ? v.replace(/^http:/, 'https:') : ''; return isCoverUrl(url) ? url : null; };

/** "October 1, 1988" → 1988; years that cannot be right become null. */
export function yearOf(value, thisYear = new Date().getFullYear()) {
  const y = Number(String(value ?? '').match(/(?<!\d)\d{4}(?!\d)/)?.[0]);
  return y >= 1000 && y <= thisYear + 1 ? y : null;
}

const blank = { isbn13: null, title: '', subtitle: null, authors: [], publisher: null, year: null, totalPages: null, pagesEstimated: false, genres: [], genreHints: [], language: null, source: 'manual', sourceId: null, coverUrl: null };
/** An empty draft for the manual form, with the ISBN already filled in when it is known. */
export const emptyDraft = (isbn13 = null) => ({ ...blank, authors: [], genres: [], genreHints: [], isbn13 });

/** `api/books?jscmd=data` answer → draft, or null when the ISBN is unknown (HTTP 200 with `{}`). */
export function fromOpenLibraryIsbn(isbn13, data) {
  const b = data?.[`ISBN:${isbn13}`];
  const title = text(b?.title, 500);
  if (!title) return null;
  return {
    ...emptyDraft(isbn13), title, subtitle: text(b.subtitle, 500),
    authors: texts(list(b.authors).map(a => a?.name), 200, 20),
    publisher: text(b.publishers?.[0]?.name, 200), year: yearOf(b.publish_date), totalPages: pages(b.number_of_pages),
    genreHints: texts(list(b.subjects).map(s => s?.name), 60, 8),
    source: 'openlibrary', sourceId: text(String(b.key ?? '').split('/').pop(), 200), coverUrl: cover(b.cover?.large),
  };
}

/** One `search.json` result → draft. The page count is a median over editions, so it is marked as an estimate. */
export function fromOpenLibrarySearch(doc) {
  const edition = doc?.editions?.docs?.[0];
  const title = text(edition?.title, 500) || text(doc?.title, 500);
  if (!title) return null;
  const totalPages = pages(doc.number_of_pages_median);
  return {
    ...emptyDraft(list(edition?.isbn).map(normalize).find(Boolean) ?? null), title,
    authors: texts(doc.author_name, 200, 20),
    publisher: text(edition?.publisher?.[0], 200), year: yearOf(edition?.publish_date?.[0]) ?? yearOf(doc.first_publish_year),
    totalPages, pagesEstimated: totalPages !== null,
    source: 'openlibrary', sourceId: text(String(edition?.key ?? doc.key ?? '').split('/').pop(), 200),
    coverUrl: Number.isInteger(doc.cover_i) && doc.cover_i > 0 ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : null,
  };
}

const googleIsbns = v => list(v?.volumeInfo?.industryIdentifiers).map(i => normalize(i?.identifier)).filter(Boolean);

/** One Google Books volume → draft. */
export function fromGoogle(volume) {
  const v = volume?.volumeInfo;
  const title = text(v?.title, 500);
  if (!title) return null;
  return {
    ...emptyDraft(googleIsbns(volume)[0] ?? null), title, subtitle: text(v.subtitle, 500),
    authors: texts(v.authors, 200, 20), publisher: text(v.publisher, 200), year: yearOf(v.publishedDate), totalPages: pages(v.pageCount),
    genreHints: texts(v.categories, 60, 8), language: text(v.language, 40),
    source: 'googlebooks', sourceId: text(volume.id, 200), coverUrl: cover(v.imageLinks?.thumbnail),
  };
}

/** Google's ISBN search also returns near matches: only a volume that lists this exact ISBN counts. */
export function fromGoogleIsbn(isbn13, data) {
  const hit = list(data?.items).find(v => googleIsbns(v).includes(isbn13));
  const draft = hit ? fromGoogle(hit) : null;
  return draft && { ...draft, isbn13 };
}
