import { APP_VERSION, AUX_KEYS, DANGEROUS_KEYS, LEGACY_V041_ALTERED_REFS, STORAGE_KEYS } from './config.js';
import { createNullMap, fnv1a32, getPoemLines, isPlainObject, isValidId, normalizeStr } from './utils.js';
import { makeHighlightRecordKey } from './validators.js';
import { state } from './state.js';
import { describeStorageError, isLockedByOtherTab, writeKey } from './storage.js';
import { getAuthorById, getDefaultEdition, getPoemById, getPoemEdition, resolveWorkId } from './catalog.js';

const highlightHooks = {
  onToast: () => {}
};

export function setHighlightHooks(hooks) {
  Object.assign(highlightHooks, hooks);
}

export function syncHighlightsMapFromRecords() {
  const nextMap = createNullMap();
  state.highlightRecords.forEach((rec) => {
    const id = rec.obra_id;
    const idx = (rec.indice_atual !== null && rec.indice_atual !== undefined)
      ? rec.indice_atual
      : rec.indice_original;
    if (!Number.isInteger(idx) || idx < 0 || idx > 9999) return;
    if (!nextMap[id]) nextMap[id] = [];
    if (!nextMap[id].includes(idx)) nextMap[id].push(idx);
  });
  Object.keys(nextMap).forEach((id) => {
    nextMap[id].sort((a, b) => a - b);
  });
  return nextMap;
}

export function getActiveHighlightIndicesForPoem(poem) {
  if (!poem) return new Set();
  const activeEd = getDefaultEdition(poem);
  const set = new Set();
  const hasStructuredForPoem = state.highlightRecords.some((r) => r.obra_id === poem.id);
  if (hasStructuredForPoem) {
    state.highlightRecords.forEach((r) => {
      if (r.obra_id !== poem.id) return;
      if (r.edicao_id !== activeEd.edicao_id) return;
      if ((r.estado === 'ancorado' || r.estado === 'reancorado') && r.indice_atual !== null && r.indice_atual !== undefined) {
        set.add(r.indice_atual);
      }
    });
    return set;
  }
  (state.highlights[poem.id] || []).forEach((idx) => set.add(idx));
  return set;
}

export function reconcileHighlightRecord(rec, poem) {
  const updated = Object.assign({}, rec);
  if (!poem) {
    updated.indice_atual = null;
    updated.estado = 'orfao_de_verso';
    updated.motivo = updated.motivo || 'Obra ausente no catálogo atual; texto original preservado';
    return updated;
  }
  const activeEd = getDefaultEdition(poem);
  if (updated.edicao_id && updated.edicao_id !== activeEd.edicao_id) {
    updated.indice_atual = null;
    updated.estado = 'outra_edicao';
    updated.motivo = `Grifo vinculado à edição "${updated.edicao_id}"`;
    return updated;
  }
  const lines = getPoemLines(activeEd.texto);
  if (updated.texto_original === null || updated.texto_original === undefined) {
    updated.indice_atual = null;
    updated.estado = 'pendente_revisao';
    updated.motivo = updated.motivo || 'Grifo legado sem texto original verificável';
    return updated;
  }
  const target = String(updated.texto_original).trim();
  const linesSig = fnv1a32(lines.join('\n'));
  const prevRefLines = (LEGACY_V041_ALTERED_REFS[poem.id] && LEGACY_V041_ALTERED_REFS[poem.id].versao_texto === updated.versao_texto)
    ? LEGACY_V041_ALTERED_REFS[poem.id].versos
    : null;
  const onlyBlankLinesChanged = prevRefLines
    ? fnv1a32(prevRefLines.join('\n')) === linesSig
    : (updated.versao_texto === activeEd.versao_texto);

  if (onlyBlankLinesChanged && lines[updated.indice_original] !== undefined && lines[updated.indice_original].trim() === target) {
    updated.indice_atual = updated.indice_original;
    updated.estado = 'ancorado';
    updated.motivo = null;
    return updated;
  }

  // Busca ocorrências exatas (trim) do verso original na edição atual
  const matches = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim() === target) matches.push(i);
  }

  if (matches.length === 1) {
    updated.indice_atual = matches[0];
    updated.estado = matches[0] === updated.indice_original ? 'ancorado' : 'reancorado';
    updated.motivo = matches[0] === updated.indice_original
      ? null
      : `Verso reancorado da posição ${updated.indice_original + 1} para ${matches[0] + 1}`;
    return updated;
  }

  if (matches.length >= 2) {
    // Nunca usa proximidade como único desempate: exige contexto vizinho inequívoco
    const hasPrevCtx = typeof updated.contexto_anterior === 'string' && updated.contexto_anterior.trim() !== '';
    const hasNextCtx = typeof updated.contexto_posterior === 'string' && updated.contexto_posterior.trim() !== '';
    if (hasPrevCtx || hasNextCtx) {
      const ctxMatches = matches.filter((i) => {
        const prevOk = !hasPrevCtx || (i > 0 && lines[i - 1].trim() === updated.contexto_anterior.trim());
        const nextOk = !hasNextCtx || (i + 1 < lines.length && lines[i + 1].trim() === updated.contexto_posterior.trim());
        return prevOk && nextOk;
      });
      if (ctxMatches.length === 1) {
        updated.indice_atual = ctxMatches[0];
        updated.estado = ctxMatches[0] === updated.indice_original ? 'ancorado' : 'reancorado';
        updated.motivo = 'Verso repetido desambiguado pelo contexto vizinho';
        return updated;
      }
    }
    updated.indice_atual = null;
    updated.estado = 'pendente_revisao';
    updated.motivo = 'Verso repetido na nova versão; contexto insuficiente para desambiguação segura';
    return updated;
  }

  // matches.length === 0: verifica verso dividido ou alterado parcialmente
  const normTarget = normalizeStr(target).replace(/[^a-z0-9]+/g, ' ').trim();
  let looksSplit = false;
  for (let i = 0; i < lines.length; i += 1) {
    const l1 = normalizeStr(lines[i]).replace(/[^a-z0-9]+/g, ' ').trim();
    if (i + 1 < lines.length) {
      const l2 = normalizeStr(lines[i + 1]).replace(/[^a-z0-9]+/g, ' ').trim();
      const joined = `${l1} ${l2}`.trim();
      if (joined === normTarget || (normTarget.length >= 12 && joined.includes(normTarget))) {
        looksSplit = true;
        break;
      }
    }
    if (normTarget.length >= 8 && l1.length >= 8 && (l1.includes(normTarget) || normTarget.includes(l1))) {
      const ratio = Math.min(l1.length, normTarget.length) / Math.max(l1.length, normTarget.length);
      if (ratio >= 0.55) {
        looksSplit = true;
        break;
      }
    }
  }
  updated.indice_atual = null;
  if (looksSplit) {
    updated.estado = 'pendente_revisao';
    updated.motivo = 'Verso dividido ou alterado; texto original preservado para revisão';
  } else {
    updated.estado = 'orfao_de_verso';
    updated.motivo = 'Verso removido na nova edição; texto original preservado';
  }
  return updated;
}

export function reconcileAllHighlights(persist) {
  if (!Array.isArray(state.highlightRecords) || state.highlightRecords.length === 0) return false;
  let changed = false;
  const next = state.highlightRecords.map((rec) => {
    const canonicalId = resolveWorkId(rec.obra_id);
    const poem = state.poems.find((p) => p.id === canonicalId && state.poemOrigins[p.id] !== 'pessoal-colisao') ||
      state.poems.find((p) => p.id === canonicalId) ||
      null;
    const reconciled = reconcileHighlightRecord(rec, poem);
    if (
      reconciled.indice_atual !== rec.indice_atual ||
      reconciled.estado !== rec.estado ||
      reconciled.motivo !== rec.motivo
    ) {
      changed = true;
    }
    return reconciled;
  });
  state.highlightRecords = next;
  if (changed && persist) {
    const wRes = writeKey(AUX_KEYS.highlightRecords, next);
    if (!wRes.ok) {
      highlightHooks.onToast(`Aviso: não foi possível persistir o estado reconciliado dos grifos (${describeStorageError(wRes)})`, 'error');
    }
  }
  return changed;
}

export function buildRecordFromLegacyIndex(rawObraId, idx, metaByKey, metaPoems) {
  const canonicalId = resolveWorkId(rawObraId);
  const poem = state.poems.find((p) => p.id === canonicalId && state.poemOrigins[p.id] !== 'pessoal-colisao') ||
    state.poems.find((p) => p.id === canonicalId) ||
    null;
  const activeEd = poem ? getDefaultEdition(poem) : null;
  const metaKey = `${rawObraId}#${idx}`;
  const prevG = metaByKey[metaKey] || null;
  const prevPoemMeta = metaPoems[rawObraId] || null;
  const legacyRef = LEGACY_V041_ALTERED_REFS[canonicalId] || null;

  let edId = (prevG && prevG.edicao_id) || (activeEd ? activeEd.edicao_id : 'padrao');
  let verTexto = (prevG && prevG.versao_texto) || (prevPoemMeta && prevPoemMeta.versao_texto) || null;
  let origText = (prevG && typeof prevG.texto_verso === 'string') ? prevG.texto_verso : null;
  let ctxPrev = (prevG && typeof prevG.contexto_anterior === 'string') ? prevG.contexto_anterior : null;
  let ctxNext = (prevG && typeof prevG.contexto_posterior === 'string') ? prevG.contexto_posterior : null;
  let estado = 'ancorado';
  let motivo = null;

  if (origText === null) {
    // Grifo legado contendo apenas índice: tenta referência verificável offline
    if (prevPoemMeta && prevPoemMeta.versao_texto) {
      const matchedEd = poem && Array.isArray(poem.edicoes)
        ? poem.edicoes.find((e) => e.versao_texto === prevPoemMeta.versao_texto)
        : null;
      if (matchedEd) {
        const edLines = getPoemLines(matchedEd.texto);
        if (edLines[idx] !== undefined) {
          edId = matchedEd.edicao_id;
          verTexto = matchedEd.versao_texto;
          origText = edLines[idx];
          ctxPrev = idx > 0 ? edLines[idx - 1] : null;
          ctxNext = idx + 1 < edLines.length ? edLines[idx + 1] : null;
        }
      } else if (legacyRef && legacyRef.versao_texto === prevPoemMeta.versao_texto && legacyRef.versos[idx] !== undefined) {
        edId = legacyRef.edicao_id;
        verTexto = legacyRef.versao_texto;
        origText = legacyRef.versos[idx];
        ctxPrev = idx > 0 ? legacyRef.versos[idx - 1] : null;
        ctxNext = idx + 1 < legacyRef.versos.length ? legacyRef.versos[idx + 1] : null;
      } else if (activeEd && prevPoemMeta.versao_texto === activeEd.versao_texto) {
        const curLines = getPoemLines(activeEd.texto);
        if (curLines[idx] !== undefined) {
          edId = activeEd.edicao_id;
          verTexto = activeEd.versao_texto;
          origText = curLines[idx];
          ctxPrev = idx > 0 ? curLines[idx - 1] : null;
          ctxNext = idx + 1 < curLines.length ? curLines[idx + 1] : null;
        }
      } else {
        estado = 'pendente_revisao';
        motivo = 'Hash da versão anterior não corresponde a nenhuma edição verificável; preservado para revisão';
      }
    } else if (legacyRef && legacyRef.versos[idx] !== undefined) {
      // Salto direto da v0.4.0/v0.4.1 em obra sobreposta conhecida
      edId = legacyRef.edicao_id;
      verTexto = legacyRef.versao_texto;
      origText = legacyRef.versos[idx];
      ctxPrev = idx > 0 ? legacyRef.versos[idx - 1] : null;
      ctxNext = idx + 1 < legacyRef.versos.length ? legacyRef.versos[idx + 1] : null;
    } else if (activeEd && !legacyRef) {
      const curLines = getPoemLines(activeEd.texto);
      if (curLines[idx] !== undefined) {
        edId = activeEd.edicao_id;
        verTexto = activeEd.versao_texto;
        origText = curLines[idx];
        ctxPrev = idx > 0 ? curLines[idx - 1] : null;
        ctxNext = idx + 1 < curLines.length ? curLines[idx + 1] : null;
      } else {
        estado = 'pendente_revisao';
        motivo = 'Índice legado fora dos limites atuais; preservado para revisão';
      }
    } else {
      estado = 'pendente_revisao';
      motivo = 'Grifo legado sem texto original ou edição verificável; preservado para revisão';
    }
  }

  const baseRec = {
    chave: makeHighlightRecordKey(canonicalId, edId, idx),
    obra_id: canonicalId,
    edicao_id: edId,
    versao_texto: verTexto,
    indice_original: idx,
    texto_original: origText,
    contexto_anterior: ctxPrev,
    contexto_posterior: ctxNext,
    indice_atual: estado === 'pendente_revisao' ? null : idx,
    estado,
    motivo,
    criado_em: new Date().toISOString()
  };
  return reconcileHighlightRecord(baseRec, poem);
}

export function migrateLegacyPersonalData() {
  if (isLockedByOtherTab()) return { ok: false, skipped: 'locked' };
  if (!Array.isArray(state.poems) || state.poems.length === 0) return { ok: false, skipped: 'no-catalog' };

  const metaByKey = createNullMap();
  if (state.migrationMeta && Array.isArray(state.migrationMeta.grifos)) {
    state.migrationMeta.grifos.forEach((g) => {
      metaByKey[`${g.poema_id}#${g.indice}`] = g;
    });
  }
  const metaPoems = (state.migrationMeta && isPlainObject(state.migrationMeta.poemas)) ? state.migrationMeta.poemas : createNullMap();

  const existingByKey = new Set(state.highlightRecords.map((r) => makeHighlightRecordKey(r.obra_id, r.edicao_id, r.indice_original)));
  const existingByObraAndAnyIdx = createNullMap();
  state.highlightRecords.forEach((r) => {
    const id = r.obra_id;
    if (!existingByObraAndAnyIdx[id]) existingByObraAndAnyIdx[id] = new Set();
    existingByObraAndAnyIdx[id].add(r.indice_original);
    if (r.indice_atual !== null && r.indice_atual !== undefined) existingByObraAndAnyIdx[id].add(r.indice_atual);
  });

  const additions = [];
  Object.keys(state.highlights).forEach((rawObraId) => {
    const canonicalId = resolveWorkId(rawObraId);
    const indices = state.highlights[rawObraId];
    if (!Array.isArray(indices)) return;
    indices.forEach((idx) => {
      if (!Number.isInteger(idx)) return;
      if (existingByObraAndAnyIdx[canonicalId] && existingByObraAndAnyIdx[canonicalId].has(idx)) return;
      const rec = buildRecordFromLegacyIndex(rawObraId, idx, metaByKey, metaPoems);
      if (!existingByKey.has(rec.chave)) {
        existingByKey.add(rec.chave);
        additions.push(rec);
      }
    });
  });

  const prevRecords = state.highlightRecords.slice();
  const nextRecords = additions.length > 0 ? prevRecords.concat(additions) : prevRecords;
  let changed = additions.length > 0;
  const reconciled = nextRecords.map((rec) => {
    const canonicalId = resolveWorkId(rec.obra_id);
    const poem = state.poems.find((p) => p.id === canonicalId && state.poemOrigins[p.id] !== 'pessoal-colisao') ||
      state.poems.find((p) => p.id === canonicalId) ||
      null;
    const out = reconcileHighlightRecord(rec, poem);
    if (out.indice_atual !== rec.indice_atual || out.estado !== rec.estado || out.motivo !== rec.motivo) {
      changed = true;
    }
    return out;
  });

  const pendingCount = reconciled.filter((r) => r.estado === 'pendente_revisao' || r.estado === 'orfao_de_verso').length;
  if (!changed && state.migrationState && state.migrationState.concluida_em && state.migrationState.pendentes === pendingCount) {
    return { ok: true, added: 0, pending: pendingCount };
  }

  const wRec = writeKey(AUX_KEYS.highlightRecords, reconciled);
  if (!wRec.ok) {
    return { ok: false, error: wRec.error, reason: wRec.reason };
  }
  const nextMigState = {
    versao: 1,
    origem_versao: state.migrationState && state.migrationState.origem_versao ? state.migrationState.origem_versao : (state.migrationMeta && state.migrationMeta.esquema_ids ? state.migrationMeta.esquema_ids : 'legado'),
    concluida_em: new Date().toISOString(),
    pendentes: pendingCount
  };
  const wState = writeKey(AUX_KEYS.migrationState, nextMigState);
  if (!wState.ok) {
    writeKey(AUX_KEYS.highlightRecords, prevRecords);
    return { ok: false, error: wState.error, reason: wState.reason };
  }
  state.highlightRecords = reconciled;
  state.migrationState = nextMigState;
  return { ok: true, added: additions.length, pending: pendingCount };
}

// Helpers de notas específicas por edição (infraestrutura 1B.4; UI em B047)
export function getEditionNote(obraId, edicaoId) {
  const map = state.editionNotes[obraId];
  return (map && typeof map[edicaoId] === 'string') ? map[edicaoId] : '';
}

export function saveEditionNote(obraId, edicaoId, text) {
  if (!isValidId(obraId) || !edicaoId || DANGEROUS_KEYS.has(edicaoId)) {
    return { ok: false, reason: 'invalid', error: 'Identificador de obra ou edição inválido' };
  }
  const prev = JSON.parse(JSON.stringify(state.editionNotes));
  const next = createNullMap();
  Object.keys(state.editionNotes).forEach((k) => {
    next[k] = Object.assign(createNullMap(), state.editionNotes[k]);
  });
  if (typeof text === 'string' && text.trim()) {
    if (!next[obraId]) next[obraId] = createNullMap();
    next[obraId][edicaoId] = text;
  } else if (next[obraId]) {
    delete next[obraId][edicaoId];
    if (Object.keys(next[obraId]).length === 0) delete next[obraId];
  }
  const res = writeKey(AUX_KEYS.editionNotes, next);
  if (!res.ok) {
    state.editionNotes = prev;
    return res;
  }
  state.editionNotes = next;
  return { ok: true };
}

export function getAllHighlightedQuotes() {
  const quotes = [];
  const seen = new Set();
  // 1. Grifos estruturados (inclui reancorados, pendentes, órfãos e outra edição)
  state.highlightRecords.forEach((rec) => {
    const poem = state.poems.find((p) => p.id === rec.obra_id) || null;
    const author = poem ? getAuthorById(poem.autorId) : null;
    const prevMeta = (state.migrationMeta && state.migrationMeta.poemas && state.migrationMeta.poemas[rec.obra_id]) || null;
    const lines = poem ? getPoemLines(poem) : null;
    const displayText = rec.texto_original !== null && rec.texto_original !== undefined
      ? rec.texto_original
      : ((lines && rec.indice_atual !== null && lines[rec.indice_atual]) ? lines[rec.indice_atual] : `Verso #${rec.indice_original + 1} (texto original indisponível)`);
    const qKey = makeHighlightRecordKey(rec.obra_id, rec.edicao_id, rec.indice_original);
    seen.add(qKey);
    quotes.push({
      poemId: rec.obra_id,
      edicaoId: rec.edicao_id,
      titulo: poem ? poem.titulo : (prevMeta && prevMeta.titulo ? prevMeta.titulo : rec.obra_id),
      autor: author ? author.nome : (prevMeta && prevMeta.autor ? prevMeta.autor : 'Autor desconhecido'),
      lineIdx: rec.indice_atual !== null ? rec.indice_atual : rec.indice_original,
      text: displayText,
      estado: rec.estado,
      motivo: rec.motivo
    });
  });
  // 2. Fallback para índices legados ainda sem registro estruturado
  Object.keys(state.highlights).forEach((poemId) => {
    const hasRec = state.highlightRecords.some((r) => r.obra_id === poemId);
    if (hasRec) return;
    const indices = state.highlights[poemId];
    if (!Array.isArray(indices) || indices.length === 0) return;
    const poem = state.poems.find((p) => p.id === poemId);
    if (!poem) return;
    const author = getAuthorById(poem.autorId);
    const allLines = getPoemLines(poem);
    indices.slice().sort((a, b) => a - b).forEach((idx) => {
      if (allLines[idx]) {
        quotes.push({ poemId, edicaoId: getDefaultEdition(poem).edicao_id, titulo: poem.titulo, autor: author.nome, lineIdx: idx, text: allLines[idx], estado: 'ancorado', motivo: null });
      }
    });
  });
  return quotes;
}
