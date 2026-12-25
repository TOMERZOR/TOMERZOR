// Opens the app without internet and shows the notifications the server sends. Every team's address has one of its
// own. The build fills in whose it is, the version and the list of files (vite.config.ts).
const OURS = 'mamash2-', CACHE = OURS + '05517cd666'
const FILES = ["./","icon-192.png","../assets/index-DLkPBS1E.js","../assets/runtime-BAnZ_5of.js","../assets/sheet-presentation-CSNqwebq.js","../assets/index-Dvm7kIhs.css","../assets/rubik-hebrew-wght-normal-BIkpbuMU.woff2","../assets/rubik-latin-wght-normal-CnQIisVs.woff2"]
/** The other teams' addresses lie under the first team's, and are not its pages. */
const own = (url) => new URL('./', url).href === self.registration.scope

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(OURS) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  // The page itself comes fresh when there is internet, never from the browser's own cache: an update shows on the next open.
  if (e.request.mode === 'navigate') {
    if (!own(url)) return
    e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then((res) => {
      if (!res.ok) throw new Error(String(res.status))
      const copy = res.clone()
      e.waitUntil(caches.open(CACHE).then((c) => c.put('./', copy)))
      return res
    }).catch(() => caches.match('./', { ignoreSearch: true })))
    return
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)))
})

self.addEventListener('push', (e) => {
  let m = {}
  try { m = e.data.json() } catch { /* shown as a plain update below */ }
  e.waitUntil(Promise.all([
    // The number on the app's icon: how many updates wait for this person.
    typeof m.n === 'number' && self.navigator.setAppBadge?.(m.n).catch(() => {}),
    self.registration.showNotification(m.title || 'ממ״ש קל', { body: m.body || 'יש עדכון חדש', tag: m.tag, renotify: !!m.tag, icon: 'icon-192.png', badge: 'icon-192.png', dir: 'rtl', lang: 'he', data: { go: m.go } }),
    self.clients.matchAll({ type: 'window' }).then((list) => list.forEach((c) => c.postMessage({ type: 'changed' }))),
  ]))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const go = e.notification.data?.go || 'schedule'
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => own(c.url))
    if (open) { open.postMessage({ type: 'go', go }); return open.focus() }
    return self.clients.openWindow(`./?go=${encodeURIComponent(go)}`)
  }))
})
