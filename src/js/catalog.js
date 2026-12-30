import { AUX_KEYS, STORAGE_KEYS } from './config.js';
import { createNullMap, escapeHtml, fnv1a32, getPoemIdFromRaw, getPoemLines, isPlainObject, isValidId, normalizeStr, slugify } from './utils.js';
import { validateCatalogData } from './validators.js';
import { state } from './state.js';

const catalogHooks = {
  onCatalogLoaded: () => {},
  onCatalogError: () => {},
  onToast: () => {}
};

export function setCatalogHooks(hooks) {
  Object.assign(catalogHooks, hooks);
}

export function resolveWorkId(id) {
  if (!id || typeof id !== 'string') return id;
  return Object.prototype.hasOwnProperty.call(state.workAliases, id) ? state.workAliases[id] : id;
}

export function normalizeEditionsForRecord(raw, cleanLivro, cleanTexto) {
  const defaultEdId = (typeof raw.edicao_padrao === 'string' && raw.edicao_padrao.trim())
    ? raw.edicao_padrao.trim()
    : ((typeof raw.edicao_id === 'string' && raw.edicao_id.trim())
      ? raw.edicao_id.trim()
      : `${slugify(cleanLivro || 'padrao')}-${slugify(String(raw.ano || 'sd'))}-padrao`);
  const rawEditions = Array.isArray(raw.edicoes) ? raw.edicoes : [];
  const normalized = [];
  const seenEd = new Set();
  rawEditions.forEach((ed) => {
    if (!isPlainObject(ed) || typeof ed.texto !== 'string' || !ed.texto.trim()) return;
    const edId = (typeof ed.edicao_id === 'string' && ed.edicao_id.trim())
      ? ed.edicao_id.trim()
      : defaultEdId;
    if (seenEd.has(edId)) return;
    seenEd.add(edId);
    const edTxt = String(ed.texto).replace(/\r\n/g, '\n').trim();
    normalized.push({
      edicao_id: edId,
      tipo_edicao: typeof ed.tipo_edicao === 'string' && ed.tipo_edicao.trim() ? ed.tipo_edicao.trim() : 'unica',
      livro: typeof ed.livro === 'string' && ed.livro.trim() ? ed.livro.trim() : cleanLivro,
      ano: ed.ano !== undefined && ed.ano !== null ? ed.ano : (raw.ano || ''),
      fonte_url: typeof ed.fonte_url === 'string' && ed.fonte_url.trim() ? ed.fonte_url.trim() : (raw.fonte_url || null),
      criterio_editorial: typeof ed.criterio_editorial === 'string' ? ed.criterio_editorial.trim() : '',
      versao_texto: (typeof ed.versao_texto === 'string' && ed.versao_texto.trim()) ? ed.versao_texto.trim() : fnv1a32(edTxt),
      texto: edTxt
    });
  });
  if (normalized.length === 0) {
    normalized.push({
      edicao_id: defaultEdId,
      tipo_edicao: typeof raw.tipo_edicao === 'string' && raw.tipo_edicao.trim() ? raw.tipo_edicao.trim() : 'unica',
      livro: cleanLivro,
      ano: raw.ano || '',
      fonte_url: typeof raw.fonte_url === 'string' && raw.fonte_url.trim() ? raw.fonte_url.trim() : null,
      criterio_editorial: typeof raw.criterio_editorial === 'string' ? raw.criterio_editorial.trim() : '',
      versao_texto: (typeof raw.versao_texto === 'string' && raw.versao_texto.trim()) ? raw.versao_texto.trim() : fnv1a32(cleanTexto),
      texto: cleanTexto
    });
  }
  const effectiveDefaultId = normalized.some((e) => e.edicao_id === defaultEdId)
    ? defaultEdId
    : normalized[0].edicao_id;
  return { edicao_padrao: effectiveDefaultId, edicoes: normalized };
}

export function getDefaultEdition(poem) {
  if (!poem) return null;
  if (Array.isArray(poem.edicoes) && poem.edicoes.length > 0) {
    return poem.edicoes.find((e) => e.edicao_id === poem.edicao_padrao) || poem.edicoes[0];
  }
  const cleanTxt = String(poem.texto || '').replace(/\r\n/g, '\n').trim();
  return {
    edicao_id: poem.edicao_padrao || 'padrao',
    tipo_edicao: 'unica',
    livro: poem.livro || '',
    ano: poem.ano || '',
    fonte_url: poem.fonte_url || null,
    criterio_editorial: '',
    versao_texto: poem.versao_texto || fnv1a32(cleanTxt),
    texto: cleanTxt
  };
}

export function getPoemEdition(poem, edicaoId) {
  if (!poem) return null;
  if (edicaoId && Array.isArray(poem.edicoes)) {
    const hit = poem.edicoes.find((e) => e.edicao_id === edicaoId);
    if (hit) return hit;
  }
  return getDefaultEdition(poem);
}

export function makePersonalPoemId(raw, existingIds) {
  if (raw && isValidId(raw.id) && raw.id.startsWith('pessoal-')) {
    return raw.id;
  }
  const base = `pessoal-${slugify(raw.autor)}-${slugify(raw.titulo)}`.slice(0, 380);
  if (!existingIds.has(base)) return base;
  let n = 2;
  while (existingIds.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

export function mergeExternalPoems(items, sourceTag) {
  let added = 0;
  if (!Array.isArray(items)) return 0;

  items.forEach((raw) => {
    if (!raw || !raw.titulo || !raw.texto || !raw.autor) return;
    const authorId = slugify(raw.autor);
    if (!state.authors.some((a) => a.id === authorId)) {
      state.authors.push({
        id: authorId,
        nome: String(raw.autor).trim(),
        datas: String(raw.datas || '').trim(),
        pais: String(raw.pais || 'Língua Portuguesa').trim(),
        movimento_literario: String(raw.movimento_literario || 'Clássico').trim(),
        biografia: String(raw.biografia || 'Poeta clássico de língua portuguesa.').trim()
      });
    }
    const derivedId = getPoemIdFromRaw(raw);
    let poemId = derivedId;
    let collidesWithOfficialId = null;

    if (sourceTag === 'pessoal') {
      const officialMatch = state.poems.find((p) =>
        state.poemOrigins[p.id] !== 'pessoal' &&
        state.poemOrigins[p.id] !== 'pessoal-colisao' &&
        (p.id === derivedId || (Array.isArray(p.aliases) && p.aliases.includes(derivedId)))
      );
      if (officialMatch) {
        // Colisão legada: mantém ambos os textos acessíveis e sinaliza vínculos ambíguos
        collidesWithOfficialId = officialMatch.id;
        poemId = `pessoal-colisao-${officialMatch.id}`.slice(0, 400);
        let suffix = 2;
        while (state.poems.some((p) => p.id === poemId)) {
          poemId = `pessoal-colisao-${officialMatch.id}-${suffix}`.slice(0, 400);
          suffix += 1;
        }
        state.legacyCollisions[officialMatch.id] = {
          officialId: officialMatch.id,
          personalId: poemId,
          tituloPessoal: String(raw.titulo).trim(),
          autorPessoal: String(raw.autor).trim(),
          hasFav: state.favorites.has(officialMatch.id),
          hasNote: Boolean((state.notes[officialMatch.id] || '').trim()),
          hlCount: Array.isArray(state.highlights[officialMatch.id]) ? state.highlights[officialMatch.id].length : 0
        };
      }
    }

    if (!state.poems.some((p) => p.id === poemId)) {
      const rawLivro = String(raw.livro || '').trim();
      const cleanLivro = (!rawLivro || rawLivro.toLowerCase().startsWith('por '))
        ? 'Obra em domínio público'
        : rawLivro;
      const cleanTexto = String(raw.texto).replace(/\r\n/g, '\n').trim();
      const edInfo = normalizeEditionsForRecord(raw, cleanLivro, cleanTexto);
      const activeEd = edInfo.edicoes.find((e) => e.edicao_id === edInfo.edicao_padrao) || edInfo.edicoes[0];
      const aliases = Array.isArray(raw.aliases)
        ? raw.aliases.filter((a) => isValidId(a) && a !== poemId)
        : [];
      if (sourceTag !== 'pessoal') {
        aliases.forEach((a) => { state.workAliases[a] = poemId; });
      }
      state.poems.push({
        id: poemId,
        aliases,
        autorId: authorId,
        titulo: String(raw.titulo).trim(),
        livro: activeEd.livro || cleanLivro,
        ano: activeEd.ano !== undefined ? activeEd.ano : (raw.ano || ''),
        fonte_url: activeEd.fonte_url || raw.fonte_url || null,
        edicao_padrao: edInfo.edicao_padrao,
        versao_texto: activeEd.versao_texto,
        tipo_edicao: activeEd.tipo_edicao,
        criterio_editorial: activeEd.criterio_editorial,
        edicoes: edInfo.edicoes,
        collidesWithOfficialId,
        texto: activeEd.texto
      });
      state.poemOrigins[poemId] = collidesWithOfficialId ? 'pessoal-colisao' : (sourceTag || 'desconhecida');
      added += 1;
    }
  });
  return added;
}

export function rebuildPoems() {
  state.authors = [];
  state.poems = [];
  state.poemOrigins = createNullMap();
  state.workAliases = createNullMap();
  state.legacyCollisions = createNullMap();
  // Oficiais primeiro para impedir que poemas pessoais sombreiem o catálogo oficial (N03)
  if (Array.isArray(state.catalogData) && state.catalogData.length > 0) {
    mergeExternalPoems(state.catalogData, 'catalogo');
  }
  if (Array.isArray(state.customPoems) && state.customPoems.length > 0) {
    mergeExternalPoems(state.customPoems, 'pessoal');
  }
  if (state.poems.length > 0 && !state.poems.some((p) => p.id === state.selectedPoemId)) {
    state.selectedPoemId = state.poems[0].id;
  }
}

export function getAuthorById(id) {
  return state.authors.find((a) => a.id === id) || {
    id: 'desconhecido',
    nome: 'Autor desconhecido',
    datas: '',
    pais: '',
    movimento_literario: '',
    biografia: ''
  };
}

export function getPoemById(id) {
  return state.poems.find((p) => p.id === id) || state.poems[0];
}

export function getPoemOfTheDay() {
  if (state.poems.length === 0) return null;
  const d = new Date();
  const seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  return state.poems[seed % state.poems.length];
}

export function matchesTrail(poem, author, trail) {
  if (trail === 'todos') return true;
  const lines = getPoemLines(poem);
  const normText = normalizeStr(`${poem.titulo} ${poem.texto}`);
  if (trail === 'sonetos') return lines.length === 14;
  if (trail === 'curtos') return lines.length <= 16;
  if (trail === 'brasil') return normalizeStr(author.pais) === 'brasil';
  if (trail === 'portugal') return normalizeStr(author.pais) === 'portugal';
  if (trail === 'amor') return /\b(amor|amar|beijo|paixao|amante|coracao|amada|amado)\b/.test(normText);
  if (trail === 'saudade') return /\b(saudade|exilio|terra|patria|mar|nau|longe|voltar|adeus)\b/.test(normText);
  if (trail === 'noite') return /\b(noite|sombra|morte|dor|treva|triste|lagrima|pranto|silencio|luar)\b/.test(normText);
  if (trail === 'natureza') return /\b(flor|estrela|sol|ceu|vento|mar|bosque|floresta|ave|rosa|jardim|agua)\b/.test(normText);
  return true;
}

export function findMatchingVerse(texto, rawQuery) {
  const normQ = normalizeStr(rawQuery).trim();
  if (!normQ) return null;
  const lines = texto.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const idx = normalizeStr(line).indexOf(normQ);
    if (idx !== -1) {
      return `${escapeHtml(line.slice(0, idx))}<mark>${escapeHtml(line.slice(idx, idx + normQ.length))}</mark>${escapeHtml(line.slice(idx + normQ.length))}`;
    }
  }
  return null;
}

export function getFilteredPoems() {
  const q = normalizeStr(state.searchQuery).trim();
  return state.poems.filter((poem) => {
    const author = getAuthorById(poem.autorId);
    if (state.activeTab === 'favoritos') {
      const hasNote = Boolean((state.notes[poem.id] || '').trim());
      const hasHL = Array.isArray(state.highlights[poem.id]) && state.highlights[poem.id].length > 0;
      if (!state.favorites.has(poem.id) && !hasNote && !hasHL) return false;
    } else if (state.activeTab === 'poemas') {
      if (!matchesTrail(poem, author, state.activeTrail)) return false;
    }
    if (state.selectedAuthorId && poem.autorId !== state.selectedAuthorId) return false;
    if (!q) return true;
    const hay = normalizeStr(`${poem.titulo} ${author.nome} ${poem.livro} ${poem.ano} ${author.movimento_literario} ${author.pais} ${poem.texto}`);
    return hay.includes(q);
  });
}

export function getOfficialCollision(poemId) {
  if (Array.isArray(state.catalogData) && state.catalogData.some((p) =>
    p && p.autor && p.titulo && (getPoemIdFromRaw(p) === poemId || (Array.isArray(p.aliases) && p.aliases.includes(poemId)))
  )) {
    return 'catalogo';
  }
  return null;
}

export function getPoemAssociations(poemId) {
  return {
    isFav: state.favorites.has(poemId),
    hlCount: Array.isArray(state.highlights[poemId]) ? state.highlights[poemId].length : 0,
    hasNote: Boolean((state.notes[poemId] || '').trim())
  };
}

export async function loadCatalogJson() {
  try {
    const resp = await fetch('./poemas.json');
    if (!resp.ok) {
      state.catalogStatus = 'error';
      state.catalogLoadError = `HTTP ${resp.status}`;
      catalogHooks.onCatalogError();
      return;
    }
    const data = await resp.json();
    const check = validateCatalogData(data);
    if (!check.ok) {
      state.catalogIncompatible = true;
      state.catalogStatus = 'incompatible';
      state.catalogLoadError = check.reason || 'esquema inválido';
      catalogHooks.onCatalogError();
      catalogHooks.onToast('Catálogo incompatível com esta versão do aplicativo. Dados pessoais preservados.', 'error');
      return;
    }
    state.catalogIncompatible = false;
    state.catalogStatus = 'ready';
    state.catalogLoadError = null;
    state.catalogData = data;
    rebuildPoems();
    if (!state.userSelectedPoem && state.poems.length > 0) {
      state.selectedPoemId = state.poems[0].id;
    }
    catalogHooks.onCatalogLoaded();
  } catch (err) {
    state.catalogStatus = 'error';
    state.catalogLoadError = err && err.message ? err.message : 'erro de rede';
    catalogHooks.onCatalogError();
  }
}
