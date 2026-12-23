// Hand a file to the reader: save it, or open Android's share menu. Copied from Cinescope 2.2.1 and shortened.

/** One file or several. */
export function canShare(files) {
  try { return Boolean(navigator.share && navigator.canShare?.({ files: [files].flat() })); } catch { return false; }
}

/** Call straight from a tap. True when shared, false when the reader closed the menu. */
export async function share(files) {
  try { await navigator.share({ files: [files].flat() }); return true; } catch (err) {
    if (err?.name === 'AbortError') return false;
    throw err;
  }
}

export function save(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Save one after the other: a browser drops downloads that start at the same moment. */
export async function saveAll(files) {
  for (const f of files) { save(f); await new Promise(r => setTimeout(r, 350)); }
}
