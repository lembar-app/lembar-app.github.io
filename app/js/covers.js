// Covers: the only writer of the "covers" store (docs/design/03 "Cover", 08 S5 and S9).
import { tx, req } from './store.js';
import { AppError, ErrorCode } from './errors.js';
import { invalid, isCoverUrl } from './logic/rules.js';
import { notify } from './library.js';

const LONGEST = 1200;             // px, longest side that is stored
const TIMEOUT_MS = 20_000;        // archive.org is often slow, and nobody waits for it
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);      // never SVG

async function draw(blob) {
  const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  try {
    const k = Math.min(1, LONGEST / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * k));
    canvas.height = Math.max(1, Math.round(bmp.height * k));
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const dot = document.createElement('canvas');
    dot.width = dot.height = 1;
    const c = dot.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(canvas, 0, 0, 1, 1);
    const color = `#${[...c.getImageData(0, 0, 1, 1).data.slice(0, 3)].map(v => v.toString(16).padStart(2, '0')).join('')}`;
    return { canvas, width: canvas.width, height: canvas.height, color, scaled: k < 1 };
  } finally { bmp.close(); }
}
const toJpeg = canvas => new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/jpeg', 0.86));

/** Download one Open Library cover. Null when there is none. Google covers cannot be downloaded (no CORS). */
export async function download(url, { signal } = {}) {
  if (!isCoverUrl(url) || new URL(url).host !== 'covers.openlibrary.org') return null;
  const limit = AbortSignal.timeout(TIMEOUT_MS);
  let res;
  try { res = await fetch(url, { signal: signal ? AbortSignal.any([signal, limit]) : limit, credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch {
    if (signal?.aborted) throw signal.reason;
    throw new AppError(limit.aborted ? ErrorCode.NETWORK_TIMEOUT : ErrorCode.NETWORK_OFFLINE);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new AppError(ErrorCode.UPSTREAM_ERROR, undefined, { status: res.status });
  const blob = await res.blob();
  if (!TYPES.has(blob.type)) return null;
  const pic = await draw(blob).catch(() => null);
  if (!pic || pic.width < 20 || pic.height < 20) return null;      // Open Library answers "no cover" with a 1×1 image
  return { blob: pic.scaled ? await toJpeg(pic.canvas) : blob, width: pic.width, height: pic.height, color: pic.color };
}

const byIsbn = isbn13 => `https://covers.openlibrary.org/b/isbn/${isbn13}-L.jpg?default=false`;

async function save(bookId, cover, origin) {
  const saved = await tx(['books', 'covers'], 'readwrite', async s => {
    if (!(await req(s.books.get(bookId)))) throw new AppError(ErrorCode.BOOK_NOT_FOUND, undefined, { id: bookId });
    const old = await req(s.covers.get(bookId));
    if (origin !== 'user' && old?.origin === 'user') return old;      // a download never replaces the user's photo
    const now = Date.now();
    const next = { bookId, ...cover, origin, createdAt: old?.createdAt ?? now, updatedAt: now };
    await req(s.covers.put(next));
    return next;
  });
  notify();
  return saved;
}

/** Fetch and store a saved book's cover. Null when no source has one; a Google book is tried by ISBN. */
export async function fetchFor(bookId, { signal } = {}) {
  const book = await tx(['books'], 'readonly', s => req(s.books.get(bookId)));
  if (!book) throw new AppError(ErrorCode.BOOK_NOT_FOUND, undefined, { id: bookId });
  const cover = (await download(book.coverUrl, { signal })) || (book.isbn13 && await download(byIsbn(book.isbn13), { signal }));
  return cover ? save(bookId, cover, 'openlibrary') : null;
}

/** Store the user's own photo. It is redrawn, which drops its metadata, GPS included (S9). */
export async function setPhoto(bookId, file) {
  const pic = file?.type !== 'image/svg+xml' && await draw(file).catch(() => null);
  if (!pic) throw invalid({ photo: 'gambar tidak bisa dibuka' });
  return save(bookId, { blob: await toJpeg(pic.canvas), width: pic.width, height: pic.height, color: pic.color }, 'user');
}

export const get = async bookId => (await tx(['covers'], 'readonly', s => req(s.covers.get(bookId)))) ?? null;
export async function remove(bookId) { await tx(['covers'], 'readwrite', s => req(s.covers.delete(bookId))); notify(); }
