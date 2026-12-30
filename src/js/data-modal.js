import {
  APP_VERSION,
  AUX_KEYS,
  DANGEROUS_KEYS,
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
  getUtf8ByteLength,
  hasDangerousKey,
  isPlainObject,
  poemsEqualCanonical,
  setSectionMsg,
  slugify
} from './utils.js';
import { sanitizePoemRecord } from './validators.js';
import { journalState, state, storageHealth, uiState } from './state.js';
import {
  collectUnreadableMap,
  describeStorageError,
  finalizeJournalCleanup,
  getCorruptOrInvalidKeys,
  isLockedByOtherTab,
  loadSingleKeyIntoState,
  writeKey,
  writeRaw
} from './storage.js';
import {
  getOfficialCollision,
  getPoemAssociations,
  getPoemById,
  makePersonalPoemId,
  rebuildPoems
} from './catalog.js';
import {
  applyRestore,
  buildBackupFromSnapshot,
  buildBackupPayload,
  computeLocalStateFingerprint,
  countHighlightVerses,
  looksLikeBackupObject,
  mergeMigrationContext,
  parseBackupText,
  planRestore
} from './backup.js';
import { els } from './dom.js';
import { closeModalDialog, openModalDialog, showToast, updateStorageAlert } from './a11y.js';

const dataModalHooks = {
  onRenderList: () => {},
  onRenderReader: () => {}
};

export function setDataModalHooks(hooks) {
  Object.assign(dataModalHooks, hooks);
}

export function renderRestorePreview() {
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

export function renderDataModal() {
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
        dataModalHooks.onRenderReader();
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

export function renderPersonalPoemsSection() {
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

export function openDataModal(fallbackSelector) {
  renderDataModal();
  openModalDialog(els.dataModal, '#btn-close-modal', fallbackSelector || '#btn-data-modal');
}

export function closeDataModal(restoreFocus = true) {
  closeModalDialog(els.dataModal, restoreFocus);
}


export function initDataModalEvents() {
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
    dataModalHooks.onRenderList();
    dataModalHooks.onRenderReader();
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
        dataModalHooks.onRenderList();
        dataModalHooks.onRenderReader();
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
      dataModalHooks.onRenderList();
      dataModalHooks.onRenderReader();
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
    dataModalHooks.onRenderList();
    dataModalHooks.onRenderReader();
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
    dataModalHooks.onRenderList();
    dataModalHooks.onRenderReader();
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
}
