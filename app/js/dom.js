// Minimal DOM builder. Never parses HTML: all text becomes text nodes (docs/design/08 S1).
// Copied from Cinescope 2.2.1; icon set is Lembar's own.

const FORBIDDEN = new Set(['innerHTML', 'outerHTML', 'srcdoc']);

/**
 * Create an element.
 * @param {string} tag
 * @param {Record<string, any>|null} [attrs] class, style (object; `--name` keys set custom properties), dataset (object),
 *   on<Event> (function), boolean attributes (true/false), other attributes (string/number).
 * @param {...any} children strings, numbers, Nodes, arrays, null/false (skipped)
 * @returns {HTMLElement}
 */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (FORBIDDEN.has(key)) throw new Error(`h(): attribute "${key}" is not allowed`);
    if (value == null || value === false) continue;
    if (key === 'class') el.className = Array.isArray(value) ? value.filter(Boolean).join(' ') : value;
    else if (key === 'style') for (const [k, v] of Object.entries(value)) k.startsWith('--') ? el.style.setProperty(k, v) : (el.style[k] = v);
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (value === true) el.setAttribute(key, '');
    else el.setAttribute(key, String(value));
  }
  append(el, children);
  return el;
}

/** Append children (same rules as h) to a parent. */
export function append(parent, children) {
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return parent;
}

/** Replace all children of a parent. */
export function mount(parent, ...children) {
  parent.replaceChildren();
  return append(parent, children);
}

/** Icon paths are static, trusted strings. */
const ICONS = {
  home: 'M4 11 12 4l8 7v9H4z',
  shelf: 'M5 4h4v16H5zM10 4h4v16h-4zM15.5 5l3.500-1 3 15-3.500 1z',
  plus: 'M12 5v14M5 12h14',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  quote: 'M5 6h5v6q0 5-4 6M14 6h5v6q0 5-4 6',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  grip: 'M5 8h14M5 12h14M5 16h14',
  scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8v8M11 8v8M13.5 8v8M16 8v8',
};

export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'icon');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', ICONS[name] || '');
  svg.append(path);
  return svg;
}
