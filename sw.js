const APP_VERSION = '0.4.0';
const CATALOG_SCHEMA_VERSION = 1;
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

function isValidCatalogData(data) {
  return Array.isArray(data) &&
    data.length > 0 &&
    Boolean(data[0]) &&
    typeof data[0].autor === 'string' &&
    typeof data[0].titulo === 'string' &&
    typeof data[0].texto === 'string';
}

async function verifyAssetResponse(assetPath, response) {
  if (!response || !response.ok || response.status !== 200 || response.type === 'opaque') {
    throw new Error(`Falha ao obter recurso essencial: ${assetPath}`);
  }
  if (assetPath === './' || assetPath === './index.html') {
    const html = await response.clone().text();
    const metaMatch = html.match(/<meta\s+name=["']pasargada-app-version["']\s+content=["']([^"']+)["']/i);
    if (metaMatch && metaMatch[1] !== APP_VERSION) {
      throw new Error(`Versão incompatível entre HTML (${metaMatch[1]}) e SW (${APP_VERSION})`);
    }
  } else if (assetPath === './poemas.json') {
    const data = await response.clone().json();
    if (!isValidCatalogData(data)) {
      throw new Error('Catálogo poemas.json inválido ou incompatível');
    }
  } else if (assetPath === './manifest.json') {
    const manifest = await response.clone().json();
    if (!manifest || typeof manifest.name !== 'string') {
      throw new Error('manifest.json inválido');
    }
  }
}

async function precacheVersionAtomically() {
  const cache = await caches.open(CACHE_NAME);
  try {
    for (const assetPath of CORE_ASSETS) {
      const assetUrl = new URL(assetPath, self.registration.scope).toString();
      const req = new Request(assetUrl, { cache: 'reload' });
      const resp = await fetch(req);
      await verifyAssetResponse(assetPath, resp);
      await cache.put(assetUrl, resp);
    }
  } catch (err) {
    await caches.delete(CACHE_NAME);
    throw err;
  }

  // Transição única da produção legada (pasargada-v1..v4 cujo HTML antigo não envia SKIP_WAITING)
  const keys = await caches.keys();
  const hasLegacy = keys.some((k) => LEGACY_CACHE_NAMES.includes(k));
  const hasPreviousNamespaced = keys.some((k) => k !== CACHE_NAME && k.startsWith(CACHE_NAMESPACE));
  if (hasLegacy && !hasPreviousNamespaced) {
    await self.skipWaiting();
  }
}

async function checkCacheCompleteness() {
  const exists = await caches.has(CACHE_NAME);
  if (!exists) return { ready: false, assetCount: 0 };
  const cache = await caches.open(CACHE_NAME);
  let matched = 0;
  for (const assetPath of CORE_ASSETS) {
    const assetUrl = new URL(assetPath, self.registration.scope).toString();
    const hit = await cache.match(assetUrl, { ignoreSearch: true });
    if (hit) matched += 1;
  }
  return { ready: matched === CORE_ASSETS.length, assetCount: matched };
}

function buildStatusPayload(type, check) {
  return {
    type,
    ready: Boolean(check.ready),
    appVersion: APP_VERSION,
    catalogSchemaVersion: CATALOG_SCHEMA_VERSION,
    cacheVersion: CACHE_VERSION,
    cacheName: CACHE_NAME,
    assetCount: check.assetCount,
    expectedAssetCount: CORE_ASSETS.length
  };
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheVersionAtomically());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(isOwnedCacheKey).map((k) => caches.delete(k)));
    await self.clients.claim();
    const check = await checkCacheCompleteness();
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const msg = buildStatusPayload('OFFLINE_READY', check);
    for (const client of clients) {
      client.postMessage(msg);
    }
  })());
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (data.type === 'GET_STATUS') {
    event.waitUntil((async () => {
      const check = await checkCacheCompleteness();
      const payload = buildStatusPayload('SW_STATUS', check);
      if (event.ports && event.ports[0]) {
        event.ports[0].postMessage(payload);
      } else if (event.source && typeof event.source.postMessage === 'function') {
        event.source.postMessage(payload);
      }
    })());
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const scopePath = getScopePath();
  if (url.origin !== self.location.origin || !url.pathname.startsWith(scopePath)) return;

  // Estratégia atômica: cache-first estritamente no CACHE_NAME da versão ativa
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request, { ignoreSearch: true });
    if (cached) return cached;

    if (event.request.mode === 'navigate') {
      const indexUrl = new URL('./index.html', self.registration.scope).toString();
      const fallback = await cache.match(indexUrl, { ignoreSearch: true });
      if (fallback) return fallback;
    }

    // Recursos fora do precache versionado não contaminam CACHE_NAME
    return fetch(event.request);
  })());
});
