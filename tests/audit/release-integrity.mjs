import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');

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
  if (!m) throw new Error('CORE_ASSET_HASHES não encontrado em sw.js');
  const map = {};
  for (const line of m[1].matchAll(/['"]([^'"]+)['"]\s*:\s*['"]([0-9a-f]{64})['"]/gi)) {
    map[line[1]] = line[2].toLowerCase();
  }
  return map;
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

function verifyRelease() {
  const errors = [];
  const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
  const swText = fs.readFileSync(path.join(REPO_ROOT, 'sw.js'), 'utf8');
  const readmeText = fs.readFileSync(path.join(REPO_ROOT, 'README.md'), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'manifest.json'), 'utf8'));

  // 1. Coerência de APP_VERSION
  const metaVer = (indexHtml.match(/<meta\s+name=["']pasargada-app-version["']\s+content=["']([^"']+)["']/i) || [])[1];
  const jsVer = (indexHtml.match(/const\s+APP_VERSION\s*=\s*['"]([^'"]+)['"]/) || [])[1];
  const footerVer = (indexHtml.match(/id=["']app-version-footer["'][^>]*>Pasárgada\s+v([0-9]+\.[0-9]+\.[0-9]+)/i) || [])[1];
  const swVer = (swText.match(/const\s+APP_VERSION\s*=\s*['"]([^'"]+)['"]/) || [])[1];
  const readmeVer = (readmeText.match(/\*\*Versão do aplicativo:\*\*\s*`([^`]+)`/) || [])[1];

  const versions = { metaVer, jsVer, footerVer, swVer, readmeVer };
  const uniqueVersions = new Set(Object.values(versions).filter(Boolean));
  if (Object.values(versions).some((v) => !v) || uniqueVersions.size !== 1) {
    errors.push(`APP_VERSION inconsistente: ${JSON.stringify(versions)}`);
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

  // 3. Existência e hashes SHA-256 de todos os CORE_ASSETS
  const declaredHashes = parseCoreHashes(swText);
  let actualHashes = {};
  try {
    actualHashes = computeAllHashes(coreAssets);
  } catch (err) {
    errors.push(err.message);
  }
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

  if (errors.length > 0) {
    console.error('FALHA na verificação de integridade de release:');
    for (const e of errors) console.error(` - ${e}`);
    process.exit(1);
  }

  console.log(`Integridade de release OK: v${swVer} | ${coreAssets.length} CORE_ASSETS com SHA-256 | ${LICENSE_FILES.length} licenças OFL | ${PUBLISH_ALLOWLIST.length} arquivos na allowlist de publicação.`);
}

function stagePublishDir(targetDirArg) {
  verifyRelease();
  const targetDir = path.resolve(process.cwd(), targetDirArg);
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

const args = process.argv.slice(2);
if (args[0] === '--sync') {
  syncHashes();
} else if (args[0] === '--stage') {
  if (!args[1]) {
    console.error('Uso: node audit/release-integrity.mjs --stage <diretorio>');
    process.exit(1);
  }
  stagePublishDir(args[1]);
} else {
  verifyRelease();
}
