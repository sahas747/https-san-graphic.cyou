/* SAN Graphic Store service worker: network-first for the site's own files (so every update reaches visitors),
 * offline fallback from cache, and notification click handling. Firebase/Google requests are never cached. */
const CACHE = 'san-shell-v3';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/styles.css', 'css/extras.css',
  'js/config.js', 'js/catalog.js', 'js/firebase-init.js', 'js/utils.js', 'js/store.js', 'js/auth.js', 'js/pages.js',
  'js/admin.js', 'js/cart.js', 'js/extras.js', 'js/home-editor.js', 'js/pwa.js', 'js/app.js',
  'assets/favicon.svg', 'assets/icon-192.png', 'assets/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Firebase, fonts, images: go straight to the network
  event.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
      return res;
    }).catch(() => caches.match(req).then((r) => r || caches.match('index.html')))
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
