// Quotes module: the only writer of quotes, except when a book is deleted with everything on it (docs/design/05).
import { tx, req } from './store.js';
import { AppError, ErrorCode } from './errors.js';
import * as lib from './library.js';
import { paginate } from './logic/rules.js';
import { validateQuote, filterQuotes } from './logic/quotes.js';

const missing = id => new AppError(ErrorCode.QUOTE_NOT_FOUND, undefined, { id });
const book = async (s, id) => (await req(s.books.get(id))) || (() => { throw new AppError(ErrorCode.BOOK_NOT_FOUND, undefined, { id }); })();

export async function add({ bookId, ...input }) {
  const quote = await tx(['books', 'quotes'], 'readwrite', async s => {
    const fields = validateQuote(input, (await book(s, bookId)).totalPages);
    const now = Date.now();
    const q = { id: crypto.randomUUID(), bookId, ...fields, createdAt: now, updatedAt: now };
    await req(s.quotes.add(q));
    return q;
  });
  lib.notify();
  return quote;
}

export async function update(quoteId, input) {
  const quote = await tx(['books', 'quotes'], 'readwrite', async s => {
    const cur = await req(s.quotes.get(quoteId));
    if (!cur) throw missing(quoteId);
    const next = { ...cur, ...validateQuote({ ...cur, ...input }, (await book(s, cur.bookId)).totalPages), updatedAt: Date.now() };
    await req(s.quotes.put(next));
    return next;
  });
  lib.notify();
  return quote;
}

export async function remove(quoteId) {
  const gone = await tx(['quotes'], 'readwrite', async s => {
    const q = await req(s.quotes.get(quoteId));
    if (!q) throw missing(quoteId);
    await req(s.quotes.delete(quoteId));
    return q;
  });
  lib.notify();
  const undo = async () => {
    await tx(['books', 'quotes'], 'readwrite', async s => { await book(s, gone.bookId); await req(s.quotes.put(gone)); });
    lib.notify();
  };
  return { undo };
}

export async function get(quoteId) {
  const quote = await tx(['quotes'], 'readonly', s => req(s.quotes.get(quoteId)));
  if (!quote) throw missing(quoteId);
  return { quote, book: (await lib.allBooks()).get(quote.bookId) };
}

/** @returns {Promise<{ items: { quote: object, book: object }[], total: number }>} newest first */
export async function list({ page, limit, q, bookId } = {}) {
  const [found, books] = await Promise.all([
    tx(['quotes'], 'readonly', s => req(bookId ? s.quotes.index('byBook').getAll(bookId) : s.quotes.getAll())), lib.allBooks()]);
  return paginate(filterQuotes(found.filter(x => books.has(x.bookId)).map(quote => ({ quote, book: books.get(quote.bookId) })), q), { page, limit });
}
