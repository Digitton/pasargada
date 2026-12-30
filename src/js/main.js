import { AUX_KEYS, CARD_FONT_SPECS, STORAGE_KEYS } from './config.js';
import { createNullMap } from './utils.js';
import { VALIDATORS, makeHighlightRecordKey, validateJournal } from './validators.js';
import { journalState, state, uiState } from './state.js';
import {
  getActiveOtherTabJournalState,
  loadPersistedState,
  loadSingleKeyIntoState,
  probeStorage,
  recoverInterruptedRestore,
  scheduleRecoveryRecheck,
  setStorageHooks
} from './storage.js';
import { loadCatalogJson, rebuildPoems, resolveWorkId, setCatalogHooks } from './catalog.js';
import {
  buildRecordFromLegacyIndex,
  getEditionNote,
  migrateLegacyPersonalData,
  reconcileAllHighlights,
  saveEditionNote,
  setHighlightHooks
} from './highlights.js';
import { computeLocalStateFingerprint, setBackupHooks } from './backup.js';
import { els } from './dom.js';
import { getFocusableIn, isMobileViewport, safeScrollToTop, setA11yHooks, showToast, updateStorageAlert } from './a11y.js';
import { stopSpeech } from './speech.js';
import { closeShareModal, initShareModalEvents } from './share.js';
import {
  applyFontSize,
  applyGlossaryToggle,
  applyLineHeight,
  applyTheme,
  closeGlossaryPopover,
  closeHighlightPanel,
  initReaderEvents,
  renderReader,
  setReaderHooks
} from './reader.js';
import {
  initNavigationEvents,
  pickRandomPoem,
  renderList,
  restoreListFocusDescriptor,
  selectPoem,
  setNavigationHooks,
  updateCounts
} from './navigation.js';
import {
  closeDataModal,
  initDataModalEvents,
  openDataModal,
  renderDataModal,
  renderRestorePreview,
  setDataModalHooks
} from './data-modal.js';
import { initPwa, setPwaHooks } from './pwa.js';

// Cross-module hook wiring (keeps module graph acyclic)
setStorageHooks({
  onRefreshAfterRecovery: () => {
    rebuildPoems();
    applyTheme();
    applyFontSize();
    applyLineHeight();
    applyGlossaryToggle();
    renderList();
    renderReader();
    updateStorageAlert();
  },
  onToast: (msg, kind) => showToast(msg, kind),
  onUpdateAlert: () => updateStorageAlert()
});
setCatalogHooks({
  onCatalogLoaded: () => {
    migrateLegacyPersonalData();
    reconcileAllHighlights(true);
    renderList();
    renderReader();
    updateStorageAlert();
  },
  onCatalogError: () => {
    renderList();
    renderReader();
    updateStorageAlert();
  },
  onToast: (msg, kind) => showToast(msg, kind)
});
setHighlightHooks({
  onToast: (msg, kind) => showToast(msg, kind)
});
setBackupHooks({
  onAfterApplyRestore: () => {
    applyTheme();
    applyFontSize();
    applyLineHeight();
    applyGlossaryToggle();
    renderList();
    renderReader();
    updateStorageAlert();
  },
  onUpdateAlert: () => updateStorageAlert()
});
setA11yHooks({
  onCloseGlossary: (rf) => closeGlossaryPopover(rf)
});
setReaderHooks({
  onSelectPoem: (id, openMobile) => selectPoem(id, openMobile),
  onRenderList: () => renderList(),
  onUpdateCounts: () => updateCounts(),
  onRestoreListFocus: (desc) => restoreListFocusDescriptor(desc),
  onPickRandom: () => pickRandomPoem(),
  onOpenDataModal: (fallback) => openDataModal(fallback)
});
setNavigationHooks({
  onRenderReader: () => renderReader(),
  onStopSpeech: () => stopSpeech(),
  onCloseGlossary: (rf) => closeGlossaryPopover(rf),
  onCloseHighlightPanel: (rf) => closeHighlightPanel(rf)
});
setDataModalHooks({
  onRenderList: () => renderList(),
  onRenderReader: () => renderReader()
});
setPwaHooks({
  onRenderDataModal: () => renderDataModal()
});

// Register module UI events once
initNavigationEvents();
initReaderEvents();
initShareModalEvents();
initDataModalEvents();
initPwa();

if (els.btnStorageAlertDetails) {
  els.btnStorageAlertDetails.addEventListener('click', () => {
    openDataModal('#btn-data-modal');
  });
}

// Skip links
if (els.skipToList) {
  els.skipToList.addEventListener('click', (e) => {
    e.preventDefault();
    if (isMobileViewport() && document.body.classList.contains('mobile-reading')) {
      document.body.classList.remove('mobile-reading');
    }
    const firstItem = els.listContainer.querySelector('.poem-item, .author-item, .quote-item, .potd-card');
    if (firstItem) firstItem.focus();
    else els.listContainer.focus();
  });
}

if (els.skipToReader) {
  els.skipToReader.addEventListener('click', (e) => {
    e.preventDefault();
    if (isMobileViewport() && !document.body.classList.contains('mobile-reading')) {
      uiState.lastListPoemId = state.selectedPoemId;
      uiState.lastListScrollTop = els.listContainer ? els.listContainer.scrollTop : 0;
      document.body.classList.add('mobile-reading');
    }
    safeScrollToTop();
    const heading = document.getElementById('poem-heading');
    if (heading) heading.focus();
  });
}

// Roving tabindex + Arrow/Home/End for main nav-tabs
const mainNavTabs = Array.from(document.querySelectorAll('.nav-tab'));
const mainTablist = document.querySelector('.nav-tabs');
if (mainTablist) {
  mainTablist.addEventListener('keydown', (e) => {
    const curIdx = mainNavTabs.indexOf(document.activeElement);
    if (curIdx === -1) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (curIdx + 1) % mainNavTabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (curIdx - 1 + mainNavTabs.length) % mainNavTabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = mainNavTabs.length - 1;
    if (nextIdx === -1) return;
    e.preventDefault();
    const targetTab = mainNavTabs[nextIdx];
    state.activeTab = targetTab.dataset.tab;
    if (state.activeTab === 'autores') state.selectedAuthorId = null;
    renderList();
    targetTab.focus();
  });
}

// Roving tabindex + Arrow/Home/End for Saved subtabs
els.listContainer.addEventListener('keydown', (e) => {
  const subTab = e.target.closest('.saved-subtabs [role="tab"]');
  if (!subTab) return;
  const allSubTabs = Array.from(els.listContainer.querySelectorAll('.saved-subtabs [role="tab"]'));
  const curIdx = allSubTabs.indexOf(subTab);
  if (curIdx === -1) return;
  let nextIdx = -1;
  if (e.key === 'ArrowRight') nextIdx = (curIdx + 1) % allSubTabs.length;
  else if (e.key === 'ArrowLeft') nextIdx = (curIdx - 1 + allSubTabs.length) % allSubTabs.length;
  else if (e.key === 'Home') nextIdx = 0;
  else if (e.key === 'End') nextIdx = allSubTabs.length - 1;
  if (nextIdx === -1) return;
  e.preventDefault();
  const nextId = allSubTabs[nextIdx].dataset.savedSub;
  state.savedSubtab = nextId;
  renderList();
  const refreshed = els.listContainer.querySelector(`.saved-subtabs [data-saved-sub="${CSS.escape(nextId)}"]`);
  if (refreshed) refreshed.focus();
});

// Global keyboard handling: Modal focus trap & layered Escape stack
document.addEventListener('keydown', (e) => {
  if (e.isComposing) return;

  // Focus trap inside active modal dialog
  if (e.key === 'Tab' && uiState.activeModalEl && uiState.activeModalEl.classList.contains('open')) {
    const focusables = getFocusableIn(uiState.activeModalEl);
    if (focusables.length === 0) {
      e.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (!uiState.activeModalEl.contains(active)) {
      e.preventDefault();
      first.focus();
    } else if (e.shiftKey && active === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
    return;
  }

  if (e.key === 'Escape' && !e.defaultPrevented) {
    // Do not intercept native Escape while closing a <select> dropdown unless already closed
    const tag = document.activeElement && document.activeElement.tagName;
    if (els.glossPopover && els.glossPopover.classList.contains('open')) {
      e.preventDefault();
      closeGlossaryPopover(true);
      return;
    }
    if (els.dataModal && els.dataModal.classList.contains('open')) {
      if (tag === 'SELECT') return;
      e.preventDefault();
      closeDataModal(true);
      return;
    }
    if (els.shareModal && els.shareModal.classList.contains('open')) {
      if (tag === 'SELECT') return;
      e.preventDefault();
      closeShareModal(true);
      return;
    }
    if (els.verseHighlightPanel && !els.verseHighlightPanel.classList.contains('is-hidden') && els.verseHighlightPanel.contains(document.activeElement)) {
      e.preventDefault();
      closeHighlightPanel(true);
      return;
    }
    if (document.body.classList.contains('focus-mode')) {
      e.preventDefault();
      document.body.classList.remove('focus-mode');
      els.btnFocusMode.focus();
    }
  }
});

window.addEventListener('beforeunload', (e) => {
  if (state.unsavedNotes.size > 0) {
    e.preventDefault();
    e.returnValue = '';
  }
});

window.addEventListener('storage', (e) => {
  if (!e.key) {
    const noteInfo = loadSingleKeyIntoState(STORAGE_KEYS.notes);
    loadPersistedState();
    rebuildPoems();
    applyTheme();
    applyFontSize();
    applyLineHeight();
    applyGlossaryToggle();
    renderList();
    const hasUnsavedCurrent = state.unsavedNotes.has(state.selectedPoemId);
    const activeEl = document.activeElement;
    if ((!activeEl || activeEl.id !== 'poem-note-textarea') && !hasUnsavedCurrent) {
      renderReader();
    }
    if (uiState.activeRestoreParsed && uiState.activeRestorePreviewFingerprint !== null) {
      state.restorePreviewStale = computeLocalStateFingerprint() !== uiState.activeRestorePreviewFingerprint;
      renderRestorePreview();
    }
    updateStorageAlert();
    if (noteInfo && noteInfo.diverged.length > 0) {
      showToast('Outra aba alterou uma anotação que você tem não salva em memória. Seu texto foi preservado.', 'error');
    }
    return;
  }
  if (e.key === AUX_KEYS.journal) {
    if (e.newValue === null) {
      state.otherTabLock = false;
      state.journalCleanupFailed = false;
      state.journalCleanupJournal = null;
      loadPersistedState();
      rebuildPoems();
      applyTheme();
      applyFontSize();
      applyLineHeight();
      applyGlossaryToggle();
      renderList();
      renderReader();
      if (uiState.activeRestoreParsed && uiState.activeRestorePreviewFingerprint !== null) {
        state.restorePreviewStale = computeLocalStateFingerprint() !== uiState.activeRestorePreviewFingerprint;
        renderRestorePreview();
      }
      updateStorageAlert();
    } else {
      let age = 0;
      try {
        const parsedJ = JSON.parse(e.newValue);
        const vJ = validateJournal(parsedJ);
        if (vJ.ok) {
          const info = getActiveOtherTabJournalState(vJ.value);
          state.otherTabLock = info.status === 'active-other';
          age = info.age;
        } else {
          state.otherTabLock = false;
        }
      } catch (err) {
        state.otherTabLock = false;
      }
      if (state.otherTabLock) scheduleRecoveryRecheck(age);
      updateStorageAlert();
    }
    return;
  }
  if (VALIDATORS[e.key]) {
    const prevHlRecs = state.highlightRecords.slice();
    const loadInfo = loadSingleKeyIntoState(e.key);
    if (e.key === STORAGE_KEYS.highlights && prevHlRecs.length > 0) {
      // Aba antiga (ex.: v0.4.1) alterou apenas pasargada_highlights_v2:
      // preserva integralmente registros estruturados de outras edições e pendentes
      const merged = prevHlRecs.slice();
      const existingKeys = new Set(merged.map((r) => makeHighlightRecordKey(r.obra_id, r.edicao_id, r.indice_original)));
      Object.keys(state.highlights).forEach((rawId) => {
        const cid = resolveWorkId(rawId);
        const idxs = state.highlights[rawId];
        if (!Array.isArray(idxs)) return;
        idxs.forEach((idx) => {
          const alreadyCovered = merged.some((r) =>
            r.obra_id === cid && (r.indice_original === idx || r.indice_atual === idx)
          );
          if (!alreadyCovered) {
            const rec = buildRecordFromLegacyIndex(rawId, idx, createNullMap(), (state.migrationMeta && state.migrationMeta.poemas) || createNullMap());
            if (!existingKeys.has(rec.chave)) {
              existingKeys.add(rec.chave);
              merged.push(rec);
            }
          }
        });
      });
      state.highlightRecords = merged;
    }
    if (e.key === STORAGE_KEYS.customPoems) rebuildPoems();
    applyTheme();
    applyFontSize();
    applyLineHeight();
    applyGlossaryToggle();
    renderList();
    const activeEl = document.activeElement;
    const isUnsavedCurrent = e.key === STORAGE_KEYS.notes && state.unsavedNotes.has(state.selectedPoemId);
    if ((!activeEl || activeEl.id !== 'poem-note-textarea') && !isUnsavedCurrent) {
      renderReader();
    } else if (e.key === STORAGE_KEYS.notes && loadInfo && loadInfo.diverged.length > 0) {
      const statusEl = document.getElementById('notes-status');
      if (statusEl && state.unsavedNoteDivergences.has(state.selectedPoemId)) {
        statusEl.classList.add('is-error');
        statusEl.textContent = 'Não salvo — outra aba alterou esta anotação (seu texto foi preservado)';
      }
    }
    if (uiState.activeRestoreParsed && uiState.activeRestorePreviewFingerprint !== null) {
      state.restorePreviewStale = computeLocalStateFingerprint() !== uiState.activeRestorePreviewFingerprint;
      renderRestorePreview();
    }
    updateStorageAlert();
    if (loadInfo && loadInfo.diverged.length > 0) {
      showToast('Outra aba alterou uma anotação não salva em memória. Seu texto foi preservado; revise antes de salvar.', 'error');
    } else {
      showToast('Dados atualizados em outra aba');
    }
  }
});


loadCatalogJson();
if (document.fonts && typeof document.fonts.load === 'function') {
  CARD_FONT_SPECS.forEach((spec) => {
    document.fonts.load(spec).catch(() => {});
  });
}

// Expor hook mínimo somente leitura/teste controlado para notas por edição (sem UI B047)
window.__pasargadaEditionNotesApi = {
  get: getEditionNote,
  save: saveEditionNote
};

// Initialize
probeStorage();
recoverInterruptedRestore();
loadPersistedState();
rebuildPoems();
applyTheme();
applyFontSize();
applyLineHeight();
applyGlossaryToggle();
renderList();
renderReader();
updateStorageAlert();
