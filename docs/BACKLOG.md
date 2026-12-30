# Pasárgada — Backlog Estratégico

> Baseado em [PLANO-DIRETOR.md](PLANO-DIRETOR.md) §6 e atualizado com o encerramento da Onda 00 (ver [DIAGNOSTICO.md](campanhas/ONDA-00/DIAGNOSTICO.md) e [DECISOES.md](DECISOES.md)).
> Estados de governança (§8.1): `Planejado` → `Em especificação` → `Autorizado` → `Em implementação` → `Em revisão` → `Aceito/Concluído` (ou `Bloqueado/Rejeitado`). IDs são permanentes e nunca devem ser reutilizados.
> **Nota de inventário:** O backlog possui **46 itens efetivos**, com numeração descontínua entre `B000` e `B075`: `B000–B002` (3), `B010–B016` (7), `B020–B022` (3), `B030–B036` (7), `B040–B047` (8), `B050–B054` (5), `B060–B066` (7) e `B070–B075` (6).

## 1. Itens de Backlog (B000–B075)

| ID | Entrega / Proposta | Onda / Subcampanha | Prioridade | Situação | Achados vinculados |
|---|---|---|---|---|---|
| B000 | Inventário técnico, baseline, mapa de funcionalidades e riscos | 00 | P0 | Aceito (documental) — execução validada pelo executor; scripts não auditados independentemente | P01–P14, N01–N13 |
| B001 | Documentação de visão, arquitetura atual, decisões, backlog e campanhas | 00 | P0 | Aceito (documental) — execução validada pelo executor; scripts não auditados independentemente | P12 |
| B002 | Plano de testes de referência e reprodução de achados | 00 | P0 | Aceito (documental) — execução validada pelo executor; scripts não auditados independentemente | P01–P14, N01–N13 |
| B010 | Backup/restauração completa, incluindo preferências e poemas pessoais | 01 (1A / 1A-R) | P0 | Publicado na v0.4.0 (`7b403a0`) e evoluído para backup `v3` na `1B`/`v0.5.0` (`51f96fb`, `D025`/`D026`) — avaliação documental favorável | P01, N03 (parcial: backup e gestão concluídos na 1A/1A-R; sombreamento concluído na 1B) |
| B011 | Validação de armazenamento, erros visíveis e integridade de dados | 01 (1A / 1A-R) | P0 | Publicado na v0.4.0 (`7b403a0`) e mantido na `v0.5.0`/`v0.5.1` — avaliação documental favorável | P05, N02 (concluído na 1B) |
| B012 | IDs estáveis, compatibilidade e migração de favoritos/notas/grifos | 01 (1B) | P0 | Publicado na `v0.5.0` (`51f96fb`, workflow `51970862224`, `D026`) — avaliação documental favorável; validação física em Android pendente | P03, N04 |
| B013 | Fonte única do catálogo, atualização de registros e reconciliação dos embutidos | 01 (1B) | P0 | Publicado na `v0.5.0` (`51f96fb`, workflow `51970862224`, `D026`) — avaliação documental favorável; validação física em Android pendente | P02, N03, N11 |
| B014 | Fontes locais licenciadas e offline | 01 (1C) | P1 | Publicado na v0.4.0 (`7b403a0`) — avaliação documental favorável; sem auditoria independente do código pelo ChatGPT | P04 |
| B015 | Service Worker, isolamento de cache e atualização consistente | 01 (1C / 1C-R) | P0 | Publicado na v0.4.1 (`5e1f798`, workflow `51871976477`) — incluindo guarda pré-escrita na Fase 2 (`cache.put()`) e comparação com última publicação | P06, N07, N09, N10, N02 (1B) |
| B016 | Acessibilidade crítica (teclado/foco/contraste) e correções de navegação urgentes | 01 (1D) | P1 | Publicado na `v0.5.1` (`d9ed3db`, workflow `52592707302`, `D027`/`D028`) — validação física em Android/TalkBack e desktop/NVDA pendente | P08, N13 |
| B020 | Separar CSS e JS em módulos sem regressões | 02 | P1 | Em revisão — Onda 02 candidata local `v0.5.2` (`src/css/` 5 arquivos + `src/js/` 18 módulos ES, 0 ciclos; `D029`) | — |
| B021 | Testes automatizados e integração contínua adequada à base simples | 02 | P1 | Em revisão — Onda 02 candidata local `v0.5.2` (auditoria CSS/glossário, `release-integrity` modular, specs `27`/`28` e `.github/workflows/ci.yml` pendente de execução remota; `D029`) | N06, N12 |
| B022 | Esquema versionado, validador de catálogo e documentação técnica | 02 | P1 | Em revisão — Onda 02 candidata local `v0.5.2` (`ESQUEMA-CATALOGO-V2.md`, `validate-catalog.mjs`, spec `29`; `D029`) | P12, N07, N11 |
| B030 | Entidades autor, obra, edição, poema e heterônimo; preservar IDs | 03 | P1 | Planejado — base estrutural alinhada a `D023` (`obra_id`/`edicao_id`/`versao_texto`) | — |
| B031 | Fonte textual, referência bibliográfica, datas, grafia e metadados | 03 | P1 | Planejado — fonte bibliográfica individualizada por edição (`D023` / `B036`); avaliar epígrafe de Goethe, nota autoral e local/data de *Canção do Exílio* (`D025`) | P09, N11 |
| B032 | Revisão de estrofes, indentação, divergências, atribuição e edição | 03 (P10 coordenado com 1B/03) | P1 | Planejado — critérios editoriais de `D023` / `B036` | P02, P10, N11 |
| B033 | Coletor reproduzível, validação e curadoria anual de domínio público | 03 | P1 | Planejado | P12 |
| B034 | Obras completas, sumário, ordem editorial e expansão do acervo | 03 | P1 | Planejado | — |
| B035 | Metadados curatoriais de tema e forma; abandonar heurísticas frágeis | 03 | P1 | Planejado | P11 |
| B036 | Curadoria de edições históricas e atualizadas por obra (critérios editoriais documentados preservando vocabulário, métrica, ritmo e pontuação autoral; fonte bibliográfica individualizada por edição; sem modernização automática indiscriminada) | 03 | P1 | Planejado — aprovado em `D023` | P02, P09, N11 |
| B040 | Navegação Início/Biblioteca/Explorar/Minha biblioteca | 04 | P1 | Planejado | — |
| B041 | Tela inicial editorial, poema do dia estável e descoberta aleatória | 04 | P1 | Planejado | N01 |
| B042 | Continuar leitura, posição, histórico e marcadores | 04 | P1 | Planejado | P14 |
| B043 | Modos Leitura/Livro/Estudo e controles tipográficos completos | 04 | P1 | Planejado | P10 |
| B044 | Grifos múltiplos, estrofes e anotações por verso | 04 | P1 | Planejado | N06 |
| B045 | Acessibilidade integral, responsividade, retorno e navegação mobile | 04 (`1C-M` antecipado parcial; restante na 04) | P1 | Parcialmente antecipado e aceito em Android físico para a responsividade da tela inicial/catálogo na v0.4.1 (`5e1f798`, `D024`); demais testes físicos pendentes e restante de `B045` na Onda 04 | P08, N08 (1C), N13 |
| B046 | Cartões de versos: ajuste de texto, estilos e compartilhamento | 04 | P2 | Planejado | P13, N05 |
| B047 | Alternância entre edições históricas e atualizadas no leitor (seletor por obra com múltiplas edições, fonte bibliográfica da edição ativa, grifos por edição/verso e anotações gerais da obra ou específicas da edição) | 04 | P1 | Planejado — aprovado em `D023` | P09, N06 |
| B050 | Busca global, filtros, relevância, flexões, frases e salto ao verso | 05 | P1 | Planejado | N12 |
| B051 | Coleções pessoais e antologias particulares | 05 | P1 | Planejado | — |
| B052 | Páginas de movimentos, formas e relações autorais | 05 | P2 | Planejado | — |
| B053 | Seleções temáticas curatoriais | 05 | P2 | Planejado | — |
| B054 | Cronologia literária BR/PT, sobreposições e fontes historiográficas | 05 | P2 | Planejado | — |
| B060 | Modo de memorização offline | 06 | P2 | Planejado | — |
| B061 | Glossário contextual e notas editoriais | 06 | P2 | Planejado | — |
| B062 | Escansão, rimas e figuras de linguagem revisadas | 06 | P2 | Planejado | — |
| B063 | Comparação de edições | 06 | P2 | Planejado — reutiliza a base estrutural de múltiplas edições (`D023` / `B036` / `B047`) | — |
| B064 | Exportação de citações/notas em texto/Markdown e impressão | 06 | P2 | Planejado | — |
| B065 | Declamação configurável BR/PT, vozes locais e áudios opcionais | 06 | P2 | Planejado | P07 |
| B066 | Estatísticas pessoais opcionais, sem metas impostas | 06 | P3 | Planejado | — |
| B070 | Reavaliar desempenho/armazenamento, JSON vs. IndexedDB/SQLite FTS5 | 07 ou antes | P2 | Planejado | N06 |
| B071 | Capacitor, pacote Android AAB, ícones e abertura | 07 | P1 | Planejado | — |
| B072 | Política de privacidade, direitos, acessibilidade e testes reais | 07 | P0 | Planejado | N08 (1C) |
| B073 | Preparar publicação Play Store; conferir exigências vigentes e testes de distribuição | 07 | P1 | Planejado | — |
| B074 | Atualização versionada do catálogo, backup portátil e compartilhamento nativo | 07 | P1 | Planejado | — |
| B075 | Notificação e widget opcionais de Poema do Dia | 07 | P3 | Planejado | — |

## 2. Notas sobre Mapeamento de Achados e Diretrizes da Onda 00

Todos os novos achados `N01–N13` identificados na Onda 00 puderam ser vinculados aos 44 itens originais do backlog (`B000–B075`). Com a decisão formal **`D023`**, foram adicionados **2 novos itens** (`B036` e `B047`), totalizando **46 itens efetivos** sem reutilização de IDs (`D005`). Conforme decisões `D009–D012` e `D023` ([DECISOES.md](DECISOES.md)):
- A sequência da Onda 01 é **`1A → 1C → 1B → 1D`**, com antecipação obrigatória da correção isolada do isolamento de caches (`P06`) antes da próxima publicação em produção.
- `N08` (revisão de `orientation` e ícones `maskable` em `manifest.json`, originalmente em `B072`/`B045`) foi **publicado na `1C`/`v0.4.0`** (`7b403a0`).
- `N07` (coerência de versionamento entre `index.html`, `sw.js`, modal de dados, backups e `README.md`) foi implementado na **1C** (`v0.4.0`; esquema de catálogo e validador seguem na Onda 02 em `B022`).
- `B010`, `B011` (`1A`/`1A-R`), `B014` e `B015` (`1C`, incluindo `N07`, `N08`, `N09`, `N10`) foram **publicados conjuntamente na versão `0.4.0`** (merge `7b403a0e93c9fd5b9d59d9fd1f0ce9e7357c72e4`, workflow [`51812871013`](https://github.com/Digitton/pasargada/actions/runs/51812871013)) em `https://digitton.github.io/pasargada/`, mantendo a ressalva explícita de ausência de auditoria independente do código pelo ChatGPT e validação manual pendente em Android real.
- **`1C-M` (parte de `B045`) e `1C-R` (`B015`):** **publicados na versão `0.4.1`** (merge `5e1f798b2a96de404a4ec6736dc6b37b3d3ea283`, workflow [`51871976477`](https://github.com/Digitton/pasargada/actions/runs/51871976477)) em `https://digitton.github.io/pasargada/`. **Aceite em Android físico registrado em `D024` restrito à responsividade da tela inicial/catálogo**; demais itens do checklist físico permanecem pendentes. O restante de `B045` permanece na Onda 04.
- **`B012` e `B013` (`1B`):** **publicados na versão `0.5.0`** (merge `51f96fb026f8607ff8df5f1aad630bca7c93324b`, workflow [`51970862224`](https://github.com/Digitton/pasargada/actions/runs/51970862224), `D026`) em `https://digitton.github.io/pasargada/` (`CATALOG_SCHEMA_VERSION = 2`, `BACKUP_SCHEMA_VERSION = 3`, `CACHE_VERSION = '0.5.0-1'`, mantendo `D023`, `D024`/`E-01` a `E-07` e `D025`, sem UI de alternância `B047` e sem comparação `B063`). Validação física em Android da `v0.5.0` permanece pendente.
- **`B016` (`1D`):** **Publicado na versão `0.5.1`** (merge `d9ed3db25f7fbc30d189cfbe4f1536028cfe8a51`, workflow [`52592707302`](https://github.com/Digitton/pasargada/actions/runs/52592707302), `D027`/`D028`) em `https://digitton.github.io/pasargada/` (`CACHE_VERSION = '0.5.1-2'`, `CATALOG_SCHEMA_VERSION = 2`, `BACKUP_SCHEMA_VERSION = 3`, `poemas.json` intacto). Validação física em Android/TalkBack e desktop/NVDA permanece pendente; Onda 01 pronta para auditoria de encerramento (Onda 02 não iniciada).
- **`D023` — Múltiplas edições (histórica e atualizada):** decisão formalmente aprovada e distribuída entre `1B` (fundação de identidade e dados pessoais), Onda `02` (`B022` — esquema/validador), Onda `03` (`B030`, `B031`, `B032` e `B036` — curadoria e critérios editoriais documentados, sem modernização automática indiscriminada), Onda `04` (`B047` — UI de alternância no leitor) e Onda `06` (`B063` — comparação de edições).
- `N13` (contraste nos três temas) foi **publicado na `1D`/`v0.5.1`** (`d9ed3db`, `D027`/`D028`), permanecendo pendente a revisão visual física sob luz ambiente.
- `P10` será coordenado com a migração textual da **1B** e a curadoria da **Onda 03** (`B032`).
- `P14` (retomar última leitura) permanece na **Onda 04** (`B042`).
- **Limitação registrada no encerramento da `1A-R` (`B010` / `B070`):** a restauração direta no navegador impõe limite de **`10 MiB` UTF-8**; backups superiores a `10 MiB` (mesmo na versão reduzida sem `dados_ilegiveis` e `poemas_removidos`) são baixados com aviso, mas exigem recorte ou alternativa de armazenamento futura.
- **Requisito obrigatório de grifos da `1B` (`B012` / `B013`):** **entregue na `1B`/`v0.5.0`** (`51f96fb`, `D025`/`D026`), preservando `texto_original`, `versao_texto`, `edicao_id` e âncora textual quando o ID do poema permanece igual e o texto/edição muda.
