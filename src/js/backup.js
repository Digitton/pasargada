import {
  APP_VERSION,
  AUTHORIZED_JOURNAL_KEYS,
  AUX_KEYS,
  BACKUP_SCHEMA_VERSION,
  DANGEROUS_KEYS,
  FONT_SIZES,
  LINE_HEIGHTS,
  MAX_BACKUP_BYTES,
  MAX_POEMS_LIST,
  MAX_REMOVED_POEMS,
  RESTORE_ORDER,
  STORAGE_KEYS,
  TAB_ID,
  VALID_HIGHLIGHT_STATES
} from './config.js';
import {
  canonicalPoemExtras,
  createNullMap,
  fnv1a32,
  getPoemIdFromRaw,
  getPoemLines,
  getUtf8ByteLength,
  hasDangerousKey,
  isPlainObject,
  isValidId,
  poemsEqualCanonical
} from './utils.js';
import {
  VALIDATORS,
  sanitizePoemRecord,
  validateConflicts,
  validateCustomPoemsStored,
  validateEditionNotes,
  validateFavorites,
  validateFontSizeIdx,
  validateGlossaryOn,
  validateHighlightRecords,
  validateHighlights,
  validateLineHeightIdx,
  validateMigrationContext,
  validateMigrationState,
  validateNotes,
  validateQuarantine,
  validateRemovedPoems,
  makeHighlightRecordKey,
  validateTheme
} from './validators.js';
import { journalState, state, storageHealth } from './state.js';
import {
  collectUnreadableMap,
  describeStorageError,
  finalizeJournalCleanup,
  isLockedByOtherTab,
  loadPersistedState,
  rollbackFromSnapshot,
  writeRaw
} from './storage.js';
import { getAuthorById, getDefaultEdition, getOfficialCollision, getPoemById, getPoemEdition, rebuildPoems, resolveWorkId } from './catalog.js';
import { buildRecordFromLegacyIndex, migrateLegacyPersonalData, reconcileAllHighlights, syncHighlightsMapFromRecords } from './highlights.js';

const backupHooks = {
  onAfterApplyRestore: () => {},
  onUpdateAlert: () => {}
};

export function setBackupHooks(hooks) {
  Object.assign(backupHooks, hooks);
}

export function computeLocalStateFingerprint() {
  const sortedKeys = Array.from(AUTHORIZED_JOURNAL_KEYS).sort();
  const parts = [];
  for (let i = 0; i < sortedKeys.length; i++) {
    const k = sortedKeys[i];
    let raw = '__ERR__';
    try {
      const v = window.localStorage.getItem(k);
      raw = v === null ? '__NULL__' : v;
    } catch (err) {
      raw = '__ERR__';
    }
    parts.push(`${k}=${raw}`);
  }
  const unsaved = Array.from(state.unsavedNotes).sort().map((id) => `${id}:${state.notes[id] || ''}`);
  parts.push(`__UNSAVED__=${unsaved.join('\u001e')}`);
  return fnv1a32(parts.join('\u001f'));
}

export function cloneMigrationContext(ctx) {
  const out = {
    esquema_ids: (ctx && typeof ctx.esquema_ids === 'string' && ctx.esquema_ids) ? ctx.esquema_ids : 'id-explicito-v1',
    poemas: createNullMap(),
    grifos: []
  };
  if (ctx && isPlainObject(ctx.poemas)) {
    Object.keys(ctx.poemas).forEach((id) => {
      const p = ctx.poemas[id];
      if (isPlainObject(p)) out.poemas[id] = Object.assign({}, p);
    });
  }
  if (ctx && Array.isArray(ctx.grifos)) {
    ctx.grifos.forEach((g) => {
      if (!isPlainObject(g)) return;
      const entry = {
        poema_id: g.poema_id,
        indice: g.indice,
        texto_verso: g.texto_verso === undefined ? null : g.texto_verso
      };
      if (typeof g.edicao_id === 'string' && g.edicao_id.trim()) entry.edicao_id = g.edicao_id.trim();
      if (typeof g.versao_texto === 'string') entry.versao_texto = g.versao_texto;
      if (Number.isInteger(g.indice_atual)) entry.indice_atual = g.indice_atual;
      if (typeof g.contexto_anterior === 'string') entry.contexto_anterior = g.contexto_anterior;
      if (typeof g.contexto_posterior === 'string') entry.contexto_posterior = g.contexto_posterior;
      if (typeof g.estado === 'string' && VALID_HIGHLIGHT_STATES.has(g.estado)) entry.estado = g.estado;
      out.grifos.push(entry);
    });
  }
  return out;
}

export function mergeMigrationContext(base, incoming, mode) {
  const out = cloneMigrationContext(base);
  if (!isPlainObject(incoming)) return out;
  if (typeof incoming.esquema_ids === 'string' && incoming.esquema_ids.trim() && (mode === 'replace' || !out.esquema_ids)) {
    out.esquema_ids = incoming.esquema_ids;
  }
  if (isPlainObject(incoming.poemas)) {
    Object.keys(incoming.poemas).forEach((id) => {
      const inc = incoming.poemas[id];
      if (!isPlainObject(inc)) return;
      const cur = isPlainObject(out.poemas[id]) ? Object.assign({}, out.poemas[id]) : { id_legado: id };
      Object.keys(inc).forEach((field) => {
        const val = inc[field];
        if (val === undefined) return;
        if (mode === 'replace') {
          if (val !== null || cur[field] === undefined) cur[field] = val;
        } else {
          if (cur[field] === undefined || cur[field] === null) cur[field] = val;
        }
      });
      if (!cur.id_legado) cur.id_legado = id;
      out.poemas[id] = cur;
    });
  }
  if (Array.isArray(incoming.grifos)) {
    const byKey = createNullMap();
    out.grifos.forEach((g, idx) => { byKey[`${g.poema_id}::${g.edicao_id || 'padrao'}#${g.indice}`] = idx; });
    incoming.grifos.forEach((g) => {
      if (!isPlainObject(g) || !isValidId(g.poema_id) || !Number.isInteger(g.indice)) return;
      const edId = (typeof g.edicao_id === 'string' && g.edicao_id.trim()) ? g.edicao_id.trim() : null;
      const gk = `${g.poema_id}::${edId || 'padrao'}#${g.indice}`;
      const nextText = g.texto_verso === undefined ? null : g.texto_verso;
      if (Object.prototype.hasOwnProperty.call(byKey, gk)) {
        const existing = out.grifos[byKey[gk]];
        // Nunca sobrescreve um texto_verso original já preservado com valor nulo ou de índice antigo
        if (existing.texto_verso === null || existing.texto_verso === undefined) {
          existing.texto_verso = nextText;
        }
        if (!existing.edicao_id && edId) existing.edicao_id = edId;
        if (!existing.versao_texto && typeof g.versao_texto === 'string') existing.versao_texto = g.versao_texto;
        if (existing.contexto_anterior === undefined && typeof g.contexto_anterior === 'string') existing.contexto_anterior = g.contexto_anterior;
        if (existing.contexto_posterior === undefined && typeof g.contexto_posterior === 'string') existing.contexto_posterior = g.contexto_posterior;
      } else {
        const entry = { poema_id: g.poema_id, indice: g.indice, texto_verso: nextText };
        if (edId) entry.edicao_id = edId;
        if (typeof g.versao_texto === 'string') entry.versao_texto = g.versao_texto;
        if (Number.isInteger(g.indice_atual)) entry.indice_atual = g.indice_atual;
        if (typeof g.contexto_anterior === 'string') entry.contexto_anterior = g.contexto_anterior;
        if (typeof g.contexto_posterior === 'string') entry.contexto_posterior = g.contexto_posterior;
        if (typeof g.estado === 'string' && VALID_HIGHLIGHT_STATES.has(g.estado)) entry.estado = g.estado;
        byKey[gk] = out.grifos.length;
        out.grifos.push(entry);
      }
    });
  }
  return out;
}

export function buildBackupPayload(options) {
  const lite = Boolean(options && options.lite);
  const favArr = Array.from(state.favorites);
  const hlObj = {};
  Object.keys(state.highlights).forEach((id) => {
    if (Array.isArray(state.highlights[id]) && state.highlights[id].length > 0) {
      hlObj[id] = state.highlights[id].slice().sort((a, b) => a - b);
    }
  });
  const notesObj = {};
  Object.keys(state.notes).forEach((id) => {
    if (typeof state.notes[id] === 'string' && state.notes[id].trim()) {
      notesObj[id] = state.notes[id];
    }
  });
  const customArr = state.customPoems.map((p) => {
    const c = {};
    Object.keys(p).forEach((k) => { if (!DANGEROUS_KEYS.has(k)) c[k] = p[k]; });
    return c;
  });
  const removedArr = lite ? [] : state.removedPoems.map((item) => {
    const pCopy = {};
    Object.keys(item.poema).forEach((k) => { if (!DANGEROUS_KEYS.has(k)) pCopy[k] = item.poema[k]; });
    return { poema: pCopy, removido_em: item.removido_em };
  });
  const conflictsObj = {
    anotacoes: {},
    poemas_pessoais: {}
  };
  Object.keys(state.conflicts.anotacoes).forEach((id) => {
    conflictsObj.anotacoes[id] = state.conflicts.anotacoes[id].slice();
  });
  Object.keys(state.conflicts.poemas_pessoais).forEach((id) => {
    conflictsObj.poemas_pessoais[id] = state.conflicts.poemas_pessoais[id].slice();
  });
  const unreadableObj = {};
  if (!lite) {
    const uMap = collectUnreadableMap();
    Object.keys(uMap).forEach((k) => { unreadableObj[k] = uMap[k]; });
  }

  const storedMeta = cloneMigrationContext(state.migrationMeta);
  const refIds = new Set(favArr);
  Object.keys(hlObj).forEach((id) => refIds.add(id));
  Object.keys(notesObj).forEach((id) => refIds.add(id));
  customArr.forEach((p) => refIds.add(getPoemIdFromRaw(p)));
  Object.keys(storedMeta.poemas).forEach((id) => refIds.add(id));

  const poemsMeta = {};
  refIds.forEach((id) => {
    const prev = storedMeta.poemas[id] || null;
    const poem = state.poems.find((p) => p.id === id);
    if (poem) {
      const author = getAuthorById(poem.autorId);
      const lines = getPoemLines(poem);
      poemsMeta[id] = {
        titulo: poem.titulo,
        autor: author.nome,
        id_legado: id,
        origem: state.poemOrigins[id] || (prev && prev.origem) || 'desconhecida',
        orfao: false,
        versao_texto: fnv1a32(poem.texto),
        total_versos: lines.length
      };
    } else {
      poemsMeta[id] = {
        titulo: prev && prev.titulo !== undefined ? prev.titulo : null,
        autor: prev && prev.autor !== undefined ? prev.autor : null,
        id_legado: (prev && prev.id_legado) || id,
        origem: (prev && prev.origem) || 'desconhecida',
        orfao: true,
        versao_texto: prev && prev.versao_texto !== undefined ? prev.versao_texto : null,
        total_versos: prev && prev.total_versos !== undefined ? prev.total_versos : null
      };
    }
  });

  const storedGrifosByKey = createNullMap();
  storedMeta.grifos.forEach((g) => {
    storedGrifosByKey[`${g.poema_id}::${g.edicao_id || 'padrao'}#${g.indice}`] = g;
  });
  const grifosDetalhadosArr = state.highlightRecords.map((r) => Object.assign({}, r));
  const grifosMeta = [];
  const seenGrifos = new Set();

  // Prioriza SEMPRE os registros estruturados (preserva texto_original e separa edições no mesmo índice)
  grifosDetalhadosArr.forEach((r) => {
    const gk = `${r.obra_id}::${r.edicao_id || 'padrao'}#${r.indice_original}`;
    if (seenGrifos.has(gk)) return;
    seenGrifos.add(gk);
    const entry = {
      poema_id: r.obra_id,
      edicao_id: r.edicao_id,
      indice: r.indice_original,
      texto_verso: r.texto_original !== undefined ? r.texto_original : null
    };
    if (r.versao_texto) entry.versao_texto = r.versao_texto;
    if (Number.isInteger(r.indice_atual)) entry.indice_atual = r.indice_atual;
    if (typeof r.contexto_anterior === 'string') entry.contexto_anterior = r.contexto_anterior;
    if (typeof r.contexto_posterior === 'string') entry.contexto_posterior = r.contexto_posterior;
    if (typeof r.estado === 'string') entry.estado = r.estado;
    grifosMeta.push(entry);
  });

  // Complementa índices legados que ainda não têm registro estruturado (nunca sobrescreve texto_verso prévio!)
  Object.keys(hlObj).forEach((id) => {
    const hasStructuredForPoem = grifosDetalhadosArr.some((r) => r.obra_id === id);
    if (hasStructuredForPoem) return;
    const poem = state.poems.find((p) => p.id === id);
    const activeEd = poem ? getDefaultEdition(poem) : null;
    const allLines = poem ? getPoemLines(poem) : null;
    const prevPoemMeta = storedMeta.poemas[id] || null;
    const sameVersion = Boolean(activeEd && prevPoemMeta && prevPoemMeta.versao_texto === activeEd.versao_texto);
    hlObj[id].forEach((idx) => {
      const edId = (activeEd && activeEd.edicao_id) || 'padrao';
      const gk = `${id}::${edId}#${idx}`;
      const gkFallback = `${id}::padrao#${idx}`;
      if (seenGrifos.has(gk) || seenGrifos.has(gkFallback)) return;
      seenGrifos.add(gk);
      const prevG = storedGrifosByKey[gk] || storedGrifosByKey[gkFallback];
      const prevText = (prevG && typeof prevG.texto_verso === 'string') ? prevG.texto_verso : null;
      const liveLine = (prevText === null && (!prevPoemMeta || sameVersion) && allLines && allLines[idx] !== undefined)
        ? allLines[idx]
        : null;
      grifosMeta.push({
        poema_id: id,
        edicao_id: (prevG && prevG.edicao_id) || edId,
        indice: idx,
        texto_verso: prevText !== null ? prevText : liveLine
      });
    });
  });

  storedMeta.grifos.forEach((g) => {
    const edId = g.edicao_id || 'padrao';
    const gk = `${g.poema_id}::${edId}#${g.indice}`;
    if (!seenGrifos.has(gk) && g.texto_verso !== null && g.texto_verso !== undefined) {
      seenGrifos.add(gk);
      grifosMeta.push(Object.assign({}, g));
    }
  });

  const editionNotesObj = {};
  Object.keys(state.editionNotes).forEach((obraId) => {
    const edMap = state.editionNotes[obraId];
    if (!isPlainObject(edMap)) return;
    const cleanEd = {};
    Object.keys(edMap).forEach((edId) => {
      if (!DANGEROUS_KEYS.has(edId) && typeof edMap[edId] === 'string' && edMap[edId].trim()) {
        cleanEd[edId] = edMap[edId];
      }
    });
    if (Object.keys(cleanEd).length > 0) editionNotesObj[obraId] = cleanEd;
  });

  return {
    formato: 'pasargada-backup',
    versao_esquema: BACKUP_SCHEMA_VERSION,
    app: 'Pasárgada',
    app_versao: APP_VERSION,
    exportado_em: new Date().toISOString(),
    ...(lite ? { versao_reduzida: true } : {}),
    dados: {
      preferencias: {
        tema: state.theme,
        tamanho_fonte_idx: state.fontSizeIdx,
        entrelinha_idx: state.lineHeightIdx,
        glossario_ativo: state.glossaryOn
      },
      favoritos: favArr,
      versos_grifados: hlObj,
      grifos_detalhados: grifosDetalhadosArr,
      anotacoes: notesObj,
      anotacoes_edicao: editionNotesObj,
      poemas_pessoais: customArr,
      poemas_removidos: removedArr,
      conflitos: conflictsObj,
      dados_ilegiveis: unreadableObj
    },
    contexto_migracao: {
      esquema_ids: storedMeta.esquema_ids || 'id-explicito-v1',
      poemas: poemsMeta,
      grifos: grifosMeta
    }
  };
}

export function buildBackupFromSnapshot(snapshot) {
  const parseOpt = (raw, validator, fallback) => {
    if (typeof raw !== 'string') return { val: fallback, bad: null };
    try {
      const p = JSON.parse(raw);
      if (hasDangerousKey(p)) return { val: fallback, bad: raw };
      const r = validator(p);
      return r.ok ? { val: r.value, bad: null } : { val: fallback, bad: raw };
    } catch (err) {
      return { val: fallback, bad: raw };
    }
  };
  const unreadable = {};
  const take = (key, validator, fallback) => {
    if (!Object.prototype.hasOwnProperty.call(snapshot, key) || snapshot[key] === null) return fallback;
    const res = parseOpt(snapshot[key], validator, fallback);
    if (res.bad !== null) {
      unreadable[`${key}@snapshot-${new Date().toISOString()}`] = {
        chave: key,
        bruto: res.bad,
        motivo: 'ilegível no snapshot de recuperação',
        detectado_em: new Date().toISOString()
      };
    }
    return res.val;
  };
  const qSnap = take(AUX_KEYS.quarantine, validateQuarantine, createNullMap());
  Object.keys(qSnap).forEach((k) => { unreadable[k] = qSnap[k]; });
  const favs = take(STORAGE_KEYS.favorites, validateFavorites, []);
  const hl = take(STORAGE_KEYS.highlights, validateHighlights, createNullMap());
  const hlRecords = take(AUX_KEYS.highlightRecords, validateHighlightRecords, []);
  const notes = take(STORAGE_KEYS.notes, validateNotes, createNullMap());
  const edNotes = take(AUX_KEYS.editionNotes, validateEditionNotes, createNullMap());
  const custom = take(STORAGE_KEYS.customPoems, validateCustomPoemsStored, []);
  const removed = take(AUX_KEYS.removedPoems, validateRemovedPoems, []);
  const migrationMeta = take(AUX_KEYS.migrationMeta, validateMigrationContext, null);
  const conf = take(AUX_KEYS.conflicts, validateConflicts, { anotacoes: createNullMap(), poemas_pessoais: createNullMap() });
  const out = {
    formato: 'pasargada-backup',
    versao_esquema: BACKUP_SCHEMA_VERSION,
    app: 'Pasárgada',
    app_versao: APP_VERSION,
    exportado_em: new Date().toISOString(),
    origem_recuperacao: true,
    dados: {
      preferencias: {
        tema: take(STORAGE_KEYS.theme, validateTheme, state.theme),
        tamanho_fonte_idx: take(STORAGE_KEYS.fontSizeIdx, validateFontSizeIdx, state.fontSizeIdx),
        entrelinha_idx: take(STORAGE_KEYS.lineHeightIdx, validateLineHeightIdx, state.lineHeightIdx),
        glossario_ativo: take(STORAGE_KEYS.glossaryOn, validateGlossaryOn, state.glossaryOn)
      },
      favoritos: favs,
      versos_grifados: hl,
      grifos_detalhados: hlRecords,
      anotacoes: notes,
      anotacoes_edicao: edNotes,
      poemas_pessoais: custom,
      poemas_removidos: removed,
      conflitos: conf,
      dados_ilegiveis: unreadable
    }
  };
  if (migrationMeta) out.contexto_migracao = migrationMeta;
  return out;
}

export function looksLikeBackupObject(obj) {
  if (!isPlainObject(obj)) return false;
  if (obj.formato === 'pasargada-backup') return true;
  if (obj.app === 'Pasárgada' && ('favoritos' in obj || 'versos_grifados' in obj || 'anotacoes' in obj || 'dados' in obj)) return true;
  if (!('autor' in obj) && !('titulo' in obj) && ('favoritos' in obj || 'versos_grifados' in obj || 'anotacoes' in obj)) return true;
  return false;
}

export function parseBackupText(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { ok: false, errors: ['Arquivo ou texto vazio.'] };
  }
  const byteLen = getUtf8ByteLength(text);
  if (byteLen > MAX_BACKUP_BYTES) {
    return { ok: false, errors: [`Arquivo excede o limite máximo de ${MAX_BACKUP_BYTES} bytes (atual: ${byteLen} bytes).`] };
  }
  let root;
  try {
    root = JSON.parse(text);
  } catch (err) {
    return { ok: false, errors: ['JSON inválido ou truncado.'] };
  }
  if (Array.isArray(root)) {
    return { ok: false, errors: ['Parece uma lista de poemas; use a seção "Importar poemas (JSON)".'] };
  }
  if (!isPlainObject(root)) {
    return { ok: false, errors: ['Formato de raiz inválido: esperado objeto JSON.'] };
  }
  if (hasDangerousKey(root)) {
    return { ok: false, errors: ['Propriedades perigosas não permitidas (__proto__, constructor ou prototype).'] };
  }

  const errors = [];
  const present = createNullMap();
  let migrationContext = null;
  let formatLabel = '';
  let version = 0;
  let exportDate = typeof root.exportado_em === 'string' ? root.exportado_em : null;

  if (root.formato === 'pasargada-backup') {
    if (!Number.isInteger(root.versao_esquema)) {
      return { ok: false, errors: ['versao_esquema ausente ou inválida no backup.'] };
    }
    if (root.versao_esquema > BACKUP_SCHEMA_VERSION) {
      return { ok: false, errors: [`Backup gerado por versão mais nova do esquema (v${root.versao_esquema}). Atualize o aplicativo antes de restaurar.`] };
    }
    if (root.versao_esquema !== 2 && root.versao_esquema !== 3) {
      return { ok: false, errors: [`versao_esquema não suportada: ${root.versao_esquema}.`] };
    }
    if (!isPlainObject(root.dados)) {
      return { ok: false, errors: ['Seção "dados" ausente ou inválida.'] };
    }
    version = root.versao_esquema;
    formatLabel = version === 3 ? 'Backup completo (v3)' : 'Backup completo (v2)';
    const d = root.dados;
    if ('preferencias' in d && d.preferencias !== undefined) {
      if (!isPlainObject(d.preferencias)) {
        errors.push('dados.preferencias: deve ser objeto');
      } else {
        const p = d.preferencias;
        const prefOut = {};
        if ('tema' in p) {
          const r = validateTheme(p.tema);
          if (!r.ok) errors.push(`dados.preferencias.tema: ${r.error}`);
          else prefOut.tema = r.value;
        }
        if ('tamanho_fonte_idx' in p) {
          const r = validateFontSizeIdx(p.tamanho_fonte_idx);
          if (!r.ok) errors.push(`dados.preferencias.tamanho_fonte_idx: ${r.error}`);
          else prefOut.tamanho_fonte_idx = r.value;
        }
        if ('entrelinha_idx' in p) {
          const r = validateLineHeightIdx(p.entrelinha_idx);
          if (!r.ok) errors.push(`dados.preferencias.entrelinha_idx: ${r.error}`);
          else prefOut.entrelinha_idx = r.value;
        }
        if ('glossario_ativo' in p) {
          const r = validateGlossaryOn(p.glossario_ativo);
          if (!r.ok) errors.push(`dados.preferencias.glossario_ativo: ${r.error}`);
          else prefOut.glossario_ativo = r.value;
        }
        if (Object.keys(prefOut).length > 0) present.preferencias = prefOut;
      }
    }
    if ('favoritos' in d && d.favoritos !== undefined) {
      const r = validateFavorites(d.favoritos);
      if (!r.ok) errors.push(`dados.favoritos: ${r.error}`);
      else present.favoritos = r.value;
    }
    if ('versos_grifados' in d && d.versos_grifados !== undefined) {
      const r = validateHighlights(d.versos_grifados);
      if (!r.ok) errors.push(`dados.versos_grifados: ${r.error}`);
      else present.versos_grifados = r.value;
    }
    if ('grifos_detalhados' in d && d.grifos_detalhados !== undefined) {
      const r = validateHighlightRecords(d.grifos_detalhados);
      if (!r.ok) errors.push(`dados.grifos_detalhados: ${r.error}`);
      else present.grifos_detalhados = r.value;
    }
    if ('anotacoes' in d && d.anotacoes !== undefined) {
      const r = validateNotes(d.anotacoes);
      if (!r.ok) errors.push(`dados.anotacoes: ${r.error}`);
      else present.anotacoes = r.value;
    }
    if ('anotacoes_edicao' in d && d.anotacoes_edicao !== undefined) {
      const r = validateEditionNotes(d.anotacoes_edicao);
      if (!r.ok) errors.push(`dados.anotacoes_edicao: ${r.error}`);
      else present.anotacoes_edicao = r.value;
    }
    if ('poemas_pessoais' in d && d.poemas_pessoais !== undefined) {
      if (!Array.isArray(d.poemas_pessoais)) {
        errors.push('dados.poemas_pessoais: deve ser array');
      } else if (d.poemas_pessoais.length > MAX_POEMS_LIST) {
        errors.push(`dados.poemas_pessoais: excede ${MAX_POEMS_LIST} itens`);
      } else {
        const pList = [];
        for (let i = 0; i < d.poemas_pessoais.length; i++) {
          const s = sanitizePoemRecord(d.poemas_pessoais[i], `dados.poemas_pessoais[${i}]`, { preserveExtras: true });
          if (!s.ok) errors.push(s.error);
          else pList.push(s.value);
        }
        present.poemas_pessoais = pList;
      }
    }
    if ('poemas_removidos' in d && d.poemas_removidos !== undefined) {
      const r = validateRemovedPoems(d.poemas_removidos);
      if (!r.ok) errors.push(`dados.poemas_removidos: ${r.error}`);
      else present.poemas_removidos = r.value;
    }
    if ('conflitos' in d && d.conflitos !== undefined) {
      const r = validateConflicts(d.conflitos);
      if (!r.ok) errors.push(`dados.conflitos: ${r.error}`);
      else present.conflitos = r.value;
    }
    if ('dados_ilegiveis' in d && d.dados_ilegiveis !== undefined) {
      const r = validateQuarantine(d.dados_ilegiveis);
      if (!r.ok) errors.push(`dados.dados_ilegiveis: ${r.error}`);
      else present.dados_ilegiveis = r.value;
    }
    if ('contexto_migracao' in root && root.contexto_migracao !== undefined) {
      const r = validateMigrationContext(root.contexto_migracao);
      if (!r.ok) errors.push(`contexto_migracao: ${r.error}`);
      else migrationContext = r.value;
    }
  } else if (!('formato' in root) && (root.app === undefined || root.app === 'Pasárgada') && ('favoritos' in root || 'versos_grifados' in root || 'anotacoes' in root)) {
    formatLabel = 'Backup legado (v1)';
    version = 1;
    if ('favoritos' in root && root.favoritos !== undefined) {
      const r = validateFavorites(root.favoritos);
      if (!r.ok) errors.push(`favoritos: ${r.error}`);
      else present.favoritos = r.value;
    }
    if ('versos_grifados' in root && root.versos_grifados !== undefined) {
      const r = validateHighlights(root.versos_grifados);
      if (!r.ok) errors.push(`versos_grifados: ${r.error}`);
      else present.versos_grifados = r.value;
    }
    if ('anotacoes' in root && root.anotacoes !== undefined) {
      const r = validateNotes(root.anotacoes);
      if (!r.ok) errors.push(`anotacoes: ${r.error}`);
      else present.anotacoes = r.value;
    }
  } else {
    return { ok: false, errors: ['Formato de backup não reconhecido.'] };
  }

  if (errors.length > 0) {
    return { ok: false, errors: errors.slice(0, 5) };
  }
  return { ok: true, version, formatLabel, exportDate, sections: present, migrationContext };
}

export function countHighlightVerses(hlMap) {
  let total = 0;
  Object.keys(hlMap).forEach((k) => {
    if (Array.isArray(hlMap[k])) total += hlMap[k].length;
  });
  return total;
}

export function countOrphanIds(favs, hlMap, notesMap, customList) {
  const known = new Set(state.poems.map((p) => p.id));
  if (Array.isArray(customList)) {
    customList.forEach((p) => known.add(getPoemIdFromRaw(p)));
  }
  const orphans = new Set();
  favs.forEach((id) => { if (!known.has(id)) orphans.add(id); });
  Object.keys(hlMap).forEach((id) => { if (!known.has(id)) orphans.add(id); });
  Object.keys(notesMap).forEach((id) => { if (!known.has(id)) orphans.add(id); });
  return orphans.size;
}

export function planRestore(parsed, mode, options) {
  const applyPrefs = Boolean(options && options.applyPrefs);
  const s = parsed.sections;
  const targets = createNullMap();
  const summary = {
    mode,
    affectedSections: [],
    keptSections: [],
    added: { favoritos: 0, grifos: 0, anotacoes: 0, poemas: 0, removidos: 0 },
    conflicts: { anotacoes: 0, poemas: 0 },
    counts: {},
    droppedRemoved: 0,
    orphansAfter: 0
  };

  const curFavs = Array.from(state.favorites);
  const curHl = state.highlights;
  const curNotes = state.notes;
  const curCustom = state.customPoems;
  const curRemoved = state.removedPoems;
  const curConf = state.conflicts;
  const curQuar = state.quarantine;

  let nextFavs = curFavs;
  let nextHl = curHl;
  let nextNotes = curNotes;
  let nextCustom = curCustom;
  let nextRemoved = curRemoved;
  let nextConf = {
    anotacoes: createNullMap(),
    poemas_pessoais: createNullMap()
  };
  Object.keys(curConf.anotacoes).forEach((k) => { nextConf.anotacoes[k] = curConf.anotacoes[k].slice(); });
  Object.keys(curConf.poemas_pessoais).forEach((k) => { nextConf.poemas_pessoais[k] = curConf.poemas_pessoais[k].slice(); });
  let confChanged = false;
  let nextQuar = createNullMap();
  Object.keys(curQuar).forEach((k) => { nextQuar[k] = curQuar[k]; });
  let quarChanged = false;

  // Favoritos
  if ('favoritos' in s) {
    summary.affectedSections.push('Favoritos');
    if (mode === 'replace') {
      nextFavs = s.favoritos.slice();
      summary.added.favoritos = nextFavs.length;
    } else {
      const set = new Set(curFavs);
      nextFavs = curFavs.slice();
      s.favoritos.forEach((id) => {
        if (!set.has(id)) {
          set.add(id);
          nextFavs.push(id);
          summary.added.favoritos += 1;
        }
      });
    }
    targets[STORAGE_KEYS.favorites] = nextFavs;
    summary.counts.favoritos = `${curFavs.length} → ${nextFavs.length}`;
  } else {
    summary.keptSections.push('Favoritos');
  }

  // Grifos
  if ('versos_grifados' in s) {
    summary.affectedSections.push('Versos grifados');
    if (mode === 'replace') {
      nextHl = s.versos_grifados;
      summary.added.grifos = countHighlightVerses(nextHl);
    } else {
      nextHl = createNullMap();
      Object.keys(curHl).forEach((k) => { nextHl[k] = curHl[k].slice(); });
      Object.keys(s.versos_grifados).forEach((k) => {
        const set = new Set(nextHl[k] || []);
        s.versos_grifados[k].forEach((idx) => {
          if (!set.has(idx)) {
            set.add(idx);
            summary.added.grifos += 1;
          }
        });
        nextHl[k] = Array.from(set).sort((a, b) => a - b);
      });
    }
    targets[STORAGE_KEYS.highlights] = nextHl;
    summary.counts.grifos = `${countHighlightVerses(curHl)} → ${countHighlightVerses(nextHl)}`;
  } else {
    summary.keptSections.push('Versos grifados');
  }

  // Anotações
  if ('anotacoes' in s) {
    summary.affectedSections.push('Anotações');
    if (mode === 'replace') {
      nextNotes = s.anotacoes;
      summary.added.anotacoes = Object.keys(nextNotes).length;
    } else {
      nextNotes = createNullMap();
      Object.keys(curNotes).forEach((k) => { nextNotes[k] = curNotes[k]; });
      Object.keys(s.anotacoes).forEach((k) => {
        const incoming = s.anotacoes[k];
        if (!Object.prototype.hasOwnProperty.call(nextNotes, k)) {
          nextNotes[k] = incoming;
          summary.added.anotacoes += 1;
        } else if (nextNotes[k] !== incoming) {
          const list = nextConf.anotacoes[k] || [];
          if (!list.includes(incoming)) {
            list.push(incoming);
            nextConf.anotacoes[k] = list;
            confChanged = true;
            summary.conflicts.anotacoes += 1;
          }
        }
      });
    }
    targets[STORAGE_KEYS.notes] = nextNotes;
    summary.counts.anotacoes = `${Object.keys(curNotes).length} → ${Object.keys(nextNotes).length}`;
  } else {
    summary.keptSections.push('Anotações');
  }

  // Poemas pessoais
  if ('poemas_pessoais' in s) {
    summary.affectedSections.push('Poemas pessoais');
    if (mode === 'replace') {
      nextCustom = s.poemas_pessoais.slice();
      summary.added.poemas = nextCustom.length;
    } else {
      nextCustom = curCustom.slice();
      const byId = createNullMap();
      curCustom.forEach((p) => { byId[getPoemIdFromRaw(p)] = p; });
      s.poemas_pessoais.forEach((incoming) => {
        const id = getPoemIdFromRaw(incoming);
        if (!Object.prototype.hasOwnProperty.call(byId, id)) {
          byId[id] = incoming;
          nextCustom.push(incoming);
          summary.added.poemas += 1;
        } else if (!poemsEqualCanonical(byId[id], incoming)) {
          const list = nextConf.poemas_pessoais[id] || [];
          if (!list.some((x) => poemsEqualCanonical(x, incoming))) {
            list.push(incoming);
            nextConf.poemas_pessoais[id] = list;
            confChanged = true;
            summary.conflicts.poemas += 1;
          }
        }
      });
    }
    targets[STORAGE_KEYS.customPoems] = nextCustom;
    summary.counts.poemas = `${curCustom.length} → ${nextCustom.length}`;
  } else {
    summary.keptSections.push('Poemas pessoais');
  }

  // Poemas removidos recentemente (lixeira local FIFO 20)
  if ('poemas_removidos' in s) {
    summary.affectedSections.push('Removidos recentemente');
    if (mode === 'replace') {
      nextRemoved = s.poemas_removidos.slice(0, MAX_REMOVED_POEMS);
      summary.added.removidos = nextRemoved.length;
    } else {
      const seenRem = new Set();
      const merged = [];
      const pushRem = (entry, isIncoming) => {
        const key = `${getPoemIdFromRaw(entry.poema)}|${entry.poema.texto}|${entry.removido_em}`;
        if (!seenRem.has(key)) {
          seenRem.add(key);
          merged.push(entry);
          if (isIncoming) summary.added.removidos += 1;
        }
      };
      curRemoved.forEach((e) => pushRem(e, false));
      s.poemas_removidos.forEach((e) => pushRem(e, true));
      merged.sort((a, b) => String(b.removido_em || '').localeCompare(String(a.removido_em || '')));
      if (merged.length > MAX_REMOVED_POEMS) {
        summary.droppedRemoved = merged.length - MAX_REMOVED_POEMS;
      }
      nextRemoved = merged.slice(0, MAX_REMOVED_POEMS);
    }
    targets[AUX_KEYS.removedPoems] = nextRemoved;
    summary.counts.removidos = `${curRemoved.length} → ${nextRemoved.length}`;
  } else {
    summary.keptSections.push('Removidos recentemente');
  }

  // Grifos detalhados (preservando edições distintas no mesmo índice e texto_original)
  if ('grifos_detalhados' in s) {
    summary.affectedSections.push('Grifos detalhados');
    let nextRecs;
    if (mode === 'replace') {
      nextRecs = s.grifos_detalhados.map((r) => Object.assign({}, r));
    } else {
      const byKey = createNullMap();
      nextRecs = state.highlightRecords.map((r) => {
        const copy = Object.assign({}, r);
        byKey[makeHighlightRecordKey(copy.obra_id, copy.edicao_id, copy.indice_original)] = copy;
        return copy;
      });
      s.grifos_detalhados.forEach((inc) => {
        const k = makeHighlightRecordKey(inc.obra_id, inc.edicao_id, inc.indice_original);
        if (!Object.prototype.hasOwnProperty.call(byKey, k)) {
          const copy = Object.assign({}, inc);
          byKey[k] = copy;
          nextRecs.push(copy);
        } else if (byKey[k].texto_original === null && inc.texto_original !== null) {
          byKey[k].texto_original = inc.texto_original;
        }
      });
    }
    targets[AUX_KEYS.highlightRecords] = nextRecs;
  } else if ('versos_grifados' in s && mode === 'replace') {
    // Backup legado v1 ou v2 pré-1B em substituição: reconstrói a partir de contexto_migracao quando disponível
    const metaByKey = createNullMap();
    const metaPoems = (parsed.migrationContext && isPlainObject(parsed.migrationContext.poemas))
      ? parsed.migrationContext.poemas
      : createNullMap();
    if (parsed.migrationContext && Array.isArray(parsed.migrationContext.grifos)) {
      parsed.migrationContext.grifos.forEach((g) => {
        metaByKey[`${g.poema_id}#${g.indice}`] = g;
      });
    }
    const rebuiltRecs = [];
    Object.keys(s.versos_grifados).forEach((id) => {
      s.versos_grifados[id].forEach((idx) => {
        rebuiltRecs.push(buildRecordFromLegacyIndex(id, idx, metaByKey, metaPoems));
      });
    });
    targets[AUX_KEYS.highlightRecords] = rebuiltRecs;
  } else {
    summary.keptSections.push('Grifos detalhados');
  }

  // Anotações específicas por edição
  if ('anotacoes_edicao' in s) {
    summary.affectedSections.push('Anotações por edição');
    const nextEdNotes = createNullMap();
    if (mode === 'replace') {
      Object.keys(s.anotacoes_edicao).forEach((obraId) => {
        nextEdNotes[obraId] = Object.assign(createNullMap(), s.anotacoes_edicao[obraId]);
      });
    } else {
      Object.keys(state.editionNotes).forEach((obraId) => {
        nextEdNotes[obraId] = Object.assign(createNullMap(), state.editionNotes[obraId]);
      });
      Object.keys(s.anotacoes_edicao).forEach((obraId) => {
        if (!nextEdNotes[obraId]) nextEdNotes[obraId] = createNullMap();
        Object.keys(s.anotacoes_edicao[obraId]).forEach((edId) => {
          const incVal = s.anotacoes_edicao[obraId][edId];
          if (!Object.prototype.hasOwnProperty.call(nextEdNotes[obraId], edId)) {
            nextEdNotes[obraId][edId] = incVal;
          } else if (nextEdNotes[obraId][edId] !== incVal) {
            // Preserva divergência de anotação por edição como conflito sem perder texto
            const cKey = `${obraId}`;
            const list = nextConf.anotacoes[cKey] || [];
            const tagged = `[Edição ${edId}] ${incVal}`;
            if (!list.includes(tagged)) {
              list.push(tagged);
              nextConf.anotacoes[cKey] = list;
              confChanged = true;
              summary.conflicts.anotacoes += 1;
            }
          }
        });
      });
    }
    targets[AUX_KEYS.editionNotes] = nextEdNotes;
  } else {
    summary.keptSections.push('Anotações por edição');
  }

  // Contexto auxiliar de migração (sempre preservado/mesclado sem sobrescrever com null)
  if (parsed.migrationContext) {
    const nextMeta = mergeMigrationContext(state.migrationMeta, parsed.migrationContext, mode);
    targets[AUX_KEYS.migrationMeta] = nextMeta;
  }

  // Conflitos do backup
  if ('conflitos' in s) {
    summary.affectedSections.push('Conflitos');
    if (mode === 'replace') {
      const baseNotes = createNullMap();
      const basePoems = createNullMap();
      Object.keys(s.conflitos.anotacoes).forEach((k) => { baseNotes[k] = s.conflitos.anotacoes[k].slice(); });
      Object.keys(s.conflitos.poemas_pessoais).forEach((k) => { basePoems[k] = s.conflitos.poemas_pessoais[k].slice(); });
      nextConf = { anotacoes: baseNotes, poemas_pessoais: basePoems };
      confChanged = true;
    } else {
      Object.keys(s.conflitos.anotacoes).forEach((k) => {
        const list = nextConf.anotacoes[k] || [];
        s.conflitos.anotacoes[k].forEach((txt) => {
          if (!list.includes(txt)) { list.push(txt); confChanged = true; }
        });
        if (list.length > 0) nextConf.anotacoes[k] = list;
      });
      Object.keys(s.conflitos.poemas_pessoais).forEach((k) => {
        const list = nextConf.poemas_pessoais[k] || [];
        s.conflitos.poemas_pessoais[k].forEach((p) => {
          if (!list.some((x) => poemsEqualCanonical(x, p))) { list.push(p); confChanged = true; }
        });
        if (list.length > 0) nextConf.poemas_pessoais[k] = list;
      });
    }
  }
  if (confChanged) {
    targets[AUX_KEYS.conflicts] = nextConf;
  }

  // Preferências
  if ('preferencias' in s && (mode === 'replace' || applyPrefs)) {
    summary.affectedSections.push('Preferências');
    const pf = s.preferencias;
    if ('tema' in pf) targets[STORAGE_KEYS.theme] = pf.tema;
    if ('tamanho_fonte_idx' in pf) targets[STORAGE_KEYS.fontSizeIdx] = pf.tamanho_fonte_idx;
    if ('entrelinha_idx' in pf) targets[STORAGE_KEYS.lineHeightIdx] = pf.entrelinha_idx;
    if ('glossario_ativo' in pf) targets[STORAGE_KEYS.glossaryOn] = pf.glossario_ativo;
  } else {
    summary.keptSections.push('Preferências');
  }

  // Dados ilegíveis (sempre mesclados, nunca substituídos)
  if ('dados_ilegiveis' in s) {
    const ts = new Date().toISOString();
    Object.keys(s.dados_ilegiveis).forEach((k) => {
      const newKey = `${k}@importado-${ts}`.slice(0, 195);
      nextQuar[newKey] = s.dados_ilegiveis[k];
      quarChanged = true;
    });
  }

  // Garantir que chaves alvo corrompidas/inválidas ainda fora da quarentena sejam preservadas no próprio plano
  Object.keys(targets).forEach((k) => {
    const h = storageHealth.keys[k];
    if (h && (h.status === 'corrupt' || h.status === 'invalid') && !h.quarantined && typeof h.raw === 'string') {
      const stamp = `${k}@${new Date().toISOString()}`.slice(0, 195);
      nextQuar[stamp] = {
        chave: k,
        bruto: h.raw,
        motivo: h.error || h.status,
        detectado_em: new Date().toISOString()
      };
      quarChanged = true;
    }
  });
  if (quarChanged) {
    targets[AUX_KEYS.quarantine] = nextQuar;
  }

  // Validação integral pós-mesclagem de todos os alvos antes da escrita
  const postErrors = [];
  Object.keys(targets).forEach((k) => {
    const validator = VALIDATORS[k];
    if (!validator) return;
    if (hasDangerousKey(targets[k])) {
      postErrors.push(`${k}: contém propriedade não permitida após mesclagem`);
      return;
    }
    const check = validator(targets[k]);
    if (!check.ok) {
      postErrors.push(`${k}: ${check.error}`);
    } else {
      targets[k] = check.value;
    }
  });

  summary.orphansAfter = countOrphanIds(nextFavs, nextHl, nextNotes, nextCustom);
  return { ok: postErrors.length === 0, errors: postErrors, targets, summary };
}

export function applyRestore(plan) {
  if (!plan || plan.ok === false) {
    const errs = plan && Array.isArray(plan.errors) ? plan.errors.join(' | ') : 'resultado inválido após mesclagem';
    return { ok: false, stage: 'post-validation', reason: `Restauração bloqueada: o resultado ultrapassou os limites de validação (${errs}). Nada foi alterado.` };
  }
  const targetKeys = RESTORE_ORDER.filter((k) => Object.prototype.hasOwnProperty.call(plan.targets, k));
  Object.keys(plan.targets).forEach((k) => {
    if (!targetKeys.includes(k)) targetKeys.push(k);
  });
  if (targetKeys.length === 0) {
    return { ok: true, empty: true };
  }
  if (isLockedByOtherTab()) {
    return { ok: false, stage: 'lock', reason: 'Restauração em andamento em outra aba. Aguarde alguns segundos e tente novamente.' };
  }

  const snapshot = {};
  const alvo = {};
  try {
    for (let i = 0; i < targetKeys.length; i++) {
      const k = targetKeys[i];
      snapshot[k] = window.localStorage.getItem(k);
      alvo[k] = JSON.stringify(plan.targets[k]);
    }
  } catch (err) {
    return { ok: false, stage: 'snapshot', reason: 'Não foi possível ler os dados atuais para preparar a recuperação segura; nada foi alterado.' };
  }

  const journal = {
    versao: 1,
    id: `j-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    aba: TAB_ID,
    iniciado_em: Date.now(),
    estado: 'pendente',
    app_versao: APP_VERSION,
    snapshot,
    alvo
  };

  let journalStr;
  try {
    journalStr = JSON.stringify(journal);
  } catch (err) {
    return { ok: false, stage: 'journal', reason: 'Não foi possível preparar o registro de recuperação; nada foi alterado.' };
  }

  const jRes = writeRaw(AUX_KEYS.journal, journalStr);
  if (!jRes.ok) {
    return {
      ok: false,
      stage: 'journal',
      reason: `Não há espaço ou acesso para garantir a reversão segura (${describeStorageError(jRes)}); nada foi alterado.`
    };
  }

  journalState.ownJournalId = journal.id;
  let failedRes = null;
  for (let i = 0; i < targetKeys.length; i++) {
    const k = targetKeys[i];
    const wRes = writeRaw(k, alvo[k]);
    if (!wRes.ok) {
      failedRes = wRes;
      break;
    }
  }

  if (failedRes) {
    const rb = rollbackFromSnapshot(snapshot);
    if (rb.ok) {
      const cleanup = finalizeJournalCleanup(journal);
      journalState.ownJournalId = null;
      return {
        ok: false,
        stage: 'write-rolled-back',
        reason: `Restauração falhou (${describeStorageError(failedRes)}); seus dados anteriores foram mantidos.${cleanup.ok ? '' : ' A limpeza do registro de recuperação falhou.'}`
      };
    } else {
      state.pendingRecoveryJournal = journal;
      journalState.ownJournalId = null;
      backupHooks.onUpdateAlert();
      return {
        ok: false,
        stage: 'rollback-failed',
        reason: 'Falha grave durante a restauração; dados anteriores preservados no registro de recuperação. Baixe os dados anteriores imediatamente.'
      };
    }
  }

  const cleanup = finalizeJournalCleanup(journal);
  let warnCleanup = '';
  if (cleanup.method === 'tombstone') {
    warnCleanup = ' O registro de recuperação foi marcado como concluído, mas não pôde ser removido totalmente.';
  } else if (!cleanup.ok) {
    warnCleanup = ' A limpeza do registro de recuperação falhou; tente finalizá-la no painel de dados.';
  }

  journalState.ownJournalId = null;
  if (Object.prototype.hasOwnProperty.call(plan.targets, STORAGE_KEYS.notes)) {
    state.unsavedNotes.clear();
    state.unsavedNoteDivergences.clear();
  }
  state.pendingRecoveryJournal = null;
  state.recentRecoveryMessage = '';
  loadPersistedState();
  rebuildPoems();
  if (state.catalogStatus === 'ready') {
    migrateLegacyPersonalData();
    reconcileAllHighlights(true);
  }
  backupHooks.onAfterApplyRestore();
  return { ok: true, warnCleanup };
}
