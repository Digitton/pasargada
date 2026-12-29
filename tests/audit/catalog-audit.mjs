import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = path.resolve(__dirname, '../..');
const DEFAULT_OUT_DIR = path.resolve(__dirname, '../output');

function parseCliArgs(args) {
  let root = DEFAULT_REPO_ROOT;
  let outDir = DEFAULT_OUT_DIR;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--root') {
      root = path.resolve(process.cwd(), args[++i] || '');
    } else if (args[i] === '--out-dir') {
      outDir = path.resolve(process.cwd(), args[++i] || '');
    } else {
      throw new Error(`Opção desconhecida: ${args[i]}`);
    }
  }
  return { root, outDir };
}

const { root: REPO_ROOT, outDir: OUT_DIR } = parseCliArgs(process.argv.slice(2));
fs.mkdirSync(OUT_DIR, { recursive: true });

function normalizeStr(str) {
  return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function slugify(str) {
  return normalizeStr(str).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
}

function getPoemLines(texto) {
  return String(texto || '').trim().split('\n').map((l) => l.trim()).filter(Boolean);
}

const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function isValidHexColor(hex) {
  return typeof hex === 'string' && HEX_COLOR_RE.test(hex.trim());
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16)
    ];
  }
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

function relLuminance([r, g, b]) {
  const toLin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function contrastRatioRaw(hex1, hex2) {
  const l1 = relLuminance(hexToRgb(hex1));
  const l2 = relLuminance(hexToRgb(hex2));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function collectStyles(html, repoRoot) {
  const styleSources = [];
  const missingStyles = [];
  const chunks = [];

  // Lê <link rel="stylesheet" href="..."> e <style>...</style> na ordem exata do HTML
  const tokenRe = /<link\b[^>]*rel=["']stylesheet["'][^>]*>|<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  for (const m of html.matchAll(tokenRe)) {
    const full = m[0];
    if (/^<style\b/i.test(full)) {
      styleSources.push('index.html:<style>');
      chunks.push(stripCssComments(m[1] || ''));
      continue;
    }
    const hrefMatch = full.match(/\bhref=["']([^"']+)["']/i);
    if (!hrefMatch) continue;
    const href = hrefMatch[1].trim();
    if (/^https?:\/\//i.test(href) || href.startsWith('//')) {
      continue;
    }
    const cleanRel = href.split('?')[0].split('#')[0].replace(/^\.\//, '');
    const absPath = path.resolve(repoRoot, cleanRel);
    if (!absPath.startsWith(repoRoot + path.sep) || !fs.existsSync(absPath)) {
      missingStyles.push(href);
      continue;
    }
    styleSources.push(cleanRel.replace(/\\/g, '/'));
    chunks.push(stripCssComments(fs.readFileSync(absPath, 'utf8')));
  }

  return { combinedCss: chunks.join('\n'), styleSources, missingStyles };
}

function parseThemesCss(css) {
  const themes = {};
  const requiredThemes = ['sepia', 'claro', 'escuro'];
  for (const name of requiredThemes) {
    const re = new RegExp(`\\[data-theme=["']${name}["']\\]\\s*\\{([^}]+)\\}`, 'g');
    const vars = {};
    let matched = false;
    for (const m of css.matchAll(re)) {
      matched = true;
      for (const line of m[1].split('\n')) {
        const vm = line.match(/(--[a-z0-9-]+)\s*:\s*([^;]+);/i);
        if (vm) vars[vm[1]] = vm[2].trim();
      }
    }
    if (matched) themes[name] = vars;
  }
  return themes;
}

function listJsFilesRecursively(dirAbs) {
  if (!fs.existsSync(dirAbs)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    const full = path.join(dirAbs, entry.name);
    if (entry.isDirectory()) {
      results.push(...listJsFilesRecursively(full));
    } else if (entry.isFile() && /\.(?:js|mjs)$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results.sort();
}

function extractGlossaryMap(htmlRaw, jsFiles) {
  const sources = [{ label: 'index.html', text: htmlRaw }];
  for (const abs of jsFiles) {
    sources.push({
      label: path.relative(REPO_ROOT, abs).replace(/\\/g, '/'),
      text: fs.readFileSync(abs, 'utf8')
    });
  }
  for (const src of sources) {
    const m = src.text.match(/(?:export\s+)?const\s+GLOSSARY_MAP\s*=\s*(\{[\s\S]*?\})\s*;/);
    if (m) {
      return { source: src.label, map: JSON.parse(m[1]) };
    }
  }
  throw new Error('Could not locate GLOSSARY_MAP in index.html or src/js/');
}

function detectBuiltinPoems(htmlRaw, jsFiles) {
  const re = /^\s*(?:export\s+)?const\s+BUILTIN_POEMS\s*=/m;
  if (re.test(htmlRaw)) return true;
  for (const abs of jsFiles) {
    if (re.test(fs.readFileSync(abs, 'utf8'))) return true;
  }
  return false;
}

const indexPath = path.join(REPO_ROOT, 'index.html');
const catalogPath = path.join(REPO_ROOT, 'poemas.json');
const refPath = path.join(REPO_ROOT, 'docs/campanhas/ONDA-01B/referencia-v0.4.1.json');

const htmlRaw = fs.readFileSync(indexPath, 'utf8');
const catalogRaw = fs.readFileSync(catalogPath, 'utf8');
const refData = JSON.parse(fs.readFileSync(refPath, 'utf8'));
const jsFiles = listJsFilesRecursively(path.join(REPO_ROOT, 'src/js'));

const htmlLines = htmlRaw.split(/\r?\n/);
const hasBuiltinPoems = detectBuiltinPoems(htmlRaw, jsFiles);
const glossaryInfo = extractGlossaryMap(htmlRaw, jsFiles);
const glossary = glossaryInfo.map;
const catalog = JSON.parse(catalogRaw);

const catalogIds = catalog.map((r) => r.id);
const dupCatalogIds = catalogIds.filter((x, i) => catalogIds.indexOf(x) !== i);
const refIds = (refData.obras || []).map((o) => o.id);
const refIdSet = new Set(refIds);
const catIdSet = new Set(catalogIds);
const missingFromCatalog = refIds.filter((id) => !catIdSet.has(id));
const unexpectedInCatalog = catalogIds.filter((id) => !refIdSet.has(id));

const requiredFields = ['id', 'autor', 'titulo', 'texto', 'edicao_padrao', 'versao_texto', 'tipo_edicao', 'criterio_editorial'];
const missingRequiredFields = [];
for (const r of catalog) {
  for (const f of requiredFields) {
    if (r[f] === undefined || r[f] === null || (typeof r[f] === 'string' && r[f].trim() === '')) {
      missingRequiredFields.push({ id: r.id || `${r.autor} — ${r.titulo}`, field: f });
    }
  }
}

const multiEditionWorks = catalog.filter((r) => Array.isArray(r.edicoes) && r.edicoes.length > 0);
const invalidMultiEdition = multiEditionWorks.filter((r) => r.edicoes.length !== 2 || !r.edicoes.some((e) => e.edicao_id === r.edicao_padrao));

const camoesVariants = [
  'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver',
  'luis-de-camoes-amor-he-hum-fogo-que-arde-sem-se-ver'
];
const camoesBothPresent = camoesVariants.every((id) => catIdSet.has(id));

const catalogByAuthor = {};
const biosByAuthor = {};
const datasByAuthor = {};
const movByAuthor = {};
for (const r of catalog) {
  catalogByAuthor[r.autor] = (catalogByAuthor[r.autor] || 0) + 1;
  (biosByAuthor[r.autor] ||= new Set()).add(String(r.biografia || '').trim());
  (datasByAuthor[r.autor] ||= new Set()).add(String(r.datas || '').trim());
  (movByAuthor[r.autor] ||= new Set()).add(String(r.movimento_literario || '').trim());
}

const bioInconsistencies = Object.entries(biosByAuthor)
  .filter(([, s]) => s.size > 1)
  .map(([autor, s]) => ({ autor, variants: [...s] }));
const datasInconsistencies = Object.entries(datasByAuthor)
  .filter(([, s]) => s.size > 1)
  .map(([autor, s]) => ({ autor, variants: [...s] }));
const movInconsistencies = Object.entries(movByAuthor)
  .filter(([, s]) => s.size > 1)
  .map(([autor, s]) => ({ autor, variants: [...s] }));

let authorRuns = 0;
let prevAuthor = null;
for (const r of catalog) {
  if (r.autor !== prevAuthor) {
    authorRuns += 1;
    prevAuthor = r.autor;
  }
}

const indentedCatalog = catalog.filter((r) =>
  r.texto.split('\n').some((l) => /^[ \t\u00a0\u2000-\u200b\u3000]+\S/.test(l))
);

const damagedSonnetCandidates = catalog
  .filter((r) => {
    const count = getPoemLines(r.texto).length;
    return count === 13 || count === 15;
  })
  .map((r) => ({
    id: r.id,
    autor: r.autor,
    titulo: r.titulo,
    versos: getPoemLines(r.texto).length,
    fonte: r.fonte_url ? 'catalogo' : 'unica'
  }));

const potdDec2026 = [];
for (let day = 1; day <= 31; day++) {
  const seed = 2026 * 10000 + 12 * 100 + day;
  const idx = seed % catalog.length;
  const p = catalog[idx];
  potdDec2026.push({
    date: `2026-12-${String(day).padStart(2, '0')}`,
    seed,
    index: idx,
    id: p.id,
    titulo: p.titulo,
    autorId: slugify(p.autor)
  });
}

// Contraste estrito sobre fontes reais de estilos (inline + <link rel="stylesheet">)
const { combinedCss, styleSources, missingStyles } = collectStyles(htmlRaw, REPO_ROOT);
const themesCss = parseThemesCss(combinedCss);
const requiredThemes = ['sepia', 'claro', 'escuro'];
const requiredBgs = ['--bg-page', '--bg-surface', '--bg-elevated', '--bg-hover', '--bg-active'];
const requiredFgs = ['--text-primary', '--text-secondary', '--text-muted', '--accent'];

const contrastReport = {};
const contrastFailures = [];
const contrastSchemaErrors = [];
const seenPairKeys = new Set();

for (const href of missingStyles) {
  contrastSchemaErrors.push(`Arquivo CSS referenciado ausente no disco: ${href}`);
}
for (const themeName of requiredThemes) {
  const vars = themesCss[themeName];
  if (!vars) {
    contrastSchemaErrors.push(`Tema obrigatório ausente nos estilos: ${themeName}`);
    continue;
  }
  contrastReport[themeName] = {};
  for (const fg of requiredFgs) {
    const fgColor = vars[fg];
    if (!isValidHexColor(fgColor)) {
      contrastSchemaErrors.push(`Cor de texto ausente ou inválida em ${themeName}: ${fg}='${fgColor ?? ''}'`);
      continue;
    }
    contrastReport[themeName][fg] = { color: fgColor };
    for (const bg of requiredBgs) {
      const bgColor = vars[bg];
      if (!isValidHexColor(bgColor)) {
        contrastSchemaErrors.push(`Cor de fundo ausente ou inválida em ${themeName}: ${bg}='${bgColor ?? ''}'`);
        continue;
      }
      const pairKey = `${themeName}|${fg}|${bg}`;
      seenPairKeys.add(pairKey);
      const rawRatio = contrastRatioRaw(fgColor, bgColor);
      const passAA = rawRatio >= 4.5;
      contrastReport[themeName][fg][bg] = {
        bgColor,
        ratio: Number(rawRatio.toFixed(3)),
        passAA_normal: passAA,
        passAA_large: rawRatio >= 3.0
      };
      if (!passAA) {
        contrastFailures.push(`${themeName}: ${fg} (${fgColor}) vs ${bg} (${bgColor}) = ${rawRatio.toFixed(3)}:1`);
      }
    }
  }
}
const evaluatedContrastPairs = seenPairKeys.size;
if (evaluatedContrastPairs !== 60) {
  contrastSchemaErrors.push(`Esperados exatamente 60 pares válidos e distintos de contraste; avaliados ${evaluatedContrastPairs}`);
}

const longLines = catalog.flatMap((r) =>
  r.texto
    .split('\n')
    .filter((l) => l.length > 120)
    .map((l) => ({ id: r.id, autor: r.autor, titulo: r.titulo, length: l.length }))
);

const sameTitleDifferentAuthor = catalog
  .filter((r, i) => catalog.findIndex((x) => slugify(x.titulo) === slugify(r.titulo)) !== i)
  .map((r) => ({ autor: r.autor, titulo: r.titulo, id: r.id }));

const report = {
  generatedAt: new Date().toISOString(),
  referenceBaseline: refData.referencia_versao || '0.4.1',
  styleSources,
  glossarySource: glossaryInfo.source,
  files: {
    indexHtmlBytesWorking: Buffer.byteLength(htmlRaw, 'utf8'),
    indexHtmlLines: htmlLines.length,
    poemasJsonBytesWorking: Buffer.byteLength(catalogRaw, 'utf8')
  },
  counts: {
    builtinPoems: hasBuiltinPoems ? 1 : 0,
    glossaryTerms: Object.keys(glossary).length,
    catalogPoems: catalog.length,
    mergedPoems: catalog.length,
    mergedAuthors: Object.keys(catalogByAuthor).length,
    catalogAuthors: Object.keys(catalogByAuthor).length,
    authorRunsInCatalog: authorRuns,
    multiEditionWorks: multiEditionWorks.length,
    multiEditionIds: multiEditionWorks.map((r) => r.id),
    invalidMultiEdition: invalidMultiEdition.length,
    missingFromCatalog,
    unexpectedInCatalog,
    dupCatalogIds,
    missingRequiredFields: missingRequiredFields.length,
    bioInconsistencies: bioInconsistencies.length,
    datasInconsistencies: datasInconsistencies.length,
    movInconsistencies: movInconsistencies.length,
    camoesBothPresent,
    evaluatedContrastPairs,
    contrastFailures: contrastFailures.length,
    contrastSchemaErrors: contrastSchemaErrors.length,
    fonteUrlPresent: catalog.filter((r) => Boolean(r.fonte_url)).length,
    catalogMissingAno: catalog.filter((r) => !r.ano).length,
    anoTypes: [...new Set(catalog.map((r) => typeof r.ano))],
    livroEmptyOrPor: catalog.filter((r) => !r.livro || String(r.livro).trim().toLowerCase().startsWith('por ')).length,
    catalogNoBlankLineStanza: catalog.filter((r) => !/\n\s*\n/.test(r.texto.trim())).length,
    catalogIndentedLines: indentedCatalog.length,
    nonNfcCatalog: catalog.filter((r) => r.texto !== r.texto.normalize('NFC') || r.titulo !== r.titulo.normalize('NFC')).length,
    crInCatalogText: catalog.filter((r) => /\r/.test(r.texto)).length,
    lines14InCatalog: catalog.filter((r) => getPoemLines(r.texto).length === 14).length,
    titlesWithSoneto: catalog.filter((r) => /soneto/i.test(r.titulo)).length,
    poemsWithStanzaOver12Lines: catalog.filter((r) =>
      r.texto.trim().split(/\n\s*\n/).some((s) => s.trim().split('\n').length > 12)
    ).length,
    poemsWithOver6Stanzas: catalog.filter(
      (r) => r.texto.trim().split(/\n\s*\n/).filter((s) => s.trim()).length > 6
    ).length,
    maxLineLength: Math.max(...catalog.flatMap((r) => r.texto.split('\n').map((l) => l.length)))
  },
  catalogByAuthor,
  bioInconsistencies,
  datasInconsistencies,
  movInconsistencies,
  missingRequiredFields,
  damagedSonnetCandidates,
  longLines,
  sameTitleDifferentAuthor,
  potdDec2026,
  contrastReport
};

fs.writeFileSync(path.join(OUT_DIR, 'auditoria-catalogo.json'), JSON.stringify(report, null, 2), 'utf8');

const md = [];
md.push('# Auditoria Estática do Catálogo e Temas — Pasárgada');
md.push('');
md.push(`Gerado em: ${report.generatedAt}`);
md.push(`Referência de identidade: \`v${report.referenceBaseline}\` (${refIds.length} IDs)`);
md.push(`Fontes de estilo: ${styleSources.join(', ') || '(nenhuma)'}`);
md.push(`Fonte do glossário: \`${glossaryInfo.source}\``);
md.push('');
md.push('## Contagens e Invariantes');
md.push(`- Poemas embutidos (\`BUILTIN_POEMS\`): **${report.counts.builtinPoems}** (fonte única em \`poemas.json\`)`);
md.push(`- Termos no glossário (\`GLOSSARY_MAP\`): **${report.counts.glossaryTerms}**`);
md.push(`- Obras em \`poemas.json\`: **${report.counts.catalogPoems}** (${report.counts.catalogAuthors} autores, ${report.counts.authorRunsInCatalog} blocos contíguos)`);
md.push(`- Paridade exata de IDs vs. v${report.referenceBaseline}: ausentes=**${missingFromCatalog.length}**, inesperados=**${unexpectedInCatalog.length}**, duplicados=**${dupCatalogIds.length}**`);
md.push(`- Campos canônicos obrigatórios ausentes: **${missingRequiredFields.length}**`);
md.push(`- Obras com múltiplas edições: **${report.counts.multiEditionWorks}** (${report.counts.multiEditionIds.join(', ')})`);
md.push(`- Variantes de Camões preservadas (E-06): **${camoesBothPresent ? 'SIM (2/2)' : 'NÃO'}**`);
md.push(`- Inconsistências internas de autor: bio=**${bioInconsistencies.length}**, datas=**${datasInconsistencies.length}**, movimento=**${movInconsistencies.length}**`);
md.push(`- Pares de contraste avaliados: **${evaluatedContrastPairs}/60** (falhas AA=**${contrastFailures.length}**, erros de esquema=**${contrastSchemaErrors.length}**)`);
md.push('');
md.push('## Contraste WCAG (3 temas × 5 fundos, sem arredondamento)');
for (const [themeName, tokens] of Object.entries(contrastReport)) {
  md.push(`### Tema ${themeName}`);
  for (const [fg, info] of Object.entries(tokens)) {
    const parts = requiredBgs
      .filter((bg) => info[bg])
      .map((bg) => `vs \`${bg}\`=${info[bg].ratio}:1 (AA=${info[bg].passAA_normal})`);
    md.push(`- \`${fg}\` (${info.color}): ${parts.join(', ')}`);
  }
}

fs.writeFileSync(path.join(OUT_DIR, 'auditoria-catalogo.md'), md.join('\n'), 'utf8');

const errors = [];
if (hasBuiltinPoems) errors.push('BUILTIN_POEMS ainda presente em index.html ou src/js/');
if (catalog.length !== 330) errors.push(`Esperadas 330 obras, obtidas ${catalog.length}`);
if (Object.keys(catalogByAuthor).length !== 18) errors.push(`Esperados 18 autores, obtidos ${Object.keys(catalogByAuthor).length}`);
if (dupCatalogIds.length > 0) errors.push(`IDs duplicados: ${dupCatalogIds.join(', ')}`);
if (missingFromCatalog.length > 0) errors.push(`IDs ausentes vs v${report.referenceBaseline}: ${missingFromCatalog.join(', ')}`);
if (unexpectedInCatalog.length > 0) errors.push(`IDs inesperados vs v${report.referenceBaseline}: ${unexpectedInCatalog.join(', ')}`);
if (missingRequiredFields.length > 0) errors.push(`Campos obrigatórios ausentes: ${missingRequiredFields.length}`);
if (multiEditionWorks.length !== 3 || invalidMultiEdition.length > 0) errors.push(`Obras multiedição inválidas: count=${multiEditionWorks.length}, invalid=${invalidMultiEdition.length}`);
if (!camoesBothPresent) errors.push('Variantes de Camões (E-06) não preservadas');
if (bioInconsistencies.length > 0) errors.push(`Inconsistências de biografia: ${bioInconsistencies.map((b) => b.autor).join(', ')}`);
if (contrastSchemaErrors.length > 0) errors.push(...contrastSchemaErrors);
if (contrastFailures.length > 0) errors.push(`Falhas de contraste WCAG AA (<4.5:1): ${contrastFailures.join('; ')}`);

console.log('Auditoria concluida:', JSON.stringify({
  builtinPoems: report.counts.builtinPoems,
  catalogPoems: report.counts.catalogPoems,
  catalogAuthors: report.counts.catalogAuthors,
  missingFromCatalog: missingFromCatalog.length,
  unexpectedInCatalog: unexpectedInCatalog.length,
  dupCatalogIds: dupCatalogIds.length,
  multiEditionWorks: multiEditionWorks.length,
  camoesBothPresent,
  bioInconsistencies: bioInconsistencies.length,
  missingRequiredFields: missingRequiredFields.length,
  evaluatedContrastPairs,
  contrastFailures: contrastFailures.length,
  contrastSchemaErrors: contrastSchemaErrors.length,
  styleSources,
  glossarySource: glossaryInfo.source
}));

if (errors.length > 0) {
  console.error('FALHAS NA AUDITORIA:', errors);
  process.exit(1);
}
