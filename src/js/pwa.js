import { APP_VERSION } from './config.js';
import { journalState, state } from './state.js';
import { isLockedByOtherTab } from './storage.js';
import { els } from './dom.js';
import { showToast } from './a11y.js';

const pwaHooks = {
  onRenderDataModal: () => {}
};

export function setPwaHooks(hooks) {
  Object.assign(pwaHooks, hooks);
}

let swReg = null;
let waitingWorker = null;
let userRequestedUpdate = false;
let offlineToastShown = false;

export function showUpdateBanner(message, buttonLabel) {
  if (!els.updateBanner) return;
  if (els.updateBannerText && message) els.updateBannerText.textContent = message;
  if (els.btnApplyUpdate && buttonLabel) els.btnApplyUpdate.textContent = buttonLabel;
  els.updateBanner.classList.add('visible');
}

export function applyOfflineStatus(payload, hadControllerAtBoot) {
  if (!payload || typeof payload !== 'object') return;
  state.offlineReady = Boolean(payload.ready);
  state.offlineInfo = payload;
  if (els.dataModal && els.dataModal.classList.contains('open')) {
    pwaHooks.onRenderDataModal();
  }
  if (state.offlineReady && !hadControllerAtBoot && !offlineToastShown) {
    offlineToastShown = true;
    const showingAnyToast = els.toast && els.toast.classList.contains('show');
    if (!showingAnyToast) {
      showToast(`Aplicativo pronto para uso offline (v${payload.appVersion || APP_VERSION})`);
    }
  }
}

export function initPwa() {
  if (els.appVersionFooter) {
    els.appVersionFooter.textContent = `Pasárgada v${APP_VERSION} • PWA Offline`;
  }
  if (els.btnApplyUpdate) {
    els.btnApplyUpdate.addEventListener('click', () => {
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
        els.btnApplyUpdate.disabled = true;
        els.btnApplyUpdate.textContent = 'Atualizando...';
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
      if (els.btnApplyUpdate) els.btnApplyUpdate.disabled = false;
      showUpdateBanner('Nova versão ativada. Recarregue quando terminar para usar a versão mais recente.', 'Recarregar agora');
      if (els.dataModal && els.dataModal.classList.contains('open')) {
        pwaHooks.onRenderDataModal();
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
}
