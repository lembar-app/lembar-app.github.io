// Hash router (docs/design/05-api-design.md, section A). Pattern from Cinescope 2.2.1.
// Routes are added here together with the step that builds their page.
const ROUTES = {
  home: '#/beranda',
  shelf: '#/rak',
  add: '#/tambah',
  scan: '#/tambah/scan',
  month: '#/bulan',
  quotes: '#/kutipan',
  settings: '#/pengaturan',
};

/** @returns {{ name: string, params: Record<string, string>, redirected: boolean }} unknown addresses go to Beranda */
export function parseRoute(hash) {
  const path = String(hash || '').split('?')[0].replace(/\/+$/, '');
  const name = Object.keys(ROUTES).find(n => ROUTES[n] === path);
  return name ? { name, params: {}, redirected: false } : { name: 'home', params: {}, redirected: true };
}

export function href(name) {
  if (!Object.hasOwn(ROUTES, name)) throw new Error(`href(): unknown route "${name}"`);
  return ROUTES[name];
}

export function startRouter(onRoute) {
  const run = () => {
    const route = parseRoute(location.hash);
    if (route.redirected) history.replaceState(null, '', href('home'));
    onRoute(route);
  };
  addEventListener('hashchange', run);
  run();
}
