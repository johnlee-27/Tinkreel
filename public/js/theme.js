// Light or dark. Runs before the page is drawn, so it never flashes the wrong one.
const Look = (() => {
  const sys = matchMedia('(prefers-color-scheme:dark)'); let pick = 'auto'; try { pick = localStorage.getItem('look') || 'auto'; } catch {}
  const put = () => { const d = pick === 'auto' ? sys.matches : pick === 'dark'; document.documentElement.dataset.theme = d ? 'dark' : 'light'; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = d ? '#0c1716' : '#dfeeea'; };
  sys.addEventListener('change', put); put();
  return { get pick() { return pick; }, get dark() { return document.documentElement.dataset.theme === 'dark'; }, set(v) { pick = v; try { v === 'auto' ? localStorage.removeItem('look') : localStorage.setItem('look', v); } catch {} put(); } };
})();
