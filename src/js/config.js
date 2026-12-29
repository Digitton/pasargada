export const APP_VERSION = '0.5.2';
export const CATALOG_SCHEMA_VERSION = 2;
export const BACKUP_SCHEMA_VERSION = 3;
export const STORAGE_KEYS = {
  theme: 'pasargada_theme_v2',
  fontSizeIdx: 'pasargada_fontsize_v2',
  lineHeightIdx: 'pasargada_lineheight_v2',
  glossaryOn: 'pasargada_glossary_v2',
  favorites: 'pasargada_favorites_v1',
  notes: 'pasargada_notes_v1',
  highlights: 'pasargada_highlights_v2',
  customPoems: 'pasargada_custom_poems_v1'
};
export const AUX_KEYS = {
  conflicts: 'pasargada_conflicts_v1',
  quarantine: 'pasargada_quarantine_v1',
  journal: 'pasargada_restore_journal_v1',
  removedPoems: 'pasargada_removed_poems_v1',
  migrationMeta: 'pasargada_migration_meta_v1',
  highlightRecords: 'pasargada_highlight_records_v1',
  editionNotes: 'pasargada_edition_notes_v1',
  migrationState: 'pasargada_migration_state_v1',
  probe: 'pasargada__probe'
};
export const AUTHORIZED_JOURNAL_KEYS = new Set([
  STORAGE_KEYS.theme,
  STORAGE_KEYS.fontSizeIdx,
  STORAGE_KEYS.lineHeightIdx,
  STORAGE_KEYS.glossaryOn,
  STORAGE_KEYS.favorites,
  STORAGE_KEYS.notes,
  STORAGE_KEYS.highlights,
  STORAGE_KEYS.customPoems,
  AUX_KEYS.conflicts,
  AUX_KEYS.quarantine,
  AUX_KEYS.removedPoems,
  AUX_KEYS.migrationMeta,
  AUX_KEYS.highlightRecords,
  AUX_KEYS.editionNotes,
  AUX_KEYS.migrationState
]);
export const VALID_HIGHLIGHT_STATES = new Set(['ancorado', 'reancorado', 'pendente_revisao', 'orfao_de_verso', 'outra_edicao']);
// Referência offline verificável do texto efetivamente exibido na v0.4.1 para as 3 obras sobrepostas
export const LEGACY_V041_ALTERED_REFS = {"goncalves-dias-cancao-do-exilio":{"edicao_id":"primeiros-cantos-1846-atualizada","versao_texto":"fnv1a32:6b959da4","versos":["Minha terra tem palmeiras,","Onde canta o Sabiá;","As aves, que aqui gorjeiam,","Não gorjeiam como lá.","Nosso céu tem mais estrelas,","Nossas várzeas têm mais flores,","Nossos bosques têm mais vida,","Nossa vida mais amores.","Em cismar, sozinho, à noite,","Mais prazer encontro eu lá;","Minha terra tem palmeiras,","Onde canta o Sabiá.","Minha terra tem primores,","Que tais não encontro eu cá;","Em cismar — sozinho, à noite —","Mais prazer encontro eu lá;","Minha terra tem palmeiras,","Onde canta o Sabiá.","Não permita Deus que eu morra,","Sem que eu volte para lá;","Sem que desfrute os primores","Que não encontro por cá;","Sem qu'inda aviste as palmeiras,","Onde canta o Sabiá."]},"machado-de-assis-a-carolina":{"edicao_id":"reliquias-de-casa-velha-1906-atualizada","versao_texto":"fnv1a32:63b041c3","versos":["Querida, ao pé do leito derradeiro","Em que descansas dessa longa vida,","Aqui venho e virei, pobre querida,","Trazer-te o coração do companheiro.","Pulsa-lhe aquele afeto verdadeiro","Que, a despeito de toda humana lida,","Fez a nossa existência apetecida","E num recanto pôs um mundo inteiro.","Trago-te flores, — restos arrancados","Da terra que nos viu passar unidos","E ora mortos nos deixa e separados.","Que eu, se tenho nos olhos malferidos","Pensamentos de vida formulados,","São pensamentos idos e vividos."]},"cruz-e-sousa-acrobata-da-dor":{"edicao_id":"broqueis-1893-atualizada","versao_texto":"fnv1a32:577a9aa0","versos":["Gargalha, ri, num riso de tormenta,","Como um palhaço, que desengonçado,","Nervoso, ri, num riso absurdo, inflado","De uma ironia e de uma dor violenta.","Da gargalhada atroz, sanguinolenta,","Agita os guizos, e convulsionado","Salta, gavroche, salta clown, varado","Pelo estertor dessa agonia lenta...","Pedem-te bis e um bis não se despreza!","Vamos! retesa os músculos, retesa","Nessas macabras piruetas d'aço...","E embora caias sobre o chão, fremente,","Afogado em teu sangue estuoso e quente,","Ri! Coração, tristíssimo palhaço."]}};
export const JOURNAL_LOCK_TTL_MS = 15000;
export const JOURNAL_CLOCK_DRIFT_TOLERANCE_MS = 5000;
export const TAB_ID = `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
export const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
export const POEM_WHITELIST_KEYS = ['id', 'autor', 'titulo', 'texto', 'datas', 'pais', 'movimento_literario', 'biografia', 'livro', 'ano', 'fonte_url'];
export const MAX_LIST_LEN = 10000;
export const MAX_POEMS_LIST = 2000;
export const MAX_NOTE_LEN = 100000;
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
export const MAX_POEM_EXTRA_KEYS = 30;
export const MAX_POEM_EXTRA_ARRAY_LEN = 50;
export const MAX_POEM_EXTRA_STR_LEN = 10000;
export const MAX_REMOVED_POEMS = 20;
export const RESTORE_ORDER = [
  STORAGE_KEYS.favorites,
  STORAGE_KEYS.highlights,
  AUX_KEYS.highlightRecords,
  STORAGE_KEYS.notes,
  AUX_KEYS.editionNotes,
  AUX_KEYS.conflicts,
  AUX_KEYS.quarantine,
  AUX_KEYS.removedPoems,
  AUX_KEYS.migrationMeta,
  AUX_KEYS.migrationState,
  STORAGE_KEYS.customPoems,
  STORAGE_KEYS.theme,
  STORAGE_KEYS.fontSizeIdx,
  STORAGE_KEYS.lineHeightIdx,
  STORAGE_KEYS.glossaryOn
];

export const FONT_SIZES = [17, 19, 21, 24, 27];
export const LINE_HEIGHTS = [
  { val: 1.5, label: 'Compacta' },
  { val: 1.72, label: 'Clássica' },
  { val: 2.02, label: 'Ampla' }
];

export const CARD_FONT_SPECS = [
  '400 44px "EB Garamond"',
  '600 32px "EB Garamond"',
  'italic 26px "Lora"',
  '500 20px "Inter"'
];
