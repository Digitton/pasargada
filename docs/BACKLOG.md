# Pasárgada — Backlog Estratégico

> Baseado em [PLANO-DIRETOR.md](PLANO-DIRETOR.md) §6 e atualizado com os achados da Onda 00 (ver [DIAGNOSTICO.md](campanhas/ONDA-00/DIAGNOSTICO.md)).
> Estados de governança (§8.1): `Planejado` → `Em especificação` → `Autorizado` → `Em implementação` → `Em revisão` → `Aceito/Concluído` (ou `Bloqueado/Rejeitado`). IDs são permanentes e nunca devem ser reutilizados.

## 1. Itens de Backlog (B000–B075)

| ID | Entrega / Proposta | Onda | Prioridade | Situação | Achados vinculados |
|---|---|---|---|---|---|
| B000 | Inventário técnico, baseline, mapa de funcionalidades e riscos | 00 | P0 | Em revisão | P01–P14, N01–N13 |
| B001 | Documentação de visão, arquitetura atual, decisões, backlog e campanhas | 00 | P0 | Em revisão | P12 |
| B002 | Plano de testes de referência e reprodução de achados | 00 | P0 | Em revisão | P01–P14, N01–N13 |
| B010 | Backup/restauração completa, incluindo preferências e poemas pessoais | 01 | P0 | Planejado | P01, N03 |
| B011 | Validação de armazenamento, erros visíveis e integridade de dados | 01 | P0 | Planejado | P05, N02 |
| B012 | IDs estáveis, compatibilidade e migração de favoritos/notas/grifos | 01 | P0 | Planejado | P03, N04 |
| B013 | Fonte única do catálogo, atualização de registros e reconciliação dos embutidos | 01 | P0 | Planejado | P02, N03, N11 |
| B014 | Fontes locais licenciadas e offline | 01 | P1 | Planejado | P04 |
| B015 | Service Worker, isolamento de cache e atualização consistente | 01 | P0 | Planejado | P06, N02, N09, N10 |
| B016 | Acessibilidade crítica (teclado/foco/contraste) e correções de navegação urgentes | 01 | P1 | Planejado | P08, N13 |
| B020 | Separar CSS e JS em módulos sem regressões | 02 | P1 | Planejado | — |
| B021 | Testes automatizados e integração contínua adequada à base simples | 02 | P1 | Planejado | N06, N12 |
| B022 | Esquema versionado, validador de catálogo e documentação técnica | 02 | P1 | Planejado | P12, N07, N11 |
| B030 | Entidades autor, obra, edição, poema e heterônimo; preservar IDs | 03 | P1 | Planejado | — |
| B031 | Fonte textual, referência bibliográfica, datas, grafia e metadados | 03 | P1 | Planejado | P09, N11 |
| B032 | Revisão de estrofes, indentação, divergências, atribuição e edição | 03 | P1 | Planejado | P02, P10, N11 |
| B033 | Coletor reproduzível, validação e curadoria anual de domínio público | 03 | P1 | Planejado | P12 |
| B034 | Obras completas, sumário, ordem editorial e expansão do acervo | 03 | P1 | Planejado | — |
| B035 | Metadados curatoriais de tema e forma; abandonar heurísticas frágeis | 03 | P1 | Planejado | P11 |
| B040 | Navegação Início/Biblioteca/Explorar/Minha biblioteca | 04 | P1 | Planejado | — |
| B041 | Tela inicial editorial, poema do dia estável e descoberta aleatória | 04 | P1 | Planejado | N01 |
| B042 | Continuar leitura, posição, histórico e marcadores | 04 | P1 | Planejado | P14 |
| B043 | Modos Leitura/Livro/Estudo e controles tipográficos completos | 04 | P1 | Planejado | P10 |
| B044 | Grifos múltiplos, estrofes e anotações por verso | 04 | P1 | Planejado | N06 |
| B045 | Acessibilidade integral, responsividade, retorno e navegação mobile | 04 | P1 | Planejado | P08, N08, N13 |
| B046 | Cartões de versos: ajuste de texto, estilos e compartilhamento | 04 | P2 | Planejado | P13, N05 |
| B050 | Busca global, filtros, relevância, flexões, frases e salto ao verso | 05 | P1 | Planejado | N12 |
| B051 | Coleções pessoais e antologias particulares | 05 | P1 | Planejado | — |
| B052 | Páginas de movimentos, formas e relações autorais | 05 | P2 | Planejado | — |
| B053 | Seleções temáticas curatoriais | 05 | P2 | Planejado | — |
| B054 | Cronologia literária BR/PT, sobreposições e fontes historiográficas | 05 | P2 | Planejado | — |
| B060 | Modo de memorização offline | 06 | P2 | Planejado | — |
| B061 | Glossário contextual e notas editoriais | 06 | P2 | Planejado | — |
| B062 | Escansão, rimas e figuras de linguagem revisadas | 06 | P2 | Planejado | — |
| B063 | Comparação de edições | 06 | P2 | Planejado | — |
| B064 | Exportação de citações/notas em texto/Markdown e impressão | 06 | P2 | Planejado | — |
| B065 | Declamação configurável BR/PT, vozes locais e áudios opcionais | 06 | P2 | Planejado | P07 |
| B066 | Estatísticas pessoais opcionais, sem metas impostas | 06 | P3 | Planejado | — |
| B070 | Reavaliar desempenho/armazenamento, JSON vs. IndexedDB/SQLite FTS5 | 07 ou antes | P2 | Planejado | N06 |
| B071 | Capacitor, pacote Android AAB, ícones e abertura | 07 | P1 | Planejado | — |
| B072 | Política de privacidade, direitos, acessibilidade e testes reais | 07 | P0 | Planejado | N08 |
| B073 | Preparar publicação Play Store; conferir exigências vigentes e testes de distribuição | 07 | P1 | Planejado | — |
| B074 | Atualização versionada do catálogo, backup portátil e compartilhamento nativo | 07 | P1 | Planejado | — |
| B075 | Notificação e widget opcionais de Poema do Dia | 07 | P3 | Planejado | — |

## 2. Notas sobre Mapeamento de Achados da Onda 00

Todos os novos achados `N01–N13` identificados na Onda 00 puderam ser vinculados a itens existentes do backlog (`B010–B075`), sem necessidade de criar novos IDs. Caso o responsável decida antecipar `P14` (persistência da última leitura, originalmente em `B042`, Onda 04) ou ajustar `N08` (`manifest.json` `orientation`) já na Onda 01, a alteração de escopo deve ser registrada em [DECISOES.md](DECISOES.md).
