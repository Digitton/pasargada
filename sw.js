const APP_VERSION = '0.4.0';
const CACHE_NAMESPACE = 'pasargada-app-';
const CACHE_VERSION = '0.4.0-1';
const CACHE_NAME = `${CACHE_NAMESPACE}${CACHE_VERSION}`;
const LEGACY_CACHE_NAMES = ['pasargada-v1', 'pasargada-v2', 'pasargada-v3', 'pasargada-v4'];
const CORE_ASSETS = [
  './',
  './index.html',
  './poemas.json',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './assets/fonts/eb-garamond-normal-latin.woff2',
  './assets/fonts/eb-garamond-normal-latin-ext.woff2',
  './assets/fonts/eb-garamond-italic-latin.woff2',
  './assets/fonts/eb-garamond-italic-latin-ext.woff2',
  './assets/fonts/inter-normal-latin.woff2',
  './assets/fonts/inter-normal-latin-ext.woff2',
  './assets/fonts/lora-normal-latin.woff2',
  './assets/fonts/lora-normal-latin-ext.woff2',
  './assets/fonts/lora-italic-latin.woff2',
  './assets/fonts/lora-italic-latin-ext.woff2'
];

function getScopePath() {
  return new URL(self.registration.scope).pathname;
}

function isOwnedCacheKey(key) {
  return key !== CACHE_NAME && (key.startsWith(CACHE_NAMESPACE) || LEGACY_CACHE_NAMES.includes(key));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter(isOwnedCacheKey).map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const scopePath = getScopePath();
  const isInAppScope = url.origin === self.location.origin && url.pathname.startsWith(scopePath);

  if (!isInAppScope) return;

  // Network-first for poemas.json within app scope (replaced by atomic versioned strategy in next step)
  if (isInAppScope && url.pathname.endsWith('/poemas.json')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)));
          }
          return response;
        })
        .catch(() => caches.open(CACHE_NAME).then((cache) => cache.match(event.request)))
    );
    return;
  }

  // Cache-first restricted strictly to app-owned CACHE_NAME
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(event.request).then((cached) => {
        const networkFetch = fetch(event.request)
          .then((response) => {
            if (response && response.status === 200) {
              const copy = response.clone();
              event.waitUntil(cache.put(event.request, copy));
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkFetch;
      })
    )
  );
});
