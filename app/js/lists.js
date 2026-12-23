// Lists module: the only writer of lists, except when a book is deleted with everything on it (docs/design/05).
import { tx, req } from './store.js';
import { AppError, ErrorCode } from './errors.js';
import * as lib from './library.js';
import { invalid } from './logic/rules.js';
import { validateList, place, LIST_MAX } from './logic/list.js';

const need = async (s, id) => (await req(s.lists.get(id))) || (() => { throw new AppError(ErrorCode.LIST_NOT_FOUND, undefined, { id }); })();

/** @param {{ title: string, kind: 'ranked'|'plain' }} input @param {string} [bookId] its first book */
export async function create(input, bookId = null) {
  const now = Date.now();
  const list = { id: crypto.randomUUID(), ...validateList(input), items: bookId ? [bookId] : [], createdAt: now, updatedAt: now };
  await tx(['lists'], 'readwrite', s => req(s.lists.add(list)));
  lib.notify();
  return list;
}

/** Read, change and write one list in one transaction, so quick changes after each other never lose one. */
async function change(listId, how) {
  const done = await tx(['books', 'lists'], 'readwrite', async s => {
    const cur = await need(s, listId);
    const next = { ...cur, ...await how(cur, s), updatedAt: Date.now() };
    await req(s.lists.put(next));
    return { cur, next };
  });
  lib.notify();
  return done;
}

export const update = async (listId, input) => (await change(listId, cur => validateList({ ...cur, ...input }))).next;

/** Add a book, or move one that is already in the list. */
export async function put(listId, bookId, index) {
  await change(listId, async (cur, s) => {
    if (!await req(s.books.get(bookId))) throw new AppError(ErrorCode.BOOK_NOT_FOUND, undefined, { id: bookId });
    const items = place(cur.items, bookId, index);
    if (items.length > LIST_MAX) throw invalid({ items: `maksimal ${LIST_MAX} buku` });
    return { items };
  });
}

/** Take a book out of the list. `undo()` puts it back in its place. */
export async function take(listId, bookId) {
  const { cur } = await change(listId, list => ({ items: list.items.filter(id => id !== bookId) }));
  const index = cur.items.indexOf(bookId);
  return { undo: async () => { if (index >= 0) await put(listId, bookId, index); } };
}

export async function remove(listId) {
  const gone = await tx(['lists'], 'readwrite', async s => { const list = await need(s, listId); await req(s.lists.delete(listId)); return list; });
  lib.notify();
  return {
    undo: async () => {
      await tx(['books', 'lists'], 'readwrite', async s => {
        const here = new Set(await req(s.books.getAllKeys()));      // a book may have been deleted in between
        await req(s.lists.add({ ...gone, items: gone.items.filter(id => here.has(id)) }));
      });
      lib.notify();
    },
  };
}

/** The books of a list with the rating each is known by, in order. */
const entriesOf = (list, views) => list.items.flatMap(id => { const v = views.get(id); return v ? [{ book: v.book, rating: v.rating }] : []; });
const allViews = async () => new Map((await lib.listBooks({ limit: Infinity })).items.map(v => [v.book.id, v]));

export async function get(listId) {
  const [list, views] = await Promise.all([tx(['lists'], 'readonly', s => need(s, listId)), allViews()]);
  return { list, entries: entriesOf(list, views) };
}

/** Every list, the last changed first. */
export async function all() {
  const [lists, views] = await Promise.all([tx(['lists'], 'readonly', s => req(s.lists.getAll())), allViews()]);
  return lists.sort((a, b) => b.updatedAt - a.updatedAt).map(list => ({ list, entries: entriesOf(list, views) }));
}
