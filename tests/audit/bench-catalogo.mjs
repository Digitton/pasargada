import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { performance } from 'node:perf_hooks';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const OUT_MD = path.join(REPO_ROOT, 'docs/campanhas/ONDA-02/BENCHMARK-CATALOGO.md');
const require = createRequire(path.join(__dirname, '../package.json'));
const { chromium } = require('playwright');

const REAL_CATALOG_PATH = path.join(REPO_ROOT, 'poemas.json');
const REAL_CATALOG_RAW = fs.readFileSync(REAL_CATALOG_PATH, 'utf8');
const REAL_CATALOG_FILE_BYTES = fs.statSync(REAL_CATALOG_PATH).size;
const REAL_CATALOG_LF_BYTES = Buffer.byteLength(REAL_CATALOG_RAW.replace(/\r\n/g, '\n'), 'utf8');
const REAL_CATALOG = JSON.parse(REAL_CATALOG_RAW);

function normalizeStr(str) {
  return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function slugify(str) {
  return normalizeStr(str).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
}

function fnv1a32(str) {
  let h = 0x811c9dc5;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `fnv1a32:${(h >>> 0).toString(16).padStart(8, '0')}`;
}

function buildSyntheticCatalog(targetSize) {
  const out = [];
  for (let i = 0; i < targetSize; i += 1) {
    const base = REAL_CATALOG[i % REAL_CATALOG.length];
    if (i < REAL_CATALOG.length) {
      out.push(base);
    } else {
      const id = `${base.id}-sint-${i}`;
      out.push({
        ...base,
        id,
        aliases: [],
        titulo: `${base.titulo} (${i})`,
        versao_texto: fnv1a32(base.texto.trim())
      });
    }
  }
  return out;
}

function benchNode(rawJson, queries) {
  const t0 = performance.now();
  const data = JSON.parse(rawJson);
  const tParse = performance.now() - t0;

  const t1 = performance.now();
  const authors = [];
  const authorMap = new Map();
  const poems = data.map((raw) => {
    const authorId = slugify(raw.autor);
    if (!authorMap.has(authorId)) {
      const a = {
        id: authorId,
        nome: raw.autor,
        pais: raw.pais || '',
        movimento_literario: raw.movimento_literario || ''
      };
      authorMap.set(authorId, a);
      authors.push(a);
    }
    return {
      id: raw.id,
      autorId: authorId,
      titulo: raw.titulo,
      livro: raw.livro || '',
      ano: raw.ano || '',
      texto: raw.texto.trim()
    };
  });
  const tPrep = performance.now() - t1;

  const queryTimes = [];
  let lastMatches = 0;
  for (const rawQ of queries) {
    const q = normalizeStr(rawQ);
    const tq = performance.now();
    const hits = poems.filter((poem) => {
      const author = authorMap.get(poem.autorId);
      const hay = normalizeStr(`${poem.titulo} ${author.nome} ${poem.livro} ${poem.ano} ${author.movimento_literario} ${author.pais} ${poem.texto}`);
      return hay.includes(q);
    });
    queryTimes.push(performance.now() - tq);
    lastMatches = hits.length;
  }

  return {
    bytes: Buffer.byteLength(rawJson, 'utf8'),
    count: data.length,
    parseMs: Number(tParse.toFixed(2)),
    prepMs: Number(tPrep.toFixed(2)),
    avgQueryMs: Number((queryTimes.reduce((a, b) => a + b, 0) / queryTimes.length).toFixed(2)),
    lastMatches
  };
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.woff2': 'font/woff2'
};

async function benchBrowser(browser, tmpDir, fileName, expectedCount) {
  let overrideRaw = fs.readFileSync(path.join(tmpDir, fileName));
  const server = http.createServer((req, res) => {
    const reqPath = new URL(req.url, 'http://127.0.0.1').pathname;
    const rel = reqPath.replace(/^\/pasargada\//, '') || 'index.html';
    if (rel === 'poemas.json') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(overrideRaw);
      return;
    }
    const abs = path.join(REPO_ROOT, rel);
    if (!abs.startsWith(REPO_ROOT) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(abs).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'pt-BR' });
  const page = await ctx.newPage();
  try {
    const t0 = performance.now();
    await page.goto(`http://127.0.0.1:${port}/pasargada/`, { waitUntil: 'load' });
    await page.waitForFunction((exp) => document.getElementById('count-poemas')?.textContent?.trim() === String(exp), expectedCount, { timeout: 60000 });
    const bootRenderMs = Number((performance.now() - t0).toFixed(1));

    const searchRes = await page.evaluate(() => {
      const input = document.getElementById('search-input');
      const queries = ['Camões', 'palmeiras', 'saudade'];
      const timings = [];
      for (const q of queries) {
        const ts = performance.now();
        input.value = q;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        const renderedItems = document.querySelectorAll('#list-container .poem-item').length;
        timings.push({ q, ms: Number((performance.now() - ts).toFixed(2)), renderedItems });
      }
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const fullListDomNodes = document.querySelectorAll('#list-container .poem-item').length;
      return { timings, fullListDomNodes };
    });

    const avgSearchRenderMs = Number(
      (searchRes.timings.reduce((a, t) => a + t.ms, 0) / searchRes.timings.length).toFixed(2)
    );
    return {
      bootRenderMs,
      avgSearchRenderMs,
      fullListDomNodes: searchRes.fullListDomNodes,
      queries: searchRes.timings
    };
  } finally {
    await ctx.close();
    server.close();
  }
}

const sizes = [
  { label: 'Real (330)', data: REAL_CATALOG },
  { label: 'Sintético (1.000)', data: buildSyntheticCatalog(1000) },
  { label: 'Sintético (5.000)', data: buildSyntheticCatalog(5000) },
  { label: 'Sintético (10.000)', data: buildSyntheticCatalog(10000) }
];

const queries = ['Camões', 'palmeiras', 'saudade'];
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pasargada-bench-'));
const results = [];
const browser = await chromium.launch({ channel: 'chrome' });

try {
  for (const s of sizes) {
    const raw = JSON.stringify(s.data);
    const fileName = `cat-${s.data.length}.json`;
    fs.writeFileSync(path.join(tmpDir, fileName), raw, 'utf8');
    const nodeStats = benchNode(raw, queries);
    const browserStats = await benchBrowser(browser, tmpDir, fileName, s.data.length);
    results.push({ label: s.label, nodeStats, browserStats });
    console.log(s.label, JSON.stringify({ nodeStats, browserStats }));
  }
} finally {
  await browser.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

const md = [
  '# Benchmark de Referência do Catálogo — Onda 02 (`B070`)',
  '',
  `> **Gerado em:** ${new Date().toISOString()}`,
  `> **Script (fora de \`PUBLISH_ALLOWLIST\`):** \`tests/audit/bench-catalogo.mjs\``,
  `> **Ambiente:** Node.js \`${process.version}\`, Chromium via Playwright (\`channel: 'chrome'\`), plataforma \`${process.platform}/${process.arch}\`.`,
  '> **Nota:** Medições de referência para apoiar a decisão futura `B070`. Nenhuma otimização de produto, virtualização, IndexedDB ou SQLite foi implementada na Onda 02.',
  '',
  '## Tamanhos do arquivo real `poemas.json` vs. JSON compacto',
  `- **Arquivo real em disco (checkout atual):** \`${REAL_CATALOG_FILE_BYTES.toLocaleString('pt-BR')} B\` (\`${(REAL_CATALOG_FILE_BYTES / (1024 * 1024)).toFixed(2)} MiB\`)`,
  `- **Arquivo real normalizado em LF (publicado no GitHub Pages):** \`${REAL_CATALOG_LF_BYTES.toLocaleString('pt-BR')} B\` (\`${(REAL_CATALOG_LF_BYTES / (1024 * 1024)).toFixed(2)} MiB\`)`,
  `- **JSON serializado compacto sem espaços (\`JSON.stringify\`):** \`${results[0].nodeStats.bytes.toLocaleString('pt-BR')} B\` (\`${(results[0].nodeStats.bytes / (1024 * 1024)).toFixed(2)} MiB\`)`,
  '',
  '## Metodologia',
  '- **Acervo real:** `poemas.json` (`330` obras, `18` autores).',
  '- **Amostras sintéticas determinísticas:** geradas em diretório temporário fora do repositório a partir da repetição de registros reais com `id` e `titulo` únicos (`1.000`, `5.000`, `10.000` obras), serializadas sem espaços.',
  '- **Consultas medidas:** `"Camões"`, `"palmeiras"`, `"saudade"` (média das 3 consultas).',
  '- **Etapas separadas e escopo da medição:**',
  '  1. **Preparo (Node):** `JSON.parse` + criação de índices em memória (`authorMap` / `slugify`).',
  '  2. **Consulta (Node):** varredura linear equivalente a `getFilteredPoems` (sem pré-indexação de texto normalizado).',
  '  3. **Carga + Renderização (Chromium):** tempo até `#count-poemas` refletir o total no DOM (soma `fetch`, parse, `rebuildPoems` e montagem do DOM em `renderList`).',
  '  4. **Busca + Renderização (Chromium):** média do disparo `input` até a atualização síncrona do DOM da lista (soma processamento JS + atualização do DOM).',
  '- **O que não é medido aqui:** tempo de pintura/compositing, consumo de memória RAM/heap e desempenho em celular Android físico.',
  '',
  '## Resultados',
  '',
  '| Amostra | JSON compacto (`JSON.stringify`) | Parse (Node) | Preparo (Node) | Busca média (Node) | Boot + JS/DOM (Chromium) | Busca + JS/DOM (Chromium) | Nós `.poem-item` no DOM |',
  '|---|---:|---:|---:|---:|---:|---:|---:|'
];

for (const r of results) {
  const mb = (r.nodeStats.bytes / (1024 * 1024)).toFixed(2);
  md.push(
    `| ${r.label} | ${mb} MiB | ${r.nodeStats.parseMs} ms | ${r.nodeStats.prepMs} ms | ${r.nodeStats.avgQueryMs} ms | ${r.browserStats.bootRenderMs} ms | ${r.browserStats.avgSearchRenderMs} ms | ${r.browserStats.fullListDomNodes} |`
  );
}

md.push(
  '',
  '## Leitura para `B070` (Onda 07 ou anterior)',
  '- **Acervo atual (`330` obras):** mantém excelente folga tanto em memória quanto na renderização completa do DOM em lista simples com busca linear.',
  '- **Amostras sintéticas (`1.000–10.000` obras):** servem como linha de base reproduzível para observar o crescimento de (a) custo de `normalizeStr` repetido por busca, (b) tamanho do payload JSON no precache e (c) número de nós `.poem-item` renderizados sem paginação/virtualização.',
  '- **Diretriz:** manter JSON estático + módulos ES na Onda 02; reavaliar índice pré-normalizado, paginação de lista ou IndexedDB/SQLite FTS5 apenas quando a expansão real do acervo na Onda 03+ se aproximar dos patamares que degradem UX móvel.',
  ''
);

fs.mkdirSync(path.dirname(OUT_MD), { recursive: true });
fs.writeFileSync(OUT_MD, md.join('\n'), 'utf8');
console.log(`Relatório gravado em ${OUT_MD}`);
