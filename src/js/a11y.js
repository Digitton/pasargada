import { state, uiState, storageHealth } from './state.js';
import { getCorruptOrInvalidKeys } from './storage.js';
import { els } from './dom.js';

const a11yHooks = {
  onCloseGlossary: () => {}
};

export function setA11yHooks(hooks) {
  Object.assign(a11yHooks, hooks);
}

export function announceSR(text) {
  if (!els.srLiveRegion) return;
  els.srLiveRegion.textContent = '';
  setTimeout(() => {
    if (els.srLiveRegion) els.srLiveRegion.textContent = text;
  }, 16);
}

export function prefersReducedMotion() {
  return typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function safeScrollToTop() {
  const behavior = prefersReducedMotion() ? 'auto' : 'smooth';
  try {
    window.scrollTo({ top: 0, behavior });
  } catch (err) {
    window.scrollTo(0, 0);
  }
}

export function isMobileViewport() {
  return window.innerWidth <= 880;
}

export function getFocusableIn(container) {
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

export function setBackgroundInert(modalEl, makeInert) {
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

export function openModalDialog(modalEl, initialFocusSelector, fallbackSelector) {
  if (!modalEl) return;
  a11yHooks.onCloseGlossary(false);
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

export function closeModalDialog(modalEl, restoreFocus = true) {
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

export function getReaderStickyOffset() {
  const topbarEl = document.querySelector('.topbar');
  const toolbarEl = document.querySelector('.reader-toolbar');
  const topbarRect = topbarEl ? topbarEl.getBoundingClientRect() : null;
  const toolbarRect = toolbarEl ? toolbarEl.getBoundingClientRect() : null;
  const topbarBottom = topbarRect && topbarRect.height > 0 ? Math.max(0, topbarRect.bottom) : 0;
  const toolbarBottom = toolbarRect && toolbarRect.height > 0 ? Math.max(0, toolbarRect.bottom) : 0;
  return Math.ceil(Math.max(topbarBottom, toolbarBottom));
}

export function focusWithoutScroll(el) {
  if (!el || typeof el.focus !== 'function') return;
  try {
    el.focus({ preventScroll: true });
  } catch {
    el.focus();
  }
}

export function showToast(msg, kind) {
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
export function renderLegacyCollisionsAlert(msgs) {
  const colIds = Object.keys(state.legacyCollisions);
  if (colIds.length > 0) {
    msgs.push(`Colisão legada detectada (${colIds.length} obra(s)): ambos os textos permanecem acessíveis; revise vínculos antes de remover.`);
  }
}

export function updateStorageAlert() {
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
