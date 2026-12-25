import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const PORT = Number(process.env.PORT || 4173);
const ROOT_PORT = Number(process.env.ROOT_PORT || 4174);
const PREFIX = '/pasargada';
let legacyIndexCache = null;
let legacySwCache = null;

function getLegacyIndexBuffer() {
  if (!legacyIndexCache) {
    legacyIndexCache = execSync('git show f001a93daa57dfb6acfebef701aa422919ef82b5:index.html', {
      cwd: REPO_ROOT,
      maxBuffer: 10 * 1024 * 1024
    });
  }
  return legacyIndexCache;
}

function getLegacySwBuffer() {
  if (!legacySwCache) {
    legacySwCache = execSync('git show f001a93daa57dfb6acfebef701aa422919ef82b5:sw.js', {
      cwd: REPO_ROOT,
      maxBuffer: 2 * 1024 * 1024
    });
  }
  return legacySwCache;
}

function sha256TextLF(buf) {
  const normalized = buf.toString('utf8').replace(/\r\n/g, '\n');
  return crypto.createHash('sha256').update(Buffer.from(normalized, 'utf8')).digest('hex');
}

function replaceDeclaredHash(swTxt, assetKey, newHash) {
  const escaped = assetKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(['"]${escaped}['"]\\s*:\\s*['"])[0-9a-f]{64}(['"])`, 'i');
  return swTxt.replace(re, `$1${newHash}$2`);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

let state = {
  offline: false,
  variants: new Set()
};

function applyVariants(relPath, buf) {
  if (relPath === 'sw.js' && state.variants.has('legacy-sw')) {
    return getLegacySwBuffer();
  }

  if (relPath === 'sw.js' && (state.variants.has('sw-bump') || state.variants.has('sw-reuse-cache'))) {
    let txt = buf.toString('utf8');
    if (state.variants.has('sw-bump')) {
      txt = txt.replace(/const\s+CACHE_VERSION\s*=\s*'([^']+)-1';/, "const CACHE_VERSION = '$1-2';");
    } else if (state.variants.has('sw-reuse-cache')) {
      txt = `// sim-reuse-cache\n${txt}`;
    }
    if (state.variants.has('fail-cache-put-mid')) {
      const faultWrapper = [
        '(() => {',
        '  const __origPut = Cache.prototype.put;',
        '  let __putCount = 0;',
        '  Cache.prototype.put = async function (req, res) {',
        '    __putCount += 1;',
        '    if (__putCount === 3) {',
        "      throw new DOMException('Simulated mid-write failure', 'QuotaExceededError');",
        '    }',
        '    return __origPut.call(this, req, res);',
        '  };',
        '})();',
        ''
      ].join('\n');
      txt = `${faultWrapper}${txt}`;
    }
    if (state.variants.has('index-b') && !state.variants.has('hash-mismatch-index')) {
      const idxBuf = applyVariants('index.html', fs.readFileSync(path.join(REPO_ROOT, 'index.html')));
      const idxHash = sha256TextLF(idxBuf);
      txt = replaceDeclaredHash(txt, './', idxHash);
      txt = replaceDeclaredHash(txt, './index.html', idxHash);
    }
    if (state.variants.has('catalog-marker') && !state.variants.has('hash-mismatch-catalog')) {
      const catBuf = applyVariants('poemas.json', fs.readFileSync(path.join(REPO_ROOT, 'poemas.json')));
      const catHash = sha256TextLF(catBuf);
      txt = replaceDeclaredHash(txt, './poemas.json', catHash);
    }
    return Buffer.from(txt, 'utf8');
  }

  if (relPath === 'index.html' && state.variants.has('legacy-index')) {
    return getLegacyIndexBuffer();
  }

  if (relPath === 'index.html' && state.variants.has('html-version-mismatch')) {
    const txt = buf.toString('utf8').replace(
      /(name="pasargada-app-version"\s+content=")[^"]+(")/,
      '$19.9.9$2'
    );
    return Buffer.from(txt, 'utf8');
  }

  if (relPath === 'index.html' && state.variants.has('index-b')) {
    const txt = buf.toString('utf8').replace('<head>', '<head>\n  <meta name="pasargada-test-build" content="B" />');
    return Buffer.from(txt, 'utf8');
  }

  if (relPath === 'poemas.json' && state.variants.has('catalog-incompatible')) {
    return Buffer.from(JSON.stringify({ versao_esquema: 99, poemas: [] }), 'utf8');
  }

  if (
    relPath === 'poemas.json' &&
    (state.variants.has('catalog-shift') ||
      state.variants.has('catalog-retitle') ||
      state.variants.has('catalog-inject') ||
      state.variants.has('catalog-marker'))
  ) {
    const data = JSON.parse(buf.toString('utf8'));
    const target = data.find(
      (r) => r.autor === 'Luís de Camões' && r.titulo === 'A chaga que, Senhora, me fizestes'
    );
    if (target) {
      if (state.variants.has('catalog-shift')) {
        target.texto = `Verso fictício inserido para teste\n${target.texto}`;
      }
      if (state.variants.has('catalog-retitle')) {
        target.titulo = 'A chaga que, Senhora, me fizestes (revisado)';
      }
    }
    if (state.variants.has('catalog-inject')) {
      data.push({
        autor: 'Autor Fictício de Teste',
        datas: '1900–1950',
        pais: 'Brasil',
        movimento_literario: 'FICTÍCIO — dado de teste',
        biografia: 'FICTÍCIO — dado de teste para sombreamento.',
        livro: 'Livro Fictício',
        ano: 1930,
        titulo: 'Poema Fictício Sombreado',
        texto: 'Texto do catálogo (versão nova).\nSegunda linha.',
        fonte_url: 'https://example.invalid/ficticio'
      });
    }
    if (state.variants.has('catalog-marker')) {
      data.push({
        autor: 'Autor Fictício de Teste',
        datas: '1900–1950',
        pais: 'Brasil',
        movimento_literario: 'FICTÍCIO — dado de teste',
        biografia: 'FICTÍCIO — dado de teste para marcador.',
        livro: 'Livro Fictício',
        ano: 1930,
        titulo: 'Marcador de Catálogo B',
        texto: 'Verso marcador B.\nSegunda linha.',
        fonte_url: 'https://example.invalid/marcador-b'
      });
    }
    return Buffer.from(JSON.stringify(data), 'utf8');
  }

  return buf;
}

function createRequestHandler(prefix, listenPort) {
  return (req, res) => {
    const url = new URL(req.url || '/', `http://localhost:${listenPort}`);

    if (url.pathname === '/__test/reset') {
      state.offline = false;
      state.variants = new Set();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, offline: state.offline, variants: [] }));
      return;
    }

    if (url.pathname === '/__test/state') {
      if (url.searchParams.has('offline')) {
        state.offline = url.searchParams.get('offline') === '1';
      }
      if (url.searchParams.has('variants')) {
        const raw = url.searchParams.get('variants') || '';
        state.variants = new Set(raw.split(',').map((s) => s.trim()).filter(Boolean));
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(JSON.stringify({ ok: true, offline: state.offline, variants: Array.from(state.variants) }));
      return;
    }

    if (prefix && !url.pathname.startsWith(prefix)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    if (state.offline) {
      req.socket.destroy();
      return;
    }

    let subPath = prefix ? url.pathname.slice(prefix.length) : url.pathname;
    if (subPath === '' || subPath === '/') {
      subPath = '/index.html';
    }
    const relPath = subPath.replace(/^\/+/, '');
    if (relPath === 'assets/fonts/lora-italic-latin.woff2' && state.variants.has('fail-font')) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end('Simulated font failure');
      return;
    }
    if (relPath === 'poemas.json' && state.variants.has('fail-catalog')) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end('Simulated catalog failure');
      return;
    }
    const fullPath = path.resolve(REPO_ROOT, relPath);

    if (!fullPath.startsWith(REPO_ROOT + path.sep) || relPath.startsWith('.git')) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    fs.readFile(fullPath, (err, buf) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      const out = applyVariants(relPath.replace(/\\/g, '/'), buf);
      res.writeHead(200, {
        'Content-Type': mime,
        'Cache-Control': 'no-cache'
      });
      res.end(out);
    });
  };
}

const server = http.createServer(createRequestHandler(PREFIX, PORT));
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Pasargada test server listening on http://localhost:${PORT}${PREFIX}/`);
});

const rootServer = http.createServer(createRequestHandler('', ROOT_PORT));
rootServer.listen(ROOT_PORT, '127.0.0.1', () => {
  console.log(`Pasargada root test server listening on http://localhost:${ROOT_PORT}/`);
});
