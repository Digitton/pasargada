import {
  AUTHORIZED_JOURNAL_KEYS,
  AUX_KEYS,
  DANGEROUS_KEYS,
  FONT_SIZES,
  LINE_HEIGHTS,
  MAX_LIST_LEN,
  MAX_NOTE_LEN,
  MAX_POEMS_LIST,
  MAX_POEM_EXTRA_ARRAY_LEN,
  MAX_POEM_EXTRA_KEYS,
  MAX_POEM_EXTRA_STR_LEN,
  MAX_REMOVED_POEMS,
  POEM_WHITELIST_KEYS,
  STORAGE_KEYS,
  VALID_HIGHLIGHT_STATES
} from './config.js';
import { createNullMap, hasDangerousKey, isPlainObject, isValidId } from './utils.js';

export function validateTheme(val) {
  if (val === 'claro' || val === 'sepia' || val === 'escuro') return { ok: true, value: val };
  return { ok: false, error: 'tema deve ser "claro", "sepia" ou "escuro"' };
}

export function validateFontSizeIdx(val) {
  if (Number.isInteger(val) && val >= 0 && val < FONT_SIZES.length) return { ok: true, value: val };
  return { ok: false, error: `tamanho_fonte_idx deve ser inteiro entre 0 e ${FONT_SIZES.length - 1}` };
}

export function validateLineHeightIdx(val) {
  if (Number.isInteger(val) && val >= 0 && val < LINE_HEIGHTS.length) return { ok: true, value: val };
  return { ok: false, error: `entrelinha_idx deve ser inteiro entre 0 e ${LINE_HEIGHTS.length - 1}` };
}

export function validateGlossaryOn(val) {
  if (typeof val === 'boolean') return { ok: true, value: val };
  return { ok: false, error: 'glossario_ativo deve ser booleano' };
}

export function validateFavorites(val) {
  if (!Array.isArray(val)) return { ok: false, error: 'favoritos deve ser um array' };
  if (val.length > MAX_LIST_LEN) return { ok: false, error: `favoritos excede ${MAX_LIST_LEN} itens` };
  const out = [];
  const seen = new Set();
  for (let i = 0; i < val.length; i++) {
    if (!isValidId(val[i])) return { ok: false, error: `favoritos[${i}]: ID inválido` };
    if (!seen.has(val[i])) {
      seen.add(val[i]);
      out.push(val[i]);
    }
  }
  return { ok: true, value: out };
}

export function validateNotes(val) {
  if (!isPlainObject(val)) return { ok: false, error: 'anotacoes deve ser um objeto simples' };
  const keys = Object.keys(val);
  if (keys.length > MAX_LIST_LEN) return { ok: false, error: `anotacoes excede ${MAX_LIST_LEN} entradas` };
  const out = createNullMap();
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (!isValidId(k)) return { ok: false, error: `anotacoes["${k}"]: ID inválido` };
    if (typeof val[k] !== 'string') return { ok: false, error: `anotacoes["${k}"]: deve ser texto` };
    if (val[k].length > MAX_NOTE_LEN) return { ok: false, error: `anotacoes["${k}"]: excede ${MAX_NOTE_LEN} caracteres` };
    if (val[k].trim()) out[k] = val[k];
  }
  return { ok: true, value: out };
}

export function validateHighlights(val) {
  if (!isPlainObject(val)) return { ok: false, error: 'versos_grifados deve ser um objeto simples' };
  const keys = Object.keys(val);
  if (keys.length > MAX_LIST_LEN) return { ok: false, error: `versos_grifados excede ${MAX_LIST_LEN} poemas` };
  const out = createNullMap();
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (!isValidId(k)) return { ok: false, error: `versos_grifados["${k}"]: ID inválido` };
    const arr = val[k];
    if (!Array.isArray(arr)) return { ok: false, error: `versos_grifados["${k}"]: deve ser array` };
    if (arr.length > MAX_POEMS_LIST) return { ok: false, error: `versos_grifados["${k}"]: excede ${MAX_POEMS_LIST} índices` };
    const clean = new Set();
    for (let j = 0; j < arr.length; j++) {
      const idx = arr[j];
      if (!Number.isInteger(idx) || idx < 0 || idx > 9999) {
        return { ok: false, error: `versos_grifados["${k}"][${j}]: índice inválido` };
      }
      clean.add(idx);
    }
    if (clean.size > 0) out[k] = Array.from(clean).sort((a, b) => a - b);
  }
  return { ok: true, value: out };
}

export function isSafeExtraPrimitive(v) {
  if (v === null || typeof v === 'boolean') return true;
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v === 'string') return v.length <= MAX_POEM_EXTRA_STR_LEN;
  return false;
}

export function sanitizePoemRecord(raw, pathPrefix, options) {
  const preserveExtras = Boolean(options && options.preserveExtras);
  if (!isPlainObject(raw)) return { ok: false, error: `${pathPrefix}: deve ser objeto` };
  if (typeof raw.autor !== 'string' || !raw.autor.trim()) return { ok: false, error: `${pathPrefix}.autor: obrigatório` };
  if (typeof raw.titulo !== 'string' || !raw.titulo.trim()) return { ok: false, error: `${pathPrefix}.titulo: obrigatório` };
  if (typeof raw.texto !== 'string' || !raw.texto.trim()) return { ok: false, error: `${pathPrefix}.texto: obrigatório` };
  if (raw.autor.length > 300) return { ok: false, error: `${pathPrefix}.autor: excede 300 caracteres` };
  if (raw.titulo.length > 500) return { ok: false, error: `${pathPrefix}.titulo: excede 500 caracteres` };
  if (raw.texto.length > 200000) return { ok: false, error: `${pathPrefix}.texto: excede 200000 caracteres` };
  const out = {
    autor: raw.autor,
    titulo: raw.titulo,
    texto: raw.texto
  };
  const strFields = ['datas', 'pais', 'movimento_literario', 'biografia', 'livro', 'fonte_url'];
  if (raw.id !== undefined && raw.id !== null) {
    if (!isValidId(raw.id)) return { ok: false, error: `${pathPrefix}.id: ID inválido` };
    out.id = raw.id;
  }
  for (let i = 0; i < strFields.length; i++) {
    const f = strFields[i];
    if (raw[f] !== undefined && raw[f] !== null) {
      if (typeof raw[f] !== 'string') return { ok: false, error: `${pathPrefix}.${f}: deve ser texto` };
      if (raw[f].length > 5000) return { ok: false, error: `${pathPrefix}.${f}: excede 5000 caracteres` };
      out[f] = raw[f];
    }
  }
  if (raw.ano !== undefined && raw.ano !== null && raw.ano !== '') {
    if (typeof raw.ano === 'number') {
      if (!Number.isFinite(raw.ano)) return { ok: false, error: `${pathPrefix}.ano: número inválido` };
      out.ano = raw.ano;
    } else if (typeof raw.ano === 'string') {
      if (raw.ano.length > 50) return { ok: false, error: `${pathPrefix}.ano: excede 50 caracteres` };
      out.ano = raw.ano;
    } else {
      return { ok: false, error: `${pathPrefix}.ano: deve ser número ou texto` };
    }
  }
  if (preserveExtras) {
    const baseSet = new Set(POEM_WHITELIST_KEYS);
    const allKeys = Object.keys(raw);
    let extraCount = 0;
    for (let i = 0; i < allKeys.length; i++) {
      const k = allKeys[i];
      if (baseSet.has(k)) continue;
      if (DANGEROUS_KEYS.has(k)) return { ok: false, error: `${pathPrefix}.${k}: propriedade não permitida` };
      if (!k || k.length > 80) return { ok: false, error: `${pathPrefix}.${k}: nome de propriedade inválido` };
      extraCount += 1;
      if (extraCount > MAX_POEM_EXTRA_KEYS) return { ok: false, error: `${pathPrefix}: excede ${MAX_POEM_EXTRA_KEYS} propriedades adicionais` };
      const v = raw[k];
      if (v === undefined) continue;
      if (isSafeExtraPrimitive(v)) {
        out[k] = v;
      } else if (Array.isArray(v)) {
        if (v.length > MAX_POEM_EXTRA_ARRAY_LEN) return { ok: false, error: `${pathPrefix}.${k}: lista adicional excede ${MAX_POEM_EXTRA_ARRAY_LEN} itens` };
        const cleanArr = [];
        for (let j = 0; j < v.length; j++) {
          if (!isSafeExtraPrimitive(v[j])) return { ok: false, error: `${pathPrefix}.${k}[${j}]: tipo não permitido` };
          cleanArr.push(v[j]);
        }
        out[k] = cleanArr;
      } else {
        return { ok: false, error: `${pathPrefix}.${k}: tipo de propriedade adicional não permitido` };
      }
    }
  }
  return { ok: true, value: out };
}

export function validateCustomPoemsStored(val) {
  if (!Array.isArray(val)) return { ok: false, error: 'poemas_pessoais deve ser array' };
  if (val.length > MAX_POEMS_LIST) return { ok: false, error: `poemas_pessoais excede ${MAX_POEMS_LIST} itens` };
  const out = [];
  for (let i = 0; i < val.length; i++) {
    const s = sanitizePoemRecord(val[i], `poemas_pessoais[${i}]`, { preserveExtras: true });
    if (!s.ok) return s;
    out.push(s.value);
  }
  return { ok: true, value: out };
}

export function validateConflicts(val) {
  if (!isPlainObject(val)) return { ok: false, error: 'conflitos deve ser objeto' };
  const notesMap = createNullMap();
  const poemsMap = createNullMap();
  if (val.anotacoes !== undefined) {
    if (!isPlainObject(val.anotacoes)) return { ok: false, error: 'conflitos.anotacoes deve ser objeto' };
    const nk = Object.keys(val.anotacoes);
    if (nk.length > MAX_LIST_LEN) return { ok: false, error: 'conflitos.anotacoes excede limite' };
    for (let i = 0; i < nk.length; i++) {
      const k = nk[i];
      if (!isValidId(k)) return { ok: false, error: `conflitos.anotacoes["${k}"]: ID inválido` };
      const arr = val.anotacoes[k];
      if (!Array.isArray(arr)) return { ok: false, error: `conflitos.anotacoes["${k}"]: deve ser array` };
      const clean = [];
      for (let j = 0; j < arr.length; j++) {
        if (typeof arr[j] !== 'string' || arr[j].length > MAX_NOTE_LEN) {
          return { ok: false, error: `conflitos.anotacoes["${k}"][${j}] inválido` };
        }
        if (arr[j].trim() && !clean.includes(arr[j])) clean.push(arr[j]);
      }
      if (clean.length > 0) notesMap[k] = clean;
    }
  }
  if (val.poemas_pessoais !== undefined) {
    if (!isPlainObject(val.poemas_pessoais)) return { ok: false, error: 'conflitos.poemas_pessoais deve ser objeto' };
    const pk = Object.keys(val.poemas_pessoais);
    if (pk.length > MAX_POEMS_LIST) return { ok: false, error: 'conflitos.poemas_pessoais excede limite' };
    for (let i = 0; i < pk.length; i++) {
      const k = pk[i];
      if (!isValidId(k)) return { ok: false, error: `conflitos.poemas_pessoais["${k}"]: ID inválido` };
      const arr = val.poemas_pessoais[k];
      if (!Array.isArray(arr)) return { ok: false, error: `conflitos.poemas_pessoais["${k}"]: deve ser array` };
      const clean = [];
      for (let j = 0; j < arr.length; j++) {
        const s = sanitizePoemRecord(arr[j], `conflitos.poemas_pessoais["${k}"][${j}]`, { preserveExtras: true });
        if (!s.ok) return s;
        clean.push(s.value);
      }
      if (clean.length > 0) poemsMap[k] = clean;
    }
  }
  return { ok: true, value: { anotacoes: notesMap, poemas_pessoais: poemsMap } };
}

export function validateQuarantine(val) {
  if (!isPlainObject(val)) return { ok: false, error: 'dados_ilegiveis deve ser objeto' };
  const keys = Object.keys(val);
  if (keys.length > 200) return { ok: false, error: 'dados_ilegiveis excede 200 entradas' };
  const out = createNullMap();
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (DANGEROUS_KEYS.has(k) || !k || k.length > 200) return { ok: false, error: `dados_ilegiveis["${k}"] inválido` };
    const entry = val[k];
    if (!isPlainObject(entry) || typeof entry.chave !== 'string' || typeof entry.bruto !== 'string') {
      return { ok: false, error: `dados_ilegiveis["${k}"] incompleto` };
    }
    out[k] = {
      chave: entry.chave.slice(0, 120),
      bruto: entry.bruto.slice(0, 500000),
      motivo: typeof entry.motivo === 'string' ? entry.motivo.slice(0, 500) : 'ilegível',
      detectado_em: typeof entry.detectado_em === 'string' ? entry.detectado_em.slice(0, 60) : new Date().toISOString()
    };
  }
  return { ok: true, value: out };
}

export function validateRemovedPoems(val) {
  if (!Array.isArray(val)) return { ok: false, error: 'poemas_removidos deve ser array' };
  if (val.length > MAX_REMOVED_POEMS) return { ok: false, error: `poemas_removidos excede ${MAX_REMOVED_POEMS} itens` };
  const out = [];
  for (let i = 0; i < val.length; i++) {
    const item = val[i];
    if (!isPlainObject(item)) return { ok: false, error: `poemas_removidos[${i}]: deve ser objeto` };
    const s = sanitizePoemRecord(item.poema, `poemas_removidos[${i}].poema`, { preserveExtras: true });
    if (!s.ok) return s;
    if (typeof item.removido_em !== 'string' || !item.removido_em.trim() || item.removido_em.length > 60) {
      return { ok: false, error: `poemas_removidos[${i}].removido_em: data inválida` };
    }
    out.push({
      poema: s.value,
      removido_em: item.removido_em
    });
  }
  return { ok: true, value: out };
}

export function validateMigrationContext(val) {
  if (!isPlainObject(val)) return { ok: false, error: 'contexto_migracao deve ser objeto' };
  if (hasDangerousKey(val)) return { ok: false, error: 'contexto_migracao contém propriedade não permitida' };
  const esquema = val.esquema_ids === undefined ? 'slug(autor)-slug(titulo)' : val.esquema_ids;
  if (typeof esquema !== 'string' || !esquema.trim() || esquema.length > 120) {
    return { ok: false, error: 'contexto_migracao.esquema_ids inválido' };
  }
  const poemsOut = createNullMap();
  if (val.poemas !== undefined) {
    if (!isPlainObject(val.poemas)) return { ok: false, error: 'contexto_migracao.poemas deve ser objeto' };
    const pKeys = Object.keys(val.poemas);
    if (pKeys.length > MAX_LIST_LEN) return { ok: false, error: `contexto_migracao.poemas excede ${MAX_LIST_LEN} entradas` };
    for (let i = 0; i < pKeys.length; i++) {
      const id = pKeys[i];
      if (!isValidId(id)) return { ok: false, error: `contexto_migracao.poemas["${id}"]: ID inválido` };
      const entry = val.poemas[id];
      if (!isPlainObject(entry)) return { ok: false, error: `contexto_migracao.poemas["${id}"]: deve ser objeto` };
      const strLimits = [
        ['titulo', 500],
        ['autor', 300],
        ['id_legado', 400],
        ['origem', 60],
        ['versao_texto', 80]
      ];
      const clean = {};
      for (let j = 0; j < strLimits.length; j++) {
        const [field, maxLen] = strLimits[j];
        const fv = entry[field];
        if (fv === undefined) continue;
        if (fv !== null && (typeof fv !== 'string' || fv.length > maxLen)) {
          return { ok: false, error: `contexto_migracao.poemas["${id}"].${field} inválido` };
        }
        clean[field] = fv;
      }
      if (entry.orfao !== undefined) {
        if (entry.orfao !== null && typeof entry.orfao !== 'boolean') {
          return { ok: false, error: `contexto_migracao.poemas["${id}"].orfao inválido` };
        }
        clean.orfao = entry.orfao;
      }
      if (entry.total_versos !== undefined) {
        if (entry.total_versos !== null && (!Number.isInteger(entry.total_versos) || entry.total_versos < 0 || entry.total_versos > 100000)) {
          return { ok: false, error: `contexto_migracao.poemas["${id}"].total_versos inválido` };
        }
        clean.total_versos = entry.total_versos;
      }
      if (!('id_legado' in clean)) clean.id_legado = id;
      poemsOut[id] = clean;
    }
  }
  const grifosOut = [];
  if (val.grifos !== undefined) {
    if (!Array.isArray(val.grifos)) return { ok: false, error: 'contexto_migracao.grifos deve ser array' };
    if (val.grifos.length > 50000) return { ok: false, error: 'contexto_migracao.grifos excede 50000 itens' };
    const seen = new Set();
    for (let i = 0; i < val.grifos.length; i++) {
      const g = val.grifos[i];
      if (!isPlainObject(g)) return { ok: false, error: `contexto_migracao.grifos[${i}]: deve ser objeto` };
      if (!isValidId(g.poema_id)) return { ok: false, error: `contexto_migracao.grifos[${i}].poema_id inválido` };
      if (!Number.isInteger(g.indice) || g.indice < 0 || g.indice > 9999) {
        return { ok: false, error: `contexto_migracao.grifos[${i}].indice inválido` };
      }
      if (g.texto_verso !== undefined && g.texto_verso !== null && (typeof g.texto_verso !== 'string' || g.texto_verso.length > 20000)) {
        return { ok: false, error: `contexto_migracao.grifos[${i}].texto_verso inválido` };
      }
      const edId = (typeof g.edicao_id === 'string' && g.edicao_id.trim()) ? g.edicao_id.trim().slice(0, 200) : null;
      const gk = `${g.poema_id}::${edId || 'padrao'}#${g.indice}`;
      if (!seen.has(gk)) {
        seen.add(gk);
        const entry = {
          poema_id: g.poema_id,
          indice: g.indice,
          texto_verso: g.texto_verso === undefined ? null : g.texto_verso
        };
        if (edId) entry.edicao_id = edId;
        if (typeof g.versao_texto === 'string' && g.versao_texto.length <= 80) entry.versao_texto = g.versao_texto;
        if (Number.isInteger(g.indice_atual) && g.indice_atual >= 0 && g.indice_atual <= 9999) entry.indice_atual = g.indice_atual;
        if (typeof g.contexto_anterior === 'string' && g.contexto_anterior.length <= 20000) entry.contexto_anterior = g.contexto_anterior;
        if (typeof g.contexto_posterior === 'string' && g.contexto_posterior.length <= 20000) entry.contexto_posterior = g.contexto_posterior;
        if (typeof g.estado === 'string' && VALID_HIGHLIGHT_STATES.has(g.estado)) entry.estado = g.estado;
        grifosOut.push(entry);
      }
    }
  }
  return { ok: true, value: { esquema_ids: esquema, poemas: poemsOut, grifos: grifosOut } };
}

export function makeHighlightRecordKey(obraId, edicaoId, indiceOriginal) {
  return `${obraId}::${edicaoId || 'padrao'}::${indiceOriginal}`;
}

export function validateHighlightRecords(val) {
  if (!Array.isArray(val)) return { ok: false, error: 'grifos_detalhados deve ser array' };
  if (val.length > 50000) return { ok: false, error: 'grifos_detalhados excede 50000 itens' };
  const out = [];
  const seen = new Set();
  for (let i = 0; i < val.length; i++) {
    const r = val[i];
    if (!isPlainObject(r)) return { ok: false, error: `grifos_detalhados[${i}]: deve ser objeto` };
    if (!isValidId(r.obra_id)) return { ok: false, error: `grifos_detalhados[${i}].obra_id inválido` };
    let edId = 'padrao';
    if (r.edicao_id !== undefined && r.edicao_id !== null) {
      if (typeof r.edicao_id !== 'string' || !r.edicao_id.trim() || DANGEROUS_KEYS.has(r.edicao_id.trim()) || r.edicao_id.trim().length > 200) {
        return { ok: false, error: `grifos_detalhados[${i}].edicao_id inválido` };
      }
      edId = r.edicao_id.trim();
    }
    if (!Number.isInteger(r.indice_original) || r.indice_original < 0 || r.indice_original > 9999) {
      return { ok: false, error: `grifos_detalhados[${i}].indice_original inválido` };
    }
    if (r.texto_original !== undefined && r.texto_original !== null && (typeof r.texto_original !== 'string' || r.texto_original.length > 20000)) {
      return { ok: false, error: `grifos_detalhados[${i}].texto_original inválido` };
    }
    if (r.versao_texto !== undefined && r.versao_texto !== null && (typeof r.versao_texto !== 'string' || r.versao_texto.length > 80)) {
      return { ok: false, error: `grifos_detalhados[${i}].versao_texto inválido` };
    }
    if (r.contexto_anterior !== undefined && r.contexto_anterior !== null && (typeof r.contexto_anterior !== 'string' || r.contexto_anterior.length > 20000)) {
      return { ok: false, error: `grifos_detalhados[${i}].contexto_anterior inválido` };
    }
    if (r.contexto_posterior !== undefined && r.contexto_posterior !== null && (typeof r.contexto_posterior !== 'string' || r.contexto_posterior.length > 20000)) {
      return { ok: false, error: `grifos_detalhados[${i}].contexto_posterior inválido` };
    }
    if (r.indice_atual !== undefined && r.indice_atual !== null && (!Number.isInteger(r.indice_atual) || r.indice_atual < 0 || r.indice_atual > 9999)) {
      return { ok: false, error: `grifos_detalhados[${i}].indice_atual inválido` };
    }
    if (r.estado !== undefined && (typeof r.estado !== 'string' || !VALID_HIGHLIGHT_STATES.has(r.estado))) {
      return { ok: false, error: `grifos_detalhados[${i}].estado inválido` };
    }
    if (r.motivo !== undefined && r.motivo !== null && (typeof r.motivo !== 'string' || r.motivo.length > 500)) {
      return { ok: false, error: `grifos_detalhados[${i}].motivo inválido` };
    }
    if (r.criado_em !== undefined && r.criado_em !== null && (typeof r.criado_em !== 'string' || r.criado_em.length > 60)) {
      return { ok: false, error: `grifos_detalhados[${i}].criado_em inválido` };
    }
    const estado = r.estado === undefined ? 'ancorado' : r.estado;
    const key = makeHighlightRecordKey(r.obra_id, edId, r.indice_original);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      chave: key,
      obra_id: r.obra_id,
      edicao_id: edId,
      versao_texto: r.versao_texto === undefined ? null : r.versao_texto,
      indice_original: r.indice_original,
      texto_original: r.texto_original === undefined ? null : r.texto_original,
      contexto_anterior: r.contexto_anterior === undefined ? null : r.contexto_anterior,
      contexto_posterior: r.contexto_posterior === undefined ? null : r.contexto_posterior,
      indice_atual: r.indice_atual === undefined ? null : r.indice_atual,
      estado,
      motivo: r.motivo === undefined ? null : r.motivo,
      criado_em: r.criado_em === undefined ? null : r.criado_em
    });
  }
  return { ok: true, value: out };
}

export function validateEditionNotes(val) {
  if (!isPlainObject(val)) return { ok: false, error: 'anotacoes_edicao deve ser objeto' };
  const obraKeys = Object.keys(val);
  if (obraKeys.length > MAX_LIST_LEN) return { ok: false, error: 'anotacoes_edicao excede limite' };
  const out = createNullMap();
  for (let i = 0; i < obraKeys.length; i++) {
    const obraId = obraKeys[i];
    if (!isValidId(obraId)) return { ok: false, error: `anotacoes_edicao["${obraId}"]: ID inválido` };
    const edObj = val[obraId];
    if (!isPlainObject(edObj)) return { ok: false, error: `anotacoes_edicao["${obraId}"]: deve ser objeto` };
    const edOut = createNullMap();
    const edKeys = Object.keys(edObj);
    for (let j = 0; j < edKeys.length; j++) {
      const edId = edKeys[j];
      if (!edId || DANGEROUS_KEYS.has(edId) || edId.length > 200) {
        return { ok: false, error: `anotacoes_edicao["${obraId}"]["${edId}"]: edição inválida` };
      }
      if (typeof edObj[edId] !== 'string' || edObj[edId].length > MAX_NOTE_LEN) {
        return { ok: false, error: `anotacoes_edicao["${obraId}"]["${edId}"]: texto inválido` };
      }
      if (edObj[edId].trim()) edOut[edId] = edObj[edId];
    }
    if (Object.keys(edOut).length > 0) out[obraId] = edOut;
  }
  return { ok: true, value: out };
}

export function validateMigrationState(val) {
  if (!isPlainObject(val)) return { ok: false, error: 'estado_migracao inválido' };
  return {
    ok: true,
    value: {
      versao: Number.isInteger(val.versao) ? val.versao : 1,
      origem_versao: typeof val.origem_versao === 'string' ? val.origem_versao.slice(0, 60) : null,
      concluida_em: typeof val.concluida_em === 'string' ? val.concluida_em.slice(0, 60) : null,
      pendentes: Number.isInteger(val.pendentes) && val.pendentes >= 0 ? val.pendentes : 0
    }
  };
}

export const VALIDATORS = {
  [STORAGE_KEYS.theme]: validateTheme,
  [STORAGE_KEYS.fontSizeIdx]: validateFontSizeIdx,
  [STORAGE_KEYS.lineHeightIdx]: validateLineHeightIdx,
  [STORAGE_KEYS.glossaryOn]: validateGlossaryOn,
  [STORAGE_KEYS.favorites]: validateFavorites,
  [STORAGE_KEYS.notes]: validateNotes,
  [STORAGE_KEYS.highlights]: validateHighlights,
  [STORAGE_KEYS.customPoems]: validateCustomPoemsStored,
  [AUX_KEYS.conflicts]: validateConflicts,
  [AUX_KEYS.quarantine]: validateQuarantine,
  [AUX_KEYS.removedPoems]: validateRemovedPoems,
  [AUX_KEYS.migrationMeta]: validateMigrationContext,
  [AUX_KEYS.highlightRecords]: validateHighlightRecords,
  [AUX_KEYS.editionNotes]: validateEditionNotes,
  [AUX_KEYS.migrationState]: validateMigrationState
};

export function validateJournal(j) {
  if (!isPlainObject(j)) return { ok: false, error: 'Registro não é objeto' };
  if (hasDangerousKey(j)) return { ok: false, error: 'Propriedade perigosa no registro' };
  if (j.versao !== 1) return { ok: false, error: 'Versão de registro desconhecida' };
  if (j.estado !== 'pendente' && j.estado !== 'concluido') return { ok: false, error: 'Estado de registro inválido' };
  if (typeof j.id !== 'string' || !j.id.trim() || j.id.length > 120) return { ok: false, error: 'ID de registro inválido' };
  if (typeof j.aba !== 'string' || !j.aba.trim() || j.aba.length > 120) return { ok: false, error: 'Identificador de aba inválido' };
  if (typeof j.iniciado_em !== 'number' || !Number.isFinite(j.iniciado_em) || j.iniciado_em < 0) return { ok: false, error: 'Timestamp de registro inválido' };
  if (j.app_versao !== undefined && (typeof j.app_versao !== 'string' || j.app_versao.length > 40)) {
    return { ok: false, error: 'Versão do app no registro inválida' };
  }
  if (!isPlainObject(j.snapshot)) return { ok: false, error: 'Snapshot ausente ou inválido' };
  const snapKeys = Object.keys(j.snapshot);
  for (let i = 0; i < snapKeys.length; i++) {
    const k = snapKeys[i];
    if (DANGEROUS_KEYS.has(k) || !AUTHORIZED_JOURNAL_KEYS.has(k)) {
      return { ok: false, error: `Chave não autorizada no snapshot: ${k}` };
    }
    const v = j.snapshot[k];
    if (v !== null && typeof v !== 'string') {
      return { ok: false, error: `Valor inválido no snapshot para ${k}` };
    }
  }
  if (j.alvo !== undefined) {
    if (!isPlainObject(j.alvo)) return { ok: false, error: 'Alvo do registro inválido' };
    const targetKeys = Object.keys(j.alvo);
    for (let i = 0; i < targetKeys.length; i++) {
      const k = targetKeys[i];
      if (DANGEROUS_KEYS.has(k) || !AUTHORIZED_JOURNAL_KEYS.has(k)) {
        return { ok: false, error: `Chave não autorizada no alvo: ${k}` };
      }
      if (typeof j.alvo[k] !== 'string') {
        return { ok: false, error: `Valor inválido no alvo para ${k}` };
      }
    }
  }
  return { ok: true, value: j };
}

export function validateCatalogData(data) {
  if (!Array.isArray(data) || data.length === 0) {
    return { ok: false, reason: 'catálogo vazio ou não é lista' };
  }
  const seenIds = new Set();
  const seenAliases = [];
  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    if (!isPlainObject(item)) {
      return { ok: false, reason: `registro [${i}] inválido` };
    }
    if (!isValidId(item.id)) {
      return { ok: false, reason: `registro [${i}] sem id válido` };
    }
    if (seenIds.has(item.id)) {
      return { ok: false, reason: `id oficial duplicado: ${item.id}` };
    }
    seenIds.add(item.id);
    if (typeof item.autor !== 'string' || !item.autor.trim()) {
      return { ok: false, reason: `registro [${i}] (${item.id}) sem autor obrigatório` };
    }
    if (typeof item.titulo !== 'string' || !item.titulo.trim()) {
      return { ok: false, reason: `registro [${i}] (${item.id}) sem título obrigatório` };
    }
    if (typeof item.texto !== 'string' || !item.texto.trim()) {
      return { ok: false, reason: `registro [${i}] (${item.id}) sem texto obrigatório` };
    }
    if (item.aliases !== undefined) {
      if (!Array.isArray(item.aliases)) {
        return { ok: false, reason: `registro [${i}] (${item.id}) com aliases inválidos` };
      }
      for (let a = 0; a < item.aliases.length; a++) {
        const al = item.aliases[a];
        if (!isValidId(al)) {
          return { ok: false, reason: `registro [${i}] (${item.id}) com alias inválido` };
        }
        seenAliases.push(al);
      }
    }
    if (item.edicoes !== undefined) {
      if (!Array.isArray(item.edicoes) || item.edicoes.length === 0) {
        return { ok: false, reason: `registro [${i}] (${item.id}) com lista edicoes inválida` };
      }
      const edIds = new Set();
      for (let e = 0; e < item.edicoes.length; e++) {
        const ed = item.edicoes[e];
        if (!isPlainObject(ed)) {
          return { ok: false, reason: `registro [${i}] (${item.id}) edição [${e}] inválida` };
        }
        if (typeof ed.edicao_id !== 'string' || !ed.edicao_id.trim() || DANGEROUS_KEYS.has(ed.edicao_id)) {
          return { ok: false, reason: `registro [${i}] (${item.id}) edição [${e}] sem edicao_id válido` };
        }
        if (edIds.has(ed.edicao_id)) {
          return { ok: false, reason: `registro [${i}] (${item.id}) com edicao_id duplicado: ${ed.edicao_id}` };
        }
        edIds.add(ed.edicao_id);
        if (typeof ed.texto !== 'string' || !ed.texto.trim()) {
          return { ok: false, reason: `registro [${i}] (${item.id}) edição [${e}] sem texto obrigatório` };
        }
      }
      if (typeof item.edicao_padrao !== 'string' || !edIds.has(item.edicao_padrao)) {
        return { ok: false, reason: `registro [${i}] (${item.id}) com edicao_padrao inexistente` };
      }
    }
  }
  for (let i = 0; i < seenAliases.length; i++) {
    if (seenIds.has(seenAliases[i])) {
      return { ok: false, reason: `alias colide com id oficial: ${seenAliases[i]}` };
    }
  }
  return { ok: true };
}
