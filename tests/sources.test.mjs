import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fromOpenLibraryIsbn, fromOpenLibrarySearch, fromGoogle, fromGoogleIsbn, yearOf, emptyDraft } from '../app/js/logic/sources.js';
import { validateBook, isCoverUrl } from '../app/js/logic/rules.js';
import { redact } from '../app/js/errorlog.js';

const ISBN = '9786024246945';
// Real answers from 2026-12-22, shortened.
const OL = { [`ISBN:${ISBN}`]: { key: '/books/OL31970031M', title: 'Laut Bercerita', authors: [{ name: 'Leila S. Chudori' }], number_of_pages: 390, publishers: [{ name: 'Kepustakaan Populer Gramedia' }], publish_date: 'Oct 19, 2017', cover: { large: 'https://covers.openlibrary.org/b/id/13770713-L.jpg' } } };
const DOC = { author_name: ['Leila S. Chudori'], cover_i: 10648285, first_publish_year: 2017, key: '/works/OL24205033W', number_of_pages_median: 390, title: 'Laut Bercerita', editions: { docs: [{ key: '/books/OL31970031M', title: 'Laut Bercerita', publisher: ['KPG'], publish_date: ['Oct 19, 2017'], isbn: ['6024246943'] }] } };
const VOLUME = { id: 'BsU8DwAAQBAJ', volumeInfo: { title: 'Bumi', authors: ['Tere Liye'], publishedDate: '2014-01', pageCount: 0, categories: ['Fiction'], language: 'id', industryIdentifiers: [{ type: 'ISBN_13', identifier: '9786020332956' }], imageLinks: { thumbnail: 'http://books.google.com/books/content?id=BsU8DwAAQBAJ&img=1' } } };

test('Open Library by ISBN', () => {
  const d = fromOpenLibraryIsbn(ISBN, OL);
  assert.deepEqual([d.title, d.authors, d.publisher, d.year, d.totalPages, d.sourceId, d.isbn13], ['Laut Bercerita', ['Leila S. Chudori'], 'Kepustakaan Populer Gramedia', 2017, 390, 'OL31970031M', ISBN]);
  assert.equal(fromOpenLibraryIsbn(ISBN, {}), null);
});

test('Open Library search: ISBN-10 becomes 13, pages are an estimate', () => {
  const d = fromOpenLibrarySearch(DOC);
  assert.deepEqual([d.isbn13, d.totalPages, d.pagesEstimated, d.year, d.publisher], [ISBN, 390, true, 2017, 'KPG']);
  assert.equal(d.coverUrl, 'https://covers.openlibrary.org/b/id/10648285-L.jpg');
  assert.equal(fromOpenLibrarySearch({ title: 'Tanpa edisi' }).isbn13, null);
});

test('Google Books: 0 pages is unknown, http cover becomes https, other ISBNs are refused', () => {
  const d = fromGoogleIsbn('9786020332956', { items: [{ volumeInfo: { title: 'Mirip' } }, VOLUME] });
  assert.deepEqual([d.title, d.totalPages, d.year, d.source], ['Bumi', null, 2014, 'googlebooks']);
  assert.match(d.coverUrl, /^https:\/\/books\.google\.com\//);
  assert.equal(fromGoogleIsbn(ISBN, { items: [VOLUME] }), null);
  assert.equal(fromGoogleIsbn(ISBN, { totalItems: 0 }), null);
});

test('hostile or odd answers still give a draft that can be saved', () => {
  const odd = { id: 5, volumeInfo: { title: ` <script>${'x'.repeat(900)}`, authors: ['A', 7, null, ' '], publisher: { a: 1 }, publishedDate: 'tahun 99999', pageCount: 1e9, categories: 'Fiksi', industryIdentifiers: 'x', imageLinks: { thumbnail: 'javascript:alert(1)' } } };
  const d = fromGoogle(odd);
  assert.deepEqual([d.title.length, d.authors, d.publisher, d.year, d.totalPages, d.coverUrl, d.isbn13], [500, ['A'], null, null, null, null, null]);
  for (const x of [d, fromOpenLibraryIsbn(ISBN, OL), fromOpenLibrarySearch(DOC), fromGoogle(VOLUME)]) assert.ok(validateBook(x).title);
  for (const x of [null, {}, { volumeInfo: null }]) assert.equal(fromGoogle(x), null);
  assert.equal(emptyDraft(ISBN).isbn13, ISBN);
});

test('years and cover hosts', () => {
  assert.deepEqual(['October 1, 1988', '2017-10-19', 1990, 'n.d.', '9786024', '3050'].map(v => yearOf(v, 2026)), [1988, 2017, 1990, null, null, null]);
  assert.ok(isCoverUrl('https://covers.openlibrary.org/b/id/1-L.jpg'));
  for (const u of ['http://covers.openlibrary.org/x', 'https://covers.openlibrary.org.evil.test/x', 'https://user@evil.test/covers.openlibrary.org', 'data:image/png,x', '']) assert.ok(!isCoverUrl(u), u);
});

// ---- booksource, with fetch and localStorage replaced ----
const saved = new Map();
globalThis.localStorage = { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: k => saved.delete(k) };
const src = await import('../app/js/booksource.js');
const calls = [];
const answer = routes => { calls.length = 0; globalThis.fetch = async (url, opts) => {
  calls.push({ url: String(url), opts });
  const r = routes[new URL(url).host];
  if (typeof r === 'function') return r(opts);
  return new Response(typeof r === 'number' ? '' : JSON.stringify(r), { status: typeof r === 'number' ? r : 200 });
}; };
const OLH = 'openlibrary.org', GH = 'www.googleapis.com';
const tried = async p => { try { return (await p).tried; } catch (e) { return [e.code, e.details.tried]; } };
beforeEach(() => saved.clear());

test('without a key only Open Library is asked', async () => {
  answer({ [OLH]: {} });
  assert.deepEqual(await tried(src.lookupIsbn(ISBN)), ['ISBN_NOT_FOUND', [{ source: 'openlibrary', result: 'empty' }]]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].opts.referrerPolicy, 'no-referrer');
});

test('Google Books is asked next when there is a key, also when Open Library fails', async () => {
  src.setGoogleKey('AIzaTestKey12345');
  for (const first of [{}, 503, () => { throw new TypeError('Failed to fetch'); }]) {
    answer({ [OLH]: first, [GH]: { items: [VOLUME] } });
    assert.equal((await src.lookupIsbn('9786020332956')).draft.title, 'Bumi');
  }
  assert.equal(calls[1].opts.referrerPolicy, 'origin');
  answer({ [OLH]: OL, [GH]: 500 });
  await src.lookupIsbn(ISBN);
  assert.equal(calls.length, 1);
});

test('"not found" is only claimed when every source answered', async () => {
  src.setGoogleKey('k');
  answer({ [OLH]: {}, [GH]: 403 });
  assert.deepEqual(await tried(src.lookupIsbn(ISBN)), ['GOOGLE_KEY_INVALID', [{ source: 'openlibrary', result: 'empty' }, { source: 'googlebooks', result: 'GOOGLE_KEY_INVALID' }]]);
  answer({ [OLH]: 429, [GH]: { totalItems: 0 } });
  assert.equal((await tried(src.lookupIsbn(ISBN)))[0], 'RATE_LIMITED');
  answer({ [OLH]: () => new Response('<html>'), [GH]: {} });
  assert.equal((await tried(src.lookupIsbn(ISBN)))[0], 'UPSTREAM_ERROR');
});

test('leaving the screen cancels the search instead of trying the next source', async () => {
  src.setGoogleKey('k');
  const ctrl = new AbortController();
  answer({ [OLH]: opts => new Promise((_, no) => opts.signal.addEventListener('abort', () => no(opts.signal.reason))), [GH]: {} });
  const p = src.lookupIsbn(ISBN, { signal: ctrl.signal });
  ctrl.abort();
  await assert.rejects(p, { name: 'AbortError' });
  assert.equal(calls.length, 1);
});

test('title search falls back, and pages', async () => {
  src.setGoogleKey('k');
  answer({ [OLH]: { numFound: 41, docs: [DOC, {}] }, [GH]: {} });
  const p = await src.searchTitle(' laut ', { page: 2 });
  assert.deepEqual([p.items.length, p.total, p.totalPages, p.page, p.source], [1, 41, 3, 2, 'openlibrary']);
  answer({ [OLH]: { numFound: 0, docs: [] }, [GH]: { totalItems: 1, items: [VOLUME] } });
  assert.equal((await src.searchTitle('bumi')).source, 'googlebooks');
  answer({ [OLH]: { docs: [] }, [GH]: {} });
  assert.equal((await src.searchTitle('zzz')).total, 0);
  answer({});
  assert.equal((await src.searchTitle('  ')).total, 0);
  assert.equal(calls.length, 0);
});

test('the key never reaches the error log', () => {
  assert.ok(!/AIza|SECRET/.test(redact('gagal https://www.googleapis.com/books/v1/volumes?key=AIzaSECRETSECRET1 dan ?key=SECRET')));
});
