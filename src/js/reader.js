import { AUX_KEYS, FONT_SIZES, LINE_HEIGHTS, STORAGE_KEYS } from './config.js';
import { createNullMap, escapeHtml, getPoemLines } from './utils.js';
import { GLOSSARY_NORM, formatVerseWithGlossary } from './glossary.js';
import { makeHighlightRecordKey } from './validators.js';
import { state, uiState } from './state.js';
import { describeStorageError, isLockedByOtherTab, persistPreference, writeKey } from './storage.js';
import { getAuthorById, getDefaultEdition, getFilteredPoems, getPoemById } from './catalog.js';
import { getActiveHighlightIndicesForPoem, syncHighlightsMapFromRecords } from './highlights.js';
import { els } from './dom.js';
import { announceSR, focusWithoutScroll, getReaderStickyOffset, isMobileViewport, prefersReducedMotion, safeScrollToTop, showToast, updateStorageAlert } from './a11y.js';
import { stopSpeech, toggleSpeech } from './speech.js';
import { openShareModal } from './share.js';

const readerHooks = {
  onSelectPoem: () => {},
  onFilterByAuthor: () => {},
  onRenderList: () => {},
  onUpdateCounts: () => {},
  onRestoreListFocus: () => {},
  onPickRandom: () => {},
  onOpenDataModal: () => {}
};

export function setReaderHooks(hooks) {
  Object.assign(readerHooks, hooks);
}

export function closeGlossaryPopover(restoreFocus = false) {
  if (!els.glossPopover) return;
  const wasOpen = els.glossPopover.classList.contains('open');
  els.glossPopover.classList.remove('open');
  const prevUid = uiState.activeGlossaryTriggerUid;
  uiState.activeGlossaryTriggerUid = null;
  document.querySelectorAll('.gloss-word[aria-expanded="true"]').forEach((btn) => {
    btn.setAttribute('aria-expanded', 'false');
  });
  if (wasOpen && restoreFocus && prevUid) {
    const trigger = els.poemSheet.querySelector(`.gloss-word[data-gloss-uid="${CSS.escape(prevUid)}"]`);
    if (trigger && typeof trigger.focus === 'function') trigger.focus();
  }
}

export function ensureHighlightPanelVisible() {
  if (!els.verseHighlightPanel || els.verseHighlightPanel.classList.contains('is-hidden')) return;
  const panelRect = els.verseHighlightPanel.getBoundingClientRect();
  const stickyBottom = getReaderStickyOffset();
  if (panelRect.top < stickyBottom || panelRect.bottom > window.innerHeight) {
    const targetY = Math.max(0, window.scrollY + panelRect.top - stickyBottom);
    window.scrollTo({ top: targetY, behavior: 'auto' });
    const afterRect = els.verseHighlightPanel.getBoundingClientRect();
    const afterSticky = getReaderStickyOffset();
    if (afterRect.top < afterSticky) {
      window.scrollTo({ top: Math.max(0, window.scrollY + afterRect.top - afterSticky), behavior: 'auto' });
    }
  }
}

export function syncHighlightPanel(opts = {}) {
  if (!els.verseHighlightPanel || els.verseHighlightPanel.classList.contains('is-hidden')) return;
  const poem = getPoemById(state.selectedPoemId);
  if (!poem) return;
  const lines = getPoemLines(poem);
  const activeSet = getActiveHighlightIndicesForPoem(poem);
  if (uiState.selectedVersePanelIdx < 0 || uiState.selectedVersePanelIdx >= lines.length) {
    uiState.selectedVersePanelIdx = 0;
  }
  const prevFocused = document.activeElement === els.verseSelect;
  const rebuildOptions = opts.rebuildOptions !== false || els.verseSelect.options.length !== lines.length;
  if (rebuildOptions) {
    els.verseSelect.innerHTML = lines.map((line, i) => {
      const mark = activeSet.has(i) ? ' [grifado]' : '';
      const snippet = line.length > 72 ? `${line.slice(0, 72)}…` : line;
      return `<option value="${i}">Verso ${i + 1}${mark} — ${escapeHtml(snippet)}</option>`;
    }).join('');
  }
  els.verseSelect.value = String(uiState.selectedVersePanelIdx);
  const curText = lines[uiState.selectedVersePanelIdx] || '';
  const isHL = activeSet.has(uiState.selectedVersePanelIdx);
  els.verseHighlightPreview.textContent = `Verso ${uiState.selectedVersePanelIdx + 1}: ${curText}`;
  els.btnToggleVerseHighlight.setAttribute('aria-pressed', isHL ? 'true' : 'false');
  els.btnToggleVerseHighlight.classList.toggle('active-toggle', isHL);
  els.poemSheet.querySelectorAll('.verse-line.verse-preview-active').forEach((el) => {
    el.classList.remove('verse-preview-active');
  });
  const targetVerseEl = els.poemSheet.querySelector(`.verse-line[data-verse-idx="${uiState.selectedVersePanelIdx}"]`);
  if (targetVerseEl) {
    targetVerseEl.classList.add('verse-preview-active');
  }
  if (prevFocused && rebuildOptions) focusWithoutScroll(els.verseSelect);
}

export function openHighlightPanel() {
  if (!els.verseHighlightPanel) return;
  closeGlossaryPopover(false);
  els.verseHighlightPanel.classList.remove('is-hidden');
  els.btnHighlightTool.setAttribute('aria-expanded', 'true');
  els.btnHighlightTool.classList.add('active-toggle');
  const poem = getPoemById(state.selectedPoemId);
  if (poem) {
    const lines = getPoemLines(poem);
    if (uiState.selectedVersePanelIdx >= lines.length) uiState.selectedVersePanelIdx = 0;
  }
  syncHighlightPanel({ rebuildOptions: true });
  ensureHighlightPanelVisible();
  focusWithoutScroll(els.verseSelect);
}

export function closeHighlightPanel(restoreFocus = false) {
  if (!els.verseHighlightPanel) return;
  els.verseHighlightPanel.classList.add('is-hidden');
  els.btnHighlightTool.setAttribute('aria-expanded', 'false');
  els.btnHighlightTool.classList.remove('active-toggle');
  els.poemSheet.querySelectorAll('.verse-line.verse-preview-active').forEach((el) => {
    el.classList.remove('verse-preview-active');
  });
  if (restoreFocus && els.btnHighlightTool) {
    els.btnHighlightTool.focus();
  }
}

export function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
    const active = btn.dataset.themeBtn === state.theme;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

export function applyFontSize() {
  const px = FONT_SIZES[state.fontSizeIdx];
  document.documentElement.style.setProperty('--poem-font-size', `${px}px`);
  els.fontSizeLabel.textContent = `${px}px`;
  els.btnFontDec.disabled = state.fontSizeIdx === 0;
  els.btnFontInc.disabled = state.fontSizeIdx === FONT_SIZES.length - 1;
}

export function applyLineHeight() {
  const item = LINE_HEIGHTS[state.lineHeightIdx];
  document.documentElement.style.setProperty('--poem-line-height', String(item.val));
  els.spacingLabel.textContent = item.label;
}

export function applyGlossaryToggle() {
  document.body.classList.toggle('glossary-off', !state.glossaryOn);
  els.btnGlossary.classList.toggle('active-toggle', state.glossaryOn);
  els.btnGlossary.setAttribute('aria-pressed', state.glossaryOn ? 'true' : 'false');
}

export function renderReader() {
  const poem = getPoemById(state.selectedPoemId);
  if (!poem) return;
  uiState.glossLineUidCounter = 0;
  const author = getAuthorById(poem.autorId);
  const isFav = state.favorites.has(poem.id);
  const noteText = state.notes[poem.id] || '';
  const poemHL = getActiveHighlightIndicesForPoem(poem);

  els.btnFavorite.classList.toggle('is-fav', isFav);
  els.btnFavorite.setAttribute('aria-pressed', isFav ? 'true' : 'false');
  els.favIcon.setAttribute('fill', isFav ? 'currentColor' : 'none');
  els.favLabel.textContent = isFav ? 'Favorito' : 'Favoritar';

  // Build neutral selectable/copyable verses preserving stanzas & indentation
  let globalLineIdx = 0;
  const stanzasHtml = poem.texto
    .trim()
    .split(/\n\s*\n/)
    .map((stanza) => {
      const linesHtml = stanza.trim().split('\n').map((rawLine) => {
        const clean = rawLine.trim();
        if (!clean) return '';
        const idx = globalLineIdx++;
        const isHL = poemHL.has(idx);
        return `<span class="verse-line ${isHL ? 'highlighted' : ''}" data-verse-idx="${idx}">${formatVerseWithGlossary(clean, idx, { glossaryOn: state.glossaryOn, activeGlossaryTriggerUid: uiState.activeGlossaryTriggerUid, nextUid: () => { uiState.glossLineUidCounter += 1; return uiState.glossLineUidCounter; } })}</span>`;
      }).join('');
      return `<div class="poem-stanza">${linesHtml}</div>`;
    })
    .join('');

  const navList = getFilteredPoems();
  const activeList = navList.length > 0 && navList.some((p) => p.id === poem.id) ? navList : state.poems;
  const currentIdx = activeList.findIndex((p) => p.id === poem.id);
  const prevPoem = activeList[(currentIdx - 1 + activeList.length) % activeList.length];
  const nextPoem = activeList[(currentIdx + 1) % activeList.length];

  els.poemSheet.innerHTML = `
    <div class="poem-kicker">
      <span>${escapeHtml(author.movimento_literario || 'Poesia Clássica')}</span>
      <span>•</span>
      <span>${escapeHtml(author.pais || 'Língua Portuguesa')}</span>
    </div>

    <h1 id="poem-heading" class="poem-title" tabindex="-1">${escapeHtml(poem.titulo)}</h1>

    <div class="poem-byline">
      <span>por</span>
      <button type="button" class="author-link" data-jump-author="${escapeHtml(author.id)}">${escapeHtml(author.nome)}</button>
      <span>—</span>
      <span><em>${escapeHtml(poem.livro)}</em>${poem.ano ? `, ${escapeHtml(poem.ano)}` : ''}</span>
    </div>

    <div class="reader-hint">
      <span>Toque em um verso ou use “Grifar versos” • Palavras pontilhadas abrem o glossário</span>
      <a href="#notes-section" id="link-jump-notes" class="reader-jump-link">Ir para anotações</a>
    </div>

    <div class="ornament-divider" aria-hidden="true">❦</div>

    <div class="poem-body">${stanzasHtml}</div>

    <div class="poem-source-note">
      <span>Obra em domínio público</span>
      <span>${escapeHtml(author.nome)} (${escapeHtml(author.datas || 'Clássico')})</span>
    </div>

    <section class="author-card" aria-label="Sobre o poeta">
      <div class="author-card-head">
        <div class="author-card-name">${escapeHtml(author.nome)}</div>
        <div class="author-card-dates">${escapeHtml(author.datas)} • ${escapeHtml(author.pais)}</div>
      </div>
      <p class="author-card-bio">${escapeHtml(author.biografia || 'Poeta clássico de língua portuguesa.')}</p>
    </section>

    <section id="notes-section" class="notes-card" aria-label="Anotações pessoais">
      <div class="notes-header">
        <label for="poem-note-textarea" class="notes-title">Anotações pessoais</label>
        <span id="notes-status" class="notes-status ${state.unsavedNotes.has(poem.id) ? 'is-error' : ''}">${state.unsavedNotes.has(poem.id) ? 'Não salvo no dispositivo (em memória)' : (noteText.trim() ? 'Salvo no dispositivo' : 'Nenhuma nota')}</span>
      </div>
      <textarea id="poem-note-textarea" class="notes-textarea" placeholder="Escreva impressões de leitura ou notas de estudo sobre este poema...">${escapeHtml(noteText)}</textarea>
      <div class="notes-actions">
        <button type="button" id="btn-retry-note" class="text-btn ${state.unsavedNotes.has(poem.id) ? '' : 'is-hidden'}">Tentar salvar novamente</button>
        <button type="button" id="btn-copy-note" class="text-btn ${state.unsavedNotes.has(poem.id) ? '' : 'is-hidden'}">Copiar texto</button>
        <button type="button" id="btn-clear-note" class="text-btn">Limpar anotação</button>
      </div>
      ${Array.isArray(state.conflicts.anotacoes[poem.id]) && state.conflicts.anotacoes[poem.id].length > 0 ? `
      <div id="note-conflict-hint" class="notes-recovery-banner">
        <span>Há ${state.conflicts.anotacoes[poem.id].length} versão(ões) conflitante(s) de backup para esta anotação.</span>
        <button type="button" id="btn-open-note-conflict" class="text-btn">Resolver no painel</button>
      </div>` : ''}
    </section>

    ${activeList.length > 1 ? `
    <nav class="poem-pager" aria-label="Navegar entre poemas">
      <button type="button" class="pager-btn prev" data-nav-poem="${escapeHtml(prevPoem.id)}">
        <span class="pager-label">← Poema anterior</span>
        <span class="pager-title">${escapeHtml(prevPoem.titulo)}</span>
      </button>
      <button type="button" class="pager-btn next" data-nav-poem="${escapeHtml(nextPoem.id)}">
        <span class="pager-label">Próximo poema →</span>
        <span class="pager-title">${escapeHtml(nextPoem.titulo)}</span>
      </button>
    </nav>` : ''}
  `;

  const textarea = document.getElementById('poem-note-textarea');
  const statusEl = document.getElementById('notes-status');
  const clearBtn = document.getElementById('btn-clear-note');
  const retryNoteBtn = document.getElementById('btn-retry-note');
  const copyNoteBtn = document.getElementById('btn-copy-note');
  const conflictHintBtn = document.getElementById('btn-open-note-conflict');

  function persistNotesState(targetPoemId, hasText) {
    const res = writeKey(STORAGE_KEYS.notes, state.notes);
    if (res.ok) {
      state.unsavedNotes.clear();
      state.unsavedNoteDivergences.clear();
      if (statusEl) {
        statusEl.classList.remove('is-error');
        statusEl.textContent = hasText ? 'Salvo no dispositivo' : 'Nenhuma nota';
      }
      if (retryNoteBtn) retryNoteBtn.classList.add('is-hidden');
      if (copyNoteBtn) copyNoteBtn.classList.add('is-hidden');
    } else {
      state.unsavedNotes.add(targetPoemId);
      const reason = describeStorageError(res);
      if (statusEl) {
        statusEl.classList.add('is-error');
        statusEl.textContent = `Não salvo — ${reason}`;
      }
      if (retryNoteBtn) retryNoteBtn.classList.remove('is-hidden');
      if (copyNoteBtn) copyNoteBtn.classList.remove('is-hidden');
      showToast(`Erro ao salvar anotação: ${reason}. Texto mantido em memória.`, 'error');
    }
    updateStorageAlert();
    return res;
  }

  if (textarea) {
    textarea.addEventListener('input', () => {
      const val = textarea.value;
      if (val.trim()) {
        state.notes[poem.id] = val;
      } else {
        delete state.notes[poem.id];
      }
      persistNotesState(poem.id, Boolean(val.trim()));
      readerHooks.onRenderList();
    });
  }

  if (retryNoteBtn) {
    retryNoteBtn.addEventListener('click', () => {
      const val = textarea ? textarea.value : (state.notes[poem.id] || '');
      if (val.trim()) {
        state.notes[poem.id] = val;
      } else {
        delete state.notes[poem.id];
      }
      const res = persistNotesState(poem.id, Boolean(val.trim()));
      if (res.ok) showToast('Anotação salva no dispositivo');
      readerHooks.onRenderList();
    });
  }

  if (copyNoteBtn) {
    copyNoteBtn.addEventListener('click', () => {
      const val = textarea ? textarea.value : (state.notes[poem.id] || '');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(() => showToast('Texto da anotação copiado')).catch(() => showToast('Não foi possível copiar o texto', 'error'));
      } else {
        showToast('Área de transferência indisponível', 'error');
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      const prev = Object.prototype.hasOwnProperty.call(state.notes, poem.id) ? state.notes[poem.id] : null;
      const hadUnsaved = state.unsavedNotes.has(poem.id);
      delete state.notes[poem.id];
      const res = writeKey(STORAGE_KEYS.notes, state.notes);
      if (!res.ok) {
        if (prev !== null) state.notes[poem.id] = prev;
        if (hadUnsaved) state.unsavedNotes.add(poem.id);
        const reason = describeStorageError(res);
        if (statusEl) {
          statusEl.classList.add('is-error');
          statusEl.textContent = `Não salvo — ${reason}`;
        }
        showToast(`Não foi possível remover a anotação: ${reason}`, 'error');
        updateStorageAlert();
        return;
      }
      state.unsavedNotes.clear();
      state.unsavedNoteDivergences.clear();
      if (textarea) textarea.value = '';
      if (statusEl) {
        statusEl.classList.remove('is-error');
        statusEl.textContent = 'Nenhuma nota';
      }
      if (retryNoteBtn) retryNoteBtn.classList.add('is-hidden');
      if (copyNoteBtn) copyNoteBtn.classList.add('is-hidden');
      updateStorageAlert();
      readerHooks.onRenderList();
      showToast('Anotação removida');
    });
  }

  if (conflictHintBtn) {
    conflictHintBtn.addEventListener('click', () => {
      readerHooks.onOpenDataModal('#poem-note-textarea');
    });
  }

  const jumpNotesLink = document.getElementById('link-jump-notes');
  if (jumpNotesLink && textarea) {
    jumpNotesLink.addEventListener('click', (e) => {
      e.preventDefault();
      textarea.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      textarea.focus();
    });
  }

  syncHighlightPanel();
}


export function copyCurrentPoem() {
  const poem = getPoemById(state.selectedPoemId);
  const author = getAuthorById(poem.autorId);
  const formatted = `${poem.titulo}\n— ${author.nome} (${poem.livro}${poem.ano ? `, ${poem.ano}` : ''})\n\n${poem.texto}`;
  const fallbackCopy = () => {
    const ta = document.createElement('textarea');
    ta.value = formatted;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('Poema copiado');
    } catch (e) {
      showToast('Não foi possível copiar');
    }
    document.body.removeChild(ta);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(formatted).then(() => showToast('Poema copiado')).catch(fallbackCopy);
  } else {
    fallbackCopy();
  }
}


export function toggleVerseHighlight(idx) {
  const poemId = state.selectedPoemId;
  const poem = getPoemById(poemId);
  if (!poem || !Number.isInteger(idx) || idx < 0) return { ok: false };
  const activeEd = getDefaultEdition(poem);
  const lines = getPoemLines(activeEd.texto);
  if (idx >= lines.length) return { ok: false };

  const prevRecords = state.highlightRecords.slice();
  const prevHlArr = Array.isArray(state.highlights[poemId]) ? state.highlights[poemId].slice() : null;
  const prevHlRawExists = Object.prototype.hasOwnProperty.call(state.highlights, poemId);

  const activeSet = getActiveHighlightIndicesForPoem(poem);
  const wasHighlighted = activeSet.has(idx);

  let nextRecords;
  if (wasHighlighted) {
    nextRecords = prevRecords.filter((r) => !(
      r.obra_id === poemId &&
      r.edicao_id === activeEd.edicao_id &&
      (r.indice_atual === idx || (r.estado === 'ancorado' && r.indice_original === idx))
    ));
  } else {
    const newRec = {
      chave: makeHighlightRecordKey(poemId, activeEd.edicao_id, idx),
      obra_id: poemId,
      edicao_id: activeEd.edicao_id,
      versao_texto: activeEd.versao_texto,
      indice_original: idx,
      texto_original: lines[idx] !== undefined ? lines[idx] : null,
      contexto_anterior: idx > 0 ? lines[idx - 1] : null,
      contexto_posterior: idx + 1 < lines.length ? lines[idx + 1] : null,
      indice_atual: idx,
      estado: 'ancorado',
      motivo: null,
      criado_em: new Date().toISOString()
    };
    nextRecords = prevRecords.filter((r) => r.chave !== newRec.chave);
    nextRecords.push(newRec);
  }

  const curIdxSet = new Set(prevHlArr || []);
  if (wasHighlighted) curIdxSet.delete(idx);
  else curIdxSet.add(idx);
  if (curIdxSet.size > 0) {
    state.highlights[poemId] = Array.from(curIdxSet).sort((a, b) => a - b);
  } else {
    delete state.highlights[poemId];
  }
  state.highlightRecords = nextRecords;

  // Etapa 1: gravar registros estruturados
  const recRes = writeKey(AUX_KEYS.highlightRecords, state.highlightRecords);
  if (!recRes.ok) {
    state.highlightRecords = prevRecords;
    if (prevHlRawExists && prevHlArr) state.highlights[poemId] = prevHlArr;
    else delete state.highlights[poemId];
    showToast(`Não foi possível salvar o grifo: ${describeStorageError(recRes)}`, 'error');
    updateStorageAlert();
    return { ok: false };
  }

  // Etapa 2: gravar chave legada compatível; reverter Etapa 1 em caso de falha
  const hlRes = writeKey(STORAGE_KEYS.highlights, state.highlights);
  if (!hlRes.ok) {
    const rbRec = writeKey(AUX_KEYS.highlightRecords, prevRecords);
    state.highlightRecords = prevRecords;
    if (prevHlRawExists && prevHlArr) state.highlights[poemId] = prevHlArr;
    else delete state.highlights[poemId];
    const rbNote = rbRec.ok ? '' : ' (aviso: não foi possível reverter o registro estruturado)';
    showToast(`Não foi possível salvar o grifo: ${describeStorageError(hlRes)}${rbNote}`, 'error');
    updateStorageAlert();
    return { ok: false };
  }

  const verseEl = els.poemSheet.querySelector(`.verse-line[data-verse-idx="${idx}"]`);
  if (verseEl) verseEl.classList.toggle('highlighted', !wasHighlighted);
  const feedback = wasHighlighted ? `Grifo removido do verso ${idx + 1}` : `Verso ${idx + 1} salvo no caderno de citações`;
  showToast(wasHighlighted ? 'Grifo removido' : 'Verso salvo no caderno de citações');
  announceSR(feedback);
  updateStorageAlert();
  readerHooks.onRenderList();
  syncHighlightPanel();
  return { ok: true, highlighted: !wasHighlighted };
}

export function openGlossaryForButton(glossEl, moveFocusToClose) {
  if (!glossEl || !state.glossaryOn) return;
  const entry = GLOSSARY_NORM[glossEl.dataset.gloss];
  if (!entry) return;
  document.querySelectorAll('.gloss-word[aria-expanded="true"]').forEach((btn) => {
    btn.setAttribute('aria-expanded', 'false');
  });
  uiState.activeGlossaryTriggerUid = glossEl.dataset.glossUid || null;
  glossEl.setAttribute('aria-expanded', 'true');
  els.glossPopTerm.textContent = entry.term;
  els.glossPopDef.textContent = entry.def;
  const rect = glossEl.getBoundingClientRect();
  const pop = els.glossPopover;
  pop.classList.add('open');
  const left = Math.min(Math.max(12, rect.left), window.innerWidth - 324);
  const top = rect.bottom + 8 + 120 > window.innerHeight ? Math.max(12, rect.top - 110) : rect.bottom + 8;
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
  announceSR(`${entry.term}: ${entry.def}`);
  if (moveFocusToClose && els.glossPopClose) {
    els.glossPopClose.focus();
  }
}

export function initReaderEvents() {
  els.poemSheet.addEventListener('click', (e) => {
    // 1. Glossary word click/Enter/Space
    const glossEl = e.target.closest('.gloss-word');
    if (glossEl && state.glossaryOn) {
      e.stopPropagation();
      openGlossaryForButton(glossEl, e.detail === 0);
      return;
    }

    // 2. Verse highlight toggle (skip when user selected text for copying)
    const verseEl = e.target.closest('.verse-line');
    if (verseEl) {
      const sel = typeof window.getSelection === 'function' ? window.getSelection() : null;
      if (sel && sel.toString().trim().length > 0) {
        return;
      }
      closeGlossaryPopover(false);
      const idx = Number(verseEl.dataset.verseIdx);
      toggleVerseHighlight(idx);
      return;
    }

    // 3. Prev / Next navigation
    const navBtn = e.target.closest('[data-nav-poem]');
    if (navBtn) {
      readerHooks.onSelectPoem(navBtn.dataset.navPoem, true);
      return;
    }

    // 4. Author link
    const authorLink = e.target.closest('[data-jump-author]');
    if (authorLink) {
      state.selectedAuthorId = authorLink.dataset.jumpAuthor;
      state.activeTab = 'poemas';
      state.activeTrail = 'todos';
      document.body.classList.remove('mobile-reading');
      readerHooks.onRenderList();
      showToast(`Filtrando por ${getAuthorById(state.selectedAuthorId).nome}`);
    }
  });

  els.glossPopClose.addEventListener('click', () => closeGlossaryPopover(true));
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#gloss-popover') && !e.target.closest('.gloss-word')) {
      closeGlossaryPopover(false);
    }
  });

  document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.theme = btn.dataset.themeBtn;
      applyTheme();
      persistPreference(STORAGE_KEYS.theme, state.theme);
    });
  });

  els.btnFontDec.addEventListener('click', () => {
    if (state.fontSizeIdx > 0) {
      state.fontSizeIdx -= 1;
      applyFontSize();
      persistPreference(STORAGE_KEYS.fontSizeIdx, state.fontSizeIdx);
    }
  });

  els.btnFontInc.addEventListener('click', () => {
    if (state.fontSizeIdx < FONT_SIZES.length - 1) {
      state.fontSizeIdx += 1;
      applyFontSize();
      persistPreference(STORAGE_KEYS.fontSizeIdx, state.fontSizeIdx);
    }
  });

  els.btnSpacing.addEventListener('click', () => {
    state.lineHeightIdx = (state.lineHeightIdx + 1) % LINE_HEIGHTS.length;
    applyLineHeight();
    const res = persistPreference(STORAGE_KEYS.lineHeightIdx, state.lineHeightIdx);
    if (res.ok) showToast(`Entrelinha: ${LINE_HEIGHTS[state.lineHeightIdx].label}`);
  });

  els.btnSpeak.addEventListener('click', toggleSpeech);

  if (els.btnHighlightTool) {
    els.btnHighlightTool.addEventListener('click', () => {
      if (els.verseHighlightPanel.classList.contains('is-hidden')) {
        openHighlightPanel();
      } else {
        closeHighlightPanel(true);
      }
    });
  }

  if (els.btnCloseHighlightPanel) {
    els.btnCloseHighlightPanel.addEventListener('click', () => closeHighlightPanel(true));
  }

  if (els.verseSelect) {
    els.verseSelect.addEventListener('change', () => {
      uiState.selectedVersePanelIdx = Number(els.verseSelect.value) || 0;
      syncHighlightPanel({ rebuildOptions: false });
    });
  }

  if (els.btnToggleVerseHighlight) {
    els.btnToggleVerseHighlight.addEventListener('click', () => {
      toggleVerseHighlight(uiState.selectedVersePanelIdx);
    });
  }

  els.btnGlossary.addEventListener('click', () => {
    state.glossaryOn = !state.glossaryOn;
    applyGlossaryToggle();
    closeGlossaryPopover(false);
    renderReader();
    els.btnGlossary.focus();
    const res = persistPreference(STORAGE_KEYS.glossaryOn, state.glossaryOn);
    if (res.ok) showToast(state.glossaryOn ? 'Glossário poético ativado' : 'Glossário poético oculto');
  });

  els.btnFocusMode.addEventListener('click', () => {
    document.body.classList.add('focus-mode');
    els.btnExitFocus.focus();
    showToast('Modo Livro ativado');
  });

  els.btnExitFocus.addEventListener('click', () => {
    document.body.classList.remove('focus-mode');
    els.btnFocusMode.focus();
  });

  els.btnFavorite.addEventListener('click', () => {
    const id = state.selectedPoemId;
    const wasFav = state.favorites.has(id);
    if (wasFav) {
      state.favorites.delete(id);
    } else {
      state.favorites.add(id);
    }
    const res = writeKey(STORAGE_KEYS.favorites, Array.from(state.favorites));
    if (!res.ok) {
      if (wasFav) {
        state.favorites.add(id);
      } else {
        state.favorites.delete(id);
      }
      showToast(`Não foi possível atualizar favoritos: ${describeStorageError(res)}`, 'error');
      updateStorageAlert();
      readerHooks.onRenderList();
      renderReader();
      return;
    }
    showToast(wasFav ? 'Removido dos favoritos' : 'Salvo nos favoritos');
    updateStorageAlert();
    readerHooks.onRenderList();
    renderReader();
  });

  els.btnCopy.addEventListener('click', copyCurrentPoem);
  els.btnRandom.addEventListener('click', () => readerHooks.onPickRandom());
  els.btnMobileBack.addEventListener('click', () => {
    stopSpeech();
    closeGlossaryPopover(false);
    document.body.classList.remove('mobile-reading');
    if (els.listContainer) {
      els.listContainer.scrollTop = uiState.lastListScrollTop;
      const targetId = uiState.lastListPoemId || state.selectedPoemId;
      const originBtn = targetId
        ? els.listContainer.querySelector(`.poem-item[data-poem-id="${CSS.escape(targetId)}"], .quote-item[data-poem-id="${CSS.escape(targetId)}"]`)
        : null;
      if (originBtn) {
        originBtn.focus();
      } else {
        const firstItem = els.listContainer.querySelector('.poem-item, .quote-item, .author-item');
        if (firstItem) firstItem.focus();
        else {
          const activeTabBtn = document.querySelector('.nav-tab.active');
          if (activeTabBtn) activeTabBtn.focus();
        }
      }
    }
  });

  // Share Card Modal
}
