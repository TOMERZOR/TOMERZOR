// ג׳סטה moved to https://jesta-api.moffy-app.workers.dev/ . This worker stays so that phones still
// subscribed at this address keep getting their notifications until they turn them on at the new
// one; a tap opens this page, which sends them on. It caches nothing and clears the old copies.
const NEW = 'https://jesta-api.moffy-app.workers.dev/';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('jesta-')).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('push', e => {
  let msg;
  try { msg = e.data.json(); } catch { msg = { title: 'ג׳סטה', body: '' }; }
  e.waitUntil(self.registration.showNotification(msg.title || 'ג׳סטה', {
    body: msg.body || '',
    tag: msg.tag || 'jesta',
    renotify: true,
    icon: `${NEW}img/icon-192.png`,
    badge: `${NEW}img/icon-192.png`,
    lang: 'he',
    dir: 'rtl',
    data: msg.open || null,
    requireInteraction: String(msg.tag || '').startsWith('remind-'),
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const open = e.notification.data;
  const hash = open?.date ? `#open=${open.date}${open.request ? `,${open.request}` : ''}` : '';
  e.waitUntil(self.clients.openWindow(`./${hash}`));
});
