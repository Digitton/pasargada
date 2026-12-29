import { createNullMap } from './utils.js';

export const storageHealth = {
  available: true,
  probeError: null,
  keys: {}
};

export const journalState = {
  ownJournalId: null,
  recoveryRetryTimer: null
};

export const uiState = {
  activeGlossaryTriggerUid: null,
  activeModalEl: null,
  activeModalReturnFocus: null,
  activeModalFallbackSelector: null,
  lastListPoemId: null,
  lastListScrollTop: 0,
  selectedVersePanelIdx: 0,
  glossLineUidCounter: 0,
  activeRestoreParsed: null,
  activeRestorePreviewFingerprint: null,
  pendingRemovePoemId: null,
  toastTimer: null
};

export const state = {
  authors: [],
  poems: [],
  poemOrigins: createNullMap(),
  workAliases: createNullMap(),
  legacyCollisions: createNullMap(),
  catalogData: null,
  customPoems: [],
  conflicts: { anotacoes: createNullMap(), poemas_pessoais: createNullMap() },
  quarantine: createNullMap(),
  removedPoems: [],
  migrationMeta: { esquema_ids: 'id-explicito-v1', poemas: createNullMap(), grifos: [] },
  highlightRecords: [],
  editionNotes: createNullMap(),
  migrationState: { versao: 1, origem_versao: null, concluida_em: null, pendentes: 0 },
  catalogStatus: 'loading',
  catalogLoadError: null,
  unsavedNotes: new Set(),
  pendingRecoveryJournal: null,
  ambiguousJournal: null,
  corruptJournalRaw: null,
  journalCleanupFailed: false,
  journalCleanupJournal: null,
  recentRecoveryMessage: '',
  otherTabLock: false,
  restorePreviewStale: false,
  unsavedNoteDivergences: new Set(),
  catalogIncompatible: false,
  offlineReady: false,
  offlineInfo: null,
  updateActivatedPendingReload: false,
  activeTab: 'poemas',
  savedSubtab: 'poemas',
  activeTrail: 'todos',
  selectedAuthorId: null,
  selectedPoemId: null,
  userSelectedPoem: false,
  searchQuery: '',
  theme: 'sepia',
  fontSizeIdx: 2,
  lineHeightIdx: 1,
  glossaryOn: true,
  favorites: new Set(),
  notes: createNullMap(),
  highlights: createNullMap(),
  isSpeaking: false,
  cardRatio: 'square',
  cardTheme: 'sepia'
};
