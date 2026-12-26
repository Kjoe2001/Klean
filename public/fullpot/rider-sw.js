/* FullPot Riders service worker: makes the rider app installable and keeps it opening on a weak signal.
   Pages and app files: network first, last good copy if offline. The API and map tiles are never cached. */
const CACHE = 'fp-rider-v1';
const SHELL = ['/fullpot/rider', '/fullpot/js/rider.js', '/fullpot/js/rider-map.js', '/fullpot/vendor/leaflet.js', '/fullpot/vendor/leaflet.css', '/fullpot/img/fp-logo.svg', '/fullpot/img/rider-icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => null)); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('fp-rider-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (!(u.pathname.startsWith('/fullpot/rider') || /^\/fullpot\/(js|vendor|img|fonts)\//.test(u.pathname))) return;
  e.respondWith(fetch(r).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r.mode === 'navigate' ? '/fullpot/rider' : r, copy)); }
    return res;
  }).catch(() => caches.match(r.mode === 'navigate' ? '/fullpot/rider' : r).then(m => m || Response.error())));
});
