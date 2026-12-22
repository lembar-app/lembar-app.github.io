// IndexedDB wrapper for database "lembar" (docs/design/04-database-design.md).
// Copied from Cinescope 2.2.1 and adapted: Lembar's schema, a full-storage error, a switchable database name.
import { AppError, ErrorCode } from './errors.js';

export const DB_NAME = 'lembar';
export const SCHEMA_VERSION = 1;
export const STORES = Object.freeze(['books', 'readings', 'sessions', 'quotes', 'longReviews', 'lists', 'covers', 'meta']);

/** Ordered migrations: index i upgrades version i to i+1 inside the versionchange transaction, so a failure undoes it all. */
export const MIGRATIONS = [
  db => {
    db.createObjectStore('books', { keyPath: 'id' }).createIndex('byIsbn', 'isbn13', { unique: true });
    db.createObjectStore('readings', { keyPath: 'id' }).createIndex('byBook', 'bookId');
    const sessions = db.createObjectStore('sessions', { keyPath: 'id' });
    sessions.createIndex('byReading', ['readingId', 'date', 'createdAt']);
    sessions.createIndex('byDate', 'date');
    db.createObjectStore('quotes', { keyPath: 'id' }).createIndex('byBook', 'bookId');
    db.createObjectStore('longReviews', { keyPath: 'readingId' });
    db.createObjectStore('lists', { keyPath: 'id' });
    db.createObjectStore('covers', { keyPath: 'bookId' });
    db.createObjectStore('meta', { keyPath: 'key' });
  },
];

let dbName = DB_NAME;
let dbPromise = null;

/** Raw IndexedDB errors become AppErrors, so views only ever show one kind. */
export function storageError(err) {
  if (err instanceof AppError) return err;
  const code = err?.name === 'QuotaExceededError' ? ErrorCode.STORAGE_FULL : ErrorCode.STORAGE_FAILED;
  return new AppError(code, undefined, { cause: String(err) });
}

/** Open (and upgrade) the database once per page. */
export function openDB() {
  if (dbPromise) return dbPromise;
  const opening = new Promise((resolve, reject) => {
    let request;
    try { request = indexedDB.open(dbName, SCHEMA_VERSION); } catch (e) { reject(storageError(e)); return; }
    request.onupgradeneeded = ev => {
      for (let v = ev.oldVersion; v < SCHEMA_VERSION; v++) MIGRATIONS[v](request.result, request.transaction);
    };
    request.onsuccess = () => {
      const db = request.result;
      const forget = () => { if (dbPromise === opening) dbPromise = null; };
      db.onversionchange = () => { db.close(); forget(); };      // a newer version in another tab may upgrade
      db.onclose = forget;                                       // closed by the browser: reopen on the next call
      resolve(db);
    };
    request.onerror = () => reject(storageError(request.error));
    request.onblocked = () => reject(new AppError(ErrorCode.STORAGE_FAILED, 'Tutup tab Lembar lain lalu muat ulang.', { cause: 'blocked' }));
  });
  dbPromise = opening;
  opening.catch(() => { if (dbPromise === opening) dbPromise = null; });
  return opening;
}

/** Promise for a single IDBRequest. */
export function req(r) {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

/**
 * Run fn inside one transaction; resolves with fn's result after the transaction commits.
 * If fn throws or a request fails, nothing of it is written. fn may only await requests of this transaction.
 * @template T
 * @param {string[]} stores
 * @param {'readonly'|'readwrite'} mode
 * @param {(stores: Record<string, IDBObjectStore>) => Promise<T>|T} fn
 * @returns {Promise<T>}
 */
export async function tx(stores, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    let t;
    try { t = db.transaction(stores, mode); } catch (e) { reject(storageError(e)); return; }
    let result;
    let failed = null;
    t.oncomplete = () => (failed ? reject(storageError(failed)) : resolve(result));
    t.onabort = () => reject(storageError(failed || t.error));
    Promise.resolve()
      .then(() => fn(Object.fromEntries(stores.map(s => [s, t.objectStore(s)]))))
      .then(r => { result = r; }, err => {
        failed = err;
        try { t.abort(); } catch { /* already finished */ }
      });
  });
}

/** Close and forget the connection. */
export async function closeDB() {
  const db = await dbPromise?.catch(() => null);
  db?.close();
  dbPromise = null;
}

/** Point the app at another database. Only the storage check uses this, so it never touches real data. */
export async function useDatabase(name = DB_NAME) {
  await closeDB();
  dbName = name;
}
