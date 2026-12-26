# Onda 01A — Formato de Backup, Validação e Estratégia de Integridade e Recuperação

> Documento de especificação prévia à implementação da Subcampanha 1A (requisito 4.4). Qualquer ajuste verificado durante a implementação deve ser registrado em seção de divergências ao final deste arquivo.

## 1. Princípio de Compatibilidade das 8 Chaves Vigentes

As **8 chaves atuais de `localStorage`** mantêm exatamente seus nomes e formatos JSON legados para preservar compatibilidade com a versão anterior (downgrade seguro) e com a futura migração da `1B`:

| Chave | Formato aceito e validado |
|---|---|
| `pasargada_theme_v2` | `'claro' \| 'sepia' \| 'escuro'` |
| `pasargada_fontsize_v2` | inteiro `0..4` |
| `pasargada_lineheight_v2` | inteiro `0..2` |
| `pasargada_glossary_v2` | `boolean` |
| `pasargada_favorites_v1` | `string[]` (cada ID casando `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`, comprimento `<= 400`, deduplicado, `<= 10.000` itens) |
| `pasargada_notes_v1` | objeto simples `{ [poemId]: string }` (chaves casando `ID_RE`, valores `<= 100.000` chars, `<= 10.000` entradas) |
| `pasargada_highlights_v2` | objeto simples `{ [poemId]: number[] }` (inteiros `0..9999`, `<= 2.000` por poema, deduplicados e ordenados, `<= 10.000` poemas) |
| `pasargada_custom_poems_v1` | array (`<= 2.000`) de objetos com `autor`, `titulo` e `texto` strings não vazias após `.trim()` (propriedades extras legadas são preservadas na leitura e no repasse) |

Chaves auxiliares introduzidas na `1A` (ignoradas caso o código seja revertido para a Onda 00):
- `pasargada_conflicts_v1`: `{ anotacoes: Record<poemId, string[]>, poemas_pessoais: Record<poemId, RawPoem[]> }`
- `pasargada_quarantine_v1`: mapa de registros brutos ilegíveis preservados (`{ [chave@timestamp]: { chave, bruto, motivo, detectado_em } }`)
- `pasargada_restore_journal_v1`: registro de recuperação de restauração (`journal`)
- `pasargada_removed_poems_v1`: fila FIFO (até `20` itens) de poemas pessoais removidos recentemente (`{ poema, removido_em }`) — **incluída no backup `v2` a partir da `1A-R`**
- `pasargada_migration_meta_v1`: contexto auxiliar persistente de migração (`{ esquema_ids, poemas, grifos }`) preservando metadados originais de órfãos e grifos através de múltiplos ciclos `export → restore → export` (**introduzida na `1A-R`**)
- `pasargada__probe`: chave transitória usada apenas em `probeStorage()`

## 2. Formato do Backup Versionado (`v3` na `v0.5.0`; leitura `v1`, `v2` e `v3`)

> **Por que `v3`?** Na revisão de fechamento da `1B`, a execução isolada de `parseBackupText()` da **`v0.4.1`** com um backup `v2` contendo `grifos_detalhados` e `anotacoes_edicao` mostrou que a versão antiga aceitava o arquivo como completo, mas **ignorava silenciosamente** os novos campos. Com **`versao_esquema: 3`**, a `v0.4.1` recusa explicitamente o backup e orienta a atualizar o aplicativo (comprovado em teste real no Playwright `26`).

Exportado como `pasargada-backup-AAAA-MM-DD.json` a partir do **estado em memória** (incluindo eventuais anotações ainda não persistidas por erro de armazenamento, funcionando como via adicional de recuperação):

```json
{
  "formato": "pasargada-backup",
  "versao_esquema": 3,
  "app": "Pasárgada",
  "app_versao": "0.5.0",
  "exportado_em": "2026-12-26T12:00:00.000Z",
  "dados": {
    "preferencias": {
      "tema": "sepia",
      "tamanho_fonte_idx": 2,
      "entrelinha_idx": 1,
      "glossario_ativo": true
    },
    "favoritos": ["luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver"],
    "versos_grifados": {
      "luis-de-camoes-a-chaga-que-senhora-me-fizestes": [0, 3]
    },
    "grifos_detalhados": [
      {
        "chave": "luis-de-camoes-a-chaga-que-senhora-me-fizestes::rimas-1595-padrao::3",
        "obra_id": "luis-de-camoes-a-chaga-que-senhora-me-fizestes",
        "edicao_id": "rimas-1595-padrao",
        "versao_texto": "fnv1a32:...",
        "indice_original": 3,
        "indice_atual": 3,
        "texto_original": "Que bem descobre o intento que tivestes.",
        "contexto_anterior": "...",
        "contexto_posterior": "...",
        "estado": "ancorado",
        "motivo": null,
        "criado_em": "2026-12-26T12:00:00.000Z"
      }
    ],
    "anotacoes": {
      "luis-de-camoes-a-chaga-que-senhora-me-fizestes": "Impressão de leitura"
    },
    "anotacoes_edicao": {
      "goncalves-dias-cancao-do-exilio": {
        "primeiros-cantos-1846-historica": "Anotação específica da edição histórica"
      }
    },
    "poemas_pessoais": [],
    "poemas_removidos": [],
    "conflitos": {
      "anotacoes": {},
      "poemas_pessoais": {}
    },
    "dados_ilegiveis": {}
  },
  "contexto_migracao": {
    "esquema_ids": "id-explicito-v1",
    "poemas": {
      "luis-de-camoes-a-chaga-que-senhora-me-fizestes": {
        "titulo": "A chaga que, Senhora, me fizestes",
        "autor": "Luís de Camões",
        "id_legado": "luis-de-camoes-a-chaga-que-senhora-me-fizestes",
        "origem": "catalogo",
        "orfao": false,
        "versao_texto": "fnv1a32:1a2b3c4d",
        "total_versos": 14
      }
    },
    "grifos": [
      {
        "poema_id": "luis-de-camoes-a-chaga-que-senhora-me-fizestes",
        "edicao_id": "rimas-1595-padrao",
        "indice": 3,
        "texto_verso": "Que bem descobre o intento que tivestes."
      }
    ]
  }
}
```

- **Chaves auxiliares da `1B`:** `pasargada_highlight_records_v1` (grifos estruturados), `pasargada_edition_notes_v1` (anotações específicas por edição) e `pasargada_migration_state_v1` (controle idempotente da migração). As **8 chaves legadas** do `localStorage` permanecem intactas.
- **`buildBackupFromSnapshot()` (`v3`):** também inclui `grifos_detalhados` e `anotacoes_edicao` nos backups de recuperação gerados a partir do journal.
- **`versao_texto`:** hash FNV-1a 32 bits em hexadecimal sobre o `texto` do poema em memória.
- **Órfãos:** todo ID referenciado em `favoritos`, `versos_grifados` ou `anotacoes` sem poema correspondente no acervo em memória recebe entrada em `contexto_migracao.poemas` com `"orfao": true` e campos textuais nulos, e em `contexto_migracao.grifos` recebe `"texto_verso": null`.
- **Na restauração:** `contexto_migracao` é validado estritamente (`validateMigrationContext`) e **preservado/mesclado sem sobrescrever campos preenchidos com `null`** em `pasargada_migration_meta_v1`. Backups `v1` (sem `formato`) e `v2` (com ou sem `poemas_removidos`, `contexto_migracao`, `grifos_detalhados` ou `anotacoes_edicao`) continuam aceitos integralmente em `Mesclar` e `Substituir`, preservando seções ausentes.

### 2.1 Compatibilidade com Backup Legado (`v1`)

O parser aceita backups gerados pela Onda 00 sem campos `formato` / `versao_esquema`, desde que:
- a raiz seja objeto simples com `app` ausente ou igual a `'Pasárgada'`; e
- contenha ao menos uma das chaves `favoritos`, `versos_grifados` ou `anotacoes`.

Seções ausentes no arquivo legado (`preferencias`, `poemas_pessoais`, `poemas_removidos`, `conflitos`, `dados_ilegiveis`) **não** entram no plano de alteração e nunca apagam os dados correspondentes já existentes no navegador (nem em `Mesclar`, nem em `Substituir`).

## 3. Validação e Tratamento como Dados Não Confiáveis

- Tamanho máximo do arquivo/texto: **`10 MiB` (`10.485.760` bytes UTF-8)** verificados de forma consistente por `getUtf8ByteLength()` tanto para arquivo (`file.size` + conteúdo) quanto para texto colado (e no importador de poemas).
- Exportação de backups grandes (`1A-R`): tenta JSON formatado (*pretty*); se ultrapassar `10 MiB`, serializa em JSON compacto e avisa o leitor; se ainda assim ultrapassar `10 MiB`, realiza o download com aviso explícito e oferece o botão `#btn-export-backup-lite` (versão reduzida sem `dados_ilegiveis` e sem `poemas_removidos`).
- `JSON.parse` protegido; qualquer raiz que não seja objeto simples (ex.: array de poemas → mensagem orientando a usar *Importar poemas*) é rejeitada.
- `versao_esquema` em `pasargada-backup`: aceita inteiros `2` e `3` (`BACKUP_SCHEMA_VERSION = 3` na `v0.5.0`); se `> 3`, rejeita explicitamente com instrução para atualizar o aplicativo; outros valores são rejeitados como não suportados.
- Validação estrita de `grifos_detalhados` e `anotacoes_edicao` (`v3` e `v2` quando presentes): `edicao_id` não vazio/fora de `DANGEROUS_KEYS`, `estado` dentro de `VALID_HIGHLIGHT_STATES`, `indice_original` e `indice_atual` inteiros `0..9999` (ou `null` em `indice_atual`), e tipos/limites de strings verificados; qualquer inconsistência rejeita o arquivo inteiro sem alterar o `localStorage`.
- Verificação recursiva de chaves perigosas (`__proto__`, `constructor`, `prototype`) em qualquer nível do JSON → rejeição imediata.
- Mapas construídos com `Object.create(null)`.
- Propriedades de poemas pessoais (`1A-R`): `sanitizePoemRecord(..., { preserveExtras: true })` valida os campos padrão (`autor`, `titulo`, `texto`, `datas`, `pais`, `movimento_literario`, `biografia`, `livro`, `ano`, `fonte_url`) e **preserva até 30 propriedades extras próprias seguras** (nomes `1–80` chars fora de `DANGEROUS_KEYS`, valores primitivos seguros ou listas planas de até 50 primitivos seguros; strings extras `<= 10.000` chars), rejeitando objetos aninhados ou chaves perigosas. `poemas_removidos` passa pelo mesmo validador estrito (sem descarte silencioso).
- Validação pós-mesclagem (`1A-R`): `planRestore()` revalida **todos** os alvos finais com `VALIDATORS[k]` antes de habilitar `#btn-restore-apply`; `applyRestore()` também aborta caso `plan.ok === false`.
- Qualquer erro de validação rejeita o arquivo inteiro (listando até 5 caminhos com erro) sem modificar o `localStorage`.
- Toda exibição em UI utiliza `textContent` ou `escapeHtml()`, impedindo injeção HTML/XSS.

## 4. Políticas de Restauração (`Mesclar` vs. `Substituir`)

### 4.1 Modo `Mesclar` (padrão)
- **Favoritos:** união preservando a ordem local e acrescentando novos ao final.
- **Grifos:** união por `poemId`, deduplicada e ordenada numericamente.
- **Anotações:** se ausente localmente, adota a do backup; se idêntica, mantém; se divergente, mantém a anotação local e registra a do backup em `conflitos.anotacoes[poemId]` (sem duplicar textos iguais).
- **Poemas pessoais:** comparados por ID derivado (`slugify(autor)-slugify(titulo)`). Se ausente localmente, adiciona; se igual nos campos de whitelist, mantém; se divergente, mantém o local e registra o do backup em `conflitos.poemas_pessoais[poemId]`.
- **Preferências:** somente incluídas no plano se o leitor marcar explicitamente a opção *"Aplicar preferências do backup"* (desmarcada por padrão).
- **Conflitos e `dados_ilegiveis` do backup:** unidos sem duplicatas; entradas de `dados_ilegiveis` vão para `pasargada_quarantine_v1` sob chave `nome@importado-<timestamp>`.
- **Removidos recentemente (`poemas_removidos`, `1A-R`):** na mesclagem, deduplicados por `(id, texto, removido_em)`, ordenados do mais recente ao mais antigo e truncados para FIFO `20` (com aviso prévio caso itens antigos sejam descartados); na substituição, substituídos apenas se presentes no backup.
- **Órfãos e metadados de migração:** preservados integralmente (inclusive `titulo`, `autor`, `versao_texto`, `total_versos` e `texto_verso`).

### 4.2 Modo `Substituir`
- Aplica os valores do backup para cada seção **presente** no arquivo.
- Seções **ausentes** no arquivo (ex.: preferências e poemas pessoais num backup `v1`) permanecem intactas.
- A quarentena local (`pasargada_quarantine_v1`) **nunca** é apagada na substituição (apenas mesclada).
- Exige exibição explícita da lista de seções afetadas, aviso caso existam anotações não salvas em memória e marcação obrigatória de checkbox de confirmação antes de habilitar o botão de aplicação.

## 5. Estratégia de Integridade e Recuperação de Falhas

### 5.1 Problema e limitações da Web Storage API
O `localStorage` do navegador não oferece transações atômicas entre múltiplas chaves: uma restauração que atualiza até 8 chaves pode ser interrompida no meio por `QuotaExceededError`, fechamento súbito da aba ou falha de acesso, deixando o conjunto em estado parcialmente aplicado. Além disso, em condições de quota esgotada ou armazenamento bloqueado, não se pode presumir que um snapshot local será gravado com sucesso.

### 5.2 Solução adotada: Journal em gravação única + Rollback conservador
1. **Snapshot prévio obrigatório antes de alterar qualquer chave:** antes de modificar as chaves de destino, `applyRestore(plan)` lê o conteúdo bruto (`getItem`) de todas as chaves afetadas e tenta gravar **um único item** `pasargada_restore_journal_v1` contendo:
   `{ versao: 1, id, aba: TAB_ID, iniciado_em, estado: 'pendente', app_versao, snapshot: { [key]: raw | null }, alvo: { [key]: rawString } }`, seguido de verificação por releitura.
2. **Aborte seguro se o journal falhar:** se a gravação ou verificação do journal falhar (ex.: falta de espaço), a restauração é **imediatamente abortada sem tocar em nenhuma chave**, exibindo explicação clara e oferecendo botão para baixar o backup atual. **Não existe modo forçado destrutivo.**
3. **Preservação de dados ilegíveis em quarentena:** se alguma chave presente em `targets` estava em estado `corrupt` ou `invalid` e ainda não havia sido arquivada, a atualização de `pasargada_quarantine_v1` entra no próprio plano (e no snapshot), impedindo perda silenciosa de dados ilegíveis.
4. **Aplicação ordenada e rollback em falha parcial:** os alvos são gravados um a um com verificação por releitura em ordem fixa (`favoritos`, `grifos`, `anotacoes`, `conflitos`, `quarentena`, `poemas_removidos`, `pasargada_migration_meta_v1`, `poemas_pessoais`, `preferencias`). Se qualquer escrita falhar:
   - Executa-se **rollback** imediato restaurando `snapshot[k]` para todas as chaves do plano.
   - Se o rollback tiver sucesso integral, o journal é removido e o usuário é informado de que os dados anteriores foram mantidos.
   - Se o rollback também falhar (falha dupla grave), o **journal é mantido** no `localStorage` e a interface oferece download imediato dos dados anteriores reconstruídos a partir do `snapshot`.
5. **Conclusão e limpeza do journal:** após todos os alvos serem gravados e verificados, `removeItem(journal)` é chamado e verificado (`getItem === null`). Caso a remoção falhe, tenta-se marcar `estado: 'concluido'` para que a próxima inicialização apenas limpe o registro sem fazer rollback indevido.
6. **Recuperação na inicialização (`recoverInterruptedRestore` — `1A-R`):** ao abrir o aplicativo, antes de carregar `state`:
   - Todo journal é validado integralmente por `validateJournal()`, exigindo `versao: 1`, `id`, `aba`, `iniciado_em` numérico finito não negativo, `estado` (`'pendente' | 'concluido'`) e **todas as chaves de `snapshot` e `alvo` pertencentes à lista explícita `AUTHORIZED_JOURNAL_KEYS`** (restringe atuação apenas às chaves do Pasárgada, impedindo sobrescrita de chaves de outros aplicativos na mesma origem).
   - Se existir journal `estado: 'concluido'`, tenta-se removê-lo; caso a remoção falhe, sinaliza-se `state.journalCleanupFailed = true` com alerta persistente e botão `#btn-retry-journal-cleanup`.
   - Se existir journal `estado: 'pendente'` com timestamp no futuro além da tolerância de desvio de relógio (`age < -5 s`), ele é preservado como suspeito/ilegível (`corruptJournalRaw`) sem rollback.
   - Se existir journal `estado: 'pendente'` de outra aba dentro do **TTL unificado de `15 s`** (`JOURNAL_LOCK_TTL_MS`), tanto `isLockedByOtherTab()` quanto `recoverInterruptedRestore()` tratam-no como bloqueio temporário de aba ativa e reagendam a checagem automaticamente.
   - Se existir journal `estado: 'pendente'` expirado (`>= 15 s`) ou da própria aba, `inspectPendingJournalState(j)` compara as chaves de `j.alvo` com o estado atual no `localStorage`:
     - **`'completed'` (todos os alvos já gravados):** **não** executa rollback; apenas tenta limpar o journal via `finalizeJournalCleanup(j)` (sinalizando `journalCleanupFailed` se a limpeza continuar falhando).
     - **`'diverged'` (alterações posteriores presentes ou leitura incerta):** **não** executa rollback; preserva todos os dados atuais, expõe `state.ambiguousJournal` no `#storage-alert` e oferece download do snapshot e botão `#btn-dismiss-ambiguous-journal`.
     - **`'interrupted'` (estado parcial entre `snapshot` e `alvo`, ou journal legado sem `alvo`):** executa rollback automático restrito a `AUTHORIZED_JOURNAL_KEYS`, finaliza a limpeza via `finalizeJournalCleanup()` (remoção ou marcador mínimo `{ estado: 'concluido', snapshot: {} }` se a remoção falhar) e exibe alerta informando que os dados anteriores foram recuperados.
   - Em `writeKey()`, se houver `journalCleanupFailed`, tenta-se oportunisticamente concluir `finalizeJournalCleanup()` antes da nova gravação.
   - Se o journal estiver ilegível, malformado ou contiver chave não autorizada, **não** é alterado nem removido, exibindo alerta e opção de download do registro bruto.
   - **Detecção de alteração entre prévia e aplicação (`1A-R`):** ao analisar um backup, registra-se `computeLocalStateFingerprint()` (`fnv1a32` sobre as chaves de `AUTHORIZED_JOURNAL_KEYS` e `state.unsavedNotes`). Ao clicar em *Aplicar restauração*, se o estado local tiver mudado, a aplicação é recusada, a prévia é recalculada, `#restore-confirm-replace` é desmarcado e exige-se nova confirmação.
7. **Concorrência entre abas e versões:**
   - Um listener `storage` sincroniza alterações nas chaves vindas de outras abas e respeita um lock brando enquanto outra aba mantém um journal `pendente` ativo (`isLockedByOtherTab()`), recusando novas gravações concorrentes durante a restauração. Limitação documentada: edições simultâneas em milissegundos em chaves distintas não têm lock distribuído rígido (*last-write-wins* residual).
   - **Justificativa da escolha conservadora (rollback vs. roll-forward):** em falhas de armazenamento ou interrupção, voltar ao estado comprovadamente íntegro anterior à operação evita consolidar dados incompletos ou corrompidos; além disso, como os dados das 8 chaves mantêm o formato legado, o downgrade de código continua legível pela versão anterior, embora **reverter o código no servidor por si só não restaure dados já sobrescritos no navegador do usuário** (por isso o snapshot/rollback local e o backup exportável são indispensáveis).
   - **Limitação de espaço:** durante a janela da restauração, o journal exige aproximadamente `~2×` o tamanho das chaves afetadas em `localStorage`.

## 6. Ajustes Menores Observados na Implementação

- `looksLikeBackupObject()` (no importador de poemas) rejeita também objetos JSON genéricos que contenham `favoritos`, `versos_grifados` ou `anotacoes` sem `autor`/`titulo`, orientando o leitor a usar *Restaurar backup*.
- `isLockedByOtherTab()` considera ativo um journal `pendente` de outra aba com até `30 s` de idade, enquanto `recoverInterruptedRestore()` aguarda `5 s` antes de assumir interrupção e executar rollback automático. *(Corrigido na `1A-R`: TTL unificado em `15 s` via `getActiveOtherTabJournalState()`.)*
- Na `1A-R`, adicionaram-se: `AUTHORIZED_JOURNAL_KEYS`, `validateJournal()`, `finalizeJournalCleanup()` + `#btn-retry-journal-cleanup`, fingerprint de prévia (`computeLocalStateFingerprint()`), limite unificado em bytes UTF-8 (`10 MiB`), validação pós-mesclagem, inclusão de `poemas_removidos` no backup `v2`, persistência de `contexto_migracao` (`pasargada_migration_meta_v1`), preservação de propriedades extras seguras em poemas pessoais, guarda contra colisão de ID com poemas oficiais na remoção e alerta explícito de divergência em anotações não salvas sob evento `storage`.
- Durante a exportação (`buildBackupPayload()`), chaves atualmente em estado `corrupt`/`invalid` ainda não quarentenadas são incluídas em `dados.dados_ilegiveis` sob o sufixo `@nao-quarentenado-<timestamp>`, garantindo preservação mesmo se o leitor exportar antes de gravar qualquer alteração.
