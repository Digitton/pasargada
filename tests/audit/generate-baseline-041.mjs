import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const OUT_FILE = path.join(REPO_ROOT, 'docs/campanhas/ONDA-01B/referencia-v0.4.1.json');

function normalizeStr(str) {
  return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function slugify(str) {
  return normalizeStr(str).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
}

function fnv1a32(str) {
  let h = 0x811c9dc5;
  const s = String(str || '').replace(/\r\n/g, '\n');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `fnv1a32:${(h >>> 0).toString(16).padStart(8, '0')}`;
}

function getPoemLines(texto) {
  return String(texto || '').trim().split('\n').map((l) => l.trim()).filter(Boolean);
}

function countStanzas(texto) {
  return String(texto || '').trim().split(/\n\s*\n/).filter((s) => s.trim()).length;
}

function loadFromGitRefOrDisk(gitRef) {
  if (gitRef) {
    const htmlRaw = execFileSync('git', ['show', `${gitRef}:index.html`], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024
    });
    const catalogRaw = execFileSync('git', ['show', `${gitRef}:poemas.json`], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024
    });
    return { htmlRaw, catalogRaw, sourceRef: gitRef };
  }
  return {
    htmlRaw: fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8'),
    catalogRaw: fs.readFileSync(path.join(REPO_ROOT, 'poemas.json'), 'utf8'),
    sourceRef: 'working-tree'
  };
}

function main() {
  const args = process.argv.slice(2);
  let gitRef = null;
  let csvPath = null;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--git-ref' && args[i + 1]) gitRef = args[++i];
    if (args[i] === '--csv' && args[i + 1]) csvPath = args[++i];
  }

  const { htmlRaw, catalogRaw, sourceRef } = loadFromGitRefOrDisk(gitRef);
  const start = htmlRaw.indexOf('const BUILTIN_POEMS = [');
  if (start === -1) {
    throw new Error('BUILTIN_POEMS não encontrado em index.html (use --git-ref 5e1f798 para regerar a referência histórica).');
  }
  const end = htmlRaw.indexOf('];', start) + 2;
  const builtin = vm.runInNewContext(`${htmlRaw.slice(start, end)}; BUILTIN_POEMS;`);
  const catalog = JSON.parse(catalogRaw);

  const makeId = (r) => `${slugify(r.autor)}-${slugify(r.titulo)}`;
  const catalogById = new Map();
  for (const r of catalog) {
    const id = makeId(r);
    if (catalogById.has(id)) throw new Error(`ID duplicado no poemas.json: ${id}`);
    catalogById.set(id, r);
  }
  const builtinById = new Map();
  for (const r of builtin) {
    const id = makeId(r);
    if (builtinById.has(id)) throw new Error(`ID duplicado em BUILTIN_POEMS: ${id}`);
    builtinById.set(id, r);
  }

  const merged = [];
  const seen = new Set();
  const pushRecord = (r, origin) => {
    const id = makeId(r);
    if (seen.has(id)) return;
    seen.add(id);
    const texto = String(r.texto || '').replace(/\r\n/g, '\n').trim();
    const versos = getPoemLines(texto);
    const rawLivro = String(r.livro || '').trim();
    const cleanLivro = (!rawLivro || rawLivro.toLowerCase().startsWith('por '))
      ? 'Obra em domínio público'
      : rawLivro;

    const entry = {
      ordem_v041: merged.length,
      id,
      origem_v041: origin,
      autor: String(r.autor).trim(),
      autor_id: slugify(r.autor),
      titulo: String(r.titulo).trim(),
      livro: cleanLivro,
      ano: r.ano || '',
      fonte_url: r.fonte_url || null,
      versao_texto: fnv1a32(texto),
      total_versos: versos.length,
      total_estrofes: countStanzas(texto),
      versos
    };

    if (origin === 'ambos') {
      const catRec = catalogById.get(id);
      const catTexto = String(catRec.texto || '').replace(/\r\n/g, '\n').trim();
      const catVersos = getPoemLines(catTexto);
      entry.json_v041 = {
        livro: String(catRec.livro || '').trim(),
        ano: catRec.ano || '',
        fonte_url: catRec.fonte_url || null,
        versao_texto: fnv1a32(catTexto),
        total_versos: catVersos.length,
        total_estrofes: countStanzas(catTexto),
        versos: catVersos,
        texto: catTexto
      };
    }

    merged.push(entry);
  };

  for (const r of builtin) {
    const id = makeId(r);
    pushRecord(r, catalogById.has(id) ? 'ambos' : 'embutido');
  }
  for (const r of catalog) {
    const id = makeId(r);
    if (!builtinById.has(id)) pushRecord(r, 'json');
  }

  const authors = [...new Set(merged.map((m) => m.autor_id))];
  const counts = {
    total_obras: merged.length,
    total_autores: authors.length,
    apenas_json: merged.filter((m) => m.origem_v041 === 'json').length,
    apenas_html: merged.filter((m) => m.origem_v041 === 'embutido').length,
    sobreposicoes: merged.filter((m) => m.origem_v041 === 'ambos').length
  };

  let csvCheck = null;
  if (csvPath && fs.existsSync(csvPath)) {
    const rows = fs.readFileSync(csvPath, 'utf8').trim().split(/\r?\n/).slice(1);
    const csvMap = new Map();
    for (const row of rows) {
      const cols = row.split(';');
      csvMap.set(cols[0], cols[3]);
    }
    const repoMap = new Map(merged.map((m) => [m.id, m.origem_v041]));
    const onlyInCsv = [...csvMap.keys()].filter((k) => !repoMap.has(k));
    const onlyInRepo = [...repoMap.keys()].filter((k) => !csvMap.has(k));
    const originDiffs = [...repoMap.entries()].filter(([k, v]) => csvMap.get(k) !== v).map(([k]) => k);
    csvCheck = {
      csv_rows: csvMap.size,
      only_in_csv: onlyInCsv,
      only_in_repo: onlyInRepo,
      origin_diffs: originDiffs,
      paridade_exata: onlyInCsv.length === 0 && onlyInRepo.length === 0 && originDiffs.length === 0
    };
  }

  const out = {
    referencia: 'pasargada-v0.4.1',
    base_git: sourceRef,
    esquema_ids_legado: 'slug(autor)-slug(titulo)',
    contagens: counts,
    conferencia_csv: csvCheck,
    obras: merged
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(out, null, 2), 'utf8');
  console.log(`Referência v0.4.1 gerada em ${path.relative(REPO_ROOT, OUT_FILE)}:`, JSON.stringify({ counts, csvCheck }));
}

main();
