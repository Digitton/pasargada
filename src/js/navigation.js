import { escapeHtml, getPoemLines, normalizeStr } from './utils.js';
import { state, uiState } from './state.js';
import { findMatchingVerse, getAuthorById, getFilteredPoems, getPoemById, getPoemOfTheDay, loadCatalogJson } from './catalog.js';
import { getAllHighlightedQuotes } from './highlights.js';
import { els } from './dom.js';
import { isMobileViewport, safeScrollToTop, showToast } from './a11y.js';

const navHooks = {
  onRenderReader: () => {},
  onStopSpeech: () => {},
  onCloseGlossary: () => {},
  onCloseHighlightPanel: () => {}
};

export function setNavigationHooks(hooks) {
  Object.assign(navHooks, hooks);
}

export function updateCounts() {
  els.countPoemas.textContent = String(state.poems.length);
  els.countAutores.textContent = String(state.authors.length);
  const savedSet = new Set(state.favorites);
  Object.keys(state.notes).forEach((id) => { if ((state.notes[id] || '').trim()) savedSet.add(id); });
  Object.keys(state.highlights).forEach((id) => { if (Array.isArray(state.highlights[id]) && state.highlights[id].length > 0) savedSet.add(id); });
  els.countFavoritos.textContent = String(savedSet.size);
}

export function captureListFocusDescriptor() {
  const ae = document.activeElement;
  if (!ae || !els.listContainer.contains(ae)) return null;
  if (ae.dataset.poemId) {
    const all = Array.from(els.listContainer.querySelectorAll('[data-poem-id]'));
    return { kind: 'poem', id: ae.dataset.poemId, index: all.indexOf(ae) };
  }
  if (ae.dataset.authorSelect) {
    const all = Array.from(els.listContainer.querySelectorAll('[data-author-select]'));
    return { kind: 'author', id: ae.dataset.authorSelect, index: all.indexOf(ae) };
  }
  if (ae.dataset.savedSub) {
    return { kind: 'saved-sub', id: ae.dataset.savedSub };
  }
  if (ae.id === 'btn-retry-catalog') {
    return { kind: 'retry' };
  }
  return { kind: 'container' };
}

export function restoreListFocusDescriptor(desc) {
  if (!desc) return;
  if (desc.kind === 'poem') {
    const exact = els.listContainer.querySelector(`[data-poem-id="${CSS.escape(desc.id)}"]`);
    if (exact) { exact.focus(); return; }
    const all = Array.from(els.listContainer.querySelectorAll('[data-poem-id]'));
    if (all.length > 0) {
      all[Math.min(Math.max(0, desc.index), all.length - 1)].focus();
      return;
    }
    const subpanel = document.getElementById('saved-subpanel');
    if (subpanel) { subpanel.focus(); return; }
  } else if (desc.kind === 'author') {
    const exact = els.listContainer.querySelector(`[data-author-select="${CSS.escape(desc.id)}"]`);
    if (exact) { exact.focus(); return; }
    const all = Array.from(els.listContainer.querySelectorAll('[data-author-select]'));
    if (all.length > 0) {
      all[Math.min(Math.max(0, desc.index), all.length - 1)].focus();
      return;
    }
  } else if (desc.kind === 'saved-sub') {
    const exact = els.listContainer.querySelector(`[data-saved-sub="${CSS.escape(desc.id)}"]`);
    if (exact) { exact.focus(); return; }
  } else if (desc.kind === 'retry') {
    const btn = document.getElementById('btn-retry-catalog');
    if (btn) { btn.focus(); return; }
  }
  els.listContainer.focus();
}

export function renderList() {
  const focusDesc = captureListFocusDescriptor();
  updateCounts();
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    const active = btn.dataset.tab === state.activeTab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
    btn.setAttribute('tabindex', active ? '0' : '-1');
  });
  els.listContainer.setAttribute('aria-labelledby', `tab-${state.activeTab}`);

  els.trailsBar.style.display = state.activeTab === 'poemas' ? 'flex' : 'none';
  document.querySelectorAll('.trail-chip').forEach((chip) => {
    const active = chip.dataset.trail === state.activeTrail;
    chip.classList.toggle('active', active);
    chip.setAttribute('aria-pressed', active ? 'true' : 'false');
  });

  if (state.selectedAuthorId && state.activeTab !== 'autores') {
    els.filterBannerText.textContent = `Poemas de ${getAuthorById(state.selectedAuthorId).nome}`;
    els.filterBanner.classList.add('visible');
  } else {
    els.filterBanner.classList.remove('visible');
  }

  const q = normalizeStr(state.searchQuery).trim();
  els.searchClear.classList.toggle('visible', q.length > 0);

  if (state.activeTab === 'autores') {
    renderAuthorsList(q);
    restoreListFocusDescriptor(focusDesc);
    return;
  }

  if (state.activeTab === 'favoritos') {
    renderSavedTab(q);
    restoreListFocusDescriptor(focusDesc);
    return;
  }

  let html = '';
  // Poem of the Day card when browsing all poems without search/author filter
  if (!q && !state.selectedAuthorId && state.activeTrail === 'todos') {
    const potd = getPoemOfTheDay();
    if (potd) {
      const pAuthor = getAuthorById(potd.autorId);
      const firstLine = getPoemLines(potd)[0] || '';
      html += `
        <button type="button" class="potd-card" data-poem-id="${escapeHtml(potd.id)}">
          <div class="potd-kicker">✦ Poema do Dia</div>
          <div class="potd-title">${escapeHtml(potd.titulo)}</div>
          <div class="potd-excerpt">“${escapeHtml(firstLine)}”</div>
          <div class="potd-meta">${escapeHtml(pAuthor.nome)} • ${escapeHtml(pAuthor.pais)}</div>
        </button>
      `;
    }
  }

  const filtered = getFilteredPoems();
  if (filtered.length === 0) {
    if (state.catalogStatus === 'error' || state.catalogStatus === 'incompatible') {
      const errTitle = state.catalogStatus === 'incompatible'
        ? 'Catálogo incompatível com esta versão'
        : 'Não foi possível carregar o catálogo';
      const errDetail = state.catalogLoadError ? ` (${escapeHtml(state.catalogLoadError)})` : '';
      els.listContainer.innerHTML = html + `<div id="catalog-error-banner" class="empty-state" role="alert"><strong>${errTitle}</strong>Seus dados pessoais foram preservados${errDetail}.<div style="margin-top:12px;"><button type="button" id="btn-retry-catalog" class="pill-btn" style="display:inline-flex;align-items:center;gap:6px;">Tentar recarregar catálogo</button></div></div>`;
      restoreListFocusDescriptor(focusDesc);
      return;
    }
    els.listContainer.innerHTML = html + '<div class="empty-state"><strong>Nenhum poema encontrado</strong>Tente outro filtro, trilha temática ou termo de busca.</div>';
    restoreListFocusDescriptor(focusDesc);
    return;
  }

  const label = filtered.length === 1 ? '1 poema' : `${filtered.length} poemas`;
  html += `<div class="list-meta"><span>${label}</span><span>Domínio público</span></div>`;
  html += renderPoemItemsHtml(filtered, q);
  els.listContainer.innerHTML = html;
  restoreListFocusDescriptor(focusDesc);
}

export function renderPoemItemsHtml(list, normQuery) {
  return list.map((poem) => {
    const author = getAuthorById(poem.autorId);
    const isActive = poem.id === state.selectedPoemId;
    const isFav = state.favorites.has(poem.id);
    const hasNote = Boolean((state.notes[poem.id] || '').trim());
    const hasHL = Array.isArray(state.highlights[poem.id]) && state.highlights[poem.id].length > 0;
    const snippet = normQuery ? findMatchingVerse(poem.texto, state.searchQuery) : null;

    const collisionNote = poem.collidesWithOfficialId ? ' • Pessoal (colisão de ID)' : '';
    return `
      <button type="button" class="poem-item ${isActive ? 'active' : ''}" data-poem-id="${escapeHtml(poem.id)}">
        <div class="poem-item-top">
          <div class="poem-item-title">${escapeHtml(poem.titulo)}</div>
          <div class="poem-item-indicators">
            ${isFav ? '<span class="indicator-dot" title="Favorito"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg></span>' : ''}
            ${hasHL ? '<span class="indicator-dot" title="Com versos grifados">✎</span>' : ''}
            ${hasNote ? '<span class="indicator-dot" title="Com anotação">¶</span>' : ''}
          </div>
        </div>
        <div class="poem-item-author">${escapeHtml(author.nome)}${escapeHtml(collisionNote)}</div>
        <div class="poem-item-sub">${escapeHtml(poem.livro)}${poem.ano ? ` (${escapeHtml(poem.ano)})` : ''} • ${escapeHtml(author.pais)}</div>
        ${snippet ? `<div class="poem-match-snippet">“${snippet}”</div>` : ''}
      </button>
    `;
  }).join('');
}

export function renderSavedTab(normQuery) {
  const quotes = getAllHighlightedQuotes().filter((qObj) => {
    if (!normQuery) return true;
    return normalizeStr(`${qObj.text} ${qObj.titulo} ${qObj.autor}`).includes(normQuery);
  });
  const savedPoems = getFilteredPoems();

  let html = `
    <div class="saved-subtabs" role="tablist" aria-label="Tipo de item salvo">
      <button type="button" id="subtab-saved-poemas" class="trail-chip ${state.savedSubtab === 'poemas' ? 'active' : ''}" data-saved-sub="poemas" role="tab" aria-selected="${state.savedSubtab === 'poemas' ? 'true' : 'false'}" aria-controls="saved-subpanel" tabindex="${state.savedSubtab === 'poemas' ? '0' : '-1'}">Poemas (${savedPoems.length})</button>
      <button type="button" id="subtab-saved-grifos" class="trail-chip ${state.savedSubtab === 'grifos' ? 'active' : ''}" data-saved-sub="grifos" role="tab" aria-selected="${state.savedSubtab === 'grifos' ? 'true' : 'false'}" aria-controls="saved-subpanel" tabindex="${state.savedSubtab === 'grifos' ? '0' : '-1'}">Versos Grifados (${quotes.length})</button>
    </div>
    <div id="saved-subpanel" role="tabpanel" aria-labelledby="subtab-saved-${state.savedSubtab}" tabindex="-1">
  `;

  if (state.savedSubtab === 'grifos') {
    if (quotes.length === 0) {
      html += '<div class="empty-state"><strong>Nenhum verso grifado ainda</strong>Toque em qualquer verso ou use “Grifar versos” durante a leitura para guardá-lo no seu caderno de citações.</div>';
    } else {
      const stateLabels = {
        reancorado: 'Reancorado',
        pendente_revisao: 'Pendente de revisão',
        orfao_de_verso: 'Verso removido',
        outra_edicao: 'Outra edição'
      };
      html += quotes.map((qObj) => {
        const badge = qObj.estado && stateLabels[qObj.estado]
          ? ` • <span class="tab-badge" title="${escapeHtml(qObj.motivo || stateLabels[qObj.estado])}">${escapeHtml(stateLabels[qObj.estado])}</span>`
          : '';
        return `
        <button type="button" class="quote-item" data-poem-id="${escapeHtml(qObj.poemId)}" data-quote-state="${escapeHtml(qObj.estado || 'ancorado')}">
          <div class="quote-verse">“${escapeHtml(qObj.text)}”</div>
          <div class="quote-source">${escapeHtml(qObj.titulo)} — ${escapeHtml(qObj.autor)}${badge}</div>
        </button>
      `;
      }).join('');
    }
  } else {
    if (savedPoems.length === 0) {
      html += '<div class="empty-state"><strong>Nenhum poema salvo ainda</strong>Favorite poemas, grife versos ou escreva anotações pessoais para encontrá-los aqui.</div>';
    } else {
      html += renderPoemItemsHtml(savedPoems, normQuery);
    }
  }
  html += '</div>';
  els.listContainer.innerHTML = html;
}

export function renderAuthorsList(normQuery) {
  const sorted = state.authors
    .slice()
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    .filter((author) => {
      if (!normQuery) return true;
      return normalizeStr(`${author.nome} ${author.pais} ${author.movimento_literario} ${author.biografia}`).includes(normQuery);
    });

  if (sorted.length === 0) {
    els.listContainer.innerHTML = '<div class="empty-state"><strong>Nenhum poeta encontrado</strong>Tente buscar por outro nome, país ou escola literária.</div>';
    return;
  }

  const groups = {};
  sorted.forEach((a) => {
    const letter = normalizeStr(a.nome).charAt(0).toUpperCase();
    if (!groups[letter]) groups[letter] = [];
    groups[letter].push(a);
  });

  let html = `<div class="list-meta"><span>${sorted.length} poetas (A–Z)</span><span>Brasil &amp; Portugal</span></div>`;
  Object.keys(groups).sort().forEach((letter) => {
    html += `<div class="author-letter-header">${escapeHtml(letter)}</div>`;
    groups[letter].forEach((author) => {
      const count = state.poems.filter((p) => p.autorId === author.id).length;
      html += `
        <button type="button" class="author-item" data-author-select="${escapeHtml(author.id)}">
          <div class="author-item-name">${escapeHtml(author.nome)}</div>
          <div class="author-item-meta">${escapeHtml(author.datas)} • ${escapeHtml(author.pais)} • ${escapeHtml(author.movimento_literario)} • ${count === 1 ? '1 poema' : `${count} poemas`}</div>
          <div class="author-item-bio">${escapeHtml(author.biografia)}</div>
        </button>
      `;
    });
  });
  els.listContainer.innerHTML = html;
}


export function selectPoem(poemId, openMobileReader) {
  navHooks.onStopSpeech();
  navHooks.onCloseGlossary(false);
  const switchedPoem = state.selectedPoemId !== poemId;
  if (openMobileReader && isMobileViewport() && !document.body.classList.contains('mobile-reading')) {
    uiState.lastListPoemId = poemId;
    uiState.lastListScrollTop = els.listContainer ? els.listContainer.scrollTop : 0;
  }
  state.selectedPoemId = poemId;
  state.userSelectedPoem = true;
  if (switchedPoem) {
    uiState.selectedVersePanelIdx = 0;
  }
  if (openMobileReader) document.body.classList.add('mobile-reading');
  renderList();
  navHooks.onRenderReader();
  safeScrollToTop();
  if (openMobileReader && isMobileViewport()) {
    const heading = document.getElementById('poem-heading');
    if (heading) heading.focus();
  }
}

export function pickRandomPoem() {
  if (state.poems.length <= 1) return;
  const candidates = state.poems.filter((p) => p.id !== state.selectedPoemId);
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  selectPoem(chosen.id, true);
  showToast(`Poema sorteado: ${chosen.titulo}`);
}

export function initNavigationEvents() {
  els.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderList();
  });

  els.searchClear.addEventListener('click', () => {
    state.searchQuery = '';
    els.searchInput.value = '';
    els.searchInput.focus();
    renderList();
  });

  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      if (state.activeTab === 'autores') state.selectedAuthorId = null;
      renderList();
    });
  });

  els.trailsBar.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-trail]');
    if (!chip) return;
    state.activeTrail = chip.dataset.trail;
    renderList();
  });

  els.filterClear.addEventListener('click', () => {
    state.selectedAuthorId = null;
    renderList();
  });

  els.listContainer.addEventListener('click', (e) => {
    const retryBtn = e.target.closest('#btn-retry-catalog');
    if (retryBtn) {
      retryBtn.disabled = true;
      retryBtn.textContent = 'Recarregando...';
      loadCatalogJson();
      return;
    }
    const subBtn = e.target.closest('[data-saved-sub]');
    if (subBtn) {
      state.savedSubtab = subBtn.dataset.savedSub;
      renderList();
      return;
    }
    const poemBtn = e.target.closest('[data-poem-id]');
    if (poemBtn) {
      selectPoem(poemBtn.dataset.poemId, true);
      return;
    }
    const authorBtn = e.target.closest('[data-author-select]');
    if (authorBtn) {
      state.selectedAuthorId = authorBtn.dataset.authorSelect;
      state.activeTab = 'poemas';
      state.activeTrail = 'todos';
      const authorPoems = state.poems.filter((p) => p.autorId === state.selectedAuthorId);
      if (authorPoems.length > 0) {
        state.selectedPoemId = authorPoems[0].id;
        navHooks.onRenderReader();
      }
      renderList();
    }
  });

}
