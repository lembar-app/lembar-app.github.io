// Light, dark, or as the phone says. A plain script in <head>, not a module, so the first paint already has the right colours.
(() => {
  const KEY = 'lembar.theme';
  const BAR = { light: '#e6d5f1', dark: '#4a3856' };      // --band in app.css
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  const get = () => { try { const v = localStorage.getItem(KEY); return v in BAR ? v : 'auto'; } catch { return 'auto'; } };
  function apply(theme) {
    if (theme === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    metas.forEach(m => { m.content = BAR[theme] ?? BAR[m.media.includes('dark') ? 'dark' : 'light']; });
  }
  apply(get());
  window.lembarTheme = {
    get,
    set(theme) { try { theme === 'auto' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, theme); } catch { /* until the app closes */ } apply(theme); },
  };
})();
