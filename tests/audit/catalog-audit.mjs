import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = path.resolve(__dirname, '../output');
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

function contrastRatio(hex1, hex2) {
  const l1 = relLuminance(hexToRgb(hex1));
  const l2 = relLuminance(hexToRgb(hex2));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

function parseThemesCss(html) {
  const themes = {};
  const blocks = [
    { name: 'sepia', re: /\[data-theme="sepia"\]\s*\{([^}]+)\}/ },
    { name: 'claro', re: /\[data-theme="claro"\]\s*\{([^}]+)\}/ },
    { name: 'escuro', re: /\[data-theme="escuro"\]\s*\{([^}]+)\}/ }
  ];
  for (const b of blocks) {
    const m = html.match(b.re);
    if (!m) continue;
    const vars = {};
    for (const line of m[1].split('\n')) {
      const vm = line.match(/(--[a-z0-9-]+)\s*:\s*([^;]+);/i);
      if (vm) vars[vm[1]] = vm[2].trim();
    }
    themes[b.name] = vars;
  }
  return themes;
}

const indexPath = path.join(REPO_ROOT, 'index.html');
const catalogPath = path.join(REPO_ROOT, 'poemas.json');

const htmlRaw = fs.readFileSync(indexPath, 'utf8');
const catalogRaw = fs.readFileSync(catalogPath, 'utf8');

const htmlLines = htmlRaw.split(/\r?\n/);
const builtinLine = htmlLines.find((l) => l.trim().startsWith('const BUILTIN_POEMS ='));
const glossaryLine = htmlLines.find((l) => l.trim().startsWith('const GLOSSARY_MAP ='));

if (!builtinLine || !glossaryLine) {
  throw new Error('Could not locate BUILTIN_POEMS or GLOSSARY_MAP in index.html');
}

const builtin = JSON.parse(builtinLine.trim().replace(/^const BUILTIN_POEMS = /, '').replace(/;$/, ''));
const glossary = JSON.parse(glossaryLine.trim().replace(/^const GLOSSARY_MAP = /, '').replace(/;$/, ''));
const catalog = JSON.parse(catalogRaw);

const makeId = (r) => `${slugify(r.autor)}-${slugify(r.titulo)}`;

const catalogIds = catalog.map(makeId);
const builtinIds = builtin.map(makeId);
const dupCatalogIds = catalogIds.filter((x, i) => catalogIds.indexOf(x) !== i);
const dupBuiltinIds = builtinIds.filter((x, i) => builtinIds.indexOf(x) !== i);
const overlapIds = builtinIds.filter((x) => catalogIds.includes(x));

// Simulate exact mergeExternalPoems order: builtin first, then catalog
const mergedAuthors = [];
const mergedPoems = [];
for (const raw of [...builtin, ...catalog]) {
  const authorId = slugify(raw.autor);
  if (!mergedAuthors.some((a) => a.id === authorId)) {
    mergedAuthors.push({
      id: authorId,
      nome: String(raw.autor).trim(),
      datas: String(raw.datas || '').trim(),
      pais: String(raw.pais || 'Língua Portuguesa').trim(),
      movimento_literario: String(raw.movimento_literario || 'Clássico').trim(),
      biografia: String(raw.biografia || 'Poeta clássico de língua portuguesa.').trim()
    });
  }
  const poemId = `${authorId}-${slugify(raw.titulo)}`;
  if (!mergedPoems.some((p) => p.id === poemId)) {
    mergedPoems.push({
      id: poemId,
      autorId: authorId,
      titulo: String(raw.titulo).trim(),
      livro: String(raw.livro || '').trim(),
      ano: raw.ano || '',
      texto: String(raw.texto).trim()
    });
  }
}

const catalogByAuthor = {};
for (const r of catalog) {
  catalogByAuthor[r.autor] = (catalogByAuthor[r.autor] || 0) + 1;
}
let authorRuns = 0;
let prevAuthor = null;
for (const r of catalog) {
  if (r.autor !== prevAuthor) {
    authorRuns += 1;
    prevAuthor = r.autor;
  }
}

const overlapDiffs = overlapIds.map((id) => {
  const b = builtin.find((r) => makeId(r) === id);
  const c = catalog.find((r) => makeId(r) === id);
  const bLines = getPoemLines(b.texto);
  const cLines = getPoemLines(c.texto);
  const lineDiffs = [];
  const maxL = Math.max(bLines.length, cLines.length);
  for (let i = 0; i < maxL; i++) {
    if (bLines[i] !== cLines[i]) {
      lineDiffs.push({ index: i, builtin: bLines[i] ?? null, catalog: cLines[i] ?? null });
    }
  }
  return {
    id,
    titulo: b.titulo,
    autor: b.autor,
    builtinStanzas: b.texto.trim().split(/\n\s*\n/).length,
    catalogStanzas: c.texto.trim().split(/\n\s*\n/).length,
    builtinLineCount: bLines.length,
    catalogLineCount: cLines.length,
    builtinLivro: b.livro,
    catalogLivro: c.livro,
    builtinAno: b.ano,
    catalogAno: c.ano,
    catalogFonteUrl: c.fonte_url || null,
    differingLinesCount: lineDiffs.length,
    lineDiffs
  };
});

const builtinAuthorsList = [...new Set(builtin.map((r) => r.autor))];
const authorBioDiffs = builtinAuthorsList.map((autor) => {
  const b = builtin.find((r) => r.autor === autor);
  const c = catalog.find((r) => r.autor === autor);
  return {
    autor,
    authorId: slugify(autor),
    inCatalog: Boolean(c),
    biografiaIgual: c ? b.biografia === c.biografia : null,
    datasIgual: c ? b.datas === c.datas : null,
    movimentoIgual: c ? b.movimento_literario === c.movimento_literario : null,
    builtinBiografia: b.biografia,
    catalogBiografia: c ? c.biografia : null
  };
});

const indentedCatalog = catalog.filter((r) =>
  r.texto.split('\n').some((l) => /^[ \t\u00a0\u2000-\u200b\u3000]+\S/.test(l))
);
const indentedBuiltin = builtin.filter((r) =>
  r.texto.split('\n').some((l) => /^[ \t\u00a0\u2000-\u200b\u3000]+\S/.test(l))
);

const damagedSonnetCandidates = [...builtin, ...catalog]
  .filter((r) => {
    const count = getPoemLines(r.texto).length;
    return count === 13 || count === 15;
  })
  .map((r) => ({
    id: makeId(r),
    autor: r.autor,
    titulo: r.titulo,
    versos: getPoemLines(r.texto).length,
    fonte: r.fonte_url ? 'catalogo' : 'embutido'
  }));

const potdDec2026 = [];
for (let day = 1; day <= 31; day++) {
  const seed = 2026 * 10000 + 12 * 100 + day;
  const idx = seed % mergedPoems.length;
  const p = mergedPoems[idx];
  potdDec2026.push({
    date: `2026-12-${String(day).padStart(2, '0')}`,
    seed,
    index: idx,
    id: p.id,
    titulo: p.titulo,
    autorId: p.autorId
  });
}

const themesCss = parseThemesCss(htmlRaw);
const contrastReport = {};
for (const [themeName, vars] of Object.entries(themesCss)) {
  const bgs = ['--bg-page', '--bg-surface', '--bg-elevated'];
  const fgs = ['--text-primary', '--text-secondary', '--text-muted', '--accent'];
  contrastReport[themeName] = {};
  for (const fg of fgs) {
    contrastReport[themeName][fg] = { color: vars[fg] };
    for (const bg of bgs) {
      contrastReport[themeName][fg][bg] = {
        bgColor: vars[bg],
        ratio: contrastRatio(vars[fg], vars[bg]),
        passAA_normal: contrastRatio(vars[fg], vars[bg]) >= 4.5,
        passAA_large: contrastRatio(vars[fg], vars[bg]) >= 3.0
      };
    }
  }
}

const longLines = catalog.flatMap((r) =>
  r.texto
    .split('\n')
    .filter((l) => l.length > 120)
    .map((l) => ({ id: makeId(r), autor: r.autor, titulo: r.titulo, length: l.length }))
);

const sameTitleDifferentAuthor = catalog
  .filter((r, i) => catalog.findIndex((x) => slugify(x.titulo) === slugify(r.titulo)) !== i)
  .map((r) => ({ autor: r.autor, titulo: r.titulo, id: makeId(r) }));

const report = {
  generatedAt: new Date().toISOString(),
  files: {
    indexHtmlBytesWorking: Buffer.byteLength(htmlRaw, 'utf8'),
    indexHtmlLines: htmlLines.length,
    poemasJsonBytesWorking: Buffer.byteLength(catalogRaw, 'utf8')
  },
  counts: {
    builtinPoems: builtin.length,
    glossaryTerms: Object.keys(glossary).length,
    catalogPoems: catalog.length,
    mergedPoems: mergedPoems.length,
    mergedAuthors: mergedAuthors.length,
    catalogAuthors: Object.keys(catalogByAuthor).length,
    authorRunsInCatalog: authorRuns,
    overlapCount: overlapIds.length,
    overlapIds,
    dupCatalogIds,
    dupBuiltinIds,
    fonteUrlPresent: catalog.filter((r) => Boolean(r.fonte_url)).length,
    catalogMissingAno: catalog.filter((r) => !r.ano).length,
    builtinMissingAno: builtin.filter((r) => !r.ano).length,
    anoTypes: [...new Set(catalog.map((r) => typeof r.ano))],
    livroEmptyOrPor: catalog.filter((r) => !r.livro || String(r.livro).trim().toLowerCase().startsWith('por ')).length,
    catalogNoBlankLineStanza: catalog.filter((r) => !/\n\s*\n/.test(r.texto.trim())).length,
    catalogIndentedLines: indentedCatalog.length,
    builtinIndentedLines: indentedBuiltin.length,
    nonNfcCatalog: catalog.filter((r) => r.texto !== r.texto.normalize('NFC') || r.titulo !== r.titulo.normalize('NFC')).length,
    crInCatalogText: catalog.filter((r) => /\r/.test(r.texto)).length,
    lines14InCatalog: catalog.filter((r) => getPoemLines(r.texto).length === 14).length,
    lines14InMerged: mergedPoems.filter((p) => getPoemLines(p.texto).length === 14).length,
    titlesWithSoneto: [...builtin, ...catalog].filter((r) => /soneto/i.test(r.titulo)).length,
    poemsWithStanzaOver12Lines: [...builtin, ...catalog].filter((r) =>
      r.texto.trim().split(/\n\s*\n/).some((s) => s.trim().split('\n').length > 12)
    ).length,
    poemsWithOver6Stanzas: [...builtin, ...catalog].filter(
      (r) => r.texto.trim().split(/\n\s*\n/).filter((s) => s.trim()).length > 6
    ).length,
    maxLineLength: Math.max(...catalog.flatMap((r) => r.texto.split('\n').map((l) => l.length)))
  },
  catalogByAuthor,
  overlapDiffs,
  authorBioDiffs,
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
md.push('');
md.push('## Contagens principais');
md.push(`- Poemas embutidos (\`BUILTIN_POEMS\`): **${report.counts.builtinPoems}**`);
md.push(`- Termos no glossário (\`GLOSSARY_MAP\`): **${report.counts.glossaryTerms}**`);
md.push(`- Registros em \`poemas.json\`: **${report.counts.catalogPoems}** (${report.counts.catalogAuthors} autores, ${report.counts.authorRunsInCatalog} blocos contíguos)`);
md.push(`- Sobreposições de ID: **${report.counts.overlapCount}** (${report.counts.overlapIds.join(', ')})`);
md.push(`- União após mesclagem: **${report.counts.mergedPoems}** poemas, **${report.counts.mergedAuthors}** autores`);
md.push(`- Duplicatas internas: catálogo=${report.counts.dupCatalogIds.length}, embutidos=${report.counts.dupBuiltinIds.length}`);
md.push(`- \`fonte_url\` presente no catálogo: **${report.counts.fonteUrlPresent}/${report.counts.catalogPoems}**`);
md.push(`- Registros sem \`ano\`: catálogo=**${report.counts.catalogMissingAno}**, embutidos=**${report.counts.builtinMissingAno}** (tipos de \`ano\`: ${report.counts.anoTypes.join(', ')})`);
md.push(`- Sem linha em branco entre estrofes (catálogo): **${report.counts.catalogNoBlankLineStanza}**`);
md.push(`- Linhas com recuo inicial: catálogo=**${report.counts.catalogIndentedLines}**, embutidos=**${report.counts.builtinIndentedLines}**`);
md.push(`- Fora de NFC: **${report.counts.nonNfcCatalog}** | CR no texto: **${report.counts.crInCatalogText}**`);
md.push(`- Poemas com 14 versos: catálogo=**${report.counts.lines14InCatalog}**, união=**${report.counts.lines14InMerged}** | Títulos com "Soneto": **${report.counts.titlesWithSoneto}**`);
md.push(`- Poemas com estrofe >12 linhas: **${report.counts.poemsWithStanzaOver12Lines}** | >6 estrofes: **${report.counts.poemsWithOver6Stanzas}**`);
md.push(`- Maior linha no catálogo: **${report.counts.maxLineLength} caracteres**`);
md.push('');
md.push('## Divergências nos 3 poemas sobrepostos');
for (const d of overlapDiffs) {
  md.push(`### ${d.id} (${d.autor} — *${d.titulo}*)`);
  md.push(`- Embutido: ${d.builtinStanzas} estrofes, ${d.builtinLineCount} versos, *${d.builtinLivro}* (${d.builtinAno})`);
  md.push(`- Catálogo: ${d.catalogStanzas} estrofes, ${d.catalogLineCount} versos, *${d.catalogLivro}* (${d.catalogAno}) — ${d.catalogFonteUrl}`);
  md.push(`- Versos divergentes: **${d.differingLinesCount}**`);
  for (const ld of d.lineDiffs) {
    md.push(`  - [${ld.index}] Embutido: \`${ld.builtin}\` | Catálogo: \`${ld.catalog}\``);
  }
  md.push('');
}
md.push('## Divergências de biografia nos autores embutidos');
for (const ab of authorBioDiffs) {
  md.push(`- **${ab.autor}** (\`${ab.authorId}\`): no catálogo=${ab.inCatalog}, bioIgual=${ab.biografiaIgual}, datasIgual=${ab.datasIgual}, movIgual=${ab.movimentoIgual}`);
}
md.push('');
md.push(`## Candidatos a "soneto danificado" (13 ou 15 versos): ${damagedSonnetCandidates.length}`);
for (const c of damagedSonnetCandidates) {
  md.push(`- \`${c.id}\` (${c.autor} — ${c.titulo}): **${c.versos} versos** (${c.fonte})`);
}
md.push('');
md.push('## Poema do Dia (dezembro de 2026, 330 poemas)');
for (const p of potdDec2026.slice(0, 10)) {
  md.push(`- ${p.date}: índice ${p.index} → \`${p.id}\` (${p.autorId})`);
}
md.push('- ... (índices seguem sequenciais até 221 em 31/12/2026)');
md.push('');
md.push('## Contraste WCAG');
for (const [themeName, tokens] of Object.entries(contrastReport)) {
  md.push(`### Tema ${themeName}`);
  for (const [fg, info] of Object.entries(tokens)) {
    md.push(`- \`${fg}\` (${info.color}): vs \`--bg-page\`=${info['--bg-page'].ratio}:1 (AA=${info['--bg-page'].passAA_normal}), vs \`--bg-surface\`=${info['--bg-surface'].ratio}:1 (AA=${info['--bg-surface'].passAA_normal}), vs \`--bg-elevated\`=${info['--bg-elevated'].ratio}:1 (AA=${info['--bg-elevated'].passAA_normal})`);
  }
}

fs.writeFileSync(path.join(OUT_DIR, 'auditoria-catalogo.md'), md.join('\n'), 'utf8');
console.log('Auditoria concluida:', JSON.stringify(report.counts));
