// Book data from Open Library, then Google Books when the user has a key (docs/design/03, 05, 07 K15 and K18).
import { AppError, ErrorCode } from './errors.js';
import { fromOpenLibraryIsbn, fromOpenLibrarySearch, fromGoogle, fromGoogleIsbn } from './logic/sources.js';

export const TIMEOUT_MS = 8000;
const PAGE_SIZE = 20;
const KEY = 'lembar.googleKey';
const OPEN_LIBRARY = 'https://openlibrary.org';
const GOOGLE = 'https://www.googleapis.com/books/v1/volumes';
const SEARCH_FIELDS = 'key,title,author_name,first_publish_year,number_of_pages_median,cover_i,editions,editions.key,editions.title,editions.isbn,editions.publisher,editions.publish_date';

export function googleKey() { try { return localStorage.getItem(KEY) || null; } catch { return null; } }
/** Save the key on this device only, or remove it with null. */
export function setGoogleKey(key) { key ? localStorage.setItem(KEY, key) : localStorage.removeItem(KEY); }

async function getJson(url, { signal, google = false } = {}) {
  const limit = AbortSignal.timeout(TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
      credentials: 'omit',
      // Google can only check a key's site restriction when it sees the origin (S10); nobody else gets it.
      referrerPolicy: google ? 'origin' : 'no-referrer',
    });
    if (res.status === 429) throw new AppError(ErrorCode.RATE_LIMITED);
    if (google && (res.status === 400 || res.status === 403)) throw new AppError(ErrorCode.GOOGLE_KEY_INVALID, undefined, { status: res.status });
    if (!res.ok) throw new AppError(ErrorCode.UPSTREAM_ERROR, undefined, { status: res.status });
    return await res.json();
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (signal?.aborted) throw signal.reason;
    if (limit.aborted) throw new AppError(ErrorCode.NETWORK_TIMEOUT);
    if (err instanceof SyntaxError) throw new AppError(ErrorCode.UPSTREAM_ERROR);
    throw new AppError(ErrorCode.NETWORK_OFFLINE);      // fetch gives no reason, and never the address (S12)
  }
}

const google = (params, { key = googleKey(), signal } = {}) => getJson(`${GOOGLE}?${new URLSearchParams({ ...params, key })}`, { signal, google: true });

const BY_ISBN = {
  openlibrary: async (isbn13, opts) => fromOpenLibraryIsbn(isbn13, await getJson(`${OPEN_LIBRARY}/api/books?bibkeys=ISBN:${isbn13}&format=json&jscmd=data`, opts)),
  googlebooks: async (isbn13, opts) => fromGoogleIsbn(isbn13, await google({ q: `isbn:${isbn13}`, maxResults: 5 }, opts)),
};
const BY_TITLE = {
  openlibrary: async (q, page, opts) => {
    const d = await getJson(`${OPEN_LIBRARY}/search.json?${new URLSearchParams({ q, page, limit: PAGE_SIZE, fields: SEARCH_FIELDS })}`, opts);
    return { drafts: (Array.isArray(d?.docs) ? d.docs : []).map(fromOpenLibrarySearch), total: d?.numFound };
  },
  googlebooks: async (q, page, opts) => {
    const d = await google({ q, startIndex: (page - 1) * PAGE_SIZE, maxResults: PAGE_SIZE }, opts);
    return { drafts: (Array.isArray(d?.items) ? d.items : []).map(fromGoogle), total: d?.totalItems };
  },
};

/** The sources that can be asked now, in order. */
export const available = () => (googleKey() ? ['openlibrary', 'googlebooks'] : ['openlibrary']);

/**
 * Ask each source in turn until one has the answer. A failing source does not stop the next one.
 * @returns {Promise<{ found: any, tried: { source: string, result: string }[] }>} result: 'found', 'empty' or an error code
 */
async function askInTurn(sources, ask, signal) {
  const tried = [];
  let failure = null;
  for (const source of sources) {
    try {
      const found = await ask(source);
      tried.push({ source, result: found ? 'found' : 'empty' });
      if (found) return { found, tried };
    } catch (err) {
      if (signal?.aborted) throw signal.reason;
      failure ||= err;
      tried.push({ source, result: err.code || ErrorCode.UPSTREAM_ERROR });
    }
  }
  if (failure) { failure.details = { ...failure.details, tried }; throw failure; }      // "not there" is only certain when all answered
  return { found: null, tried };
}

/**
 * Find a book by ISBN.
 * @throws {AppError} ISBN_NOT_FOUND when every source answered "no"; otherwise the first failure. Both carry details.tried.
 */
export async function lookupIsbn(isbn13, { signal, sources = available() } = {}) {
  const { found, tried } = await askInTurn(sources, s => BY_ISBN[s](isbn13, { signal }), signal);
  if (!found) throw new AppError(ErrorCode.ISBN_NOT_FOUND, undefined, { tried });
  return { draft: found, tried };
}

/** Search by title or author. Google Books is asked when Open Library has nothing or fails, or when named in `sources`. */
export async function searchTitle(q, { page = 1, signal, sources = available() } = {}) {
  const query = String(q ?? '').trim().slice(0, 200);
  const none = { items: [], page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1, source: null };
  if (!query) return none;
  const { found } = await askInTurn(sources, async source => {
    const { drafts, total } = await BY_TITLE[source](query, page, { signal });
    const items = drafts.filter(Boolean);
    if (!items.length) return null;
    const n = Number.isInteger(total) ? total : items.length;
    return { items, page, limit: PAGE_SIZE, total: n, totalPages: Math.max(1, Math.ceil(n / PAGE_SIZE)), source };
  }, signal);
  return found ?? none;
}

/** Resolves when Google accepts the key; throws GOOGLE_KEY_INVALID or a network error otherwise. */
export async function testGoogleKey(key, { signal } = {}) {
  await google({ q: 'isbn:9786020332956', maxResults: 1 }, { key, signal });
}
