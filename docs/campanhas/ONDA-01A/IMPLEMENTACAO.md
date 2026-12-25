# Onda 01A — Implementação e Auditoria de Armazenamento

## 1. Resumo das Alterações

Toda a lógica de produção da Subcampanha 1A foi implementada **exclusivamente em [index.html](../../../index.html)** (CSS e JS inline na IIFE principal), sem novos arquivos de runtime e sem alterações em `sw.js`, `manifest.json`, `poemas.json`, `README.md` ou `icons/`.

- **Commit-base (Onda 00 aceita):** `497e4e9e2baec17faacc328e1a86dd7232bfe7c9`
- **Branch:** `onda-01a/protecao-dados`
- **Commits de código e testes da 1A:**
  - `4614a8d` — `Onda 01A: escopo, formato de backup e estratégia de recuperação`
  - `dfaecbc` — `Onda 01A: camada de armazenamento verificada e feedback de falhas`
  - `38dbe3e` — `Onda 01A: backup completo versionado, restauração com prévia e recuperação`
  - `3fc0d29` — `Onda 01A: gestão de poemas pessoais`
  - `200496e` — `Onda 01A: testes de aceitação e regressão`
  - `bd8d0de` — `Onda 01A: documentação, decisões e backlog`
- **Commits de endurecimento da Revisão 1A-R (detalhes em [REVISAO-1A-R.md](REVISAO-1A-R.md)):**
  - `918b77b` — `Onda 01A-R: endurecimento de concorrência, journal, prévia e recuperação`
  - `87691d1` — `Onda 01A-R: integridade de backup, lixeira, metadados e preservação pessoal`
  - `feebb5b` — `Onda 01A-R: testes de regressão e endurecimento`
  - `1814c62` — `Onda 01A-R: documentação da revisão e atualização de contratos`
  - `db8f840` — `Onda 01A-R: impedir rollback indevido quando limpeza do journal falha`

## 2. Auditoria Completa de Leitura e Escrita das 8 Chaves Vigentes

| Chave `localStorage` | Leitura (Onda 00 → Onda 01A) | Gravação (Onda 00 → Onda 01A) | Comportamento em falha / dado ilegível |
|---|---|---|---|
| `pasargada_theme_v2` | `safeReadStorage` (L1547) → `readKey` via `loadSingleKeyIntoState` (`validateTheme`) | `applyTheme` (L1804) → `persistPreference` / `writeKey` apenas no clique de tema; `applyTheme` ficou somente visual | Mantém efeito na sessão, exibe toast de erro e não sobrescreve dado ilegível sem quarentena |
| `pasargada_fontsize_v2` | `safeReadStorage` (L1548) → `readKey` (`validateFontSizeIdx`) | `applyFontSize` (L1813) → `persistPreference` / `writeKey` apenas em `#btn-font-dec` / `#btn-font-inc` | Idem |
| `pasargada_lineheight_v2` | `safeReadStorage` (L1549) → `readKey` (`validateLineHeightIdx`) | `applyLineHeight` (L1820) → `persistPreference` / `writeKey` apenas em `#btn-spacing` | Só exibe toast de sucesso se `res.ok` |
| `pasargada_glossary_v2` | `safeReadStorage` (L1550) → `readKey` (`validateGlossaryOn`) | `applyGlossaryToggle` (L1826) → `persistPreference` / `writeKey` apenas em `#btn-glossary` | Só exibe toast de sucesso se `res.ok` |
| `pasargada_favorites_v1` | `safeReadStorage` (L1551) → `readKey` (`validateFavorites`) | `#btn-favorite` (L2479) → `writeKey` (e `applyRestore` / remoção opcional de poema pessoal) | Em falha, reverte `state.favorites`, re-renderiza e exibe toast de erro |
| `pasargada_notes_v1` | `safeReadStorage` (L1552) → `readKey` (`validateNotes`) | `input` / limpar nota (L2124, L2133) → `persistNotesState` / `writeKey` (e resolução de conflitos / `applyRestore`) | Preserva texto em memória (`state.unsavedNotes`), exibe status `is-error`, botões `#btn-retry-note` e `#btn-copy-note`, e alerta `beforeunload` |
| `pasargada_highlights_v2` | `safeReadStorage` (L1553) → `readKey` (`validateHighlights`) | clique em `.verse-line` (L2400) → `writeKey` (e `applyRestore` / remoção opcional) | Em falha, reverte `state.highlights` e a classe `.highlighted` |
| `pasargada_custom_poems_v1` | `safeReadStorage` (L1565, L1606) → `readKey` (`validateCustomPoemsStored`) em `loadPersistedState` | `mergeExternalPoems(..., true)` (L1600) → `importPoemsFromRawText` / `writeKey`, remoção/restauração pessoal, conflitos e `applyRestore` | Grava no `localStorage` **antes** de recompor `state.poems` via `rebuildPoems()` |

> **Nota sobre inicialização:** na Onda 00, `applyTheme`/`applyFontSize`/`applyLineHeight`/`applyGlossaryToggle` gravavam automaticamente no `localStorage` durante a inicialização da página, arriscando sobrescrever valores ilegíveis ou gerar erros silenciosos ao abrir o app. Na `1A`, essas 4 funções apenas aplicam o estado visual; nenhuma escrita ocorre durante a inicialização (exceto `probeStorage()` com a chave transitória `pasargada__probe` e eventual limpeza/rollback de `journal`).

## 3. Chaves Auxiliares Criadas

| Chave | Função | Compatibilidade em downgrade |
|---|---|---|
| `pasargada_conflicts_v1` | Armazena versões conflitantes de anotações e poemas pessoais durante mesclagem | Ignorada pela versão Onda 00 |
| `pasargada_quarantine_v1` | Preserva dados brutos `corrupt`/`invalid` antes de qualquer sobrescrita | Ignorada pela versão Onda 00 |
| `pasargada_restore_journal_v1` | Registro transitório de recuperação (`snapshot` + `alvo`) durante restauração | Ignorada pela versão Onda 00 |
| `pasargada_removed_poems_v1` | Fila FIFO local (máx. 20) de poemas pessoais removidos recentemente (incluída no backup `v2` a partir da `1A-R`) | Ignorada pela versão Onda 00 |
| `pasargada_migration_meta_v1` | Metadados originais de migração (`esquema_ids`, `poemas`, `grifos`) preservados entre ciclos `export → restore → export` (`1A-R`) | Ignorada pela versão Onda 00 |
| `pasargada__probe` | Chave efêmera gravada e removida apenas para diagnosticar disponibilidade na carga | Efêmera |

## 4. Fluxos de Backup, Restauração e Gestão Pessoal

- **Backup v2 (`buildBackupPayload`):** inclui todas as categorias persistentes, preferências, `poemas_removidos` (lixeira local FIFO `20`), conflitos, `dados_ilegiveis` (incluindo chaves ilegíveis ainda não quarentenadas) e `contexto_migracao` (persistido em `pasargada_migration_meta_v1`, com `fnv1a32` sobre o texto e `texto_verso` para cada grifo; órfãos marcados com `orfao: true`).
- **Validação (`parseBackupText`):** rejeita arquivos/textos `> 10 MiB` (`10.485.760` bytes UTF-8), JSON inválido, versões de esquema diferentes de `2` (ou `> 2` com instrução para atualizar o app), tipos incorretos, propriedades perigosas (`__proto__`, `constructor`, `prototype`) em qualquer nível e listas de poemas no restaurador (e backups no importador de poemas).
- **Recuperação de restauração (`applyRestore` + `recoverInterruptedRestore` + `inspectPendingJournalState`):** detalhada em [FORMATO-BACKUP.md](FORMATO-BACKUP.md) §5.
- **Gestão de poemas pessoais (`#personal-poems-list`, `#remove-confirm`, `#removed-poems-list`):** lista todos os itens de `state.customPoems` com badges de registros associados e aviso `"colide com poema embutido"` / `"colide com poema do catálogo"` quando aplicável (bloqueando `#remove-also-associated` para proteger registros oficiais); na remoção grava primeiro na lixeira local (`pasargada_removed_poems_v1`), depois atualiza `pasargada_custom_poems_v1` (recarregando estado e avisando se o rollback da lixeira falhar) e só apaga favorito/grifo/nota associados se o usuário marcar explicitamente a caixa de opção e não houver colisão oficial.
- **Reorganização do `#data-modal`:** 5 seções seguindo os tokens e componentes existentes (*Seus dados neste dispositivo*, *Exportar backup*, *Restaurar backup*, *Importar poemas (JSON)* e *Poemas pessoais*), preservando a identidade visual do Pasárgada.

## 5. Riscos Remanescentes *(atualizado na 1A-R)*

1. **Concorrência entre abas:** o `localStorage` não tem lock transacional rígido; embora `isLockedByOtherTab()` e `recoverInterruptedRestore()` agora compartilhem o TTL unificado de `15 s`, a prévia detecte alterações locais por fingerprint (`computeLocalStateFingerprint()`) e o evento `storage` preserve e sinalize divergências em anotações não salvas, escritas simultâneas em milissegundos em chaves distintas ainda seguem *last-write-wins*.
2. **Espaço necessário no journal e backups muito grandes:** restaurar dados grandes exige aproximadamente `~2×` o tamanho das chaves afetadas no `localStorage`. O limite unificado passou a `10 MiB` UTF-8 (com fallback compacto e opção de backup reduzido caso ultrapasse).
3. **Semântica de downgrade:** reverter o código no servidor mantém as 8 chaves legíveis pela versão Onda 00, mas **não** desfaz alterações já gravadas no navegador pelo usuário (para isso existem o snapshot/rollback local e o backup exportável).
4. **Publicação bloqueada por `D010`:** como `sw.js` não foi alterado na `1A`/`1A-R`, publicar em produção no GitHub Pages antes da correção isolada de `P06` manteria o risco de exclusão de caches alheios na origem compartilhada `digitton.github.io`.
