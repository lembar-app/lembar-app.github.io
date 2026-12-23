// App entry: builds the shell and shows the view for the current route.
import { h, mount, icon } from './dom.js';
import { startRouter, href } from './router.js';
import { installGlobalHandlers, logError } from './errorlog.js';
import * as pwa from './pwa.js';
import { APP_VERSION } from '../version.js';
import { settingsView } from './views/settings.js';
import { quotesView, quoteFormView } from './views/quotes.js';
import { reviewView } from './views/review.js';
import { readingCardView, quoteCardView, monthCardView, listCardView } from './views/card.js';
import { homeView } from './views/home.js';
import { tx, req } from './store.js';
import { monthView } from './views/month.js';
import { listsView, listView } from './views/lists.js';
import { longReviewView, slidesView } from './views/longreview.js';
import { statsView } from './views/stats.js';
import { addView } from './views/add.js';
import { scanView } from './views/scan.js';
import { manualView, editBookView } from './views/bookform.js';
import { shelfView } from './views/shelf.js';
import { bookView, editReadingView } from './views/book.js';

installGlobalHandlers();

const VIEWS = { home: homeView, shelf: shelfView, add: addView, scan: scanView, manual: manualView, book: bookView, reading: bookView, editBook: editBookView, editReading: editReadingView, review: reviewView, longReview: longReviewView, slides: slidesView, bookQuote: quoteFormView, newQuote: quoteFormView, editQuote: quoteFormView, lists: listsView, list: listView, listCard: listCardView, month: monthView, monthOf: monthView, monthCard: monthCardView, stats: statsView, statsOf: statsView, quotes: quotesView, readingCard: readingCardView, quoteCard: quoteCardView, settings: settingsView };
const TABS = [
  { name: 'shelf', label: 'Rak', icon: 'shelf', match: ['shelf', 'book', 'reading', 'editBook', 'editReading', 'review', 'longReview', 'slides', 'bookQuote', 'readingCard', 'lists', 'list', 'listCard'] },
  { name: 'home', label: 'Beranda', icon: 'home', match: ['home', 'settings'] },
  { name: 'add', label: 'Tambah buku', icon: 'plus', match: ['add', 'scan', 'manual'] },
  { name: 'month', label: 'Jejak Baca', icon: 'calendar', match: ['month', 'monthOf', 'monthCard', 'stats', 'statsOf'] },
  { name: 'quotes', label: 'Kutipan', icon: 'quote', match: ['quotes', 'newQuote', 'editQuote', 'quoteCard'] },
];

const backBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Kembali', onclick: () => (history.length > 1 ? history.back() : (location.hash = href('home'))) }, icon('back'));
const titleEl = h('h1');
const action = h('a', { class: 'link bar-link' });      // the one other page a view may point to
const gear = h('a', { class: 'icon-btn', href: href('settings'), 'aria-label': 'Pengaturan' }, icon('settings'));
const main = h('main', { id: 'view', tabindex: '-1' });
const tabs = TABS.map(t => h('a', { href: href(t.name), class: t.name === 'add' && 'tab-add', 'aria-label': t.label }, h('span', null, icon(t.icon))));      // no visible text: the label is for screen readers

const nav = h('nav', { class: 'tabs', 'aria-label': 'Menu utama' }, tabs);

document.body.replaceChildren(h('header', { class: 'bar' }, backBtn, titleEl, action, gear), main, nav);
document.documentElement.dataset.version = APP_VERSION;

// Leftovers of the test panels in Langkah 01-03.
try { localStorage.removeItem('lembar.scanTest'); indexedDB.deleteDatabase('lembar-uji'); } catch { /* nothing to clean */ }

let current = null;
let from = null;
startRouter(route => {
  current?.dispose?.();        // views that hold something (camera, pictures) let go of it here
  // `from` is the page just left, also on Back. `opener` is the page this one was opened from; it is kept in the
  // history entry, so it is still known after Android reloads the page.
  if (!history.state) history.replaceState({ opener: from }, '');
  current = VIEWS[route.name](route.params, { from, opener: history.state.opener });
  from = route.name;
  titleEl.textContent = current.title;
  document.title = route.name === 'home' ? 'Lembar' : `${current.title} · Lembar`;
  backBtn.hidden = !current.back;
  gear.hidden = route.name !== 'home';
  action.hidden = !current.action;
  if (current.action) { action.textContent = current.action.text; action.href = current.action.href; }
  TABS.forEach((t, i) => (t.match.includes(route.name) ? tabs[i].setAttribute('aria-current', 'page') : tabs[i].removeAttribute('aria-current')));
  mount(main, current.body);
  main.focus({ preventScroll: true });
  scrollTo(0, 0);
  current.shown?.();
});

// The focus timer of 1.0 was taken out in 1.1: forget one that was still running, and its settings.
tx(['meta'], 'readwrite', s => req(s.meta.delete('activeTimer'))).catch(() => {});
try { for (const k of ['timerSound', 'keepAwake']) localStorage.removeItem(`lembar.${k}`); } catch { /* nothing to clean */ }
pwa.start().catch(err => logError(err, { where: 'pwa' }));
