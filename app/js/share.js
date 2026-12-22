// Hand a file to the reader: save it, or open Android's share menu. Copied from Cinescope 2.2.1 and shortened.

export function canShare(file) {
  try { return Boolean(navigator.share && navigator.canShare?.({ files: [file] })); } catch { return false; }
}

/** Call straight from a tap. True when shared, false when the reader closed the menu. */
export async function share(file) {
  try { await navigator.share({ files: [file] }); return true; } catch (err) {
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
