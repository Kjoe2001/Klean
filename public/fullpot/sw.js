/* FullPot service worker: shows notifications on the customer's phone and opens the app when one is tapped. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'FullPot', {
    body: d.body || '', icon: '/fullpot/img/icon-192.png', badge: '/fullpot/img/icon-192.png',
    tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url || '/fullpot' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/fullpot';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.includes('/fullpot') && !c.url.includes('/admin')) { c.navigate && url !== '/fullpot' ? c.navigate(url) : null; return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
