import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = path.resolve(__dirname, '../..');
const DEFAULT_PUBLISHED_SW_URL = 'https://digitton.github.io/pasargada/sw.js';

const TEXT_ASSET_EXTS = new Set(['.html', '.css', '.js', '.mjs', '.json']);
const TEXT_ASSETS = new Set(['./', './index.html', './poemas.json', './manifest.json']);
const LICENSE_FILES = [
  'assets/fonts/licenses/OFL-EB-Garamond.txt',
  'assets/fonts/licenses/OFL-Inter.txt',
  'assets/fonts/licenses/OFL-Lora.txt'
];

const PUBLISH_ALLOWLIST = [
  'index.html',
  'src/css/fonts.css',
  'src/css/tokens.css',
  'src/css/base.css',
  'src/css/reader.css',
  'src/css/components.css',
  'src/js/config.js',
  'src/js/utils.js',
  'src/js/glossary.js',
  'src/js/validators.js',
  'src/js/state.js',
  'src/js/storage.js',
  'src/js/catalog.js',
  'src/js/highlights.js',
  'src/js/backup.js',
  'src/js/dom.js',
  'src/js/a11y.js',
  'src/js/speech.js',
  'src/js/share.js',
  'src/js/reader.js',
  'src/js/navigation.js',
  'src/js/data-modal.js',
  'src/js/pwa.js',
  'src/js/main.js',
  'poemas.json',
  'manifest.json',
  'sw.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-192.png',
  'icons/icon-maskable-512.png',
  'assets/fonts/eb-garamond-normal-latin.woff2',
  'assets/fonts/eb-garamond-normal-latin-ext.woff2',
  'assets/fonts/eb-garamond-italic-latin.woff2',
  'assets/fonts/eb-garamond-italic-latin-ext.woff2',
  'assets/fonts/inter-normal-latin.woff2',
  'assets/fonts/inter-normal-latin-ext.woff2',
  'assets/fonts/lora-normal-latin.woff2',
  'assets/fonts/lora-normal-latin-ext.woff2',
  'assets/fonts/lora-italic-latin.woff2',
  'assets/fonts/lora-italic-latin-ext.woff2',
  ...LICENSE_FILES
];

function isTextAsset(assetPath) {
  if (TEXT_ASSETS.has(assetPath)) return true;
  const clean = assetPath.split('?')[0].split('#')[0].toLowerCase();
  const ext = path.extname(clean);
  return TEXT_ASSET_EXTS.has(ext);
}

function sha256Asset(assetPath, absPath) {
  let buf = fs.readFileSync(absPath);
  if (isTextAsset(assetPath)) {
    const normalized = buf.toString('utf8').replace(/\r\n/g, '\n');
    buf = Buffer.from(normalized, 'utf8');
  }
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function assetToRelPath(assetPath) {
  if (assetPath === './') return 'index.html';
  return assetPath.replace(/^\.\//, '');
}

function toDotRel(relPath) {
  const norm = relPath.replace(/\\/g, '/').replace(/^\.\//, '');
  return `./${norm}`;
}

function parseCoreAssets(swText) {
  const m = swText.match(/const\s+CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/);
  if (!m) throw new Error('CORE_ASSETS não encontrado em sw.js');
  return Array.from(m[1].matchAll(/['"]([^'"]+)['"]/g)).map((x) => x[1]);
}

function parseCoreHashes(swText) {
  const m = swText.match(/const\s+CORE_ASSET_HASHES\s*=\s*\{([\s\S]*?)\};/);
  if (!m) return null;
  const map = {};
  for (const line of m[1].matchAll(/['"]([^'"]+)['"]\s*:\s*['"]([0-9a-f]{64})['"]/gi)) {
    map[line[1]] = line[2].toLowerCase();
  }
  return map;
}

function parseCacheVersion(swText) {
  const m = swText.match(/const\s+CACHE_VERSION\s*=\s*['"]([^'"]+)['"]/);
  return m ? m[1] : null;
}

function parseAppVersion(swText) {
  const m = swText.match(/const\s+APP_VERSION\s*=\s*['"]([^'"]+)['"]/);
  return m ? m[1] : null;
}

function parseSwMetadata(swText) {
  return {
    appVersion: parseAppVersion(swText),
    cacheVersion: parseCacheVersion(swText),
    coreAssets: parseCoreAssets(swText),
    coreAssetHashes: parseCoreHashes(swText)
  };
}

function resolveRelativeDep(fromRel, rawRef) {
  if (!rawRef) return null;
  const ref = rawRef.trim();
  if (!ref || /^(?:https?:|data:|blob:|mailto:|#|\/\/)/i.test(ref)) return null;
  const clean = ref.split('?')[0].split('#')[0];
  if (!clean) return null;
  const fromDir = path.posix.dirname(fromRel.replace(/\\/g, '/'));
  const resolved = path.posix.normalize(path.posix.join(fromDir === '.' ? '' : fromDir, clean));
  if (resolved.startsWith('..') || path.posix.isAbsolute(resolved)) return null;
  return resolved;
}

function discoverRuntimeGraph(repoRoot, manifest) {
  const deps = new Set(['index.html', 'poemas.json', 'manifest.json']);
  const missingOnDisk = [];
  const jsGraph = new Map();
  const visitedCss = new Set();
  const visitedJs = new Set();

  const indexPath = path.join(repoRoot, 'index.html');
  const html = fs.readFileSync(indexPath, 'utf8');

  // Manifest icons
  if (Array.isArray(manifest.icons)) {
    for (const icon of manifest.icons) {
      const rel = resolveRelativeDep('manifest.json', icon.src);
      if (rel) deps.add(rel);
    }
  }

  // HTML references: <link href>, <script src>
  const cssQueue = [];
  const jsQueue = [];
  for (const m of html.matchAll(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi)) {
    const tag = m[0];
    const rel = resolveRelativeDep('index.html', m[1]);
    if (!rel) continue;
    deps.add(rel);
    if (/rel=["']stylesheet["']/i.test(tag) || rel.endsWith('.css')) {
      cssQueue.push(rel);
    }
  }
  for (const m of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)) {
    const rel = resolveRelativeDep('index.html', m[1]);
    if (!rel) continue;
    deps.add(rel);
    if (/\.(?:js|mjs)$/i.test(rel)) jsQueue.push(rel);
  }

  // Inline <style> url(...)
  for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    const css = m[1].replace(/\/\*[\s\S]*?\*\//g, '');
    for (const um of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
      const rel = resolveRelativeDep('index.html', um[1]);
      if (rel) deps.add(rel);
    }
  }

  // Traverse CSS url(...) and @import
  while (cssQueue.length > 0) {
    const cssRel = cssQueue.shift();
    if (visitedCss.has(cssRel)) continue;
    visitedCss.add(cssRel);
    const abs = path.join(repoRoot, cssRel);
    if (!fs.existsSync(abs)) {
      missingOnDisk.push(cssRel);
      continue;
    }
    const css = fs.readFileSync(abs, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const um of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
      const rel = resolveRelativeDep(cssRel, um[1]);
      if (rel) deps.add(rel);
    }
    for (const im of css.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']/gi)) {
      const rel = resolveRelativeDep(cssRel, im[1]);
      if (rel) {
        deps.add(rel);
        cssQueue.push(rel);
      }
    }
  }

  // Traverse ES modules import/export ... from './...'
  const importRe = /(?:^|[\n;])\s*(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;
  const dynImportRe = /import\(\s*["']([^"']+)["']\s*\)/g;
  while (jsQueue.length > 0) {
    const jsRel = jsQueue.shift();
    if (visitedJs.has(jsRel)) continue;
    visitedJs.add(jsRel);
    const abs = path.join(repoRoot, jsRel);
    if (!fs.existsSync(abs)) {
      missingOnDisk.push(jsRel);
      continue;
    }
    const code = fs.readFileSync(abs, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    const imports = [];
    for (const m of code.matchAll(importRe)) {
      const rel = resolveRelativeDep(jsRel, m[1]);
      if (rel) {
        imports.push(rel);
        deps.add(rel);
        if (/\.(?:js|mjs)$/i.test(rel)) jsQueue.push(rel);
      }
    }
    for (const m of code.matchAll(dynImportRe)) {
      const rel = resolveRelativeDep(jsRel, m[1]);
      if (rel) {
        imports.push(rel);
        deps.add(rel);
        if (/\.(?:js|mjs)$/i.test(rel)) jsQueue.push(rel);
      }
    }
    jsGraph.set(jsRel, [...new Set(imports)]);
  }

  // Detect circular ES module dependencies
  const cycles = [];
  const stateMap = new Map(); // 0/undef=unvisited, 1=visiting, 2=done
  const stack = [];
  function dfs(node) {
    stateMap.set(node, 1);
    stack.push(node);
    for (const next of (jsGraph.get(node) || [])) {
      if (!jsGraph.has(next)) continue;
      const st = stateMap.get(next) || 0;
      if (st === 1) {
        const idx = stack.indexOf(next);
        cycles.push(stack.slice(idx).concat(next).join(' -> '));
      } else if (st === 0) {
        dfs(next);
      }
    }
    stack.pop();
    stateMap.set(node, 2);
  }
  for (const node of jsGraph.keys()) {
    if (!stateMap.get(node)) dfs(node);
  }

  return {
    deps: [...deps].sort(),
    missingOnDisk: [...new Set(missingOnDisk)].sort(),
    jsModules: [...jsGraph.keys()].sort(),
    cycles
  };
}

function findJsAppVersion(repoRoot, indexHtml) {
  const inline = (indexHtml.match(/const\s+APP_VERSION\s*=\s*['"]([^'"]+)['"]/) || [])[1];
  if (inline) return { value: inline, source: 'index.html' };
  const configPath = path.join(repoRoot, 'src/js/config.js');
  if (fs.existsSync(configPath)) {
    const txt = fs.readFileSync(configPath, 'utf8');
    const m = txt.match(/(?:export\s+)?const\s+APP_VERSION\s*=\s*['"]([^'"]+)['"]/);
    if (m) return { value: m[1], source: 'src/js/config.js' };
  }
  return { value: undefined, source: null };
}

function computeAllHashes(repoRoot, coreAssets) {
  const hashes = {};
  for (const asset of coreAssets) {
    const rel = assetToRelPath(asset);
    const abs = path.join(repoRoot, rel);
    if (!fs.existsSync(abs)) {
      throw new Error(`Recurso de CORE_ASSETS ausente no disco: ${rel}`);
    }
    hashes[asset] = sha256Asset(asset, abs);
  }
  return hashes;
}

function formatHashesBlock(coreAssets, hashes) {
  const lines = coreAssets.map((asset) => `  '${asset}': '${hashes[asset]}'`);
  return `const CORE_ASSET_HASHES = {\n${lines.join(',\n')}\n};`;
}

function syncHashes(repoRoot) {
  const swPath = path.join(repoRoot, 'sw.js');
  const swText = fs.readFileSync(swPath, 'utf8');
  const coreAssets = parseCoreAssets(swText);
  const hashes = computeAllHashes(repoRoot, coreAssets);
  const block = formatHashesBlock(coreAssets, hashes);
  const updated = swText.replace(/const\s+CORE_ASSET_HASHES\s*=\s*\{[\s\S]*?\};/, block);
  if (updated === swText && !swText.includes(block)) {
    throw new Error('Não foi possível atualizar CORE_ASSET_HASHES em sw.js');
  }
  fs.writeFileSync(swPath, updated, 'utf8');
  console.log(`CORE_ASSET_HASHES sincronizado (${coreAssets.length} entradas).`);
}

function parseCliArgs(rawArgs) {
  const opts = {
    root: DEFAULT_REPO_ROOT,
    sync: false,
    stageDir: null,
    baselineSw: process.env.PASARGADA_PUBLISHED_SW || null,
    baselineGitRef: null,
    requirePublishedBaseline: false,
    skipPublishedCheck: false
  };

  for (let i = 0; i < rawArgs.length; i += 1) {
    const arg = rawArgs[i];
    if (arg === '--root') {
      opts.root = path.resolve(process.cwd(), rawArgs[++i] || '');
    } else if (arg === '--sync') {
      opts.sync = true;
    } else if (arg === '--stage') {
      opts.stageDir = rawArgs[++i] || null;
      if (!opts.stageDir) {
        throw new Error('Uso: node audit/release-integrity.mjs --stage <diretorio>');
      }
    } else if (arg === '--baseline-sw') {
      opts.baselineSw = rawArgs[++i] || null;
      if (!opts.baselineSw) {
        throw new Error('Informe o caminho ou URL após --baseline-sw');
      }
    } else if (arg === '--baseline-git-ref') {
      opts.baselineGitRef = rawArgs[++i] || null;
      if (!opts.baselineGitRef) {
        throw new Error('Informe a referência Git após --baseline-git-ref');
      }
    } else if (arg === '--require-published-baseline') {
      opts.requirePublishedBaseline = true;
    } else if (arg === '--skip-published-check') {
      opts.skipPublishedCheck = true;
    } else {
      throw new Error(`Opção desconhecida: ${arg}`);
    }
  }
  return opts;
}

async function fetchTextWithTimeout(url, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
      signal: ctrl.signal
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} ao obter ${url}`);
    }
    return await resp.text();
  } finally {
    clearTimeout(timer);
  }
}

async function loadPublishedBaselineSw(opts) {
  if (opts.skipPublishedCheck) {
    return { status: 'skipped', label: 'ignorado via --skip-published-check', text: null };
  }

  if (opts.baselineGitRef) {
    const text = execFileSync('git', ['show', `${opts.baselineGitRef}:sw.js`], {
      cwd: opts.root,
      encoding: 'utf8',
      maxBuffer: 2 * 1024 * 1024
    });
    return { status: 'ok', label: `git:${opts.baselineGitRef}:sw.js`, text };
  }

  const target = opts.baselineSw || DEFAULT_PUBLISHED_SW_URL;
  const isUrl = /^https?:\/\//i.test(target);

  if (!isUrl) {
    const absPath = path.resolve(process.cwd(), target);
    if (!fs.existsSync(absPath)) {
      throw new Error(`Arquivo de referência publicada não encontrado: ${absPath}`);
    }
    return { status: 'ok', label: target, text: fs.readFileSync(absPath, 'utf8') };
  }

  try {
    const text = await fetchTextWithTimeout(target, 8000);
    return { status: 'ok', label: target, text };
  } catch (err) {
    if (opts.requirePublishedBaseline || opts.baselineSw) {
      throw new Error(`Falha ao obter sw.js publicado de referência (${target}): ${err.message}`);
    }
    return { status: 'unavailable', label: target, error: err.message, text: null };
  }
}

function compareWithPublishedBaseline(currentMeta, publishedMeta, label) {
  const errors = [];
  if (!publishedMeta.cacheVersion) {
    errors.push(`Não foi possível identificar CACHE_VERSION na referência publicada (${label}).`);
    return { errors, summary: null };
  }
  if (!publishedMeta.coreAssetHashes) {
    if (currentMeta.cacheVersion === publishedMeta.cacheVersion) {
      errors.push(
        `A referência publicada (${label}) não possui CORE_ASSET_HASHES; não é seguro reutilizar CACHE_VERSION '${currentMeta.cacheVersion}'.`
      );
      return { errors, summary: null };
    }
    return {
      errors: [],
      summary: `Referência publicada (${label}) sem CORE_ASSET_HASHES; transição de CACHE_VERSION aceita (${publishedMeta.cacheVersion} -> ${currentMeta.cacheVersion}).`
    };
  }

  const pubAssets = publishedMeta.coreAssets;
  const curAssets = currentMeta.coreAssets;
  const pubSet = new Set(pubAssets);
  const curSet = new Set(curAssets);

  const added = curAssets.filter((a) => !pubSet.has(a));
  const removed = pubAssets.filter((a) => !curSet.has(a));
  const orderChanged = added.length === 0 && removed.length === 0 &&
    curAssets.some((a, idx) => pubAssets[idx] !== a);

  const changedHashes = [];
  for (const asset of curAssets) {
    if (!pubSet.has(asset)) continue;
    const pubHash = publishedMeta.coreAssetHashes[asset];
    const curHash = currentMeta.coreAssetHashes[asset];
    if (!pubHash || pubHash !== curHash) {
      changedHashes.push(asset);
    }
  }

  const hasAssetChange = added.length > 0 || removed.length > 0 || orderChanged || changedHashes.length > 0;

  if (!hasAssetChange) {
    return {
      errors: [],
      summary: `Comparação com publicação (${label}): 0 recursos essenciais alterados (alteração apenas de docs/tests ou republicação idêntica permitida com CACHE_VERSION '${currentMeta.cacheVersion}').`
    };
  }

  if (currentMeta.cacheVersion === publishedMeta.cacheVersion) {
    const details = [];
    if (added.length > 0) details.push(`adicionados: ${added.join(', ')}`);
    if (removed.length > 0) details.push(`removidos: ${removed.join(', ')}`);
    if (orderChanged) details.push('ordem de CORE_ASSETS alterada');
    if (changedHashes.length > 0) details.push(`hash alterado: ${changedHashes.join(', ')}`);
    errors.push(
      `Reutilização bloqueada de CACHE_VERSION '${currentMeta.cacheVersion}' em relação à última publicação (${label}). ` +
      `Recursos essenciais divergentes (${details.join(' | ')}). Incremente CACHE_VERSION em sw.js e execute npm run sync-release.`
    );
    return { errors, summary: null };
  }

  const totalDiffs = added.length + removed.length + changedHashes.length + (orderChanged ? 1 : 0);
  return {
    errors: [],
    summary: `Comparação com publicação (${label}): ${totalDiffs} alteração(ões) em CORE_ASSETS com novo CACHE_VERSION (${publishedMeta.cacheVersion} -> ${currentMeta.cacheVersion}).`
  };
}

async function verifyRelease(opts) {
  const repoRoot = opts.root;
  const errors = [];
  const indexHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
  const swText = fs.readFileSync(path.join(repoRoot, 'sw.js'), 'utf8');
  const readmeText = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, 'manifest.json'), 'utf8'));

  // 1. Coerência de APP_VERSION (suporta inline ou src/js/config.js)
  const metaVer = (indexHtml.match(/<meta\s+name=["']pasargada-app-version["']\s+content=["']([^"']+)["']/i) || [])[1];
  const jsVerInfo = findJsAppVersion(repoRoot, indexHtml);
  const jsVer = jsVerInfo.value;
  const footerVer = (indexHtml.match(/id=["']app-version-footer["'][^>]*>Pasárgada\s+v([0-9]+\.[0-9]+\.[0-9]+)/i) || [])[1];
  const swVer = parseAppVersion(swText);
  const swCacheVer = parseCacheVersion(swText);
  const readmeVer = (readmeText.match(/\*\*Versão do aplicativo:\*\*\s*`([^`]+)`/) || [])[1];

  const versions = { metaVer, jsVer, footerVer, swVer, readmeVer };
  const uniqueVersions = new Set(Object.values(versions).filter(Boolean));
  if (Object.values(versions).some((v) => !v) || uniqueVersions.size !== 1) {
    errors.push(`APP_VERSION inconsistente: ${JSON.stringify(versions)}`);
  }
  if (!swCacheVer) {
    errors.push('CACHE_VERSION ausente ou inválido em sw.js');
  }

  // 2. Recursos do manifest.json + grafo real de dependências runtime
  const coreAssets = parseCoreAssets(swText);
  const allowSet = new Set(PUBLISH_ALLOWLIST);
  if (Array.isArray(manifest.icons)) {
    for (const icon of manifest.icons) {
      const rel = String(icon.src || '').replace(/^\.\//, '');
      if (!rel || !fs.existsSync(path.join(repoRoot, rel))) {
        errors.push(`Ícone do manifest.json ausente: ${icon.src}`);
      }
      if (!coreAssets.includes(icon.src)) {
        errors.push(`Ícone do manifest.json ausente em CORE_ASSETS: ${icon.src}`);
      }
    }
  } else {
    errors.push('manifest.json sem array icons válido');
  }

  const graph = discoverRuntimeGraph(repoRoot, manifest);
  for (const miss of graph.missingOnDisk) {
    errors.push(`Dependência de runtime ausente no disco: ${miss}`);
  }
  for (const cyc of graph.cycles) {
    errors.push(`Ciclo de importação detectado em módulos ES: ${cyc}`);
  }
  for (const dep of graph.deps) {
    const abs = path.join(repoRoot, dep);
    if (!fs.existsSync(abs)) {
      errors.push(`Dependência de runtime ausente no disco: ${dep}`);
    }
    const dotDep = toDotRel(dep);
    if (!coreAssets.includes(dotDep) && !(dep === 'index.html' && coreAssets.includes('./'))) {
      errors.push(`Dependência de runtime ausente em CORE_ASSETS (sw.js): ${dotDep}`);
    }
    if (!allowSet.has(dep)) {
      errors.push(`Dependência de runtime ausente em PUBLISH_ALLOWLIST: ${dep}`);
    }
  }

  // 3. Garantir tratamento coerente de arquivos texto em sw.js (CRLF/LF)
  const swHasTextHelper = /TEXT_ASSET_EXTS|function\s+isTextAsset\b/.test(swText);
  if (!swHasTextHelper) {
    for (const asset of coreAssets) {
      if (isTextAsset(asset) && !swText.includes(`'${asset}'`)) {
        errors.push(`Arquivo texto em CORE_ASSETS não coberto por normalização LF em sw.js: ${asset}`);
      }
    }
  }

  // 4. Existência e hashes SHA-256 de todos os CORE_ASSETS (somente leitura)
  const declaredHashes = parseCoreHashes(swText);
  if (!declaredHashes) {
    errors.push('CORE_ASSET_HASHES não encontrado em sw.js');
  }
  let actualHashes = {};
  try {
    actualHashes = computeAllHashes(repoRoot, coreAssets);
  } catch (err) {
    errors.push(err.message);
  }
  if (declaredHashes) {
    for (const asset of coreAssets) {
      if (!declaredHashes[asset]) {
        errors.push(`Hash SHA-256 ausente em sw.js para: ${asset}`);
      } else if (actualHashes[asset] && declaredHashes[asset] !== actualHashes[asset]) {
        errors.push(`Hash SHA-256 divergente para ${asset}: sw.js=${declaredHashes[asset]}, disco=${actualHashes[asset]}`);
      }
    }
    for (const declaredKey of Object.keys(declaredHashes)) {
      if (!coreAssets.includes(declaredKey)) {
        errors.push(`Hash extra em CORE_ASSET_HASHES não listado em CORE_ASSETS: ${declaredKey}`);
      }
    }
  }

  // 5. Licenças obrigatórias das fontes
  for (const lic of LICENSE_FILES) {
    const abs = path.join(repoRoot, lic);
    if (!fs.existsSync(abs) || fs.statSync(abs).size === 0) {
      errors.push(`Arquivo de licença ausente ou vazio: ${lic}`);
    }
  }

  // 6. Garantir allowlist completa no disco
  for (const rel of PUBLISH_ALLOWLIST) {
    if (!fs.existsSync(path.join(repoRoot, rel))) {
      errors.push(`Arquivo da lista de publicação ausente: ${rel}`);
    }
  }

  // 7. Comparação somente leitura com a última versão publicada com sucesso
  let baselineNote = null;
  if (errors.length === 0) {
    try {
      const baseline = await loadPublishedBaselineSw(opts);
      if (baseline.status === 'ok') {
        const currentMeta = {
          appVersion: swVer,
          cacheVersion: swCacheVer,
          coreAssets,
          coreAssetHashes: declaredHashes
        };
        const publishedMeta = parseSwMetadata(baseline.text);
        const cmp = compareWithPublishedBaseline(currentMeta, publishedMeta, baseline.label);
        errors.push(...cmp.errors);
        baselineNote = cmp.summary;
      } else if (baseline.status === 'unavailable') {
        console.warn(
          `[AVISO] Não foi possível consultar a referência publicada (${baseline.label}: ${baseline.error}). ` +
          `Informe --baseline-sw <arquivo|url> ou --baseline-git-ref <ref> para validação completa.`
        );
        baselineNote = 'Comparação com publicação indisponível localmente (somente validação interna executada).';
      } else {
        baselineNote = 'Comparação com publicação ignorada explicitamente (--skip-published-check).';
      }
    } catch (err) {
      errors.push(err.message);
    }
  }

  if (errors.length > 0) {
    console.error('FALHA na verificação de integridade de release:');
    for (const e of errors) console.error(` - ${e}`);
    process.exit(1);
  }

  console.log(
    `Integridade de release OK: v${swVer} (cache ${swCacheVer}) | ${coreAssets.length} CORE_ASSETS com SHA-256 | ` +
    `${graph.deps.length} deps runtime (${graph.jsModules.length} módulos ES, 0 ciclos) | ${LICENSE_FILES.length} licenças OFL | ${PUBLISH_ALLOWLIST.length} arquivos na allowlist.`
  );
  if (baselineNote) console.log(baselineNote);
}

async function stagePublishDir(opts) {
  await verifyRelease(opts);
  const targetDir = path.resolve(process.cwd(), opts.stageDir);
  if (targetDir === opts.root || !targetDir) {
    throw new Error('Diretório de staging inválido');
  }
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.mkdirSync(targetDir, { recursive: true });
  for (const rel of PUBLISH_ALLOWLIST) {
    const src = path.join(opts.root, rel);
    const dst = path.join(targetDir, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
  fs.writeFileSync(path.join(targetDir, '.nojekyll'), '', 'utf8');
  console.log(`Staging criado em ${targetDir} com ${PUBLISH_ALLOWLIST.length} arquivos + .nojekyll (sem tests/, docs/, .github/ ou README.md).`);
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.sync) {
    syncHashes(opts.root);
  } else if (opts.stageDir) {
    await stagePublishDir(opts);
  } else {
    await verifyRelease(opts);
  }
}

main().catch((err) => {
  console.error(`FALHA: ${err.message}`);
  process.exit(1);
});
