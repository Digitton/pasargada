# Onda 01A-R — Revisão e Endurecimento da Proteção de Dados

> Revisão complementar de integridade e recuperação executada sobre a branch `onda-01a/protecao-dados` (base pós-1A: `bd8d0def6f626c3348bcca919fbe830970bbb670`), preservando todos os commits anteriores da Subcampanha `1A`.

## 1. Pontos Investigados

A revisão auditou o código vigente em [index.html](../../../index.html) nos quatro blocos obrigatórios:

- **Bloco A — Concorrência e recuperação de restaurações:** prazos de lock e rollback entre `recoverInterruptedRestore()` e `isLockedByOtherTab()`, comportamento sob abas suspensas/concorrentes/encerradas abruptamente, alterações entre prévia e aplicação, validação integral da estrutura do journal e restrição às chaves do Pasárgada, e falhas de remoção/finalização do journal.
- **Bloco B — Integridade do backup:** aceitação pelo restaurador de backups produzidos pelo próprio aplicativo, consistência entre limites em bytes e caracteres, validação do resultado pós-mesclagem, inclusão de poemas removidos recentemente (`pasargada_removed_poems_v1`) e compatibilidade com backups `v1` e `v2` pré-`1A-R`.
- **Bloco C — Metadados de migração:** descarte de `contexto_migracao` na restauração e retenção dos metadados originais de órfãos e grifos após múltiplos ciclos `export → restore → export` (sem executar a migração de IDs da `1B`).
- **Bloco D — Preservação de dados pessoais:** perda de propriedades adicionais de poemas pessoais legados, proteções contra XSS e prototype pollution, preservação de anotações não salvas sob eventos `storage` de outras abas, colisão de IDs entre poemas pessoais e oficiais na remoção, e consistência da lixeira diante de falhas parciais.

## 2. Problemas Efetivamente Reproduzidos / Confirmados (12)

| # | Bloco | Achado confirmado no código da `1A` (`bd8d0de`) |
|---|---|---|
| 1 | A | **Divergência de TTL (5 s vs. 30 s):** `isLockedByOtherTab()` considerava lock ativo por `30.000 ms`, enquanto `recoverInterruptedRestore()` aguardava apenas `5.000 ms` antes de disparar rollback automático — podendo reverter prematuramente uma restauração ainda ativa em outra aba. |
| 2 | A | **Journal sem lista explícita de chaves autorizadas nem proteção contra desvio de relógio:** `recoverInterruptedRestore()` e `rollbackFromSnapshot()` apenas excluíam `DANGEROUS_KEYS`, permitindo em teoria que um journal adulterado sobrescrevesse chaves de outros aplicativos na mesma origem (`localStorage`); não validavam `j.id`, `j.aba`, `j.iniciado_em` ou `j.alvo`, nem tratavam `age` negativo (clock drift futuro). |
| 3 | A | **Falha de limpeza do journal sem recuperação persistente:** em `applyRestore()`, falha na remoção/marcação gerava apenas texto transitório (`warnCleanup`) sem alerta persistente nem botão de nova tentativa; em `recoverInterruptedRestore()`, falha ao remover journal `estado: 'concluido'` era silenciada. |
| 4 | A | **Ausência de fingerprint entre prévia e aplicação:** se outra aba modificasse o `localStorage` depois da geração de `#restore-preview`, clicar em `#btn-restore-apply` aplicava a restauração sobre o estado alterado sem revalidar nem pedir nova confirmação. |
| 5 | B | **Inconsistência bytes vs. caracteres e limite `5 MB`:** `MAX_BACKUP_BYTES = 5000000` era comparado com `file.size` (bytes UTF-8) em arquivos e com `text.length` (unidades UTF-16) em texto colado; backups grandes com acentuação ou formatação *pretty* podiam falhar no próprio restaurador. |
| 6 | B | **Ausência de validação pós-mesclagem:** `planRestore()` validava somente as entradas individuais, não o estado final mesclado contra limites como `MAX_POEMS_LIST` (`2.000`) ou `dados_ilegiveis` (`200`). |
| 7 | B | **Omissão da lixeira no backup e descarte silencioso:** `pasargada_removed_poems_v1` não era incluída em `buildBackupPayload()` / `parseBackupText()` / `planRestore()`, e `validateRemovedPoems()` ignorava silenciosamente entradas malformadas em vez de rejeitar o backup inválido. |
| 8 | C | **Descarte de `contexto_migracao` na restauração:** `parseBackupText()` ignorava `contexto_migracao`, fazendo com que `titulo`, `autor`, `versao_texto`, `total_versos` e `texto_verso` de registros órfãos se perdessem após um único ciclo `export → restore → export`. |
| 9 | D | **Perda de propriedades extras legadas em poemas pessoais:** `sanitizePoemWhitelist()` descartava propriedades adicionais não listadas durante importação, backup, restauração e conflitos, embora `validateCustomPoemsStored()` as preservasse na leitura inicial. |
| 10 | D | **Ausência de alerta de divergência em anotações não salvas:** quando outra aba alterava o `localStorage` para o mesmo `poemId` mantido em `state.unsavedNotes`, o listener `storage` exibia apenas um toast genérico (*"Dados atualizados em outra aba"*) sem alertar divergência naquela anotação nem proteger o textarea caso não estivesse focado. |
| 11 | D | **Colisão de IDs com poemas oficiais na remoção:** `#remove-confirm` permitia marcar `#remove-also-associated` mesmo quando um poema pessoal compartilhava ID com um poema de `BUILTIN_POEMS` ou `state.catalogData`, o que excluiria favoritos, grifos e anotações do poema oficial. |
| 12 | D | **Falhas parciais na lixeira não recarregadas nem sinalizadas:** no rollback da remoção (`#btn-remove-confirm`) e na restauração da lixeira (`[data-restore-removed]`), falhas ao gravar/reverter `pasargada_removed_poems_v1` não recarregavam o estado real nem emitiam aviso explícito (`msg-warn`), podendo mascarar inconsistência como sucesso. |

## 3. Riscos Investigados que Não se Confirmaram

- **Execução de HTML/JavaScript (XSS):** todas as renderizações de títulos, autores, versos, anotações e mensagens de erro/status permanecem protegidas por `escapeHtml()` ou `textContent` (confirmado em `13-backup-validacao.spec.js`).
- **Prototype pollution:** `hasDangerousKey()` (recursivo) e construção de mapas via `Object.create(null)` já bloqueavam `__proto__`, `constructor` e `prototype` em backups e importações (confirmado em `13-backup-validacao.spec.js`).
- **Gravação automática na inicialização:** `applyTheme`, `applyFontSize`, `applyLineHeight` e `applyGlossaryToggle` já operavam somente no DOM na carga do app, sem sobrescrever dados ilegíveis (confirmado em `14-armazenamento-falhas.spec.js`).
- **Compatibilidade das 8 chaves legadas em downgrade:** a leitura em `legacy-index` (commit `f001a93`) continua funcionando integralmente sem perda dos dados básicos (confirmado em `16-compat-legado.spec.js` e `18-revisao-1a-r-integridade.spec.js`).
- **Retenção básica de `state.unsavedNotes` em `loadSingleKeyIntoState`:** o mapa em memória já era preservado quando `storage` disparava para *outras* notas; o problema real era a ausência de aviso explícito de divergência quando a alteração vinha para o *mesmo* `poemId` e a re-renderização do textarea desfocado (corrigido no achado #10).

## 4. Soluções Adotadas em `index.html`

- **Bloco A (commit `918b77b`):**
  - Constantes `JOURNAL_LOCK_TTL_MS = 15000`, `JOURNAL_CLOCK_DRIFT_TOLERANCE_MS = 5000` e conjunto explícito `AUTHORIZED_JOURNAL_KEYS` (as 8 chaves de `STORAGE_KEYS` + `conflicts`, `quarantine`, `removedPoems`, `migrationMeta`, excluindo `journal` e `probe`).
  - `validateJournal(j)` valida tipo, `versao: 1`, `estado`, `id`, `aba`, `iniciado_em` finito não negativo, `app_versao` opcional e restringe todas as chaves de `snapshot` (`string | null`) e `alvo` (`string`) a `AUTHORIZED_JOURNAL_KEYS`.
  - `getActiveOtherTabJournalState(j)` unifica a decisão entre `isLockedByOtherTab()` e `recoverInterruptedRestore()`: `future-drift` (`age < -5000`) é preservado como `corruptJournalRaw` sem rollback; `active-other` (`age < 15000`) mantém lock e agenda `scheduleRecoveryRecheck(age)`; `expired` (`>= 15000`) ou mesma aba executa rollback restrito a `AUTHORIZED_JOURNAL_KEYS`.
  - `finalizeJournalCleanup(journal)` tenta `removeItem`, recorre a marcador mínimo `{ versao: 1, id, aba, iniciado_em, estado: 'concluido', snapshot: {} }` e, se ambos falharem, ativa `state.journalCleanupFailed = true` com alerta persistente em `#storage-alert` e botão `#btn-retry-journal-cleanup`.
  - `computeLocalStateFingerprint()` (`fnv1a32` sobre as chaves de `AUTHORIZED_JOURNAL_KEYS` + `state.unsavedNotes`) é capturado na análise do backup e conferido em `#btn-restore-apply`; qualquer divergência recusa aplicação, atualiza a prévia, desmarca `#restore-confirm-replace` e exige nova confirmação.
- **Blocos B, C e D (commit `87691d1`):**
  - `getUtf8ByteLength(str)` (`TextEncoder` com fallback `Blob`) e `MAX_BACKUP_BYTES = 10 * 1024 * 1024` (`10 MiB` UTF-8) aplicados consistentemente a arquivo, texto colado e importador de poemas.
  - Exportação tenta JSON *pretty*; se `> 10 MiB`, usa JSON compacto com aviso; se ainda `> 10 MiB`, baixa o arquivo com aviso explícito e exibe `#btn-export-backup-lite` (sem `dados_ilegiveis` e `poemas_removidos`).
  - `planRestore()` revalida todos os alvos pós-mesclagem com `VALIDATORS[k]`, retornando `{ ok, errors, targets, summary }`; `#btn-restore-apply` é desabilitado quando `!plan.ok` e `applyRestore()` também aborta.
  - `dados.poemas_removidos` incluído em `buildBackupPayload()` e `buildBackupFromSnapshot()`, opcional no parse `v2` (compatível com `v1` e `v2` pré-`1A-R`), validado estritamente por `validateRemovedPoems()` (sem descarte silencioso), mesclado por `(id, texto, removido_em)` em ordem mais-recente-primeiro com corte FIFO `20` e aviso de descarte.
  - `AUX_KEYS.migrationMeta` (`pasargada_migration_meta_v1`) validado por `validateMigrationContext()`, mesclado sem sobrescrever valores preenchidos com `null` via `mergeMigrationContext()`, preservado em `buildBackupPayload()` para órfãos/grifos fora de faixa, incluído em `buildBackupFromSnapshot()` e capturado ao remover poema pessoal sem colisão oficial.
  - `sanitizePoemRecord(..., { preserveExtras: true })` substitui `sanitizePoemWhitelist()`, preservando até `30` propriedades extras próprias seguras (primitivos seguros ou arrays planos de até `50` primitivos seguros, strings extras `<= 10.000` chars) e atualizando `poemsEqualCanonical()`.
  - `getOfficialCollision(poemId)` (`'embutido' | 'catalogo' | null`) exibe badge na lista de poemas pessoais, desabilita/desmarca `#remove-also-associated` e protege o handler `#btn-remove-confirm`.
  - Falhas parciais ao reverter ou limpar a lixeira recarregam `AUX_KEYS.removedPoems` em memória e exibem aviso explícito (`msg-warn` / erro).
  - Listener `storage` detecta divergência por `poemId` em `state.unsavedNotes` (`state.unsavedNoteDivergences`), nunca sobrescreve o `#poem-note-textarea` quando o poema atual tem nota não salva e exibe alerta no `#notes-status`, `#storage-alert` e toast.

## 5. Testes Adicionados e Mapeamento dos 11 Cenários

| # | Cenário obrigatório `1A-R` | Spec / Teste |
|---|---|---|
| 1 | Restauração concorrente e recuperação do journal (8 s mantém trava; 16 s recupera) | `17-revisao-1a-r-concorrencia.spec.js` |
| 2 | Alteração de dados entre prévia e aplicação | `17-revisao-1a-r-concorrencia.spec.js` |
| 3 | Falhas na finalização do journal (tombstone mínimo + alerta persistente e `#btn-retry-journal-cleanup`) | `17-revisao-1a-r-concorrencia.spec.js` |
| 4 | Journal malformado, chave não autorizada (`chave_outro_app`) e timestamp futuro | `17-revisao-1a-r-concorrencia.spec.js` |
| 5 | Exportação e restauração de backup grande (~1,4–1,5 MiB UTF-8) + limite multibyte `> 10 MiB` | `18-revisao-1a-r-integridade.spec.js` + `13-backup-validacao.spec.js` |
| 6 | Mesclagem que ultrapassa limites de validação (`1.500 + 600 > 2.000` poemas) | `18-revisao-1a-r-integridade.spec.js` |
| 7 | Preservação da lixeira no backup `v2`, merge FIFO `20` e falha parcial ao restaurar | `18-revisao-1a-r-integridade.spec.js` |
| 8 | Round-trip de `contexto_migracao` em múltiplos ciclos `export → restore → export` | `18-revisao-1a-r-integridade.spec.js` |
| 9 | Preservação de anotações não salvas com alerta de divergência sob `storage` | `17-revisao-1a-r-concorrencia.spec.js` |
| 10 | Colisão entre IDs de poemas oficiais e pessoais | `18-revisao-1a-r-integridade.spec.js` |
| 11 | Propriedades extras legadas + compatibilidade com `v1`, `v2` pré-`1A-R` e `legacy-index` | `18-revisao-1a-r-integridade.spec.js` |

- **Ajuste em teste existente:** `14-armazenamento-falhas.spec.js` (passo `(c)` reload) passou a aguardar `{ timeout: 20000 }` para acomodar o novo TTL unificado de `15 s` antes do rollback automático.
- **Falhas ocorridas na 1ª execução de validação (todas nos testes, 43/46 passaram):**
  1. `14-armazenamento-falhas.spec.js`: aguardava `10 s` enquanto o novo TTL unificado do journal é `15 s` (corrigido para `timeout: 20000`).
  2. `17-revisao-1a-r-concorrencia.spec.js`: `window.__faultPlan` permanecia ativo ao simular escrita da outra aba no teste de notas não salvas (corrigido com `window.__faultPlan = null;` antes do `setItem` simulado).
  3. `18-revisao-1a-r-integridade.spec.js`: o teste inicial inseria `~1,32 MB` numa única nota, excedendo `MAX_NOTE_LEN = 100000` (o app corretamente quarentenou a chave inválida em `dados_ilegiveis` em vez de restaurá-la como nota válida); corrigido para `16` notas válidas de `~88 KB` cada.

## 6. Resultados das Duas Execuções Consecutivas Finais

Comando executado em `tests/`: `npm run audit; if ($LASTEXITCODE -eq 0) { npx playwright test }`

- **Execução 1 (`task-502`):**
  - `npm run audit`: OK (`builtinPoems: 13`, `catalogPoems: 320`, `mergedPoems: 330`, `mergedAuthors: 18`, `overlapCount: 3`, `catalogIndentedLines: 0`).
  - Playwright: **46 passed (`1.8m`)**.
- **Execução 2 (`task-506`):**
  - `npm run audit`: OK (saída idêntica à Execução 1).
  - Playwright: **46 passed (`1.4m`)**.

## 7. Riscos Remanescentes

1. **Concorrência fora do journal:** o `localStorage` não oferece transação/lock distribuído rígido; escritas simultâneas em milissegundos em chaves diferentes fora da janela ativa do journal ainda seguem *last-write-wins*.
2. **Consumo de espaço no journal:** a janela de restauração requer aproximadamente `~2×` o tamanho das chaves afetadas no `localStorage`.
3. **Backups acima de `10 MiB`:** mesmo a versão reduzida (`#btn-export-backup-lite`) pode ultrapassar `10 MiB` em acervos pessoais extremos, exigindo recorte manual para restauração direta no navegador.
4. **Ambiente de teste:** simulação de quota por interceptação de `Storage.prototype` e abas no mesmo contexto desktop do Google Chrome; não houve teste em dispositivos móveis reais com abas suspensas pelo sistema operacional.
5. **Semântica de downgrade:** reverter o código no servidor mantém as 8 chaves legadas legíveis, mas **não** desfaz alterações já gravadas no navegador do usuário.
6. **Bloqueio de publicação (`D010`):** `sw.js` não foi alterado na `1A`/`1A-R`; não publicar em produção antes da correção isolada de `P06`.
7. **Revisão independente pendente:** os commits e testes da `1A` e `1A-R` ainda não foram auditados independentemente pelo ChatGPT.

## 8. Commits da Subcampanha `1A-R`

| Commit | Mensagem | Escopo |
|---|---|---|
| `918b77b` | `Onda 01A-R: endurecimento de concorrência, journal, prévia e recuperação` | `index.html` |
| `87691d1` | `Onda 01A-R: integridade de backup, lixeira, metadados e preservação pessoal` | `index.html` |
| `feebb5b` | `Onda 01A-R: testes de regressão e endurecimento` | `tests/e2e/13`, `14`, `17`, `18` |
| `1814c62` | `Onda 01A-R: documentação da revisão e atualização de contratos` | `docs/` |
| `db8f840` | `Onda 01A-R: impedir rollback indevido quando limpeza do journal falha` | `index.html`, `tests/e2e/17` |
| *(commit de encerramento 1A-R)* | `Onda 01A-R: encerramento documental, correções de consistência e registro de ressalvas` | `docs/` |

Todos os commits anteriores da `1A` (`4614a8d` → `bd8d0de`) foram preservados intactos na branch `onda-01a/protecao-dados`.

## 10. Encerramento da `1A-R` — Correção Pontual Pós-Revisão e Ressalvas

- **Avaliação documental:** a revisão documental da `1A-R` pelo ChatGPT foi **favorável**, autorizando o prosseguimento para a Subcampanha `1C`, **com a ressalva explícita de que não houve auditoria independente do código-fonte nem da execução da suíte pelo ChatGPT**.
- **Verificação pontual executada antes da `1C` (commit `db8f840`):** foi confirmado que, se tanto `removeItem` quanto a marcação `estado: 'concluido'` falhassem após gravação bem-sucedida dos alvos, o journal permanecia `pendente` e o reload após `15 s` disparava rollback indevido. Corrigido com `inspectPendingJournalState(j)` (`completed` / `diverged` / `interrupted`), tentativa oportunista de limpeza em `writeKey()`, estado `state.ambiguousJournal` e botão `#btn-dismiss-ambiguous-journal`, acompanhado de teste de regressão em `17-revisao-1a-r-concorrencia.spec.js`.
- **Validação após a correção:** `npm run audit` OK (inalterado) + Playwright **47/47 passou (`1.6m`)**.

## 9. Comprovação de Respeito ao Escopo

- **Código de produção alterado:** exclusivamente [index.html](../../../index.html) (nenhum novo arquivo de runtime).
- **Arquivos excluídos preservados intactos:** `sw.js`, `manifest.json`, `poemas.json`, `README.md` e `icons/` (diff vazio contra `497e4e9e2baec17faacc328e1a86dd7232bfe7c9`).
- **Backlog:** `B010` e `B011` permanecem com status *"Em revisão"* em [BACKLOG.md](../../BACKLOG.md), aguardando aceitação independente.
- **Governança:** nenhum merge em `main`, nenhum push, nenhuma publicação e nenhum início da Subcampanha `1C`.
