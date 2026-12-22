// The book being added. Kept in sessionStorage as it is typed: taking a cover photo can make Android close the
// browser, and typed data must survive that (docs/design/07, K7). The photo itself is not kept.
const KEY = 'lembar.draft';
let current = null;      // { draft, origin: 'found'|'missing'|'manual', values?: Record<string,string> }

export function setDraft(draft, origin) { current = { draft, origin }; persist(); }
export function getDraft() {
  if (!current) try { current = JSON.parse(sessionStorage.getItem(KEY)); } catch { /* start empty */ }
  return current?.draft ? current : null;
}
export function keepValues(values) { if (current) { current.values = values; persist(); } }
export function clearDraft() { current = null; try { sessionStorage.removeItem(KEY); } catch { /* nothing stored */ } }
function persist() { try { sessionStorage.setItem(KEY, JSON.stringify(current)); } catch { /* still in memory */ } }

/** Unsaved values of one form, for the same reason: a review being written must survive Android closing the browser. */
export function formDraft(name) {
  const key = `lembar.form.${name}`;
  return {
    read() { try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; } },
    write(values) { try { sessionStorage.setItem(key, JSON.stringify(values)); } catch { /* still on screen */ } },
    clear() { try { sessionStorage.removeItem(key); } catch { /* nothing stored */ } },
  };
}
