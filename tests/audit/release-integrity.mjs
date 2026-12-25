import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const DEFAULT_PUBLISHED_SW_URL = 'https://digitton.github.io/pasargada/sw.js';

const TEXT_ASSETS = new Set(['./', './index.html', './poemas.json', './manifest.json']);
const LICENSE_FILES = [
  'assets/fonts/licenses/OFL-EB-Garamond.txt',
  'assets/fonts/licenses/OFL-Inter.txt',
  'assets/fonts/licenses/OFL-Lora.txt'
];

const PUBLISH_ALLOWLIST = [
  'index.html',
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

function sha256Asset(assetPath, absPath) {
  let buf = fs.readFileSync(absPath);
  if (TEXT_ASSETS.has(assetPath)) {
    const normalized = buf.toString('utf8').replace(/\r\n/g, '\n');
    buf = Buffer.from(normalized, 'utf8');
  }
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function assetToRelPath(assetPath) {
  if (assetPath === './') return 'index.html';
  return assetPath.replace(/^\.\//, '');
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

function computeAllHashes(coreAssets) {
  const hashes = {};
  for (const asset of coreAssets) {
    const rel = assetToRelPath(asset);
    const abs = path.join(REPO_ROOT, rel);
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

function syncHashes() {
  const swPath = path.join(REPO_ROOT, 'sw.js');
  const swText = fs.readFileSync(swPath, 'utf8');
  const coreAssets = parseCoreAssets(swText);
  const hashes = computeAllHashes(coreAssets);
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
    sync: false,
    stageDir: null,
    baselineSw: process.env.PASARGADA_PUBLISHED_SW || null,
    baselineGitRef: null,
    requirePublishedBaseline: false,
    skipPublishedCheck: false
  };

  for (let i = 0; i < rawArgs.length; i += 1) {
    const arg = rawArgs[i];
    if (arg === '--sync') {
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
      cwd: REPO_ROOT,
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
  const errors = [];
  const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf8');
  const readmeText = fs.readFileSync(path.join(REPO_ROOT, 'README.md'), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'manifest.json'), 'utf8'));

  // 1. Coerência de APP_VERSION
  const metaVer = (indexHtml.match(/<meta\s+name=["']pasargada-app-version["']\s+content=["']([^"']+)["']/i) || [])[1];
  const jsVer = (indexHtml.match(/const\s+APP_VERSION\s*=\s*['"]([^'"]+)['"]/) || [])[1];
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

  // 2. Recursos do manifest.json
  const coreAssets = parseCoreAssets(swText);
  if (Array.isArray(manifest.icons)) {
    for (const icon of manifest.icons) {
      const rel = String(icon.src || '').replace(/^\.\//, '');
      if (!rel || !fs.existsSync(path.join(REPO_ROOT, rel))) {
        errors.push(`Ícone do manifest.json ausente: ${icon.src}`);
      }
      if (!coreAssets.includes(icon.src)) {
        errors.push(`Ícone do manifest.json ausente em CORE_ASSETS: ${icon.src}`);
      }
    }
  } else {
    errors.push('manifest.json sem array icons válido');
  }

  // 3. Existência e hashes SHA-256 de todos os CORE_ASSETS (somente leitura)
  const declaredHashes = parseCoreHashes(swText);
  if (!declaredHashes) {
    errors.push('CORE_ASSET_HASHES não encontrado em sw.js');
  }
  let actualHashes = {};
  try {
    actualHashes = computeAllHashes(coreAssets);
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

  // 4. Licenças obrigatórias das fontes
  for (const lic of LICENSE_FILES) {
    const abs = path.join(REPO_ROOT, lic);
    if (!fs.existsSync(abs) || fs.statSync(abs).size === 0) {
      errors.push(`Arquivo de licença ausente ou vazio: ${lic}`);
    }
  }

  // 5. Garantir allowlist completa no disco
  for (const rel of PUBLISH_ALLOWLIST) {
    if (!fs.existsSync(path.join(REPO_ROOT, rel))) {
      errors.push(`Arquivo da lista de publicação ausente: ${rel}`);
    }
  }

  // 6. Comparação somente leitura com a última versão publicada com sucesso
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
    `Integridade de release OK: v${swVer} (cache ${swCacheVer}) | ${coreAssets.length} CORE_ASSETS com SHA-256 | ${LICENSE_FILES.length} licenças OFL | ${PUBLISH_ALLOWLIST.length} arquivos na allowlist.`
  );
  if (baselineNote) console.log(baselineNote);
}

async function stagePublishDir(opts) {
  await verifyRelease(opts);
  const targetDir = path.resolve(process.cwd(), opts.stageDir);
  if (targetDir === REPO_ROOT || !targetDir) {
    throw new Error('Diretório de staging inválido');
  }
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.mkdirSync(targetDir, { recursive: true });
  for (const rel of PUBLISH_ALLOWLIST) {
    const src = path.join(REPO_ROOT, rel);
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
    syncHashes();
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
