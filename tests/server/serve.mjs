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
let v041IndexCache = null;
let v041CatalogCache = null;
let v050IndexCache = null;
let v050SwCache = null;
let v051IndexCache = null;
let v051SwCache = null;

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

function getV041IndexBuffer() {
  if (!v041IndexCache) {
    v041IndexCache = execSync('git show 5e1f798:index.html', {
      cwd: REPO_ROOT,
      maxBuffer: 10 * 1024 * 1024
    });
  }
  return v041IndexCache;
}

function getV041CatalogBuffer() {
  if (!v041CatalogCache) {
    v041CatalogCache = execSync('git show 5e1f798:poemas.json', {
      cwd: REPO_ROOT,
      maxBuffer: 10 * 1024 * 1024
    });
  }
  return v041CatalogCache;
}

function getV050IndexBuffer() {
  if (!v050IndexCache) {
    v050IndexCache = execSync('git show 51f96fb:index.html', {
      cwd: REPO_ROOT,
      maxBuffer: 10 * 1024 * 1024
    });
  }
  return v050IndexCache;
}

function getV050SwBuffer() {
  if (!v050SwCache) {
    v050SwCache = execSync('git show 51f96fb:sw.js', {
      cwd: REPO_ROOT,
      maxBuffer: 2 * 1024 * 1024
    });
  }
  return v050SwCache;
}

function getV051IndexBuffer() {
  if (!v051IndexCache) {
    v051IndexCache = execSync('git show d9ed3db:index.html', {
      cwd: REPO_ROOT,
      maxBuffer: 10 * 1024 * 1024
    });
  }
  return v051IndexCache;
}

function getV051SwBuffer() {
  if (!v051SwCache) {
    v051SwCache = execSync('git show d9ed3db:sw.js', {
      cwd: REPO_ROOT,
      maxBuffer: 2 * 1024 * 1024
    });
  }
  return v051SwCache;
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

  if (relPath === 'sw.js' && state.variants.has('v050-sw')) {
    return getV050SwBuffer();
  }

  if (relPath === 'sw.js' && state.variants.has('v051-sw')) {
    return getV051SwBuffer();
  }

  if (relPath === 'sw.js' && (state.variants.has('sw-bump') || state.variants.has('sw-reuse-cache'))) {
    let txt = buf.toString('utf8');
    if (state.variants.has('sw-bump')) {
      txt = txt.replace(/const\s+CACHE_VERSION\s*=\s*'([^']+)-(\d+)';/, (_, base, rev) => `const CACHE_VERSION = '${base}-${Number(rev) + 1}';`);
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

  if (relPath === 'index.html' && state.variants.has('v041-index')) {
    return getV041IndexBuffer();
  }

  if (relPath === 'index.html' && state.variants.has('v050-index')) {
    return getV050IndexBuffer();
  }

  if (relPath === 'index.html' && state.variants.has('v051-index')) {
    return getV051IndexBuffer();
  }

  if (relPath === 'poemas.json' && state.variants.has('v041-catalog')) {
    return getV041CatalogBuffer();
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

  if (relPath === 'poemas.json' && (
    state.variants.has('catalog-shift') ||
    state.variants.has('catalog-retitle') ||
    state.variants.has('catalog-inject') ||
    state.variants.has('catalog-marker') ||
    state.variants.has('catalog-blank-lines') ||
    state.variants.has('catalog-repeat-same-idx') ||
    state.variants.has('catalog-split-verse') ||
    state.variants.has('catalog-remove-verse') ||
    state.variants.has('catalog-multi-edition') ||
    state.variants.has('catalog-switch-default-edition') ||
    state.variants.has('catalog-missing-mid-id') ||
    state.variants.has('catalog-duplicate-id') ||
    state.variants.has('catalog-missing-default-edition') ||
    state.variants.has('catalog-missing-text') ||
    state.variants.has('catalog-partial-invalid')
  )) {
    const data = JSON.parse(buf.toString('utf8'));
    const makeTargetId = (r) => r.id || (
      String(r.autor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') +
      '-' +
      String(r.titulo || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    );
    const target = data.find(
      (r) => makeTargetId(r) === 'luis-de-camoes-a-chaga-que-senhora-me-fizestes' ||
        (r.autor === 'Luís de Camões' && r.titulo === 'A chaga que, Senhora, me fizestes')
    );
    if (target) {
      if (state.variants.has('catalog-shift')) {
        target.texto = `Verso fictício inserido para teste\n${target.texto}`;
      }
      if (state.variants.has('catalog-retitle')) {
        target.titulo = 'A chaga que, Senhora, me fizestes (revisado)';
      }
      if (state.variants.has('catalog-blank-lines')) {
        const lines = target.texto.split('\n').filter((l) => l.trim());
        target.texto = lines.join('\n\n');
      }
      if (state.variants.has('catalog-repeat-same-idx')) {
        target.texto = 'Linha zero\nVerso repetido\nLinha dois\nVerso repetido\nLinha quatro';
      }
      if (state.variants.has('catalog-split-verse')) {
        const lines = target.texto.split('\n').map((l) => l.trim()).filter(Boolean);
        const words = lines[1].split(' ');
        const mid = Math.ceil(words.length / 2);
        lines.splice(1, 1, words.slice(0, mid).join(' '), words.slice(mid).join(' '));
        target.texto = lines.join('\n');
      }
      if (state.variants.has('catalog-remove-verse')) {
        const lines = target.texto.split('\n').map((l) => l.trim()).filter(Boolean);
        lines.splice(1, 1);
        target.texto = lines.join('\n');
      }
      if (state.variants.has('catalog-multi-edition') || state.variants.has('catalog-switch-default-edition')) {
        const edA = {
          edicao_id: 'ed-a-historica',
          tipo_edicao: 'historica',
          livro: 'Edição A',
          ano: 1595,
          fonte_url: 'https://example.invalid/ed-a',
          criterio_editorial: 'Teste edição A',
          texto: 'Primeiro verso A\nSegundo verso A\nTerceiro verso A'
        };
        const edB = {
          edicao_id: 'ed-b-atualizada',
          tipo_edicao: 'atualizada',
          livro: 'Edição B',
          ano: 1600,
          fonte_url: 'https://example.invalid/ed-b',
          criterio_editorial: 'Teste edição B',
          texto: 'Primeiro verso B\nSegundo verso B\nTerceiro verso B'
        };
        target.edicoes = [edA, edB];
        target.edicao_padrao = state.variants.has('catalog-switch-default-edition')
          ? 'ed-b-atualizada'
          : 'ed-a-historica';
        target.texto = state.variants.has('catalog-switch-default-edition') ? edB.texto : edA.texto;
      }
    }
    if (state.variants.has('catalog-inject')) {
      data.push({
        id: 'autor-ficticio-de-teste-poema-ficticio-sombreado',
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
        id: 'autor-ficticio-de-teste-marcador-de-catalogo-b',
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
    if (state.variants.has('catalog-missing-mid-id') && data.length > 5) {
      delete data[5].id;
    }
    if (state.variants.has('catalog-duplicate-id') && data.length > 5) {
      data[5].id = data[0].id;
    }
    if (state.variants.has('catalog-missing-default-edition')) {
      const multi = data.find((r) => Array.isArray(r.edicoes) && r.edicoes.length > 0);
      if (multi) multi.edicao_padrao = 'edicao-inexistente-9999';
    }
    if (state.variants.has('catalog-missing-text') && data.length > 5) {
      data[5].texto = '   ';
    }
    if (state.variants.has('catalog-partial-invalid') && data.length > 5) {
      data[5] = 'registro-corrompido';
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
    if (relPath === 'poemas.json' && state.variants.has('catalog-unavailable')) {
      res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end('Catalog temporarily unavailable');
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
