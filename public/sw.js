// Keeps the app on the phone, so it opens at once and works with no signal.
const V = '74529f3834';
const SHELL = ['/', '/style.css', '/viewer.css', '/robot.webp', '/joint.webp', '/manifest.webmanifest', '/icons/icon.svg', '/icons/badge.png', '/fonts/head.woff2', '/fonts/figtree.woff2', '/fonts/figtree-rs.woff2', '/fonts/mono.woff2', ...['theme', 'check', 'proof', 'draw', 'core', 'sync', 'viewer', 'share3d', 'tinker', 'made', 'views', 'film', 'app', 'pcb', 'pcbfiles', 'kicad', 'cad', 'makeprompt', 'pcb-work', 'safety', 'community', 'profile', 'levels', 'alerts', 'past'].map(f => `/js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open('app-' + V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
// A page that opened from the copy before this one loads again, so nobody is left looking at the old version.
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(n => n.startsWith('app-') && n !== 'app-' + V); await Promise.all(old.map(n => caches.delete(n))); await self.clients.claim();
  if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) try { c.navigate(c.url).catch(() => {}); } catch {}
})()));
self.addEventListener('message', e => { if (e.data === 'forget') e.waitUntil(caches.delete('mine')); });
// An alert from this site's own server. Tapping it opens the project or the post it is about, in the window that is already there if there is one.
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json() || {}; } catch {} const t = (v, n) => String(v || '').slice(0, n);
  e.waitUntil(self.registration.showNotification(t(m.t, 80) || 'Tinkreel', { body: t(m.b, 140), tag: t(m.g, 60) || 'tinkreel', icon: '/icons/192.png', badge: '/icons/badge.png', data: /^#((idea|post)-[\w-]{1,48}|settings)$/.test(m.u) ? m.u : '#dash' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const to = e.notification.data || '#dash';
  e.waitUntil((async () => { const c = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find(x => new URL(x.url).pathname === '/'); if (!c) return self.clients.openWindow('/' + to); c.postMessage({ go: to }); return c.focus().catch(() => self.clients.openWindow('/' + to)); })());
});
const keep = async (name, req, res) => { if (res.ok) (await caches.open(name)).put(req, res.clone()); return res; };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate' && !u.pathname.startsWith('/api/')) return e.respondWith(caches.match('/', { cacheName: 'app-' + V }).then(r => r || fetch(e.request)));
  if (u.pathname === '/api/pic') return e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(x => keep('mine', e.request, x))));
  if (u.pathname === '/api/pack') return e.respondWith(fetch(e.request).then(x => keep('mine', e.request, x)).catch(() => caches.match(e.request).then(r => r || Response.error())));
  if (u.pathname.startsWith('/api/')) return;
  e.respondWith(caches.match(u.pathname, { cacheName: 'app-' + V }).then(r => r || fetch(e.request).then(x => /^\/(vendor|icons)\//.test(u.pathname) ? keep('app-' + V, u.pathname, x) : x)));
});
