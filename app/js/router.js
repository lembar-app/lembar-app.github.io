// Hash router (docs/design/05-api-design.md, section A). Pattern from Cinescope 2.2.1.
// Routes are added here together with the step that builds their page. ":x" is one id.
const ROUTES = {
  home: '#/beranda',
  shelf: '#/rak',
  add: '#/tambah',
  scan: '#/tambah/scan',
  manual: '#/tambah/manual',
  book: '#/buku/:bookId',
  editBook: '#/buku/:bookId/ubah',
  reading: '#/putaran/:readingId',
  editReading: '#/putaran/:readingId/ubah',
  review: '#/putaran/:readingId/nilai',
  longReview: '#/putaran/:readingId/ulasan',
  slides: '#/putaran/:readingId/ulasan/slide',
  bookQuote: '#/buku/:bookId/kutipan/baru',
  lists: '#/list',
  list: '#/list/:listId',
  listCard: '#/list/:listId/story',
  month: '#/bulan',
  monthOf: '#/bulan/:month',
  monthCard: '#/bulan/:month/story',
  stats: '#/statistik',
  statsOf: '#/statistik/:year',
  quotes: '#/kutipan',
  newQuote: '#/kutipan/baru',
  editQuote: '#/kutipan/:quoteId/ubah',
  readingCard: '#/story/putaran/:readingId',
  quoteCard: '#/story/kutipan/:quoteId',
  settings: '#/pengaturan',
};
const ID = /^[\w-]{1,64}$/;

/** @returns {{ name: string, params: Record<string, string>, redirected: boolean }} unknown addresses go to Beranda */
export function parseRoute(hash) {
  const parts = String(hash || '').split('?')[0].replace(/\/+$/, '').split('/');
  for (const [name, pattern] of Object.entries(ROUTES)) {
    const want = pattern.split('/');
    if (want.length !== parts.length) continue;
    const params = {};
    if (want.every((w, i) => (w[0] === ':' ? ID.test(parts[i]) && (params[w.slice(1)] = parts[i]) : w === parts[i]))) return { name, params, redirected: false };
  }
  return { name: 'home', params: {}, redirected: true };
}

export function href(name, params = {}) {
  if (!Object.hasOwn(ROUTES, name)) throw new Error(`href(): unknown route "${name}"`);
  return ROUTES[name].replace(/:(\w+)/g, (_, k) => {
    if (!ID.test(params[k] ?? '')) throw new Error(`href(): bad "${k}" for "${name}"`);
    return params[k];
  });
}

/** Go to a page. `replace` leaves the current page out of the history, so Back does not return to it. */
export function go(name, params, { replace = false } = {}) {
  replace ? location.replace(href(name, params)) : location.assign(href(name, params));
}

/** Leave a finished form. Going back, when it was opened from that page, keeps the page out of the history twice.
 *  A form about one reading can be opened from the book or from the page of that reading. */
export function leave(name, params, opener) {
  opener === name || (name === 'book' && opener === 'reading') ? history.back() : go(name, params, { replace: true });
}

export function startRouter(onRoute) {
  const run = () => {
    const route = parseRoute(location.hash);
    if (route.redirected) history.replaceState(null, '', href('home'));
    onRoute(route);
  };
  addEventListener('hashchange', run);
  run();
}
