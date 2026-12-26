# Pasárgada — Relatório Final da Subcampanha `1B` (Candidata local `v0.5.0`)

> **Branch local:** `onda-01b/catalogo-unico-identidade-estavel` (criada a partir de `main` em `c780a02`)
> **Base publicada atual:** `v0.4.1` (`5e1f798b2a96de404a4ec6736dc6b37b3d3ea283`, workflow `51871976477`)
> **Candidata local:** **`v0.5.0`** (`CATALOG_SCHEMA_VERSION = 2`, `CACHE_VERSION = '0.5.0-1'`, `BACKUP_SCHEMA_VERSION = 2`)
> **Escopo:** `B012` e `B013` (`D023` + `D024` / `E-01` a `E-07`)
> **Situação:** **Em revisão — aguardando avaliação e autorização explícita de Luis para merge, push e publicação.** Não houve merge em `main`, push, publicação ou início da `1D`.

---

## 1. Resumo das Alterações por Etapa

### Documentação (`D024` / `E-01` a `E-07` e aceite físico parcial em `B045`)
- Registrada **`D024`** em `docs/DECISOES.md` com as 7 deliberações aprovadas por Luis em 25/12/2026 (`E-01` a `E-07`).
- Registrado em `docs/BACKLOG.md` o **aceite em Android físico da v0.4.1 restrito à responsividade da tela inicial/catálogo** (`B045` parcial); demais testes físicos seguem pendentes.
- Atualizado `docs/campanhas/ONDA-01B/PLANO-1B.md`.

### `1B.1` — Base de referência e identidade estável
- Criado `tests/audit/generate-baseline-041.mjs` e gerado `docs/campanhas/ONDA-01B/referencia-v0.4.1.json` a partir do commit publicado `5e1f798` (`330` obras, `18` autores: `317` exclusivas do JSON, `10` exclusivas do HTML, `3` sobrepostas; `paridade_exata: true` contra o CSV anexado).
- Implementada nomenclatura canônica em `index.html`: `id` explícito congelado por obra (`E-07`), `aliases` (`[]`), `edicao_padrao`/`edicao_id`, `versao_texto` (`fnv1a32`), `tipo_edicao` (`unica` | `atualizada` | `historica`), `criterio_editorial` e lista `edicoes` opcional (presente **apenas** nas 3 obras sobrepostas, sem duplicação artificial nas outras 327, `E-01`).
- Novas importações pessoais recebem prefixo `pessoal-`. Colisões legadas entre poemas pessoais e oficiais são isoladas sob `pessoal-colisao-*` (`state.legacyCollisions`), mantendo ambos os textos acessíveis sem sombreamento nem descarte silencioso.

### `1B.4` — Proteção e continuidade dos dados pessoais (antes da remoção de `BUILTIN_POEMS`)
- Adicionadas chaves auxiliares autorizadas (incluídas em `AUTHORIZED_JOURNAL_KEYS`, `RESTORE_ORDER` e `VALIDATORS`):
  - `pasargada_highlight_records_v1` (grifos estruturados com `obra_id`, `edicao_id`, `versao_texto`, `indice_original`, `indice_atual`, `texto_original`, `contexto_anterior`, `contexto_posterior`, `estado` e `motivo`);
  - `pasargada_edition_notes_v1` (suporte estrutural a notas específicas por edição, sem UI `B047`);
  - `pasargada_migration_state_v1` (controle idempotente da migração).
- Incluída referência offline verificável `LEGACY_V041_ALTERED_REFS` para as 3 obras sobrepostas, permitindo recuperar grifos legados que possuíam apenas índice na `v0.4.0`/`v0.4.1`.
- Corrigida a precedência de `buildBackupPayload`: o texto original preservado nos registros estruturados **nunca** é sobrescrito por um índice desatualizado. Adicionados `grifos_detalhados` e `anotacoes_edicao` ao backup `v2` e deduplicação ciente de edição (`${poema_id}::${edicao_id || 'padrao'}#${indice}`).
- Escrita de grifos em duas fases com rollback em falha de quota/gravação, sem falso sucesso.
- Reconciliação determinística: linhas em branco preservam índices dos versos não vazios; versos repetidos sem contexto suficiente ficam como `pendente_revisao` (sem desempate só por proximidade); versos divididos/removidos preservam o texto original e recebem selo em *Salvos*; grifos de outra edição nunca são religados silenciosamente (`outra_edicao`).
- Tratamento de evento `storage` de aba antiga (`pasargada_highlights_v2`) preserva registros estruturados e de outras edições.
- Spec `24-1b-identidade-edicoes-dados.spec.js` validada (`4/4`) **antes** da remoção de `BUILTIN_POEMS`.

### `1B.2` — Curadoria editorial e biográfica documentada
- Registrado integralmente em [CURADORIA-1B.md](CURADORIA-1B.md) com comparações wikitexto da `pt.wikisource.org` consultadas em 26/12/2026:
  - ***Canção do Exílio* (`E-02`):** `Primeiros Cantos` (1846), 5 estrofes restauradas na edição histórica (`Página:Primeiros cantos- poesias.pdf/13` e `/14`, rev. `547074`/`547083`, `level=3`); variante `"Sem que eu desfructe os primores"` registrada.
  - ***A Carolina* (`E-03`):** corrigido metadado anacrônico `Poesias Completas (1901)` para ***Relíquias de Casa Velha* (1906)** em ambas as edições (`Página:Reliquias de Casa Velha.djvu/10`, rev. `449799`, `level=3`); variante `"toda humana lida"` vs. `"toda a humana lida"` registrada como provisória.
  - ***Acrobata da Dor* (`E-04`):** `Broquéis` (1893), 4 estrofes (`Página:Broqueis.pdf/109` e `/110`, rev. `358881`/`358883`, `level=4`); registrado provável erro de OCR `"gavrochc"` e omissão de pontuação final nos versos 13–14 na transcrição da Wikisource.
  - **10 obras exclusivas do HTML** migradas com IDs congelados, mantendo **ambas as variantes de Camões** (`E-06`) e os autores **Mário de Andrade** e **Oswald de Andrade** (`E-05`).
  - **11 biografias divergentes** revisadas e padronizadas (incluindo correção `"contensão"` → `"contenção"` em Machado de Assis).

### `1B.3` — Fonte única (`poemas.json`), recuperação de catálogo e candidata `v0.5.0`
- Criado `tests/audit/build-catalog-1b.mjs` e consolidado `poemas.json` (`330` obras, `18` autores, `3` obras multiedição, `624.714` bytes).
- Removidos `BUILTIN_POEMS`, `mergeExternalPoems(BUILTIN_POEMS, 'embutido')` e a checagem de colisão embutida em `getOfficialCollision()`.
- Em `loadCatalogJson()`: validação passou a exigir `typeof data[0].id === 'string'`; estados explícitos `error` e `incompatible` preservam todos os dados pessoais, adiam `migrateLegacyPersonalData()` até o catálogo estar pronto e exibem `#catalog-error-banner` com o botão **`#btn-retry-catalog`** (*"Tentar recarregar catálogo"*).
- **Bug real detectado e corrigido durante os testes (`16-compat-legado.spec.js`):** sem `BUILTIN_POEMS`, se o usuário já possuía um poema pessoal no `localStorage`, a renderização inicial selecionava o poema pessoal antes do término do `fetch('./poemas.json')` e não reposicionava para o primeiro poema oficial após a carga. Corrigido com a flag `state.userSelectedPoem` (só fica `true` após clique explícito em `selectPoem()`).
- Elevada a candidata local para `APP_VERSION = '0.5.0'`, `CATALOG_SCHEMA_VERSION = 2`, `CACHE_VERSION = '0.5.0-1'` em `index.html`, `sw.js` e `README.md`, mantendo intactas todas as proteções `1C-M` e `1C-R` (`cacheExistedBefore`, validação SHA-256 em memória e bloqueio de sobrescrita parcial).
- Atualizado `tests/audit/catalog-audit.mjs` para distinguir `referencia-v0.4.1.json` (histórica) de `poemas.json` (fonte única ativa) e falhar (`exit 1`) diante de qualquer divergência de ID, duplicata, campo obrigatório ausente, perda das variantes de Camões ou inconsistência biográfica por autor.

---

## 2. Evidência de Preservação dos IDs (`E-06` e `E-07`)

Resultado de `npm run audit` sobre `poemas.json` vs. `docs/campanhas/ONDA-01B/referencia-v0.4.1.json`:

```json
{
  "builtinPoems": 0,
  "catalogPoems": 330,
  "catalogAuthors": 18,
  "missingFromCatalog": 0,
  "unexpectedInCatalog": 0,
  "dupCatalogIds": 0,
  "multiEditionWorks": 3,
  "camoesBothPresent": true,
  "bioInconsistencies": 0,
  "missingRequiredFields": 0
}
```

- **Ambas as variantes de Camões preservadas separadamente (`E-06`):**
  - `luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver`
  - `luis-de-camoes-amor-he-hum-fogo-que-arde-sem-se-ver`
- **Obras com múltiplas edições (`edicoes.length === 2`):**
  - `goncalves-dias-cancao-do-exilio`
  - `machado-de-assis-a-carolina`
  - `cruz-e-sousa-acrobata-da-dor`

---

## 3. Verificações Automatizadas Executadas

| Verificação | Resultado |
|---|---|
| `npm run audit` | **OK (`exit 0`)** — `330` obras, `18` autores, `0` `BUILTIN_POEMS`, `0` ausentes/inesperados/duplicados, `0` inconsistências de bio |
| `npm run check-release` (vs. `https://digitton.github.io/pasargada/sw.js`) | **OK (`exit 0`)** — `v0.5.0` (`cache 0.5.0-1`), `18 CORE_ASSETS` com SHA-256, `3` licenças OFL, `21` arquivos na allowlist, `3` alterações com novo `CACHE_VERSION (0.4.1-1 -> 0.5.0-1)` |
| Staging seletivo (`--stage ../_stage_verify_tmp --require-published-baseline`) | **OK (`exit 0`)** — `21 arquivos + .nojekyll` (`22` arquivos no total; sem `tests/`, `docs/`, `.github/` ou `README.md`; diretório temporário removido) |
| Playwright — Pass 1 (antes das correções finais) | `77/84` passaram; `7` falhas diagnosticadas (`1` bug real em `16-compat-legado` corrigido com `state.userSelectedPoem`; `6` ajustes de seletor/precondição nos testes `03`, `18` e `25`) |
| Playwright — Reexecução direcionada (`03`, `16`, `18`, `25`) | **`14/14` passaram (`20.0s`)** |
| Playwright — **Execução consecutiva 1** (suíte completa) | **`84/84` passaram (`1.6m`, `exit 0`)** |
| Playwright — **Execução consecutiva 2** (suíte completa) | **`84/84` passaram (`1.6m`, `exit 0`)** |

### Testes invertidos/atualizados (`D008` / `D013`) e novos
- `01-inicializacao.spec.js`: mantém `@achado-N01` (sequência adjacente do Poema do Dia) e confirma ausência de salto `13 -> 330`.
- `02-catalogo.spec.js`: invertidos `@achado-P02` → `@aceite-P02` e `@achado-N03` → `@aceite-N03`.
- `03-ids-grifos.spec.js`: invertido `@achado-P03 @achado-N04` → `@aceite-P03 @aceite-N04`.
- `06`, `11`, `19`, `20`, `21`, `23`: atualizados para `v0.5.0` / `0.5.0-1` / `0.5.0-2` (em `20`, `catalog-incompatible` agora exige `#count-poemas === '0'` e `#btn-retry-catalog`).
- `08`, `15`: seletores atualizados para o novo prefixo `pessoal-`.
- `18`: colisão legada com Camões passa a esperar `331` registros (ambos os textos visíveis) e texto `'colide com poema oficial'`.
- `24-1b-identidade-edicoes-dados.spec.js` (4 testes) e `25-1b-fonte-unica-transicao-recuperacao.spec.js` (6 testes): identidade, múltiplas edições, `buildBackupPayload` em A/B/C, linha em branco/repetido/dividido/removido, salto direto `v0.4.0`/`v0.4.1 -> 0.5.0`, backups `v1`/`v2`, evento `storage` de aba antiga, falha HTTP `503` com recuperação em `#btn-retry-catalog` e abertura 100% offline.

---

## 4. Limitações Remanescentes e Itens Não Executados

- **Conferência visual de fac-símiles pendente:** não houve leitura visual direta das imagens/PDFs digitalizados na BBM Digital USP (`45000018348`, `45000018598`, `45000018780`). As variantes apontadas em *Canção do Exílio* (`desfructe`/`eu`), *A Carolina* (`toda humana lida`/`toda a humana lida`) e *Acrobata da Dor* (`"gavrochc"` e pontuação dos versos 13–14) permanecem registradas como provisórias em [CURADORIA-1B.md](CURADORIA-1B.md).
- **Validação física vs. automatizada:**
  - **Executado e aceito fisicamente em Android (registrado em `D024`):** responsividade da tela inicial/catálogo da **`v0.4.1`**.
  - **NÃO executado fisicamente:** qualquer teste da **candidata local `v0.5.0`** (ainda não publicada), nem os demais itens físicos pendentes da `v0.4.1` (instalação PWA, modo avião, atualização offline e persistência de dados no dispositivo real).
- **Sem auditoria independente do código pelo ChatGPT** nesta candidata local.
- **Escopo preservado:** sem UI de alternância de edições (`B047`, Onda 04), sem comparação lado a lado (`B063`, Onda 06), sem fusão dos dois registros de Camões (`E-06`, Onda 03), sem reconstrução em massa das `249` estrofes do JSON anterior (Onda 03) e sem correções de acessibilidade da `1D` (`B016`; o diagnóstico `axe-core` segue informativo com `1` violação de `color-contrast` com `16` ocorrências).
- **Limite de restauração de backup:** mantido em `10 MiB` UTF-8 (`B010`/`B070`).

---

## 5. Procedimento de Recuperação

- **Falha de rede ou catálogo inválido no carregamento:** nenhum dado pessoal é removido ou migrado prematuramente; o banner `#catalog-error-banner` e a barra `#storage-alert` informam o problema e o botão **`#btn-retry-catalog`** permite recarregar assim que a conexão ou o arquivo for restabelecido.
- **Falha de quota/gravação em grifo ou restauração:** escrita em duas fases com rollback automático; se houver falha dupla na limpeza do journal, a recuperação segue as regras da `1A-R` sem desfazer alterações posteriores.
- **Reversão segura caso uma futura publicação da `v0.5.0` apresente problema:** seguir [PUBLICACAO-E-OPERACAO.md](../../PUBLICACAO-E-OPERACAO.md) §5 (`git revert -m 1 <sha-do-merge>` preservando `P06`, `1C-R` e o workflow seletivo, incrementando `CACHE_VERSION`, executando `npm run sync-release` e nunca restaurando o SW legado `pasargada-v4`). Os dados criados sob a `v0.5.0` permanecem em chaves compatíveis (`pasargada_favorites_v1`, `pasargada_notes_v1`, `pasargada_highlights_v2`), além das novas chaves auxiliares.

---

## 6. Commits Locais da Branch (`main..HEAD`)

1. `98fd37e` — `docs(1b): registrar D024 (E-01 a E-07 e aceite Android v0.4.1 em B045)`
2. `177a848` — `feat(1b.1): gerar referencia v0.4.1 e implementar identidade estavel de obra, edicao e poemas pessoais`
3. `07a8aac` — `feat(1b.4): preservar grifos por edicao/verso, corrigir buildBackupPayload e implementar reconciliacao`
4. `659d342` — `docs(1b.2): documentar curadoria das 3 obras sobrepostas, 10 embutidas e 11 biografias`
5. *(Commit 5, a ser criado no fechamento)* — `feat(1b.3): consolidar fonte unica em poemas.json, remover BUILTIN_POEMS e preparar candidata v0.5.0`
