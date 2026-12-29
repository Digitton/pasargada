import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_CATALOG = path.resolve(__dirname, '../../poemas.json');

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HASH_RE = /^fnv1a32:[0-9a-f]{8}$/;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const VALID_EDITION_TYPES = new Set(['unica', 'historica', 'atualizada']);
const BASELINE_COUNTS = { obras: 330, autores: 18, multiEdicao: 3 };

function fnv1a32(str) {
  let h = 0x811c9dc5;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `fnv1a32:${(h >>> 0).toString(16).padStart(8, '0')}`;
}

function isPlainObject(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function hasDangerousOwnKey(obj) {
  if (!obj || typeof obj !== 'object') return false;
  if (Array.isArray(obj)) {
    return obj.some((el) => hasDangerousOwnKey(el));
  }
  for (const k of Object.getOwnPropertyNames(obj)) {
    if (DANGEROUS_KEYS.has(k)) return true;
    if (hasDangerousOwnKey(obj[k])) return true;
  }
  return false;
}

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function isValidSlugId(v) {
  return typeof v === 'string' && v.length > 0 && v.length <= 400 && !DANGEROUS_KEYS.has(v) && ID_RE.test(v);
}

function validateOptionalUrl(val, label, errors) {
  if (val === undefined || val === null || val === '') return;
  if (typeof val !== 'string') {
    errors.push(`${label}: fonte_url deve ser string ou null`);
    return;
  }
  if (!/^https?:\/\/\S+$/i.test(val.trim())) {
    errors.push(`${label}: fonte_url inválida ('${val}')`);
  }
}

function validateOptionalYear(val, label, errors) {
  if (val === undefined || val === null || val === '') return;
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) errors.push(`${label}: ano numérico inválido`);
  } else if (typeof val === 'string') {
    if (val.trim().length === 0) errors.push(`${label}: ano em texto vazio`);
  } else {
    errors.push(`${label}: ano deve ser número, texto ou null`);
  }
}

function parseCliArgs(args) {
  const opts = { file: DEFAULT_CATALOG, expectBaselineCounts: false };
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--file') {
      const next = args[++i];
      if (!next) throw new Error('Informe o caminho do arquivo após --file');
      opts.file = path.resolve(process.cwd(), next);
    } else if (args[i] === '--expect-baseline-counts') {
      opts.expectBaselineCounts = true;
    } else {
      throw new Error(`Opção desconhecida: ${args[i]}`);
    }
  }
  return opts;
}

export function validateCatalogV2(data, opts = {}) {
  const errors = [];
  if (!Array.isArray(data) || data.length === 0) {
    return {
      ok: false,
      errors: ['Catálogo deve ser um array JSON não vazio.'],
      summary: null
    };
  }

  const seenIds = new Set();
  const aliasOwner = new Map();
  const authors = new Set();
  let singleEditionCount = 0;
  let multiEditionCount = 0;
  let totalAliases = 0;

  for (let i = 0; i < data.length; i += 1) {
    const item = data[i];
    const baseLabel = `registro[${i}]`;
    if (!isPlainObject(item)) {
      errors.push(`${baseLabel}: deve ser um objeto simples.`);
      continue;
    }
    if (hasDangerousOwnKey(item)) {
      errors.push(`${baseLabel}: contém chave perigosa proibida (__proto__/constructor/prototype).`);
      continue;
    }

    const id = item.id;
    const label = isNonEmptyString(id) ? `${baseLabel} (${id})` : baseLabel;

    if (!isValidSlugId(id)) {
      errors.push(`${label}: campo obrigatório 'id' ausente ou fora do formato slug válido.`);
    } else if (seenIds.has(id)) {
      errors.push(`${label}: 'id' duplicado no catálogo: '${id}'.`);
    } else {
      seenIds.add(id);
    }

    if (!isNonEmptyString(item.autor)) {
      errors.push(`${label}: campo obrigatório 'autor' ausente ou vazio.`);
    } else {
      authors.add(item.autor.trim());
    }
    if (!isNonEmptyString(item.titulo)) {
      errors.push(`${label}: campo obrigatório 'titulo' ausente ou vazio.`);
    }
    if (!isNonEmptyString(item.texto)) {
      errors.push(`${label}: campo obrigatório 'texto' ausente ou vazio.`);
    }
    if (!isNonEmptyString(item.edicao_padrao) || DANGEROUS_KEYS.has(item.edicao_padrao)) {
      errors.push(`${label}: campo obrigatório 'edicao_padrao' ausente ou inválido.`);
    }
    if (!isNonEmptyString(item.criterio_editorial)) {
      errors.push(`${label}: campo obrigatório 'criterio_editorial' ausente ou vazio.`);
    }
    if (typeof item.tipo_edicao !== 'string' || !VALID_EDITION_TYPES.has(item.tipo_edicao)) {
      errors.push(`${label}: campo obrigatório 'tipo_edicao' inválido ('${item.tipo_edicao}').`);
    }
    if (typeof item.versao_texto !== 'string' || !HASH_RE.test(item.versao_texto)) {
      errors.push(`${label}: campo obrigatório 'versao_texto' ausente ou fora do formato fnv1a32:<8 hex>.`);
    } else if (isNonEmptyString(item.texto)) {
      const expected = fnv1a32(item.texto.trim());
      if (item.versao_texto !== expected) {
        errors.push(`${label}: 'versao_texto' divergente do texto (esperado ${expected}, obtido ${item.versao_texto}).`);
      }
    }

    validateOptionalUrl(item.fonte_url, label, errors);
    validateOptionalYear(item.ano, label, errors);

    for (const optStr of ['datas', 'pais', 'movimento_literario', 'biografia', 'livro']) {
      if (item[optStr] !== undefined && item[optStr] !== null && typeof item[optStr] !== 'string') {
        errors.push(`${label}: campo opcional '${optStr}' deve ser string ou null.`);
      }
    }

    // Aliases
    if (item.aliases !== undefined) {
      if (!Array.isArray(item.aliases)) {
        errors.push(`${label}: 'aliases' deve ser um array.`);
      } else {
        const localAliases = new Set();
        for (let a = 0; a < item.aliases.length; a += 1) {
          const al = item.aliases[a];
          if (!isValidSlugId(al)) {
            errors.push(`${label}: aliases[${a}] inválido ('${al}').`);
            continue;
          }
          totalAliases += 1;
          if (localAliases.has(al)) {
            errors.push(`${label}: alias duplicado na própria obra: '${al}'.`);
          }
          localAliases.add(al);
          if (aliasOwner.has(al) && aliasOwner.get(al) !== id) {
            errors.push(`${label}: alias ambíguo '${al}' já atribuído à obra '${aliasOwner.get(al)}'.`);
          } else {
            aliasOwner.set(al, id);
          }
        }
      }
    }

    // Edições (única vs múltipla)
    if (item.edicoes === undefined) {
      singleEditionCount += 1;
    } else if (!Array.isArray(item.edicoes) || item.edicoes.length === 0) {
      errors.push(`${label}: 'edicoes' deve ser um array não vazio quando presente.`);
    } else {
      multiEditionCount += 1;
      const edMap = new Map();
      for (let e = 0; e < item.edicoes.length; e += 1) {
        const ed = item.edicoes[e];
        const eLabel = `${label}.edicoes[${e}]`;
        if (!isPlainObject(ed)) {
          errors.push(`${eLabel}: deve ser um objeto simples.`);
          continue;
        }
        if (hasDangerousOwnKey(ed)) {
          errors.push(`${eLabel}: contém chave perigosa proibida.`);
          continue;
        }
        if (!isNonEmptyString(ed.edicao_id) || DANGEROUS_KEYS.has(ed.edicao_id)) {
          errors.push(`${eLabel}: 'edicao_id' ausente ou inválido.`);
        } else if (edMap.has(ed.edicao_id)) {
          errors.push(`${eLabel}: 'edicao_id' duplicado na obra: '${ed.edicao_id}'.`);
        } else {
          edMap.set(ed.edicao_id, ed);
        }
        if (typeof ed.tipo_edicao !== 'string' || !VALID_EDITION_TYPES.has(ed.tipo_edicao)) {
          errors.push(`${eLabel}: 'tipo_edicao' inválido ('${ed.tipo_edicao}').`);
        }
        if (!isNonEmptyString(ed.criterio_editorial)) {
          errors.push(`${eLabel}: 'criterio_editorial' ausente ou vazio.`);
        }
        if (!isNonEmptyString(ed.texto)) {
          errors.push(`${eLabel}: 'texto' ausente ou vazio.`);
        }
        if (typeof ed.versao_texto !== 'string' || !HASH_RE.test(ed.versao_texto)) {
          errors.push(`${eLabel}: 'versao_texto' inválido ('${ed.versao_texto}').`);
        } else if (isNonEmptyString(ed.texto)) {
          const expectedEd = fnv1a32(ed.texto.trim());
          if (ed.versao_texto !== expectedEd) {
            errors.push(`${eLabel}: 'versao_texto' divergente do texto da edição (esperado ${expectedEd}, obtido ${ed.versao_texto}).`);
          }
        }
        validateOptionalUrl(ed.fonte_url, eLabel, errors);
        validateOptionalYear(ed.ano, eLabel, errors);
      }

      if (isNonEmptyString(item.edicao_padrao)) {
        const defEd = edMap.get(item.edicao_padrao);
        if (!defEd) {
          errors.push(`${label}: 'edicao_padrao' ('${item.edicao_padrao}') não existe em 'edicoes'.`);
        } else {
          if (defEd.texto !== item.texto) {
            errors.push(`${label}: divergência de 'texto' entre topo e edição padrão '${item.edicao_padrao}'.`);
          }
          if (defEd.versao_texto !== item.versao_texto) {
            errors.push(`${label}: divergência de 'versao_texto' entre topo e edição padrão '${item.edicao_padrao}'.`);
          }
          if (defEd.tipo_edicao !== item.tipo_edicao) {
            errors.push(`${label}: divergência de 'tipo_edicao' entre topo e edição padrão '${item.edicao_padrao}'.`);
          }
          if (defEd.criterio_editorial !== item.criterio_editorial) {
            errors.push(`${label}: divergência de 'criterio_editorial' entre topo e edição padrão '${item.edicao_padrao}'.`);
          }
        }
      }
    }
  }

  // Alias colliding with official IDs
  for (const [al, owner] of aliasOwner.entries()) {
    if (seenIds.has(al)) {
      errors.push(`alias '${al}' (obra '${owner}') colide com um 'id' oficial existente no catálogo.`);
    }
  }

  if (opts.expectBaselineCounts) {
    if (data.length !== BASELINE_COUNTS.obras) {
      errors.push(`Contagem baseline v0.5.1 divergente: esperadas ${BASELINE_COUNTS.obras} obras, obtidas ${data.length}.`);
    }
    if (authors.size !== BASELINE_COUNTS.autores) {
      errors.push(`Contagem baseline v0.5.1 divergente: esperados ${BASELINE_COUNTS.autores} autores, obtidos ${authors.size}.`);
    }
    if (multiEditionCount !== BASELINE_COUNTS.multiEdicao) {
      errors.push(`Contagem baseline v0.5.1 divergente: esperadas ${BASELINE_COUNTS.multiEdicao} obras multi-edição, obtidas ${multiEditionCount}.`);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    summary: {
      totalObras: data.length,
      totalAutores: authors.size,
      edicaoUnica: singleEditionCount,
      multiEdicao: multiEditionCount,
      totalAliases,
      baselineChecked: Boolean(opts.expectBaselineCounts)
    }
  };
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (!fs.existsSync(opts.file)) {
    throw new Error(`Arquivo de catálogo não encontrado: ${opts.file}`);
  }
  const raw = fs.readFileSync(opts.file, 'utf8');
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`JSON inválido em ${opts.file}: ${err.message}`);
  }
  const res = validateCatalogV2(parsed, { expectBaselineCounts: opts.expectBaselineCounts });
  if (!res.ok) {
    console.error(`FALHA na validação de esquema v2 (${res.errors.length} erro(s)):`);
    for (const e of res.errors) console.error(` - ${e}`);
    process.exit(1);
  }
  console.log('Validação de esquema v2 OK:', JSON.stringify(res.summary));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(`FALHA: ${err.message}`);
    process.exit(1);
  }
}
