const APP_VERSION = '0.5.2';
const CATALOG_SCHEMA_VERSION = 2;
const CACHE_NAMESPACE = 'pasargada-app-';
const CACHE_VERSION = '0.5.2-1';
const CACHE_NAME = `${CACHE_NAMESPACE}${CACHE_VERSION}`;
const LEGACY_CACHE_NAMES = ['pasargada-v1', 'pasargada-v2', 'pasargada-v3', 'pasargada-v4'];
const CORE_ASSETS = [
  './',
  './index.html',
  './src/css/fonts.css',
  './src/css/tokens.css',
  './src/css/base.css',
  './src/css/reader.css',
  './src/css/components.css',
  './src/js/config.js',
  './src/js/utils.js',
  './src/js/glossary.js',
  './src/js/validators.js',
  './src/js/state.js',
  './src/js/storage.js',
  './src/js/catalog.js',
  './src/js/highlights.js',
  './src/js/backup.js',
  './src/js/dom.js',
  './src/js/a11y.js',
  './src/js/speech.js',
  './src/js/share.js',
  './src/js/reader.js',
  './src/js/navigation.js',
  './src/js/data-modal.js',
  './src/js/pwa.js',
  './src/js/main.js',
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

const TEXT_ASSET_EXTS = new Set(['.html', '.css', '.js', '.mjs', '.json']);
const TEXT_ASSETS = new Set(['./', './index.html', './poemas.json', './manifest.json']);
function isTextAsset(assetPath) {
  if (TEXT_ASSETS.has(assetPath)) return true;
  const clean = assetPath.split('?')[0].split('#')[0].toLowerCase();
  const dot = clean.lastIndexOf('.');
  return dot >= 0 && TEXT_ASSET_EXTS.has(clean.slice(dot));
}
const CORE_ASSET_HASHES = {
  './': '348d75d48c1a3274a31049e99f488c7afcaec2bcfafe86a45f9d8e66ccc91652',
  './index.html': '348d75d48c1a3274a31049e99f488c7afcaec2bcfafe86a45f9d8e66ccc91652',
  './src/css/fonts.css': '22dd71a7bcb7c55cbc8956736455120f8f12ce387a8f940b646d0dad5dd9727e',
  './src/css/tokens.css': '1150671829dd3f8d23ba1dcc554fbd53693f641c74c66e8b96c522f87f6c76f8',
  './src/css/base.css': '807ef72441b5ec1b13999adb3a9904bcdab894088574a36e068f5a88625beccc',
  './src/css/reader.css': '77b5a62fc675e8217c87aa425afb25199b5b87e3555caac40f401a3cd8d1349c',
  './src/css/components.css': 'cf825cc9d462898b665a26b5e8bfccab464c993498e69fff042ee7d4b06149cd',
  './src/js/config.js': '416445decfe38c656f8c76af173b50e3a60ddc4f6e9f266ccf3e2b0168e0dcf7',
  './src/js/utils.js': 'ccda2e19aef75da94cc727236d2069d2d0363967f5420b06187bc24e5f3d5c5b',
  './src/js/glossary.js': 'dc35cb2944a6dd4edc60aed5996575176206deb2b59936285e3b58d6cd0c9f45',
  './src/js/validators.js': '8e4bb60f9364e21f5234674596e63bce582ed5255171e39caccae52dca666e95',
  './src/js/state.js': '762b5f906b8e7db10aa0717c29585b778846225f83c0cb3e130cdd2281cadc75',
  './src/js/storage.js': 'c3c3b1399539494968b4b6deb67779c23044edef7fbcf613b216db8ce09e3eb4',
  './src/js/catalog.js': 'b9de0384897d06ae0c5778ad0371fd393ccd24368512d3bfc80b920a877c31c0',
  './src/js/highlights.js': '540b953e7c5338e4b1bc1d0f7ae35767126f6f63b6b52401dc483314fbf18988',
  './src/js/backup.js': '16d1cdd79ed518a4d3d1d4f71690361f0d8ee274d5b3ddfd64e02d0189f190b7',
  './src/js/dom.js': 'a04f77827051a1e85fc9efa9591a0e5dc089b730963fdcc927dea5fa158d6af7',
  './src/js/a11y.js': '87a83f0c49ddc46eb626263e9f41575790222447b4c45a97d7c25a80f1f8f86e',
  './src/js/speech.js': 'd47ca15f4d6d05eb7db508bc332068115b0b27a2488dfbd2271ae74c6670bad2',
  './src/js/share.js': '29ab560deeac861908a40362c38d89409499f564b1c962a9dd366788ffacf742',
  './src/js/reader.js': '88ed54a6f392f97b12ef4e5496eabbafab4e9c86604ae82b51e5a3f81c89df39',
  './src/js/navigation.js': '45c1c8e4c88a374e44599ed2163a47916f7ffdf91b6baeea260161142c986005',
  './src/js/data-modal.js': '61c4953b44ecba4ff72bb822bab1cc29bb87582b4651372329ab9934c73c1c06',
  './src/js/pwa.js': 'b988d02cc88dc1bdce27bf745c531f48476e3d0c5d4cb9815dbf1db9fc716dbf',
  './src/js/main.js': 'acc1a18117e414ea93bd42301d4884088a672345e287155380aed2dac9709122',
  './poemas.json': 'ed5c50db01973c393170cb20e3dc9193c676f4c5f2ba5d37fd74503c62fe7a7b',
  './manifest.json': '921850f7938e20f21d9a91452e2c604759ab6705d8b80e66149168e58e555e95',
  './icons/icon-192.png': '4f30cd31729d237b09cab8d8b8bdacc6235b40972822717e1ab3c3b8367308bf',
  './icons/icon-512.png': '9bd43d8ea1207c2b33264bbde8deaed58d84b6b468ee6a771076a69c075b2cf6',
  './icons/icon-maskable-192.png': '017312522a42c6625a89c1c85141a97feba126c7b875a0beae88ae7efc5a5560',
  './icons/icon-maskable-512.png': 'f6674192efad38d1757c958dfa21a25646ce0c6b5045fa0220615b02a27aea36',
  './assets/fonts/eb-garamond-normal-latin.woff2': '88603384163d301aebd5bd769832a8bfe3c9004ec24178417b9817f0ad32c63b',
  './assets/fonts/eb-garamond-normal-latin-ext.woff2': 'f8d3fa06e20989a938972165406a1b731cdc7fe33ff2b0b6798c75aa63709901',
  './assets/fonts/eb-garamond-italic-latin.woff2': 'c664773f7e1d42d36326aa457becf7674236168c74cf7d74e87e5778ef7640f9',
  './assets/fonts/eb-garamond-italic-latin-ext.woff2': 'fa866520f8b7fb646ebc730fd0d3cbf8945db74d92f25fdd6fee486808652fdf',
  './assets/fonts/inter-normal-latin.woff2': '7607354f1c7c3affaa83d5efbc70b35528d5f4a9d2976f5537c21a5ffc9caa90',
  './assets/fonts/inter-normal-latin-ext.woff2': '8bfb02595f5ea5b0869793008207c2b3cd9f8bebb4760c53f761c23c5d80b110',
  './assets/fonts/lora-normal-latin.woff2': 'ddb8c66035104e233fc024669183aad3738b6daa16deee2ebb1241bd0f98ace1',
  './assets/fonts/lora-normal-latin-ext.woff2': '2a2d9c22c9863086a23f5013fede1428585321812b25f2662542c39d02967c5e',
  './assets/fonts/lora-italic-latin.woff2': '723cc14fe86bc9fadb2f5f34efb421d246edb240a18d2a7828d2edc041d79996',
  './assets/fonts/lora-italic-latin-ext.woff2': '3bb65e234cd07a69127592cafd08ce4242a1a4ace24dcc4c466881693fc74867'
};

function getScopePath() {
  return new URL(self.registration.scope).pathname;
}

function isOwnedCacheKey(key) {
  return key !== CACHE_NAME && (key.startsWith(CACHE_NAMESPACE) || LEGACY_CACHE_NAMES.includes(key));
}

function isValidCatalogData(data) {
  if (!Array.isArray(data) || data.length === 0) return false;
  const idRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const dangerous = new Set(['__proto__', 'constructor', 'prototype']);
  const seenIds = new Set();
  const seenAliases = [];
  for (let i = 0; i < data.length; i += 1) {
    const item = data[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
    if (typeof item.id !== 'string' || !idRe.test(item.id) || dangerous.has(item.id)) return false;
    if (seenIds.has(item.id)) return false;
    seenIds.add(item.id);
    if (typeof item.autor !== 'string' || !item.autor.trim()) return false;
    if (typeof item.titulo !== 'string' || !item.titulo.trim()) return false;
    if (typeof item.texto !== 'string' || !item.texto.trim()) return false;
    if (item.aliases !== undefined) {
      if (!Array.isArray(item.aliases)) return false;
      for (let a = 0; a < item.aliases.length; a += 1) {
        const al = item.aliases[a];
        if (typeof al !== 'string' || !idRe.test(al) || dangerous.has(al)) return false;
        seenAliases.push(al);
      }
    }
    if (item.edicoes !== undefined) {
      if (!Array.isArray(item.edicoes) || item.edicoes.length === 0) return false;
      const edIds = new Set();
      for (let e = 0; e < item.edicoes.length; e += 1) {
        const ed = item.edicoes[e];
        if (!ed || typeof ed !== 'object' || Array.isArray(ed)) return false;
        if (typeof ed.edicao_id !== 'string' || !ed.edicao_id.trim() || dangerous.has(ed.edicao_id)) return false;
        if (edIds.has(ed.edicao_id)) return false;
        edIds.add(ed.edicao_id);
        if (typeof ed.texto !== 'string' || !ed.texto.trim()) return false;
      }
      if (typeof item.edicao_padrao !== 'string' || !edIds.has(item.edicao_padrao)) return false;
    }
  }
  for (let i = 0; i < seenAliases.length; i += 1) {
    if (seenIds.has(seenAliases[i])) return false;
  }
  return true;
}

async function computeSha256Hex(bytes) {
  const digest = await self.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeBufferIntegrityHash(assetPath, rawBuffer) {
  if (!self.crypto || !self.crypto.subtle) return null;
  const isText = isTextAsset(assetPath);
  const hashBytes = isText
    ? new TextEncoder().encode(new TextDecoder('utf-8').decode(rawBuffer).replace(/\r\n/g, '\n'))
    : rawBuffer;
  return computeSha256Hex(hashBytes);
}

function buffersEqual(bufA, bufB) {
  const a = new Uint8Array(bufA);
  const b = new Uint8Array(bufB);
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

async function validateAndStageAsset(assetPath, assetUrl, response) {
  if (!response || !response.ok || response.status !== 200 || response.type === 'opaque') {
    throw new Error(`Falha ao obter recurso essencial: ${assetPath}`);
  }
  const rawBuffer = await response.arrayBuffer();
  const isText = isTextAsset(assetPath);

  if (isText) {
    const textContent = new TextDecoder('utf-8').decode(rawBuffer);
    if (assetPath === './' || assetPath === './index.html') {
      const metaMatch = textContent.match(/<meta\s+name=["']pasargada-app-version["']\s+content=["']([^"']+)["']/i);
      if (metaMatch && metaMatch[1] !== APP_VERSION) {
        throw new Error(`Versão incompatível entre HTML (${metaMatch[1]}) e SW (${APP_VERSION})`);
      }
    } else if (assetPath === './poemas.json') {
      const data = JSON.parse(textContent);
      if (!isValidCatalogData(data)) {
        throw new Error('Catálogo poemas.json inválido ou incompatível');
      }
    } else if (assetPath === './manifest.json') {
      const manifest = JSON.parse(textContent);
      if (!manifest || typeof manifest.name !== 'string') {
        throw new Error('manifest.json inválido');
      }
    }
  }

  const hash = await computeBufferIntegrityHash(assetPath, rawBuffer);
  const expectedHash = CORE_ASSET_HASHES[assetPath];
  if (expectedHash && hash && hash !== expectedHash) {
    throw new Error(`Integridade divergente para ${assetPath}: esperado ${expectedHash}, obtido ${hash}`);
  }

  return {
    assetPath,
    assetUrl,
    rawBuffer,
    hash,
    response: new Response(rawBuffer, {
      status: response.status,
      statusText: response.statusText,
      headers: new Headers(response.headers)
    })
  };
}

async function precacheVersionAtomically() {
  const cacheExistedBefore = await caches.has(CACHE_NAME);

  // Fase 1: baixa, valida estrutura e verifica SHA-256 integralmente em memória
  // antes de abrir ou modificar qualquer entrada do Cache Storage.
  const stagedEntries = [];
  for (const assetPath of CORE_ASSETS) {
    const assetUrl = new URL(assetPath, self.registration.scope).toString();
    const req = new Request(assetUrl, { cache: 'reload' });
    const resp = await fetch(req);
    stagedEntries.push(await validateAndStageAsset(assetPath, assetUrl, resp));
  }

  // Guarda de integridade pré-escrita: se CACHE_NAME já existir, compara todos os
  // recursos presentes antes de gravar qualquer entrada. Conteúdo divergente bloqueia
  // imediatamente a escrita para impedir sobrescrita parcial do cache ativo.
  let entriesToWrite = stagedEntries;
  if (cacheExistedBefore) {
    const existingCache = await caches.open(CACHE_NAME);
    const missingEntries = [];
    for (const entry of stagedEntries) {
      const existingResp = await existingCache.match(entry.assetUrl, { ignoreSearch: true });
      if (!existingResp) {
        missingEntries.push(entry);
        continue;
      }
      const existingBuf = await existingResp.arrayBuffer();
      const matches = entry.hash
        ? (await computeBufferIntegrityHash(entry.assetPath, existingBuf)) === entry.hash
        : buffersEqual(existingBuf, entry.rawBuffer);
      if (!matches) {
        throw new Error(
          `Reutilização indevida de CACHE_NAME '${CACHE_NAME}' com conteúdo divergente em ${entry.assetPath}; escrita bloqueada para preservar o cache ativo.`
        );
      }
    }
    entriesToWrite = missingEntries;
  }

  // Fase 2: grava apenas quando o cache é novo ou faltam recursos compatíveis.
  // Republicação idêntica (entriesToWrite vazio) conclui sem tocar no cache ativo.
  // Nunca apaga um cache preexistente em caso de erro.
  if (entriesToWrite.length > 0) {
    const cache = await caches.open(CACHE_NAME);
    try {
      for (const entry of entriesToWrite) {
        await cache.put(entry.assetUrl, entry.response);
      }
    } catch (err) {
      if (!cacheExistedBefore) {
        await caches.delete(CACHE_NAME);
      }
      throw err;
    }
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
