import {
  APP_VERSION,
  AUX_KEYS,
  CARD_FONT_SPECS,
  DANGEROUS_KEYS,
  FONT_SIZES,
  LINE_HEIGHTS,
  MAX_BACKUP_BYTES,
  MAX_NOTE_LEN,
  MAX_POEMS_LIST,
  MAX_REMOVED_POEMS,
  STORAGE_KEYS
} from './config.js';
import {
  createNullMap,
  downloadJsonFile,
  escapeHtml,
  fnv1a32,
  getPoemIdFromRaw,
  getPoemLines,
  getUtf8ByteLength,
  hasDangerousKey,
  isPlainObject,
  isValidId,
  normalizeStr,
  poemsEqualCanonical,
  setSectionMsg,
  slugify
} from './utils.js';
import { GLOSSARY_NORM, formatVerseWithGlossary } from './glossary.js';
import {
  VALIDATORS,
  makeHighlightRecordKey,
  sanitizePoemRecord,
  validateJournal
} from './validators.js';
import { journalState, state, storageHealth, uiState } from './state.js';
import {
  collectUnreadableMap,
  describeStorageError,
  finalizeJournalCleanup,
  getActiveOtherTabJournalState,
  getCorruptOrInvalidKeys,
  isLockedByOtherTab,
  loadPersistedState,
  loadSingleKeyIntoState,
  persistPreference,
  probeStorage,
  recoverInterruptedRestore,
  scheduleRecoveryRecheck,
  setStorageHooks,
  writeKey,
  writeRaw
} from './storage.js';
import {
  getAuthorById,
  findMatchingVerse,
  getDefaultEdition,
  getFilteredPoems,
  getOfficialCollision,
  getPoemAssociations,
  getPoemById,
  getPoemEdition,
  getPoemOfTheDay,
  loadCatalogJson,
  makePersonalPoemId,
  rebuildPoems,
  resolveWorkId,
  setCatalogHooks
} from './catalog.js';
import {
  buildRecordFromLegacyIndex,
  getActiveHighlightIndicesForPoem,
  getAllHighlightedQuotes,
  getEditionNote,
  migrateLegacyPersonalData,
  reconcileAllHighlights,
  saveEditionNote,
  setHighlightHooks,
  syncHighlightsMapFromRecords
} from './highlights.js';
import {
  applyRestore,
  buildBackupFromSnapshot,
  buildBackupPayload,
  computeLocalStateFingerprint,
  countHighlightVerses,
  looksLikeBackupObject,
  mergeMigrationContext,
  parseBackupText,
  planRestore,
  setBackupHooks
} from './backup.js';

const els = {
  searchInput: document.getElementById('search-input'),
  searchClear: document.getElementById('search-clear'),
  trailsBar: document.getElementById('trails-bar'),
  listContainer: document.getElementById('list-container'),
  filterBanner: document.getElementById('filter-banner'),
  filterBannerText: document.getElementById('filter-banner-text'),
  filterClear: document.getElementById('filter-clear'),
  poemSheet: document.getElementById('poem-sheet'),
  countPoemas: document.getElementById('count-poemas'),
  countAutores: document.getElementById('count-autores'),
  countFavoritos: document.getElementById('count-favoritos'),
  btnRandom: document.getElementById('btn-random'),
  btnMobileBack: document.getElementById('btn-mobile-back'),
  btnFontDec: document.getElementById('btn-font-dec'),
  btnFontInc: document.getElementById('btn-font-inc'),
  fontSizeLabel: document.getElementById('font-size-label'),
  btnSpacing: document.getElementById('btn-spacing'),
  spacingLabel: document.getElementById('spacing-label'),
  btnSpeak: document.getElementById('btn-speak'),
  speakLabel: document.getElementById('speak-label'),
  btnHighlightTool: document.getElementById('btn-highlight-tool'),
  verseHighlightPanel: document.getElementById('verse-highlight-panel'),
  verseSelect: document.getElementById('verse-select'),
  verseHighlightPreview: document.getElementById('verse-highlight-preview'),
  btnToggleVerseHighlight: document.getElementById('btn-toggle-verse-highlight'),
  btnCloseHighlightPanel: document.getElementById('btn-close-highlight-panel'),
  btnGlossary: document.getElementById('btn-glossary'),
  btnShareCard: document.getElementById('btn-share-card'),
  btnFocusMode: document.getElementById('btn-focus-mode'),
  btnExitFocus: document.getElementById('btn-exit-focus'),
  btnFavorite: document.getElementById('btn-favorite'),
  favIcon: document.getElementById('fav-icon'),
  favLabel: document.getElementById('fav-label'),
  btnCopy: document.getElementById('btn-copy'),
  btnDataModal: document.getElementById('btn-data-modal'),
  dataModal: document.getElementById('data-modal'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  btnImportJson: document.getElementById('btn-import-json'),
  jsonFileInput: document.getElementById('json-file-input'),
  jsonPasteInput: document.getElementById('json-paste-input'),
  btnImportPaste: document.getElementById('btn-import-paste'),
  importMessage: document.getElementById('import-message'),
  btnExportBackup: document.getElementById('btn-export-backup'),
  btnExportBackupLite: document.getElementById('btn-export-backup-lite'),
  exportMessage: document.getElementById('export-message'),
  dataSummary: document.getElementById('data-summary'),
  storageStatus: document.getElementById('storage-status'),
  offlineStatus: document.getElementById('offline-status'),
  pendingOps: document.getElementById('pending-ops'),
  conflictsList: document.getElementById('conflicts-list'),
  btnDownloadRecovery: document.getElementById('btn-download-recovery'),
  btnDownloadCorruptJournal: document.getElementById('btn-download-corrupt-journal'),
  btnDownloadQuarantine: document.getElementById('btn-download-quarantine'),
  btnRetryJournalCleanup: document.getElementById('btn-retry-journal-cleanup'),
  btnDismissAmbiguousJournal: document.getElementById('btn-dismiss-ambiguous-journal'),
  btnRestoreFile: document.getElementById('btn-restore-file'),
  restoreFileInput: document.getElementById('restore-file-input'),
  restorePasteInput: document.getElementById('restore-paste-input'),
  btnRestoreAnalyze: document.getElementById('btn-restore-analyze'),
  restorePreview: document.getElementById('restore-preview'),
  restorePreviewContent: document.getElementById('restore-preview-content'),
  restoreMergeOptions: document.getElementById('restore-merge-options'),
  restoreApplyPrefs: document.getElementById('restore-apply-prefs'),
  restoreReplaceOptions: document.getElementById('restore-replace-options'),
  restoreReplaceWarning: document.getElementById('restore-replace-warning'),
  restoreConfirmReplace: document.getElementById('restore-confirm-replace'),
  btnRestoreBackupBefore: document.getElementById('btn-restore-backup-before'),
  btnRestoreApply: document.getElementById('btn-restore-apply'),
  btnRestoreCancel: document.getElementById('btn-restore-cancel'),
  restoreMessage: document.getElementById('restore-message'),
  personalPoemsList: document.getElementById('personal-poems-list'),
  removeConfirm: document.getElementById('remove-confirm'),
  removeConfirmText: document.getElementById('remove-confirm-text'),
  removeAlsoAssociated: document.getElementById('remove-also-associated'),
  btnRemoveDownload: document.getElementById('btn-remove-download'),
  btnRemoveConfirm: document.getElementById('btn-remove-confirm'),
  btnRemoveCancel: document.getElementById('btn-remove-cancel'),
  personalMessage: document.getElementById('personal-message'),
  removedPoemsWrap: document.getElementById('removed-poems-wrap'),
  removedPoemsList: document.getElementById('removed-poems-list'),
  shareModal: document.getElementById('share-modal'),
  btnCloseShare: document.getElementById('btn-close-share'),
  shareCanvas: document.getElementById('share-canvas'),
  cardExcerptSelect: document.getElementById('card-excerpt-select'),
  btnDownloadCard: document.getElementById('btn-download-card'),
  btnNativeShare: document.getElementById('btn-native-share'),
  glossPopover: document.getElementById('gloss-popover'),
  glossPopTerm: document.getElementById('gloss-pop-term'),
  glossPopDef: document.getElementById('gloss-pop-def'),
  glossPopClose: document.getElementById('gloss-pop-close'),
  storageAlert: document.getElementById('storage-alert'),
  storageAlertText: document.getElementById('storage-alert-text'),
  btnStorageAlertDetails: document.getElementById('btn-storage-alert-details'),
  skipToList: document.getElementById('skip-to-list'),
  skipToReader: document.getElementById('skip-to-reader'),
  srLiveRegion: document.getElementById('sr-live-region'),
  readerScroll: document.getElementById('reader-scroll'),
  toast: document.getElementById('toast')
};

// Accessibility state & helpers (1D — P08)

function announceSR(text) {
  if (!els.srLiveRegion) return;
  els.srLiveRegion.textContent = '';
  setTimeout(() => {
    if (els.srLiveRegion) els.srLiveRegion.textContent = text;
  }, 16);
}

function prefersReducedMotion() {
  return typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function safeScrollToTop() {
  const behavior = prefersReducedMotion() ? 'auto' : 'smooth';
  try {
    window.scrollTo({ top: 0, behavior });
  } catch (err) {
    window.scrollTo(0, 0);
  }
}

function isMobileViewport() {
  return window.innerWidth <= 880;
}

function getFocusableIn(container) {
  if (!container) return [];
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');
  return Array.from(container.querySelectorAll(selector)).filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    if (el.closest('.is-hidden')) return false;
    if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return false;
    const style = getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none';
  });
}

function setBackgroundInert(modalEl, makeInert) {
  // Apply inert/aria-hidden strictly to direct siblings of the modal in <body>
  Array.from(document.body.children).forEach((child) => {
    if (child === modalEl || child.id === 'sr-live-region' || child.id === 'toast') return;
    if (child.tagName === 'SCRIPT' || child.tagName === 'STYLE') return;
    if (makeInert) {
      if (!child.hasAttribute('data-prev-aria-hidden')) {
        child.setAttribute('data-prev-aria-hidden', child.getAttribute('aria-hidden') || '');
      }
      child.inert = true;
      child.setAttribute('aria-hidden', 'true');
    } else {
      if (child.hasAttribute('data-prev-aria-hidden')) {
        const prev = child.getAttribute('data-prev-aria-hidden');
        child.removeAttribute('data-prev-aria-hidden');
        if (prev) child.setAttribute('aria-hidden', prev);
        else child.removeAttribute('aria-hidden');
      } else {
        child.removeAttribute('aria-hidden');
      }
      child.inert = false;
    }
  });
}

function openModalDialog(modalEl, initialFocusSelector, fallbackSelector) {
  if (!modalEl) return;
  closeGlossaryPopover(false);
  if (uiState.activeModalEl && uiState.activeModalEl !== modalEl) {
    closeModalDialog(uiState.activeModalEl, false);
  }
  uiState.activeModalEl = modalEl;
  uiState.activeModalReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  uiState.activeModalFallbackSelector = fallbackSelector || null;
  modalEl.classList.add('open');
  setBackgroundInert(modalEl, true);
  const preferred = initialFocusSelector ? modalEl.querySelector(initialFocusSelector) : null;
  const focusTarget = preferred || getFocusableIn(modalEl)[0] || modalEl;
  if (focusTarget && typeof focusTarget.focus === 'function') {
    focusTarget.focus();
  }
}

function closeModalDialog(modalEl, restoreFocus = true) {
  if (!modalEl) return;
  modalEl.classList.remove('open');
  if (uiState.activeModalEl === modalEl) {
    setBackgroundInert(modalEl, false);
    const returnEl = uiState.activeModalReturnFocus;
    const fallbackSel = uiState.activeModalFallbackSelector;
    uiState.activeModalEl = null;
    uiState.activeModalReturnFocus = null;
    uiState.activeModalFallbackSelector = null;
    if (restoreFocus) {
      if (returnEl && document.body.contains(returnEl) && !returnEl.closest('.is-hidden') && !returnEl.disabled) {
        returnEl.focus();
      } else if (fallbackSel) {
        const fb = document.querySelector(fallbackSel);
        if (fb && typeof fb.focus === 'function') fb.focus();
      }
    }
  }
}

function closeGlossaryPopover(restoreFocus = false) {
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

function getReaderStickyOffset() {
  const topbarEl = document.querySelector('.topbar');
  const toolbarEl = document.querySelector('.reader-toolbar');
  const topbarRect = topbarEl ? topbarEl.getBoundingClientRect() : null;
  const toolbarRect = toolbarEl ? toolbarEl.getBoundingClientRect() : null;
  const topbarBottom = topbarRect && topbarRect.height > 0 ? Math.max(0, topbarRect.bottom) : 0;
  const toolbarBottom = toolbarRect && toolbarRect.height > 0 ? Math.max(0, toolbarRect.bottom) : 0;
  return Math.ceil(Math.max(topbarBottom, toolbarBottom));
}

function focusWithoutScroll(el) {
  if (!el || typeof el.focus !== 'function') return;
  try {
    el.focus({ preventScroll: true });
  } catch {
    el.focus();
  }
}

function ensureHighlightPanelVisible() {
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

function syncHighlightPanel(opts = {}) {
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

function openHighlightPanel() {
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

function closeHighlightPanel(restoreFocus = false) {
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

function showToast(msg, kind) {
  els.toast.textContent = msg;
  els.toast.classList.toggle('toast-error', kind === 'error');
  els.toast.classList.add('show');
  if (uiState.toastTimer) clearTimeout(uiState.toastTimer);
  uiState.toastTimer = setTimeout(() => {
    els.toast.classList.remove('show');
    els.toast.classList.remove('toast-error');
  }, kind === 'error' ? 6000 : 2500);
}

// Helpers de colisão legada e catálogo no modal de dados
function renderLegacyCollisionsAlert(msgs) {
  const colIds = Object.keys(state.legacyCollisions);
  if (colIds.length > 0) {
    msgs.push(`Colisão legada detectada (${colIds.length} obra(s)): ambos os textos permanecem acessíveis; revise vínculos antes de remover.`);
  }
}

function updateStorageAlert() {
  if (!els.storageAlert || !els.storageAlertText) return;
  const badKeys = getCorruptOrInvalidKeys();
  const msgs = [];
  if (state.pendingRecoveryJournal) {
    msgs.push('Falha grave em restauração; dados anteriores preservados no registro de recuperação.');
  } else if (state.ambiguousJournal) {
    msgs.push('Existe um registro de recuperação pendente, mas os dados atuais já foram alterados posteriormente; nenhuma reversão automática foi feita.');
  } else if (state.corruptJournalRaw) {
    msgs.push('Registro de recuperação desconhecido ou ilegível preservado.');
  } else if (state.journalCleanupFailed) {
    msgs.push('Registro de recuperação concluído ainda pendente de limpeza.');
  } else if (state.otherTabLock) {
    msgs.push('Restauração em andamento em outra aba.');
  } else if (!storageHealth.available) {
    msgs.push(`Armazenamento local indisponível (${storageHealth.probeError || 'somente sessão'}).`);
  }
  if (badKeys.length > 0) {
    msgs.push(`Dados ilegíveis preservados sem sobrescrita (${badKeys.length} chave(s)).`);
  }
  if (state.catalogStatus === 'error') {
    msgs.push('Não foi possível carregar o catálogo; seus dados pessoais foram preservados. Tente recarregar.');
  } else if (state.catalogIncompatible) {
    msgs.push('Catálogo incompatível com esta versão do aplicativo; mantendo dados pessoais preservados.');
  }
  const pendingHl = state.highlightRecords.filter((r) => r.estado === 'pendente_revisao' || r.estado === 'orfao_de_verso').length;
  if (pendingHl > 0) {
    msgs.push(`${pendingHl} grifo(s) preservado(s) aguardando revisão na aba Salvos.`);
  }
  renderLegacyCollisionsAlert(msgs);
  if (state.unsavedNotes.size > 0) {
    msgs.push(`${state.unsavedNotes.size} anotação(ões) mantida(s) apenas em memória.`);
  }
  if (state.unsavedNoteDivergences.size > 0) {
    msgs.push(`Outra aba alterou ${state.unsavedNoteDivergences.size} anotação(ões) não salva(s) localmente.`);
  }
  if (state.recentRecoveryMessage && msgs.length === 0) {
    msgs.push(state.recentRecoveryMessage);
  }
  if (msgs.length > 0) {
    els.storageAlertText.textContent = msgs.join(' ');
    els.storageAlert.classList.add('visible');
  } else {
    els.storageAlertText.textContent = '';
    els.storageAlert.classList.remove('visible');
  }
}

function stopSpeech() {
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }
  state.isSpeaking = false;
  els.btnSpeak.classList.remove('active-toggle');
  els.speakLabel.textContent = 'Ouvir';
}

function toggleSpeech() {
  if (!('speechSynthesis' in window)) {
    showToast('Síntese de voz indisponível neste navegador');
    return;
  }
  if (state.isSpeaking) {
    stopSpeech();
    return;
  }
  const poem = getPoemById(state.selectedPoemId);
  if (!poem) return;
  const author = getAuthorById(poem.autorId);
  const utter = new SpeechSynthesisUtterance(`${poem.titulo}, de ${author.nome}.\n\n${poem.texto}`);
  utter.lang = 'pt-BR';
  utter.rate = 0.88;
  utter.onend = stopSpeech;
  utter.onerror = stopSpeech;
  state.isSpeaking = true;
  els.btnSpeak.classList.add('active-toggle');
  els.speakLabel.textContent = 'Parar';
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utter);
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
    const active = btn.dataset.themeBtn === state.theme;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function applyFontSize() {
  const px = FONT_SIZES[state.fontSizeIdx];
  document.documentElement.style.setProperty('--poem-font-size', `${px}px`);
  els.fontSizeLabel.textContent = `${px}px`;
  els.btnFontDec.disabled = state.fontSizeIdx === 0;
  els.btnFontInc.disabled = state.fontSizeIdx === FONT_SIZES.length - 1;
}

function applyLineHeight() {
  const item = LINE_HEIGHTS[state.lineHeightIdx];
  document.documentElement.style.setProperty('--poem-line-height', String(item.val));
  els.spacingLabel.textContent = item.label;
}

function applyGlossaryToggle() {
  document.body.classList.toggle('glossary-off', !state.glossaryOn);
  els.btnGlossary.classList.toggle('active-toggle', state.glossaryOn);
  els.btnGlossary.setAttribute('aria-pressed', state.glossaryOn ? 'true' : 'false');
}

function updateCounts() {
  els.countPoemas.textContent = String(state.poems.length);
  els.countAutores.textContent = String(state.authors.length);
  const savedSet = new Set(state.favorites);
  Object.keys(state.notes).forEach((id) => { if ((state.notes[id] || '').trim()) savedSet.add(id); });
  Object.keys(state.highlights).forEach((id) => { if (Array.isArray(state.highlights[id]) && state.highlights[id].length > 0) savedSet.add(id); });
  els.countFavoritos.textContent = String(savedSet.size);
}

function captureListFocusDescriptor() {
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

function restoreListFocusDescriptor(desc) {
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

function renderList() {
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

function renderPoemItemsHtml(list, normQuery) {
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

function renderSavedTab(normQuery) {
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

function renderAuthorsList(normQuery) {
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


function renderReader() {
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
      renderList();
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
      renderList();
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
      renderList();
      showToast('Anotação removida');
    });
  }

  if (conflictHintBtn) {
    conflictHintBtn.addEventListener('click', () => {
      if (typeof openDataModal === 'function') openDataModal('#poem-note-textarea');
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

// Share Card Canvas Renderer
function buildCardOptions() {
  const poem = getPoemById(state.selectedPoemId);
  if (!poem) return [];
  const options = [];
  const hl = (state.highlights[poem.id] || []).slice().sort((a, b) => a - b);
  const allLines = getPoemLines(poem);
  if (hl.length > 0) {
    const text = hl.map((i) => allLines[i]).filter(Boolean).join('\n');
    if (text) options.push({ label: `Versos grifados (${hl.length})`, text });
  }
  const stanzas = poem.texto.trim().split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
  stanzas.slice(0, 6).forEach((s, idx) => {
    const preview = s.split('\n')[0].slice(0, 38);
    options.push({ label: `Estrofe ${idx + 1} — "${preview}..."`, text: s });
  });
  return options;
}

function drawShareCard() {
  const poem = getPoemById(state.selectedPoemId);
  if (!poem) return;
  const author = getAuthorById(poem.autorId);
  const canvas = els.shareCanvas;
  const isStory = state.cardRatio === 'story';
  canvas.width = 1080;
  canvas.height = isStory ? 1920 : 1080;
  const ctx = canvas.getContext('2d');

  const palettes = {
    sepia: { bg: '#F6F1E5', frame: '#CBBBA0', text: '#2C241B', muted: '#685948', accent: '#8B3A2B' },
    claro: { bg: '#FAF9F6', frame: '#D5CFC3', text: '#1F1D1A', muted: '#5C574F', accent: '#7A2E22' },
    escuro: { bg: '#181614', frame: '#443C33', text: '#EAE2D0', muted: '#A59B8B', accent: '#D69B66' }
  };
  const pal = palettes[state.cardTheme] || palettes.sepia;

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Editorial double frame
  ctx.strokeStyle = pal.frame;
  ctx.lineWidth = 3;
  ctx.strokeRect(54, 54, canvas.width - 108, canvas.height - 108);
  ctx.lineWidth = 1;
  ctx.strokeRect(66, 66, canvas.width - 132, canvas.height - 132);

  // Word-wrap selected lines
  const rawText = els.cardExcerptSelect.value || getPoemLines(poem).slice(0, 4).join('\n');
  const maxWidth = canvas.width - 220;
  let fontSize = isStory ? 50 : 44;
  const rawLines = rawText.split('\n').slice(0, 12);
  if (rawLines.length > 6) fontSize = isStory ? 42 : 34;

  ctx.font = `italic ${fontSize}px "EB Garamond", Georgia, serif`;
  const wrapped = [];
  rawLines.forEach((line) => {
    const words = line.trim().split(/\s+/);
    let cur = '';
    words.forEach((w) => {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && cur) {
        wrapped.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    });
    if (cur) wrapped.push(cur);
  });

  const lineH = fontSize * 1.48;
  const blockH = wrapped.length * lineH;
  const centerY = canvas.height / 2;
  const startY = centerY - blockH / 2 - 20;

  // Top ornament
  ctx.fillStyle = pal.accent;
  ctx.font = '44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('❦', canvas.width / 2, startY - 58);

  // Verses
  ctx.fillStyle = pal.text;
  ctx.font = `400 ${fontSize}px "EB Garamond", Georgia, serif`;
  ctx.textAlign = 'center';
  wrapped.forEach((ln, i) => {
    ctx.fillText(ln, canvas.width / 2, startY + i * lineH);
  });

  // Attribution
  const attrY = startY + blockH + 54;
  ctx.fillStyle = pal.accent;
  ctx.font = '600 32px "EB Garamond", Georgia, serif';
  ctx.fillText(`— ${author.nome}`, canvas.width / 2, attrY);

  ctx.fillStyle = pal.muted;
  ctx.font = 'italic 26px "Lora", Georgia, serif';
  ctx.fillText(`${poem.titulo}`, canvas.width / 2, attrY + 42);

  // Subtle colophon
  ctx.fillStyle = pal.muted;
  ctx.font = '500 20px "Inter", sans-serif';
  ctx.fillText('PASÁRGADA • POESIA CLÁSSICA', canvas.width / 2, canvas.height - 96);
}

function openShareModal() {
  const opts = buildCardOptions();
  els.cardExcerptSelect.innerHTML = opts.map((o) => `<option value="${escapeHtml(o.text)}">${escapeHtml(o.label)}</option>`).join('');
  state.cardTheme = state.theme;
  document.querySelectorAll('[data-card-theme]').forEach((b) => {
    const active = b.dataset.cardTheme === state.cardTheme;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  document.querySelectorAll('[data-card-ratio]').forEach((b) => {
    b.setAttribute('aria-pressed', b.classList.contains('active') ? 'true' : 'false');
  });
  openModalDialog(els.shareModal, '#btn-close-share', '#btn-share-card');
  drawShareCard();
  if (document.fonts && typeof document.fonts.load === 'function') {
    const needFontLoad = CARD_FONT_SPECS.some((spec) => !document.fonts.check(spec));
    if (needFontLoad) {
      Promise.allSettled(CARD_FONT_SPECS.map((spec) => document.fonts.load(spec)).concat([document.fonts.ready])).then(() => {
        if (els.shareModal.classList.contains('open')) drawShareCard();
      });
    }
  }
}

function closeShareModal(restoreFocus = true) {
  closeModalDialog(els.shareModal, restoreFocus);
}

function selectPoem(poemId, openMobileReader) {
  stopSpeech();
  closeGlossaryPopover(false);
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
  renderReader();
  safeScrollToTop();
  if (openMobileReader && isMobileViewport()) {
    const heading = document.getElementById('poem-heading');
    if (heading) heading.focus();
  }
}

function pickRandomPoem() {
  if (state.poems.length <= 1) return;
  const candidates = state.poems.filter((p) => p.id !== state.selectedPoemId);
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  selectPoem(chosen.id, true);
  showToast(`Poema sorteado: ${chosen.titulo}`);
}

function copyCurrentPoem() {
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

// Event Listeners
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
      renderReader();
    }
    renderList();
  }
});

// Helper compartilhado para alternar grifo por toque/clique ou painel acessível
function toggleVerseHighlight(idx) {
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
  renderList();
  syncHighlightPanel();
  return { ok: true, highlighted: !wasHighlighted };
}

function openGlossaryForButton(glossEl, moveFocusToClose) {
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
    selectPoem(navBtn.dataset.navPoem, true);
    return;
  }

  // 4. Author link
  const authorLink = e.target.closest('[data-jump-author]');
  if (authorLink) {
    state.selectedAuthorId = authorLink.dataset.jumpAuthor;
    state.activeTab = 'poemas';
    state.activeTrail = 'todos';
    document.body.classList.remove('mobile-reading');
    renderList();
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
    renderList();
    renderReader();
    return;
  }
  showToast(wasFav ? 'Removido dos favoritos' : 'Salvo nos favoritos');
  updateStorageAlert();
  renderList();
  renderReader();
});

els.btnCopy.addEventListener('click', copyCurrentPoem);
els.btnRandom.addEventListener('click', pickRandomPoem);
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
els.btnShareCard.addEventListener('click', openShareModal);
els.btnCloseShare.addEventListener('click', () => closeShareModal(true));
els.shareModal.addEventListener('click', (e) => { if (e.target === els.shareModal) closeShareModal(true); });
els.cardExcerptSelect.addEventListener('change', drawShareCard);

document.querySelectorAll('[data-card-ratio]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.cardRatio = btn.dataset.cardRatio;
    document.querySelectorAll('[data-card-ratio]').forEach((b) => {
      const active = b === btn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    drawShareCard();
  });
});

document.querySelectorAll('[data-card-theme]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.cardTheme = btn.dataset.cardTheme;
    document.querySelectorAll('[data-card-theme]').forEach((b) => {
      const active = b === btn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    drawShareCard();
  });
});

els.btnDownloadCard.addEventListener('click', () => {
  const poem = getPoemById(state.selectedPoemId);
  const link = document.createElement('a');
  link.download = `pasargada-${slugify(poem.titulo)}.png`;
  link.href = els.shareCanvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast('Cartão baixado em PNG');
});

els.btnNativeShare.addEventListener('click', () => {
  const poem = getPoemById(state.selectedPoemId);
  const author = getAuthorById(poem.autorId);
  if (navigator.share && els.shareCanvas.toBlob) {
    els.shareCanvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `pasargada-${slugify(poem.titulo)}.png`, { type: 'image/png' });
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: poem.titulo, text: `${poem.titulo} — ${author.nome}`, files: [file] });
        } else {
          await navigator.share({ title: poem.titulo, text: `${els.cardExcerptSelect.value}\n\n— ${author.nome} (${poem.titulo})` });
        }
      } catch (e) {
        // User cancelled
      }
    }, 'image/png');
  } else {
    els.btnDownloadCard.click();
  }
});


function renderRestorePreview() {
  if (!uiState.activeRestoreParsed || !els.restorePreview) {
    if (els.restorePreview) els.restorePreview.classList.add('is-hidden');
    return;
  }
  const modeEl = document.querySelector('input[name="restore-mode"]:checked');
  const mode = modeEl ? modeEl.value : 'merge';
  const applyPrefs = els.restoreApplyPrefs ? els.restoreApplyPrefs.checked : false;
  const plan = planRestore(uiState.activeRestoreParsed, mode, { applyPrefs });
  const sum = plan.summary;

  const lines = [];
  lines.push(`<strong>${escapeHtml(uiState.activeRestoreParsed.formatLabel)}</strong>${uiState.activeRestoreParsed.exportDate ? ` • ${escapeHtml(uiState.activeRestoreParsed.exportDate)}` : ''}`);
  Object.keys(sum.counts).forEach((k) => {
    lines.push(`• ${escapeHtml(k)}: <strong>${escapeHtml(sum.counts[k])}</strong>`);
  });
  if (mode === 'merge') {
    lines.push(`Adições: ${sum.added.favoritos} fav., ${sum.added.grifos} grifo(s), ${sum.added.anotacoes} nota(s), ${sum.added.poemas} poema(s).`);
    if (sum.conflicts.anotacoes > 0 || sum.conflicts.poemas > 0) {
      lines.push(`Conflitos que serão preservados para revisão: ${sum.conflicts.anotacoes} anotação(ões), ${sum.conflicts.poemas} poema(s).`);
    }
  }
  if (sum.orphansAfter > 0) {
    lines.push(`Registros órfãos preservados: <strong>${sum.orphansAfter}</strong>.`);
  }
  if (sum.droppedRemoved > 0) {
    lines.push(`Aviso: ${sum.droppedRemoved} item(ns) mais antigo(s) da lixeira será(ão) descartado(s) para manter o limite FIFO de ${MAX_REMOVED_POEMS}.`);
  }
  if (sum.keptSections.length > 0) {
    lines.push(`Seções ausentes/não selecionadas (serão mantidas): ${escapeHtml(sum.keptSections.join(', '))}.`);
  }
  if (!plan.ok) {
    lines.push(`<div class="msg-error visible" style="margin-top:6px;"><strong>Resultado excede os limites de validação:</strong> ${escapeHtml(plan.errors.join(' | '))}</div>`);
  }
  if (state.restorePreviewStale) {
    lines.push('<span style="color:#b45309;font-weight:600;">Atenção: os dados locais foram alterados desde esta prévia. Clique em "Aplicar restauração" para atualizar e revisar novamente.</span>');
  }

  els.restorePreviewContent.innerHTML = lines.map((l) => `<div style="margin-bottom:3px;">${l}</div>`).join('');
  els.restoreMergeOptions.classList.toggle('is-hidden', mode !== 'merge' || !('preferencias' in uiState.activeRestoreParsed.sections));
  els.restoreReplaceOptions.classList.toggle('is-hidden', mode !== 'replace');

  if (!plan.ok) {
    els.btnRestoreApply.disabled = true;
  } else if (mode === 'replace') {
    const warnParts = [`Serão substituídas: ${sum.affectedSections.join(', ') || 'nenhuma'}.`];
    if (state.unsavedNotes.size > 0 && ('anotacoes' in uiState.activeRestoreParsed.sections)) {
      warnParts.push(`Atenção: ${state.unsavedNotes.size} anotação(ões) não salva(s) em memória serão descartadas.`);
    }
    els.restoreReplaceWarning.textContent = warnParts.join(' ');
    els.btnRestoreApply.disabled = !els.restoreConfirmReplace.checked;
  } else {
    els.btnRestoreApply.disabled = false;
  }
  els.restorePreview.classList.remove('is-hidden');
}

function renderDataModal() {
  if (!els.dataSummary) return;
  const hlCount = Math.max(countHighlightVerses(state.highlights), state.highlightRecords.length);
  const hlPoemsSet = new Set(Object.keys(state.highlights).filter((k) => Array.isArray(state.highlights[k]) && state.highlights[k].length > 0));
  state.highlightRecords.forEach((r) => hlPoemsSet.add(r.obra_id));
  const hlPoemsCount = hlPoemsSet.size;
  const edNotesCount = Object.values(state.editionNotes).reduce((acc, m) => acc + (m ? Object.keys(m).length : 0), 0);
  const confCount = Object.keys(state.conflicts.anotacoes).length + Object.keys(state.conflicts.poemas_pessoais).length;

  els.dataSummary.innerHTML = `
    <div class="data-summary-item"><strong>${state.favorites.size}</strong>Favoritos</div>
    <div class="data-summary-item"><strong>${hlPoemsCount} / ${hlCount}</strong>Poemas / grifos</div>
    <div class="data-summary-item"><strong>${Object.keys(state.notes).length + edNotesCount}</strong>Anotações</div>
    <div class="data-summary-item"><strong>${state.customPoems.length}</strong>Poemas pessoais</div>
    <div class="data-summary-item"><strong>${confCount}</strong>Conflitos pendentes</div>
    <div class="data-summary-item"><strong>${state.removedPoems.length}</strong>Removidos recentes</div>
  `;

  const badKeys = getCorruptOrInvalidKeys();
  const statusMsgs = [];
  let statusKind = 'ok';
  if (state.pendingRecoveryJournal) {
    statusMsgs.push('Falha grave em restauração; dados anteriores preservados no registro de recuperação.');
    statusKind = 'error';
  } else if (state.ambiguousJournal) {
    statusMsgs.push('Existe um registro de recuperação pendente, mas os dados atuais já foram alterados posteriormente; nenhuma reversão automática foi feita.');
    statusKind = 'warn';
  } else if (state.corruptJournalRaw) {
    statusMsgs.push('Registro de recuperação desconhecido ou ilegível preservado (não alterado automaticamente).');
    statusKind = 'warn';
  } else if (state.journalCleanupFailed) {
    statusMsgs.push('Registro de recuperação concluído ainda pendente de limpeza.');
    statusKind = 'warn';
  } else if (!storageHealth.available) {
    statusMsgs.push(`Armazenamento local indisponível (${storageHealth.probeError || 'somente sessão'}).`);
    statusKind = 'error';
  } else {
    statusMsgs.push('Armazenamento local disponível.');
  }
  if (badKeys.length > 0) {
    statusMsgs.push(`Dados ilegíveis em: ${badKeys.join(', ')} (preservados sem sobrescrita silenciosa).`);
    statusKind = statusKind === 'error' ? 'error' : 'warn';
  }
  if (state.otherTabLock) {
    statusMsgs.push('Restauração em andamento em outra aba.');
    statusKind = 'warn';
  }
  if (state.catalogIncompatible) {
    statusMsgs.push('Catálogo recebido é incompatível com esta versão; mantendo poemas carregados.');
    statusKind = statusKind === 'error' ? 'error' : 'warn';
  }
  if (state.recentRecoveryMessage) {
    statusMsgs.push(state.recentRecoveryMessage);
  }
  setSectionMsg(els.storageStatus, statusMsgs.join(' '), statusKind);
  if (els.offlineStatus) {
    if (state.updateActivatedPendingReload) {
      setSectionMsg(els.offlineStatus, 'Nova versão ativada em segundo plano; recarregue esta aba para aplicar.', 'warn');
    } else if (state.offlineReady && state.offlineInfo) {
      setSectionMsg(els.offlineStatus, `Pronto para uso offline (v${state.offlineInfo.appVersion || APP_VERSION} • ${state.offlineInfo.assetCount}/${state.offlineInfo.expectedAssetCount} recursos em cache).`, 'ok');
    } else if ('serviceWorker' in navigator) {
      setSectionMsg(els.offlineStatus, 'Preparando recursos offline...', 'warn');
    } else {
      setSectionMsg(els.offlineStatus, 'Uso offline indisponível neste navegador.', 'warn');
    }
  }

  els.btnDownloadRecovery.classList.toggle('is-hidden', !state.pendingRecoveryJournal && !state.ambiguousJournal);
  els.btnDownloadCorruptJournal.classList.toggle('is-hidden', !state.corruptJournalRaw);
  els.btnDownloadQuarantine.classList.toggle('is-hidden', Object.keys(state.quarantine).length === 0 && badKeys.length === 0);
  if (els.btnRetryJournalCleanup) {
    els.btnRetryJournalCleanup.classList.toggle('is-hidden', !state.journalCleanupFailed);
  }
  if (els.btnDismissAmbiguousJournal) {
    els.btnDismissAmbiguousJournal.classList.toggle('is-hidden', !state.ambiguousJournal);
  }

  // Operações pendentes (notas não salvas)
  if (state.unsavedNotes.size > 0) {
    els.pendingOps.classList.remove('is-hidden');
    els.pendingOps.innerHTML = `<div class="msg-warn visible"><strong>${state.unsavedNotes.size} anotação(ões) não salva(s) em memória.</strong> <button type="button" id="btn-retry-pending" class="text-btn">Tentar salvar todas</button></div>`;
    const retryPendingBtn = document.getElementById('btn-retry-pending');
    if (retryPendingBtn) {
      retryPendingBtn.addEventListener('click', () => {
        const res = writeKey(STORAGE_KEYS.notes, state.notes);
        if (res.ok) {
          state.unsavedNotes.clear();
          showToast('Anotações pendentes salvas');
        } else {
          showToast(`Falha ao salvar anotações: ${describeStorageError(res)}`, 'error');
        }
        updateStorageAlert();
        renderReader();
        renderDataModal();
      });
    }
  } else {
    els.pendingOps.classList.add('is-hidden');
    els.pendingOps.innerHTML = '';
  }

  // Conflitos
  const confHtml = [];
  Object.keys(state.conflicts.anotacoes).forEach((id) => {
    const versions = state.conflicts.anotacoes[id];
    versions.forEach((txt, idx) => {
      confHtml.push(`
        <div class="conflict-item">
          <div><strong>Conflito de anotação</strong> (${escapeHtml(id)})</div>
          <div style="margin-top:4px;">Atual: <em>${escapeHtml((state.notes[id] || '').slice(0, 140))}</em></div>
          <div style="margin-top:2px;">Backup: <em>${escapeHtml(txt.slice(0, 140))}</em></div>
          <div class="modal-row" style="margin-top:6px;">
            <button type="button" class="text-btn" data-resolve-conflict="1" data-kind="note" data-id="${escapeHtml(id)}" data-idx="${idx}" data-action="keep">Manter atual</button>
            <button type="button" class="text-btn" data-resolve-conflict="1" data-kind="note" data-id="${escapeHtml(id)}" data-idx="${idx}" data-action="use-backup">Usar backup</button>
            <button type="button" class="text-btn" data-resolve-conflict="1" data-kind="note" data-id="${escapeHtml(id)}" data-idx="${idx}" data-action="join">Unir ambas</button>
          </div>
        </div>
      `);
    });
  });
  Object.keys(state.conflicts.poemas_pessoais).forEach((id) => {
    const versions = state.conflicts.poemas_pessoais[id];
    versions.forEach((p, idx) => {
      confHtml.push(`
        <div class="conflict-item">
          <div><strong>Conflito de poema pessoal</strong> (${escapeHtml(p.titulo)} — ${escapeHtml(p.autor)})</div>
          <div style="margin-top:2px;">Versão do backup: ${escapeHtml(String(p.texto).slice(0, 120))}</div>
          <div class="modal-row" style="margin-top:6px;">
            <button type="button" class="text-btn" data-resolve-conflict="1" data-kind="poem" data-id="${escapeHtml(id)}" data-idx="${idx}" data-action="keep">Manter atual</button>
            <button type="button" class="text-btn" data-resolve-conflict="1" data-kind="poem" data-id="${escapeHtml(id)}" data-idx="${idx}" data-action="use-backup">Usar backup</button>
          </div>
        </div>
      `);
    });
  });
  els.conflictsList.innerHTML = confHtml.join('');

  renderPersonalPoemsSection();
}

function renderPersonalPoemsSection() {
  if (!els.personalPoemsList) return;
  if (state.customPoems.length === 0) {
    els.personalPoemsList.innerHTML = '<p style="margin:0;color:var(--text-muted);">Nenhum poema pessoal importado.</p>';
  } else {
    els.personalPoemsList.innerHTML = state.customPoems.map((p) => {
      const id = getPoemIdFromRaw(p);
      const assoc = getPoemAssociations(id);
      const collision = getOfficialCollision(id);
      const badges = [];
      if (assoc.isFav) badges.push('favorito');
      if (assoc.hlCount > 0) badges.push(`${assoc.hlCount} grifo(s)`);
      if (assoc.hasNote) badges.push('anotação');
      if (collision === 'catalogo') badges.push('colide com poema oficial');
      return `
        <div class="personal-poem-item" data-personal-poem-id="${escapeHtml(id)}">
          <div>
            <div style="font-weight:600;color:var(--text-primary);">${escapeHtml(p.titulo)}</div>
            <div>${escapeHtml(p.autor)}${badges.length ? ` • ${escapeHtml(badges.join(', '))}` : ''}</div>
          </div>
          <button type="button" class="text-btn" data-remove-personal="${escapeHtml(id)}">Remover</button>
        </div>
      `;
    }).join('');
  }

  if (state.removedPoems.length > 0 && els.removedPoemsWrap && els.removedPoemsList) {
    els.removedPoemsWrap.classList.remove('is-hidden');
    els.removedPoemsList.innerHTML = state.removedPoems.map((item, idx) => `
      <div class="removed-poem-item">
        <div>
          <div style="font-weight:600;color:var(--text-primary);">${escapeHtml(item.poema.titulo)}</div>
          <div>${escapeHtml(item.poema.autor)}</div>
        </div>
        <button type="button" class="text-btn" data-restore-removed="${idx}">Restaurar</button>
      </div>
    `).join('');
  } else if (els.removedPoemsWrap) {
    els.removedPoemsWrap.classList.add('is-hidden');
    if (els.removedPoemsList) els.removedPoemsList.innerHTML = '';
  }
}

function openDataModal(fallbackSelector) {
  renderDataModal();
  openModalDialog(els.dataModal, '#btn-close-modal', fallbackSelector || '#btn-data-modal');
}

function closeDataModal(restoreFocus = true) {
  closeModalDialog(els.dataModal, restoreFocus);
}

// Data Modal events
els.btnDataModal.addEventListener('click', () => openDataModal('#btn-data-modal'));
els.btnCloseModal.addEventListener('click', () => closeDataModal(true));
els.dataModal.addEventListener('click', (e) => { if (e.target === els.dataModal) closeDataModal(true); });

els.btnDownloadRecovery.addEventListener('click', () => {
  const journal = state.pendingRecoveryJournal || state.ambiguousJournal;
  if (!journal) return;
  const payload = buildBackupFromSnapshot(journal.snapshot);
  downloadJsonFile(`pasargada-recuperacao-${new Date().toISOString().slice(0, 10)}.json`, payload);
  showToast('Dados anteriores baixados para recuperação');
});

els.btnDownloadCorruptJournal.addEventListener('click', () => {
  if (!state.corruptJournalRaw) return;
  downloadJsonFile(`pasargada-registro-bruto-${new Date().toISOString().slice(0, 10)}.json`, state.corruptJournalRaw);
});

els.btnDownloadQuarantine.addEventListener('click', () => {
  downloadJsonFile(`pasargada-dados-ilegiveis-${new Date().toISOString().slice(0, 10)}.json`, collectUnreadableMap());
});

if (els.btnRetryJournalCleanup) {
  els.btnRetryJournalCleanup.addEventListener('click', () => {
    const cleanup = finalizeJournalCleanup(state.journalCleanupJournal);
    if (cleanup.ok) {
      state.recentRecoveryMessage = '';
      showToast(cleanup.method === 'removed' ? 'Registro de recuperação removido' : 'Registro marcado como concluído');
    } else {
      showToast(`Não foi possível limpar o registro: ${cleanup.error || 'falha de armazenamento'}`, 'error');
    }
    updateStorageAlert();
    renderDataModal();
  });
}

if (els.btnDismissAmbiguousJournal) {
  els.btnDismissAmbiguousJournal.addEventListener('click', () => {
    if (!state.ambiguousJournal) return;
    const cleanup = finalizeJournalCleanup(state.ambiguousJournal);
    if (cleanup.ok) {
      state.ambiguousJournal = null;
      state.recentRecoveryMessage = '';
      showToast('Registro pendente descartado; seus dados atuais foram mantidos');
    } else {
      showToast(`Não foi possível descartar o registro: ${cleanup.error || 'falha de armazenamento'}`, 'error');
    }
    updateStorageAlert();
    renderDataModal();
  });
}

els.conflictsList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-resolve-conflict]');
  if (!btn) return;
  const kind = btn.dataset.kind;
  const id = btn.dataset.id;
  const idx = Number(btn.dataset.idx);
  const action = btn.dataset.action;

  const nextConf = {
    anotacoes: createNullMap(),
    poemas_pessoais: createNullMap()
  };
  Object.keys(state.conflicts.anotacoes).forEach((k) => { nextConf.anotacoes[k] = state.conflicts.anotacoes[k].slice(); });
  Object.keys(state.conflicts.poemas_pessoais).forEach((k) => { nextConf.poemas_pessoais[k] = state.conflicts.poemas_pessoais[k].slice(); });

  if (kind === 'note') {
    const list = nextConf.anotacoes[id];
    if (!list || list[idx] === undefined) return;
    const backupTxt = list[idx];
    const prevNote = Object.prototype.hasOwnProperty.call(state.notes, id) ? state.notes[id] : null;
    if (action !== 'keep') {
      const nextVal = action === 'use-backup'
        ? backupTxt
        : (prevNote ? `${prevNote}\n\n— Versão do backup —\n${backupTxt}` : backupTxt);
      state.notes[id] = nextVal;
      const nRes = writeKey(STORAGE_KEYS.notes, state.notes);
      if (!nRes.ok) {
        if (prevNote === null) delete state.notes[id];
        else state.notes[id] = prevNote;
        showToast(`Erro ao resolver conflito: ${describeStorageError(nRes)}`, 'error');
        return;
      }
    }
    list.splice(idx, 1);
    if (list.length === 0) delete nextConf.anotacoes[id];
    const cRes = writeKey(AUX_KEYS.conflicts, nextConf);
    if (!cRes.ok) {
      showToast(`Erro ao atualizar lista de conflitos: ${describeStorageError(cRes)}`, 'error');
      return;
    }
    state.conflicts = nextConf;
    showToast('Conflito de anotação resolvido');
  } else if (kind === 'poem') {
    const list = nextConf.poemas_pessoais[id];
    if (!list || list[idx] === undefined) return;
    const backupPoem = list[idx];
    const prevCustom = state.customPoems.slice();
    if (action === 'use-backup') {
      const nextCustom = prevCustom.slice();
      const pos = nextCustom.findIndex((p) => getPoemIdFromRaw(p) === id);
      if (pos >= 0) nextCustom[pos] = backupPoem;
      else nextCustom.push(backupPoem);
      const pRes = writeKey(STORAGE_KEYS.customPoems, nextCustom);
      if (!pRes.ok) {
        showToast(`Erro ao atualizar poema: ${describeStorageError(pRes)}`, 'error');
        return;
      }
      state.customPoems = nextCustom;
      rebuildPoems();
    }
    list.splice(idx, 1);
    if (list.length === 0) delete nextConf.poemas_pessoais[id];
    const cRes = writeKey(AUX_KEYS.conflicts, nextConf);
    if (!cRes.ok) {
      showToast(`Erro ao atualizar lista de conflitos: ${describeStorageError(cRes)}`, 'error');
      return;
    }
    state.conflicts = nextConf;
    showToast('Conflito de poema resolvido');
  }
  renderList();
  renderReader();
  renderDataModal();
});

// Export Backup v3
els.btnExportBackup.addEventListener('click', () => {
  const payload = buildBackupPayload();
  const filename = `pasargada-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const pretty = JSON.stringify(payload, null, 2);
  const prettyBytes = getUtf8ByteLength(pretty);
  let exportText = pretty;
  let msgKind = 'ok';
  let extraNote = '';
  if (prettyBytes <= MAX_BACKUP_BYTES) {
    if (els.btnExportBackupLite) els.btnExportBackupLite.classList.add('is-hidden');
  } else {
    const compact = JSON.stringify(payload);
    const compactBytes = getUtf8ByteLength(compact);
    exportText = compact;
    msgKind = 'warn';
    if (compactBytes <= MAX_BACKUP_BYTES) {
      extraNote = ` Exportado em formato compacto (${compactBytes} bytes) para caber no limite de restauração.`;
      if (els.btnExportBackupLite) els.btnExportBackupLite.classList.add('is-hidden');
    } else {
      extraNote = ` Atenção: o arquivo compacto tem ${compactBytes} bytes e excede o limite de restauração direta (${MAX_BACKUP_BYTES} bytes). Você pode usar "Exportar versão reduzida" (sem dados ilegíveis/lixeira) para restaurar neste app.`;
      if (els.btnExportBackupLite) els.btnExportBackupLite.classList.remove('is-hidden');
    }
  }
  downloadJsonFile(filename, exportText);
  const msg = `Backup exportado (${filename}): ${payload.dados.favoritos.length} fav., ${countHighlightVerses(payload.dados.versos_grifados)} grifo(s), ${Object.keys(payload.dados.anotacoes).length} nota(s), ${payload.dados.poemas_pessoais.length} poema(s) pessoal(is), ${payload.dados.poemas_removidos.length} removido(s).${extraNote}`;
  setSectionMsg(els.exportMessage, msg, msgKind);
  showToast(msgKind === 'warn' ? 'Backup exportado com aviso de tamanho' : 'Backup completo baixado');
});

if (els.btnExportBackupLite) {
  els.btnExportBackupLite.addEventListener('click', () => {
    const payload = buildBackupPayload({ lite: true });
    const filename = `pasargada-backup-reduzido-${new Date().toISOString().slice(0, 10)}.json`;
    const compact = JSON.stringify(payload);
    const bytes = getUtf8ByteLength(compact);
    downloadJsonFile(filename, compact);
    const fits = bytes <= MAX_BACKUP_BYTES;
    const msg = fits
      ? `Backup reduzido exportado (${filename}, ${bytes} bytes), sem dados ilegíveis e sem lixeira.`
      : `Backup reduzido exportado (${filename}, ${bytes} bytes), ainda acima do limite de ${MAX_BACKUP_BYTES} bytes.`;
    setSectionMsg(els.exportMessage, msg, fits ? 'ok' : 'warn');
    showToast('Backup reduzido baixado');
  });
}

// Restore Backup
function handleAnalyzeBackupText(text) {
  const res = parseBackupText(text);
  if (!res.ok) {
    uiState.activeRestoreParsed = null;
    uiState.activeRestorePreviewFingerprint = null;
    state.restorePreviewStale = false;
    els.restorePreview.classList.add('is-hidden');
    setSectionMsg(els.restoreMessage, `Backup rejeitado sem alterar dados: ${res.errors.join(' | ')}`, 'error');
    return;
  }
  uiState.activeRestoreParsed = res;
  uiState.activeRestorePreviewFingerprint = computeLocalStateFingerprint();
  state.restorePreviewStale = false;
  els.restoreConfirmReplace.checked = false;
  els.restoreApplyPrefs.checked = false;
  setSectionMsg(els.restoreMessage, '', 'ok');
  renderRestorePreview();
}

els.btnRestoreFile.addEventListener('click', () => els.restoreFileInput.click());
els.restoreFileInput.addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (file.size > MAX_BACKUP_BYTES) {
    uiState.activeRestoreParsed = null;
    els.restorePreview.classList.add('is-hidden');
    setSectionMsg(els.restoreMessage, `Arquivo excede o limite de ${MAX_BACKUP_BYTES} bytes.`, 'error');
    els.restoreFileInput.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    handleAnalyzeBackupText(String(reader.result || ''));
    els.restoreFileInput.value = '';
  };
  reader.readAsText(file, 'utf-8');
});

els.btnRestoreAnalyze.addEventListener('click', () => {
  handleAnalyzeBackupText(els.restorePasteInput.value);
});

document.querySelectorAll('input[name="restore-mode"]').forEach((r) => {
  r.addEventListener('change', renderRestorePreview);
});
els.restoreApplyPrefs.addEventListener('change', renderRestorePreview);
els.restoreConfirmReplace.addEventListener('change', renderRestorePreview);
els.btnRestoreBackupBefore.addEventListener('click', () => els.btnExportBackup.click());

els.btnRestoreCancel.addEventListener('click', () => {
  uiState.activeRestoreParsed = null;
  uiState.activeRestorePreviewFingerprint = null;
  state.restorePreviewStale = false;
  els.restorePreview.classList.add('is-hidden');
  setSectionMsg(els.restoreMessage, 'Restauração cancelada; nenhum dado foi alterado.', 'ok');
});

els.btnRestoreApply.addEventListener('click', () => {
  if (!uiState.activeRestoreParsed) return;
  const currentFp = computeLocalStateFingerprint();
  if (uiState.activeRestorePreviewFingerprint !== null && currentFp !== uiState.activeRestorePreviewFingerprint) {
    uiState.activeRestorePreviewFingerprint = currentFp;
    state.restorePreviewStale = false;
    els.restoreConfirmReplace.checked = false;
    renderRestorePreview();
    setSectionMsg(els.restoreMessage, 'Os dados locais mudaram desde a geração da prévia. A prévia foi atualizada; revise e confirme novamente.', 'warn');
    showToast('Dados locais mudaram — prévia atualizada', 'error');
    return;
  }
  const modeEl = document.querySelector('input[name="restore-mode"]:checked');
  const mode = modeEl ? modeEl.value : 'merge';
  if (mode === 'replace' && !els.restoreConfirmReplace.checked) {
    setSectionMsg(els.restoreMessage, 'Marque a confirmação antes de substituir dados existentes.', 'warn');
    return;
  }
  const plan = planRestore(uiState.activeRestoreParsed, mode, { applyPrefs: els.restoreApplyPrefs.checked });
  const result = applyRestore(plan);
  if (!result.ok) {
    setSectionMsg(els.restoreMessage, result.reason, 'error');
    showToast(result.reason, 'error');
    renderDataModal();
    return;
  }
  uiState.activeRestoreParsed = null;
  uiState.activeRestorePreviewFingerprint = null;
  state.restorePreviewStale = false;
  els.restorePreview.classList.add('is-hidden');
  els.restorePasteInput.value = '';
  const sum = plan.summary;
  const msg = result.empty
    ? 'Nenhuma seção selecionada para aplicar.'
    : `Restauração concluída (${mode === 'replace' ? 'substituição' : 'mesclagem'}). Favoritos: ${sum.added.favoritos}, grifos: ${sum.added.grifos}, notas: ${sum.added.anotacoes}, poemas: ${sum.added.poemas}${sum.conflicts.anotacoes || sum.conflicts.poemas ? ` • Conflitos: ${sum.conflicts.anotacoes} nota(s), ${sum.conflicts.poemas} poema(s)` : ''}.${result.warnCleanup || ''}`;
  setSectionMsg(els.restoreMessage, msg, result.warnCleanup ? 'warn' : 'ok');
  showToast('Restauração concluída');
  renderDataModal();
});

// Import Poems (JSON)
els.btnImportJson.addEventListener('click', () => els.jsonFileInput.click());

function importPoemsFromRawText(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    setSectionMsg(els.importMessage, 'Cole ou selecione o JSON antes de importar.', 'warn');
    return { ok: false, added: 0 };
  }
  const byteLen = getUtf8ByteLength(rawText);
  if (byteLen > MAX_BACKUP_BYTES) {
    setSectionMsg(els.importMessage, `Arquivo excede o limite de ${MAX_BACKUP_BYTES} bytes (atual: ${byteLen} bytes).`, 'error');
    return { ok: false, added: 0 };
  }
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    setSectionMsg(els.importMessage, 'Conteúdo JSON inválido.', 'error');
    showToast('Conteúdo JSON inválido', 'error');
    return { ok: false, added: 0 };
  }
  if (hasDangerousKey(parsed)) {
    setSectionMsg(els.importMessage, 'Propriedades perigosas não permitidas no JSON.', 'error');
    return { ok: false, added: 0 };
  }
  if (looksLikeBackupObject(parsed)) {
    const msg = 'Este arquivo é um backup; use a seção "Restaurar backup" acima.';
    setSectionMsg(els.importMessage, msg, 'warn');
    showToast(msg, 'error');
    return { ok: false, added: 0 };
  }
  const items = Array.isArray(parsed) ? parsed : [parsed];
  if (items.length > MAX_POEMS_LIST) {
    setSectionMsg(els.importMessage, `Limite excedido: máximo de ${MAX_POEMS_LIST} poemas por importação.`, 'error');
    return { ok: false, added: 0 };
  }
  const valid = [];
  for (let i = 0; i < items.length; i++) {
    const check = sanitizePoemRecord(items[i], `poema[${i}]`, { preserveExtras: true });
    if (!check.ok) {
      setSectionMsg(els.importMessage, `Importação rejeitada: ${check.error}`, 'error');
      return { ok: false, added: 0 };
    }
    valid.push(check.value);
  }
  const nextCustom = state.customPoems.slice();
  const existingIds = new Set([
    ...state.poems.map((p) => p.id),
    ...nextCustom.map((x) => getPoemIdFromRaw(x))
  ]);
  let added = 0;
  let existing = 0;
  valid.forEach((p) => {
    const personalId = makePersonalPoemId(p, existingIds);
    const alreadyPersonal = nextCustom.some((x) => getPoemIdFromRaw(x) === personalId || (poemsEqualCanonical(x, p)));
    if (!alreadyPersonal) {
      const stored = Object.assign({}, p, { id: personalId });
      nextCustom.push(stored);
      existingIds.add(personalId);
      added += 1;
    } else {
      existing += 1;
    }
  });
  if (added > 0) {
    const res = writeKey(STORAGE_KEYS.customPoems, nextCustom);
    if (!res.ok) {
      const msg = `Erro ao salvar poemas importados: ${describeStorageError(res)}`;
      setSectionMsg(els.importMessage, msg, 'error');
      showToast(msg, 'error');
      updateStorageAlert();
      return { ok: false, added: 0 };
    }
    state.customPoems = nextCustom;
    rebuildPoems();
  }
  const msg = `${added} novo(s), ${existing} já existente(s).`;
  setSectionMsg(els.importMessage, msg, 'ok');
  return { ok: true, added, existing };
}

els.jsonFileInput.addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (file.size > MAX_BACKUP_BYTES) {
    setSectionMsg(els.importMessage, `Arquivo excede o limite de ${MAX_BACKUP_BYTES} bytes.`, 'error');
    els.jsonFileInput.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const res = importPoemsFromRawText(String(reader.result || ''));
    if (res.ok && res.added > 0) {
      renderList();
      renderReader();
      renderDataModal();
      closeDataModal(true);
      showToast(`${res.added} poema(s) importado(s)`);
    } else if (res.ok) {
      showToast('Nenhum poema novo encontrado');
    }
    els.jsonFileInput.value = '';
  };
  reader.readAsText(file, 'utf-8');
});

els.btnImportPaste.addEventListener('click', () => {
  const res = importPoemsFromRawText(els.jsonPasteInput.value);
  if (res.ok && res.added > 0) {
    renderList();
    renderReader();
    renderDataModal();
    els.jsonPasteInput.value = '';
    closeDataModal(true);
    showToast(`${res.added} poema(s) importado(s)`);
  } else if (res.ok) {
    showToast('Nenhum poema novo encontrado');
  }
});

// Personal Poems Management (remove with confirm, local trash FIFO 20, restore)
els.personalPoemsList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-remove-personal]');
  if (!btn) return;
  const id = btn.dataset.removePersonal;
  const poem = state.customPoems.find((p) => getPoemIdFromRaw(p) === id);
  if (!poem) return;
  uiState.pendingRemovePoemId = id;
  const assoc = getPoemAssociations(id);
  const collision = getOfficialCollision(id);
  const parts = [];
  if (assoc.isFav) parts.push('1 favorito');
  if (assoc.hlCount > 0) parts.push(`${assoc.hlCount} grifo(s)`);
  if (assoc.hasNote) parts.push('1 anotação');
  let assocText = parts.length > 0
    ? `Registros associados: ${parts.join(', ')}. Se a opção abaixo ficar desmarcada, eles serão preservados como órfãos.`
    : 'Nenhum favorito, grifo ou anotação associado.';
  if (collision) {
    assocText = 'Este ID colide com um poema oficial do catálogo. Por segurança, favoritos, grifos e anotações associados NÃO serão removidos.';
  }
  els.removeConfirmText.innerHTML = `<strong>Remover "${escapeHtml(poem.titulo)}"</strong> (${escapeHtml(poem.autor)})?<div style="margin-top:4px;">${escapeHtml(assocText)}</div>`;
  els.removeAlsoAssociated.checked = false;
  els.removeAlsoAssociated.disabled = Boolean(collision);
  els.removeConfirm.classList.remove('is-hidden');
  setSectionMsg(els.personalMessage, '', 'ok');
});

els.btnRemoveCancel.addEventListener('click', () => {
  uiState.pendingRemovePoemId = null;
  els.removeConfirm.classList.add('is-hidden');
});

els.btnRemoveDownload.addEventListener('click', () => {
  if (!uiState.pendingRemovePoemId) return;
  const poem = state.customPoems.find((p) => getPoemIdFromRaw(p) === uiState.pendingRemovePoemId);
  if (!poem) return;
  downloadJsonFile(`pasargada-poema-${slugify(poem.titulo)}.json`, [poem]);
  showToast('Poema baixado em JSON');
});

els.btnRemoveConfirm.addEventListener('click', () => {
  if (!uiState.pendingRemovePoemId) return;
  const id = uiState.pendingRemovePoemId;
  const idx = state.customPoems.findIndex((p) => getPoemIdFromRaw(p) === id);
  if (idx === -1) {
    uiState.pendingRemovePoemId = null;
    els.removeConfirm.classList.add('is-hidden');
    return;
  }
  const poem = state.customPoems[idx];
  const prevRemoved = state.removedPoems.slice();
  const nextRemoved = [{ poema: poem, removido_em: new Date().toISOString() }].concat(prevRemoved);
  while (nextRemoved.length > MAX_REMOVED_POEMS) nextRemoved.pop();

  // 1. Gravar na lixeira local primeiro; se falhar, abortar
  const trashRes = writeKey(AUX_KEYS.removedPoems, nextRemoved);
  if (!trashRes.ok) {
    const msg = `Remoção abortada: não foi possível guardar cópia para recuperação (${describeStorageError(trashRes)}).`;
    setSectionMsg(els.personalMessage, msg, 'error');
    showToast(msg, 'error');
    updateStorageAlert();
    return;
  }

  // 2. Gravar lista de poemas pessoais sem o item; se falhar, reverter lixeira e reportar se rollback também falhar
  const nextCustom = state.customPoems.filter((_, i) => i !== idx);
  const customRes = writeKey(STORAGE_KEYS.customPoems, nextCustom);
  if (!customRes.ok) {
    const rbRes = writeKey(AUX_KEYS.removedPoems, prevRemoved);
    if (!rbRes.ok) {
      loadSingleKeyIntoState(AUX_KEYS.removedPoems);
      renderDataModal();
    }
    const rbWarn = rbRes.ok ? '' : ' Além disso, uma cópia permaneceu em "Removidos recentemente" porque não foi possível reverter a lixeira.';
    const msg = `Remoção abortada: erro ao atualizar poemas pessoais (${describeStorageError(customRes)}).${rbWarn}`;
    setSectionMsg(els.personalMessage, msg, 'error');
    showToast(msg, 'error');
    updateStorageAlert();
    return;
  }

  state.removedPoems = nextRemoved;
  state.customPoems = nextCustom;

  const collision = getOfficialCollision(id);
  const assocWarnings = [];

  // Preservar contexto de migração do poema pessoal removido se não colidir com oficial
  if (!collision && (state.favorites.has(id) || Object.prototype.hasOwnProperty.call(state.highlights, id) || Object.prototype.hasOwnProperty.call(state.notes, id))) {
    const lines = String(poem.texto || '').split('\n');
    const snapMeta = mergeMigrationContext(state.migrationMeta, {
      esquema_ids: 'slug(autor)-slug(titulo)',
      poemas: {
        [id]: {
          titulo: poem.titulo,
          autor: poem.autor,
          id_legado: id,
          origem: 'pessoal',
          orfao: true,
          versao_texto: fnv1a32(poem.texto),
          total_versos: lines.length
        }
      },
      grifos: Array.isArray(state.highlights[id])
        ? state.highlights[id].map((vIdx) => ({
            poema_id: id,
            indice: vIdx,
            texto_verso: lines[vIdx] !== undefined ? lines[vIdx] : null
          }))
        : []
    }, 'merge');
    const mRes = writeKey(AUX_KEYS.migrationMeta, snapMeta);
    if (mRes.ok) state.migrationMeta = snapMeta;
    else assocWarnings.push('metadados de migração');
  }

  if (els.removeAlsoAssociated.checked && !collision) {
    if (state.favorites.has(id)) {
      const nextFavs = Array.from(state.favorites).filter((x) => x !== id);
      const fRes = writeKey(STORAGE_KEYS.favorites, nextFavs);
      if (fRes.ok) state.favorites = new Set(nextFavs);
      else assocWarnings.push('favorito');
    }
    if (Object.prototype.hasOwnProperty.call(state.highlights, id)) {
      const nextHl = createNullMap();
      Object.keys(state.highlights).forEach((k) => { if (k !== id) nextHl[k] = state.highlights[k]; });
      const hRes = writeKey(STORAGE_KEYS.highlights, nextHl);
      if (hRes.ok) state.highlights = nextHl;
      else assocWarnings.push('grifos');
    }
    if (Object.prototype.hasOwnProperty.call(state.notes, id)) {
      const nextNotes = createNullMap();
      Object.keys(state.notes).forEach((k) => { if (k !== id) nextNotes[k] = state.notes[k]; });
      const nRes = writeKey(STORAGE_KEYS.notes, nextNotes);
      if (nRes.ok) {
        state.notes = nextNotes;
        state.unsavedNotes.delete(id);
        state.unsavedNoteDivergences.delete(id);
      } else {
        assocWarnings.push('anotação');
      }
    }
  }

  uiState.pendingRemovePoemId = null;
  els.removeConfirm.classList.add('is-hidden');
  rebuildPoems();
  renderList();
  renderReader();
  renderDataModal();
  updateStorageAlert();

  if (assocWarnings.length > 0) {
    setSectionMsg(els.personalMessage, `Poema removido, mas não foi possível remover: ${assocWarnings.join(', ')}.`, 'warn');
  } else {
    setSectionMsg(els.personalMessage, `Poema "${poem.titulo}" removido. Você pode restaurá-lo em "Removidos recentemente".`, 'ok');
  }
  showToast('Poema removido (disponível em removidos recentes)');
});

els.removedPoemsList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-restore-removed]');
  if (!btn) return;
  const idx = Number(btn.dataset.restoreRemoved);
  const entry = state.removedPoems[idx];
  if (!entry || !entry.poema) return;

  const id = getPoemIdFromRaw(entry.poema);
  const nextCustom = state.customPoems.slice();
  if (!nextCustom.some((p) => getPoemIdFromRaw(p) === id)) {
    nextCustom.push(entry.poema);
  }
  const customRes = writeKey(STORAGE_KEYS.customPoems, nextCustom);
  if (!customRes.ok) {
    const msg = `Erro ao restaurar poema: ${describeStorageError(customRes)}.`;
    setSectionMsg(els.personalMessage, msg, 'error');
    showToast(msg, 'error');
    updateStorageAlert();
    return;
  }
  const nextRemoved = state.removedPoems.filter((_, i) => i !== idx);
  const trashRes = writeKey(AUX_KEYS.removedPoems, nextRemoved);
  state.customPoems = nextCustom;
  if (trashRes.ok) {
    state.removedPoems = nextRemoved;
  } else {
    loadSingleKeyIntoState(AUX_KEYS.removedPoems);
  }

  rebuildPoems();
  renderList();
  renderReader();
  renderDataModal();
  updateStorageAlert();
  if (trashRes.ok) {
    setSectionMsg(els.personalMessage, `Poema "${entry.poema.titulo}" restaurado para a sua coleção pessoal.`, 'ok');
    showToast('Poema restaurado');
  } else {
    const wMsg = `Poema "${entry.poema.titulo}" restaurado, mas não foi possível removê-lo da lixeira local (${describeStorageError(trashRes)}).`;
    setSectionMsg(els.personalMessage, wMsg, 'warn');
    showToast('Poema restaurado com aviso na lixeira', 'error');
  }
});


const updateBanner = document.getElementById('update-banner');
const updateBannerText = document.getElementById('update-banner-text');
const btnApplyUpdate = document.getElementById('btn-apply-update');
const appVersionFooter = document.getElementById('app-version-footer');
if (appVersionFooter) {
  appVersionFooter.textContent = `Pasárgada v${APP_VERSION} • PWA Offline`;
}

let swReg = null;
let waitingWorker = null;
let userRequestedUpdate = false;
let offlineToastShown = false;

function showUpdateBanner(message, buttonLabel) {
  if (!updateBanner) return;
  if (updateBannerText && message) updateBannerText.textContent = message;
  if (btnApplyUpdate && buttonLabel) btnApplyUpdate.textContent = buttonLabel;
  updateBanner.classList.add('visible');
}

function applyOfflineStatus(payload, hadControllerAtBoot) {
  if (!payload || typeof payload !== 'object') return;
  state.offlineReady = Boolean(payload.ready);
  state.offlineInfo = payload;
  if (els.dataModal && els.dataModal.classList.contains('open')) {
    renderDataModal();
  }
  if (state.offlineReady && !hadControllerAtBoot && !offlineToastShown) {
    offlineToastShown = true;
    const showingAnyToast = els.toast && els.toast.classList.contains('show');
    if (!showingAnyToast) {
      showToast(`Aplicativo pronto para uso offline (v${payload.appVersion || APP_VERSION})`);
    }
  }
}

if (btnApplyUpdate) {
  btnApplyUpdate.addEventListener('click', () => {
    if (journalState.ownJournalId !== null || isLockedByOtherTab()) {
      const msg = 'Aguarde a conclusão da restauração de dados antes de atualizar.';
      showUpdateBanner(msg, 'Atualizar agora');
      showToast(msg, 'error');
      return;
    }
    if (state.unsavedNotes.size > 0) {
      const msg = 'Há anotações não salvas em memória. Salve ou copie antes de atualizar para não perdê-las.';
      showUpdateBanner(msg, 'Atualizar agora');
      showToast(msg, 'error');
      return;
    }
    const targetWaiting = waitingWorker || (swReg && swReg.waiting);
    if (targetWaiting) {
      userRequestedUpdate = true;
      btnApplyUpdate.disabled = true;
      btnApplyUpdate.textContent = 'Atualizando...';
      targetWaiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  });
}

if ('serviceWorker' in navigator) {
  let activeControllerSeen = Boolean(navigator.serviceWorker.controller);
  const hadControllerAtBoot = activeControllerSeen;

  navigator.serviceWorker.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'OFFLINE_READY' || data.type === 'SW_STATUS') {
      applyOfflineStatus(data, hadControllerAtBoot);
    }
  });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!activeControllerSeen) {
      activeControllerSeen = true;
      return;
    }
    if (userRequestedUpdate && state.unsavedNotes.size === 0 && journalState.ownJournalId === null && !isLockedByOtherTab()) {
      window.location.reload();
      return;
    }
    waitingWorker = null;
    state.updateActivatedPendingReload = true;
    if (btnApplyUpdate) btnApplyUpdate.disabled = false;
    showUpdateBanner('Nova versão ativada. Recarregue quando terminar para usar a versão mais recente.', 'Recarregar agora');
    if (els.dataModal && els.dataModal.classList.contains('open')) {
      renderDataModal();
    }
  });

  const requestSwStatus = (worker) => {
    if (!worker) return;
    try {
      const ch = new MessageChannel();
      ch.port1.onmessage = (e) => applyOfflineStatus(e.data, hadControllerAtBoot);
      worker.postMessage({ type: 'GET_STATUS' }, [ch.port2]);
    } catch (err) {
      try { worker.postMessage({ type: 'GET_STATUS' }); } catch (e) {}
    }
  };

  const __registerSwOnLoad = () => {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      swReg = reg;
      if (reg.waiting && navigator.serviceWorker.controller) {
        waitingWorker = reg.waiting;
        showUpdateBanner('Nova versão disponível — seus dados pessoais serão preservados.', 'Atualizar agora');
      }
      if (reg.active) {
        requestSwStatus(reg.active);
      }
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            waitingWorker = installing;
            showUpdateBanner('Nova versão disponível — seus dados pessoais serão preservados.', 'Atualizar agora');
          }
        });
      });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          reg.update().catch(() => {});
        }
      });
    }).catch(() => {});
  };
  if (document.readyState === 'complete') __registerSwOnLoad();
  else window.addEventListener('load', __registerSwOnLoad);
}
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
