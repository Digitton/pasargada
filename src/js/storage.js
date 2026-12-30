import {
  AUTHORIZED_JOURNAL_KEYS,
  AUX_KEYS,
  DANGEROUS_KEYS,
  JOURNAL_CLOCK_DRIFT_TOLERANCE_MS,
  JOURNAL_LOCK_TTL_MS,
  STORAGE_KEYS,
  TAB_ID
} from './config.js';
import { createNullMap, hasDangerousKey, isPlainObject, isQuotaError } from './utils.js';
import { VALIDATORS, validateJournal, validateQuarantine } from './validators.js';
import { journalState, state, storageHealth } from './state.js';

const storageHooks = {
  onRefreshAfterRecovery: () => {},
  onToast: () => {},
  onUpdateAlert: () => {}
};

export function setStorageHooks(hooks) {
  Object.assign(storageHooks, hooks);
}

export function probeStorage() {
  try {
    window.localStorage.setItem(AUX_KEYS.probe, '1');
    const readBack = window.localStorage.getItem(AUX_KEYS.probe);
    window.localStorage.removeItem(AUX_KEYS.probe);
    if (readBack !== '1') {
      storageHealth.available = false;
      storageHealth.probeError = 'Gravação de teste não confirmada';
      return false;
    }
    storageHealth.available = true;
    storageHealth.probeError = null;
    return true;
  } catch (err) {
    storageHealth.available = false;
    storageHealth.probeError = isQuotaError(err) ? 'Armazenamento cheio' : (err && err.message ? err.message : 'Armazenamento indisponível');
    return false;
  }
}

export function readKey(key, validator) {
  let raw = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch (err) {
    return { status: 'unavailable', raw: null, error: err && err.message ? err.message : 'Acesso ao armazenamento bloqueado' };
  }
  if (raw === null) return { status: 'missing', raw: null, error: null };
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return { status: 'corrupt', raw, error: err && err.message ? err.message : 'JSON inválido' };
  }
  if (hasDangerousKey(parsed)) {
    return { status: 'invalid', raw, error: 'Propriedade de objeto não permitida' };
  }
  const check = validator(parsed);
  if (!check.ok) {
    return { status: 'invalid', raw, error: check.error };
  }
  return { status: 'ok', value: check.value, raw, error: null };
}

export function getActiveOtherTabJournalState(j) {
  if (!j || j.estado !== 'pendente') return { status: 'inactive', age: 0 };
  if (j.id === journalState.ownJournalId) return { status: 'own', age: 0 };
  const age = Date.now() - j.iniciado_em;
  if (age < -JOURNAL_CLOCK_DRIFT_TOLERANCE_MS) return { status: 'future-drift', age };
  if (j.aba !== TAB_ID && age < JOURNAL_LOCK_TTL_MS) return { status: 'active-other', age };
  return { status: 'expired', age };
}

export function isLockedByOtherTab() {
  try {
    const raw = window.localStorage.getItem(AUX_KEYS.journal);
    if (!raw) return false;
    const j = JSON.parse(raw);
    const v = validateJournal(j);
    if (!v.ok) return false;
    return getActiveOtherTabJournalState(v.value).status === 'active-other';
  } catch (err) {
    return false;
  }
}

export function writeRaw(key, rawOrNull) {
  try {
    if (rawOrNull === null || rawOrNull === undefined) {
      window.localStorage.removeItem(key);
      if (window.localStorage.getItem(key) !== null) {
        return { ok: false, reason: 'verify', error: 'Remoção não confirmada' };
      }
      return { ok: true };
    }
    const str = String(rawOrNull);
    window.localStorage.setItem(key, str);
    if (window.localStorage.getItem(key) !== str) {
      return { ok: false, reason: 'verify', error: 'Gravação não confirmada' };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      reason: isQuotaError(err) ? 'quota' : 'unavailable',
      error: err && err.message ? err.message : 'Falha de armazenamento'
    };
  }
}

export function buildUpdatedQuarantineMap(key, raw, motivo) {
  const curRes = readKey(AUX_KEYS.quarantine, validateQuarantine);
  let map = createNullMap();
  if (curRes.status === 'ok') {
    map = curRes.value;
  } else if (curRes.status !== 'missing') {
    return null;
  }
  const stamp = `${key}@${new Date().toISOString()}`;
  map[stamp] = {
    chave: key,
    bruto: String(raw || ''),
    motivo: String(motivo || 'ilegível'),
    detectado_em: new Date().toISOString()
  };
  return map;
}

export function quarantineRaw(key, raw, motivo) {
  const map = buildUpdatedQuarantineMap(key, raw, motivo);
  if (!map) {
    return { ok: false, reason: 'quarantine', error: 'Registro de quarentena atual está ilegível' };
  }
  const ser = JSON.stringify(map);
  const res = writeRaw(AUX_KEYS.quarantine, ser);
  if (!res.ok) return { ok: false, reason: 'quarantine', error: res.error };
  state.quarantine = map;
  if (storageHealth.keys[key]) storageHealth.keys[key].quarantined = true;
  return { ok: true };
}

export function writeKey(key, value) {
  if (isLockedByOtherTab()) {
    return { ok: false, reason: 'locked', error: 'Restauração em andamento em outra aba' };
  }
  if (state.journalCleanupFailed && state.journalCleanupJournal) {
    finalizeJournalCleanup(state.journalCleanupJournal);
  }
  const health = storageHealth.keys[key];
  if (health && (health.status === 'corrupt' || health.status === 'invalid') && !health.quarantined) {
    const qRes = quarantineRaw(key, health.raw, health.error || health.status);
    if (!qRes.ok) {
      return { ok: false, reason: 'quarantine', error: qRes.error };
    }
  }
  let serialized;
  try {
    serialized = JSON.stringify(value);
  } catch (err) {
    return { ok: false, reason: 'serialize', error: err && err.message ? err.message : 'Erro ao serializar' };
  }
  try {
    window.localStorage.setItem(key, serialized);
  } catch (err) {
    return {
      ok: false,
      reason: isQuotaError(err) ? 'quota' : 'unavailable',
      error: err && err.message ? err.message : 'Falha ao gravar no armazenamento'
    };
  }
  try {
    if (window.localStorage.getItem(key) !== serialized) {
      return { ok: false, reason: 'verify', error: 'Gravação não confirmada na releitura' };
    }
  } catch (err) {
    return { ok: false, reason: 'verify', error: err && err.message ? err.message : 'Não foi possível verificar a gravação' };
  }
  storageHealth.keys[key] = { status: 'ok', raw: serialized, error: null, quarantined: false };
  return { ok: true };
}

export function describeStorageError(res) {
  if (!res || res.ok) return '';
  switch (res.reason) {
    case 'quota':
      return 'Armazenamento cheio no navegador';
    case 'unavailable':
      return 'Armazenamento indisponível (modo privado ou bloqueado)';
    case 'locked':
      return 'Restauração em andamento em outra aba';
    case 'quarantine':
      return 'Não foi possível preservar os dados ilegíveis existentes antes de gravar';
    case 'verify':
      return 'Gravação não confirmada pelo navegador';
    default:
      return res.error || 'Falha ao acessar armazenamento local';
  }
}

export function loadSingleKeyIntoState(key) {
  const validator = VALIDATORS[key];
  if (!validator) return;
  const res = readKey(key, validator);
  storageHealth.keys[key] = {
    status: res.status,
    raw: res.raw,
    error: res.error,
    quarantined: Boolean(storageHealth.keys[key] && storageHealth.keys[key].quarantined)
  };
  if (key === STORAGE_KEYS.theme) {
    state.theme = res.status === 'ok' ? res.value : 'sepia';
  } else if (key === STORAGE_KEYS.fontSizeIdx) {
    state.fontSizeIdx = res.status === 'ok' ? res.value : 2;
  } else if (key === STORAGE_KEYS.lineHeightIdx) {
    state.lineHeightIdx = res.status === 'ok' ? res.value : 1;
  } else if (key === STORAGE_KEYS.glossaryOn) {
    state.glossaryOn = res.status === 'ok' ? res.value : true;
  } else if (key === STORAGE_KEYS.favorites) {
    state.favorites = new Set(res.status === 'ok' ? res.value : []);
  } else if (key === STORAGE_KEYS.notes) {
    const prevUnsaved = {};
    state.unsavedNotes.forEach((id) => {
      if (Object.prototype.hasOwnProperty.call(state.notes, id)) {
        prevUnsaved[id] = state.notes[id];
      }
    });
    const incomingNotes = res.status === 'ok' ? res.value : createNullMap();
    const diverged = [];
    Object.keys(prevUnsaved).forEach((id) => {
      const incomingVal = Object.prototype.hasOwnProperty.call(incomingNotes, id) ? incomingNotes[id] : '';
      if (incomingVal !== prevUnsaved[id]) {
        diverged.push(id);
        state.unsavedNoteDivergences.add(id);
      }
    });
    state.notes = incomingNotes;
    Object.keys(prevUnsaved).forEach((id) => {
      state.notes[id] = prevUnsaved[id];
    });
    return { diverged };
  } else if (key === STORAGE_KEYS.highlights) {
    state.highlights = res.status === 'ok' ? res.value : createNullMap();
  } else if (key === STORAGE_KEYS.customPoems) {
    state.customPoems = res.status === 'ok' ? res.value : [];
  } else if (key === AUX_KEYS.conflicts) {
    state.conflicts = res.status === 'ok' ? res.value : { anotacoes: createNullMap(), poemas_pessoais: createNullMap() };
  } else if (key === AUX_KEYS.quarantine) {
    state.quarantine = res.status === 'ok' ? res.value : createNullMap();
  } else if (key === AUX_KEYS.removedPoems) {
    state.removedPoems = res.status === 'ok' ? res.value : [];
  } else if (key === AUX_KEYS.migrationMeta) {
    state.migrationMeta = res.status === 'ok' ? res.value : { esquema_ids: 'id-explicito-v1', poemas: createNullMap(), grifos: [] };
  } else if (key === AUX_KEYS.highlightRecords) {
    state.highlightRecords = res.status === 'ok' ? res.value : [];
  } else if (key === AUX_KEYS.editionNotes) {
    state.editionNotes = res.status === 'ok' ? res.value : createNullMap();
  } else if (key === AUX_KEYS.migrationState) {
    state.migrationState = res.status === 'ok' ? res.value : { versao: 1, origem_versao: null, concluida_em: null, pendentes: 0 };
  }
  return { diverged: [] };
}

export function loadPersistedState() {
  Object.values(STORAGE_KEYS).forEach(loadSingleKeyIntoState);
  loadSingleKeyIntoState(AUX_KEYS.conflicts);
  loadSingleKeyIntoState(AUX_KEYS.quarantine);
  loadSingleKeyIntoState(AUX_KEYS.removedPoems);
  loadSingleKeyIntoState(AUX_KEYS.migrationMeta);
  loadSingleKeyIntoState(AUX_KEYS.highlightRecords);
  loadSingleKeyIntoState(AUX_KEYS.editionNotes);
  loadSingleKeyIntoState(AUX_KEYS.migrationState);
}

export function rollbackFromSnapshot(snapshot) {
  if (!isPlainObject(snapshot)) return { ok: false, error: 'Snapshot ausente' };
  const keys = Object.keys(snapshot);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (DANGEROUS_KEYS.has(k) || !AUTHORIZED_JOURNAL_KEYS.has(k)) {
      return { ok: false, error: `Chave não autorizada no snapshot: ${k}` };
    }
    const v = snapshot[k];
    if (v !== null && typeof v !== 'string') {
      return { ok: false, error: `Valor inválido no snapshot para ${k}` };
    }
  }
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const res = writeRaw(k, snapshot[k]);
    if (!res.ok) return res;
  }
  return { ok: true };
}

export function finalizeJournalCleanup(journal) {
  const rmRes = writeRaw(AUX_KEYS.journal, null);
  if (rmRes.ok) {
    state.journalCleanupFailed = false;
    state.journalCleanupJournal = null;
    return { ok: true, method: 'removed' };
  }
  const minimalDone = {
    versao: 1,
    id: journal && typeof journal.id === 'string' && journal.id ? journal.id : `j-${Date.now().toString(36)}`,
    aba: journal && typeof journal.aba === 'string' && journal.aba ? journal.aba : TAB_ID,
    iniciado_em: journal && typeof journal.iniciado_em === 'number' && Number.isFinite(journal.iniciado_em) ? journal.iniciado_em : Date.now(),
    estado: 'concluido',
    snapshot: {}
  };
  const markRes = writeRaw(AUX_KEYS.journal, JSON.stringify(minimalDone));
  if (markRes.ok) {
    state.journalCleanupFailed = false;
    state.journalCleanupJournal = null;
    return { ok: true, method: 'tombstone' };
  }
  state.journalCleanupFailed = true;
  state.journalCleanupJournal = journal || minimalDone;
  return { ok: false, method: 'failed', error: markRes.error || rmRes.error };
}

export function scheduleRecoveryRecheck(age) {
  if (journalState.recoveryRetryTimer) return;
  const delay = Math.max(250, JOURNAL_LOCK_TTL_MS - Math.max(0, age) + 250);
  journalState.recoveryRetryTimer = setTimeout(() => {
    journalState.recoveryRetryTimer = null;
    recoverInterruptedRestore();
    loadPersistedState();
    storageHooks.onRefreshAfterRecovery();
  }, delay);
}

export function inspectPendingJournalState(j) {
  if (!j || !isPlainObject(j.alvo)) return 'interrupted';
  const targetKeys = Object.keys(j.alvo);
  if (targetKeys.length === 0) return 'interrupted';
  let allMatchTarget = true;
  let anyDiverged = false;
  for (let i = 0; i < targetKeys.length; i++) {
    const k = targetKeys[i];
    let cur;
    try {
      cur = window.localStorage.getItem(k);
    } catch (err) {
      return 'diverged';
    }
    const targetVal = j.alvo[k];
    const snapVal = (isPlainObject(j.snapshot) && Object.prototype.hasOwnProperty.call(j.snapshot, k))
      ? j.snapshot[k]
      : null;
    if (cur !== targetVal) {
      allMatchTarget = false;
      if (cur !== snapVal) {
        anyDiverged = true;
      }
    }
  }
  if (allMatchTarget) return 'completed';
  if (anyDiverged) return 'diverged';
  return 'interrupted';
}

export function recoverInterruptedRestore() {
  state.pendingRecoveryJournal = null;
  state.ambiguousJournal = null;
  state.corruptJournalRaw = null;
  state.otherTabLock = false;
  let raw = null;
  try {
    raw = window.localStorage.getItem(AUX_KEYS.journal);
  } catch (err) {
    return;
  }
  if (raw === null) {
    state.journalCleanupFailed = false;
    state.journalCleanupJournal = null;
    return;
  }
  let j = null;
  try {
    j = JSON.parse(raw);
  } catch (err) {
    state.corruptJournalRaw = raw;
    return;
  }
  const validated = validateJournal(j);
  if (!validated.ok) {
    state.corruptJournalRaw = raw;
    return;
  }
  j = validated.value;
  if (j.estado === 'concluido') {
    const rm = writeRaw(AUX_KEYS.journal, null);
    if (rm.ok) {
      state.journalCleanupFailed = false;
      state.journalCleanupJournal = null;
    } else {
      state.journalCleanupFailed = true;
      state.journalCleanupJournal = j;
    }
    return;
  }
  const lockInfo = getActiveOtherTabJournalState(j);
  if (lockInfo.status === 'future-drift') {
    state.corruptJournalRaw = raw;
    return;
  }
  if (lockInfo.status === 'own') {
    return;
  }
  if (lockInfo.status === 'active-other') {
    state.otherTabLock = true;
    scheduleRecoveryRecheck(lockInfo.age);
    return;
  }
  const jState = inspectPendingJournalState(j);
  if (jState === 'completed') {
    const cleanup = finalizeJournalCleanup(j);
    state.recentRecoveryMessage = cleanup.ok
      ? ''
      : 'A restauração anterior já estava concluída; nenhum dado foi revertido, mas a limpeza do registro ainda está pendente.';
    return;
  }
  if (jState === 'diverged') {
    state.ambiguousJournal = j;
    return;
  }
  const rb = rollbackFromSnapshot(j.snapshot);
  if (rb.ok) {
    const cleanup = finalizeJournalCleanup(j);
    state.recentRecoveryMessage = cleanup.ok
      ? 'Uma restauração anterior foi interrompida; seus dados anteriores foram recuperados.'
      : 'Uma restauração anterior foi interrompida e revertida, mas a limpeza do registro de recuperação falhou.';
  } else {
    state.pendingRecoveryJournal = j;
  }
}

export function getCorruptOrInvalidKeys() {
  return Object.keys(storageHealth.keys).filter((k) => {
    const st = storageHealth.keys[k].status;
    return st === 'corrupt' || st === 'invalid';
  });
}

export function persistPreference(key, value) {
  const res = writeKey(key, value);
  if (!res.ok) {
    storageHooks.onToast(`Preferência aplicada nesta sessão, mas não foi salva: ${describeStorageError(res)}`, 'error');
    storageHooks.onUpdateAlert();
  }
  return res;
}

export function collectUnreadableMap() {
  const map = createNullMap();
  Object.keys(state.quarantine).forEach((k) => {
    map[k] = state.quarantine[k];
  });
  Object.keys(storageHealth.keys).forEach((k) => {
    const h = storageHealth.keys[k];
    if ((h.status === 'corrupt' || h.status === 'invalid') && !h.quarantined && typeof h.raw === 'string') {
      map[`${k}@nao-quarentenado-${new Date().toISOString()}`] = {
        chave: k,
        bruto: h.raw,
        motivo: h.error || h.status,
        detectado_em: new Date().toISOString()
      };
    }
  });
  return map;
}
