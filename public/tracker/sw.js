/* Petra tracker service worker: shows the BDM's phone alerts and opens the app when one is tapped. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Tracker Homes Unit', {
    body: d.body || '', icon: '/tracker/icon-192.png', badge: '/tracker/icon-192.png',
    tag: d.tag, data: { url: d.url || '/tracker' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/tracker';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.includes('/tracker')) return c.focus();
    return self.clients.openWindow(url);
  }));
});
