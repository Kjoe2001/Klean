/* FullPot service worker: shows notifications on the customer's phone and opens the app when one is tapped. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const appWindows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  .then(list => list.filter(c => c.url.includes('/fullpot') && !c.url.includes('/admin') && !c.url.includes('/rider')));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  const opts = { body: d.body || '', icon: '/fullpot/img/icon-192.png', badge: '/fullpot/img/icon-192.png',
    tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url || '/fullpot', call: d.call || null, nid: d.nid || null, title: d.title || '', body: d.body || '', kind: d.kind || '' } };
  // A rider calling: keep it on screen, vibrate like a phone call, and tell an open app to ring now.
  if (d.call) Object.assign(opts, { requireInteraction: true, vibrate: [400, 200, 400, 200, 400, 200, 400], actions: [{ action: 'answer', title: 'Answer' }] });
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'FullPot', opts),
    d.call ? appWindows().then(list => list.forEach(c => c.postMessage({ fpCall: d.call }))) : null,
  ]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const data = e.notification.data || {}, url = data.url || '/fullpot';
  e.waitUntil(appWindows().then(list => {
    // Open the message itself in the app, in full. The app shows a button for the order or Help it is about.
    const note = { nid: data.nid, title: data.title, body: data.body, url, kind: data.kind };
    for (const c of list) {
      if (data.call) { c.postMessage({ fpCall: data.call, answer: true }); return c.focus(); }
      c.postMessage({ fpNote: note });
      return c.focus();
    }
    if (data.call) return self.clients.openWindow(url);
    const q = data.nid ? 'nid=' + data.nid : 'nt=' + encodeURIComponent(String(data.title).slice(0, 120)) + '&nb=' + encodeURIComponent(String(data.body).slice(0, 1200));
    return self.clients.openWindow('/fullpot?' + q);
  }));
});
