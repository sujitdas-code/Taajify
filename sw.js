// Network-first service worker: always tries the network, falls back to cache when offline.
const CACHE = 'taajify-v4';
const SHELL = [
  './', 'index.html', 'admin.html', 'delivery.html', 'css/style.css',
  'js/fb.js', 'js/firebase-config.js', 'js/util.js', 'js/i18n.js', 'js/gate.js',
  'js/customer.js', 'js/admin.js', 'js/delivery.js',
  'images/logo.png', 'images/wordmark.png', 'images/icon-192.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const cacheable = url.origin === location.origin || url.hostname === 'www.gstatic.com';
  if (!cacheable) return; // let Firestore/Auth/maps/geocoding calls go straight to the network
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('index.html')))
  );
});
