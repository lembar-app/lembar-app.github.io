// Long reviews module: at most one per reading, kept apart so that long texts are not loaded with the shelf (docs/design/04).
import { tx, req } from './store.js';
import { AppError, ErrorCode } from './errors.js';
import * as lib from './library.js';
import { validateLongReview, isEmpty } from './logic/longreview.js';

/** The long review of a reading, or null. */
export const get = async readingId => (await tx(['longReviews'], 'readonly', s => req(s.longReviews.get(readingId)))) ?? null;
export const has = readingId => tx(['longReviews'], 'readonly', async s => await req(s.longReviews.count(readingId)) > 0);

/** Save while it is being written. One with nothing in it is deleted. */
export async function save(readingId, input) {
  const fields = validateLongReview(input);
  await tx(['readings', 'longReviews'], 'readwrite', async s => {
    if (!await req(s.readings.get(readingId))) throw new AppError(ErrorCode.READING_NOT_FOUND, undefined, { id: readingId });
    if (isEmpty(fields)) { await req(s.longReviews.delete(readingId)); return; }
    const old = await req(s.longReviews.get(readingId));
    const now = Date.now();
    await req(s.longReviews.put({ readingId, ...fields, createdAt: old?.createdAt ?? now, updatedAt: now }));
  });
  lib.notify();
}
