# Pasárgada — Registro de Decisões Arquiteturais e de Governança

## D001 — Aprovação inicial em princípio das propostas do Plano Diretor
- **Data:** 2026-12-09 (consolidado em 2026-12-10)
- **Contexto:** Elaboração do Plano Diretor a partir da proposta original e inspeção estática do repositório.
- **Decisão:** Todas as propostas da análise inicial foram aceitas em princípio pelo responsável; prioridade e implementação de cada item permanecem sujeitas à validação e autorização por campanha.
- **Consequências:** Nenhuma mudança de código entra em produção sem campanha específica com escopo, critérios de aceite e revisão.

## D002 — Divisão de papéis no desenvolvimento
- **Data:** 2026-12-09 (consolidado em 2026-12-10)
- **Contexto:** Fluxo de trabalho assistido por múltiplos agentes sob direção do responsável pelo projeto.
- **Decisão:** O responsável detém decisões, escopo e aprovação final; o ChatGPT atua predominantemente em análise, planejamento, proposição de requisitos e revisão independente; o Antigravity executa a implementação, testes e evidências.
- **Consequências:** Entregáveis de campanha devem ser verificáveis e revisáveis por leitura de diff, documentos e relatórios de teste.

## D003 — Manutenção da stack web pura e estratégia offline-first
- **Data:** 2026-12-09 (consolidado em 2026-12-10)
- **Contexto:** Escolha tecnológica para evolução do PWA até posterior empacotamento Android.
- **Decisão:** Manter HTML, CSS e JavaScript puro (com módulos ES a partir da Onda 02) e estratégia offline-first; não antecipar frameworks ou SQLite antes de evidência de necessidade (reavaliação em torno de mil poemas ou medição objetiva).
- **Consequências:** Zero dependências de runtime no aplicativo publicado e compatibilidade direta com GitHub Pages.

## D004 — Versionamento do Plano Diretor e execução por ondas
- **Data:** 2026-12-09 (consolidado em 2026-12-10)
- **Contexto:** Necessidade de histórico rastreável de planejamento e auditoria.
- **Decisão:** Versionar o Plano Diretor em [docs/PLANO-DIRETOR.md](PLANO-DIRETOR.md) e conduzir o projeto por campanhas incrementais a partir da Onda 00 (Consolidação e Auditoria).
- **Consequências:** Cada onda produz documentação própria sob `docs/campanhas/`.

## D005 — IDs permanentes de backlog e preservação da proposta original
- **Data:** 2026-12-09 (consolidado em 2026-12-10)
- **Contexto:** Rastreabilidade de entregas entre ondas.
- **Decisão:** Adotar IDs estáveis (`B000–B075`) sem reutilização e preservar a proposta original fielmente no repositório.
- **Consequências:** Referências cruzadas entre backlog, decisões, código e testes permanecem consistentes ao longo do projeto.

## D006 — Ferramental de testes de referência (`@playwright/test` e `axe-core` em `tests/`)
- **Data:** 2026-12-10
- **Contexto:** A Onda 00 exige reproduzir falhas de Service Worker, Cache Storage, emulação offline, captura de download, área de transferência, Canvas 2D e navegação por teclado em navegador real, além de auditoria estática de catálogo e contraste.
- **Alternativas consideradas:**
  1. Apenas scripts Node + JSDOM: não executa Service Worker real, Cache API, fontes via rede/offline nem `CanvasRenderingContext2D` nativo.
  2. Baixar binário Chromium dedicado via `playwright install`: duplicaria ~150+ MiB de navegador e não estava autorizado.
  3. `@playwright/test@1.65.2` + `axe-core@4.14.1` como `devDependencies` isoladas em `tests/`, utilizando o Google Chrome já instalado no host (`channel: 'chrome'`) e servidor Node puro (`tests/server/serve.mjs`) sem dependências externas.
- **Decisão:** Adotar a alternativa 3 para a suíte de referência da Onda 00, mantendo zero dependências de runtime na aplicação e nenhum arquivo de teste referenciado por `index.html` ou `sw.js`.
- **Status:** **Aprovada** pelo responsável em 2026-12-10. `tests/` permanece no repositório principal exclusivamente com dados fictícios e sem informações sensíveis.
- **Consequências e aviso operacional:** O repositório fica reproduzível localmente via `cd tests && npm ci && npm run audit && npx playwright test` (desde que Chrome esteja instalado). **Atenção para publicação:** como o GitHub Pages publica a partir da raiz do branch `main`, se a branch contendo `tests/` for integrada à `main`, os arquivos commitados em `tests/` (exceto `node_modules/` e `output/`, ignorados no `.gitignore`) ficarão acessíveis publicamente via HTTP sob `/pasargada/tests/...`, embora não sejam carregados pela PWA. O responsável deverá decidir antes do merge à `main` se mantém `tests/` no repositório ou se configura exclusão/fluxo separado de publicação.

## D007 — Cópias fiéis de `PLANO-DIRETOR.md` e `VISAO-DO-PROJETO.md` em `docs/`
- **Data:** 2026-12-10
- **Contexto:** Na abertura da Onda 00, o Plano Diretor e a proposta original encontravam-se apenas fora do repositório Git (`..\PLANO-DIRETOR-PASARGADA.md` e `..\proposta_pasargada.md`).
- **Decisão:** Copiar ambos integralmente (hash SHA-256 idêntico) para [docs/PLANO-DIRETOR.md](PLANO-DIRETOR.md) e [docs/VISAO-DO-PROJETO.md](VISAO-DO-PROJETO.md), sem edições de conteúdo.
- **Consequências:** Correções factuais ao snapshot inicial (como o SHA do commit vs. árvore e tamanhos CRLF vs. LF) são registradas separadamente em [DIAGNOSTICO.md](campanhas/ONDA-00/DIAGNOSTICO.md) sem alterar os documentos originais.

## D008 — Convenção de testes de caracterização (`@baseline` vs. `@achado-Pxx`/`@achado-Nxx`)
- **Data:** 2026-12-10
- **Contexto:** Na Onda 00 é proibido corrigir o código de produção, mas é obrigatório comprovar e tornar reproduzíveis os achados antes da Onda 01.
- **Decisão:** Adotar duas marcas nos testes E2E: `@baseline` (comportamento vigente sadio que deve permanecer verde em todas as ondas) e `@achado-Pxx`/`@achado-Nxx` (testes de caracterização que afirmam o comportamento defeituoso atual na Onda 00 e serão intencionalmente invertidos nas subcampanhas da Onda 01+ quando cada problema for corrigido).
- **Status:** **Mantida** em 2026-12-10.
- **Consequências:** A suíte inteira roda verde (100% pass) na Onda 00 como linha de base verificável e fornece critério objetivo de inversão para o aceite da Onda 01.

## D009 — Alteração da sequência da Onda 01 para `1A → 1C → 1B → 1D`
- **Data:** 2026-12-10
- **Contexto:** Revisão das dependências entre proteção de dados, offline/cache, curadoria editorial e acessibilidade após a Onda 00.
- **Decisão:** Alterar a sequência planejada da Onda 01 para **`1A → 1C → 1B → 1D`** (substituindo a ordem anterior `1A → 1B → 1C → 1D` de `PLANO-ONDA-01.md`).
- **Consequências:** Protegem-se primeiro os dados pessoais (`1A`), depois estabiliza-se o offline/Service Worker (`1C`) enquanto ocorre a revisão editorial necessária para consolidar o catálogo e migrar os IDs (`1B`), encerrando a onda com acessibilidade e contraste (`1D`).

## D010 — Antecipação da correção isolada de caches alheios (`P06`) antes de publicar em produção
- **Data:** 2026-12-10
- **Contexto:** Em `sw.js`, a ativação exclui todos os caches da origem `digitton.github.io` diferentes de `CACHE_NAME`. A subcampanha `1A` não altera `sw.js`.
- **Decisão:** Antecipar a correção isolada da exclusão indevida de caches de outros aplicativos na mesma origem antes da próxima publicação de produção (seja por micro-subcampanha `1C-P06` com autorização própria, seja executando `1C` antes de qualquer publicação).
- **Consequências:** Nenhuma entrega da `1A` deve ser publicada em produção no GitHub Pages sem que a correção isolada de `P06` esteja aplicada ou acompanhada.

## D011 — Alocação definitiva de `P14`, `N08`, `N13` e `P10`
- **Data:** 2026-12-10
- **Contexto:** Definição de escopo para os achados com alocação pendente ao fim da Onda 00.
- **Decisão:**
  - Manter `P14` (retomar última leitura) na Onda 04 (`B042`).
  - Incluir `N08` (revisão de `orientation` e ícones `maskable` em `manifest.json`) na subcampanha `1C`.
  - Manter `N13` na subcampanha `1D`, exigindo testes de contraste nos três temas (`sepia`, `claro`, `escuro`).
  - Coordenar `P10` (preservação de indentação dos versos) com a migração textual da `1B` e a curadoria da Onda 03 (`B032`).
- **Consequências:** Escopos das subcampanhas `1A–1D` ficam delimitados sem sobreposição ou antecipação indevida.

## D012 — Política de revisão editorial para obras e biografias divergentes (`P02`, `N11`)
- **Data:** 2026-12-10
- **Contexto:** Os três poemas sobrepostos entre `BUILTIN_POEMS` e `poemas.json` (*Canção do Exílio*, *A Carolina*, *Acrobata da Dor*) e as 11 biografias coincidentes apresentam divergências textuais e estróficas.
- **Decisão:** Não selecionar automaticamente nem as versões embutidas nem as versões de `poemas.json`. Realizar comparação editorial documentada das três obras e revisão factual das onze biografias divergentes durante a subcampanha `1B` (e continuidade na Onda 03), adotando edições textuais verificáveis que preservem grafia, pontuação, estrofes e atribuição.
- **Consequências:** A `1B` exige etapa explícita de confronto e registro das fontes antes de consolidar a fonte única em `poemas.json`.

## D013 — Marca `@aceite-Pxx` / `@aceite-Nxx` para testes invertidos
- **Data:** 2026-12-19
- **Contexto:** Na Subcampanha `1A`, os testes de caracterização `@achado-P01` e `@achado-P05` foram invertidos conforme [D008](#d008--conven%C3%A7%C3%A3o-de-testes-de-caracteriza%C3%A7%C3%A3o-baseline-vs-achado-pxxachado-nxx) para exigir o comportamento corrigido.
- **Decisão:** Marcar testes invertidos com `@aceite-Pxx` / `@aceite-Nxx`, preservando `@baseline` para guardas de regressão e mantendo `@achado-…` para achados ainda abertos nas próximas subcampanhas.
- **Consequências:** Facilita distinguir na saída do Playwright o que já foi corrigido/validado do que permanece intencionalmente caracterizado como defeito pendente.

## D014 — Camada de armazenamento verificada com quarentena e sem gravação na carga
- **Data:** 2026-12-19
- **Contexto:** `safeReadStorage`/`safeWriteStorage` engoliam exceções silenciosamente e `applyTheme`/`applyFontSize`/`applyLineHeight`/`applyGlossaryToggle` gravavam no `localStorage` durante a inicialização (`P05`).
- **Decisão:** Adotar leitura com validação tipada (`readKey`) distinguindo `ok`, `missing`, `corrupt`, `invalid` e `unavailable`; separar aplicação visual de persistência (`persistPreference`); verificar toda gravação (`writeKey`) por releitura imediata; arquivar dados brutos ilegíveis em `pasargada_quarantine_v1` antes de qualquer sobrescrita (abortando se a quarentena falhar); reverter mutações em memória de favoritos/grifos em caso de falha; e manter anotações não salvas em memória com retry, cópia e aviso `beforeunload`.
- **Consequências:** Elimina falsas confirmações de salvamento e impede sobrescrita silenciosa de dados corrompidos ou incompatíveis.

## D015 — Journal de restauração com rollback conservador e lixeira local FIFO
- **Data:** 2026-12-19
- **Contexto:** O `localStorage` não dispõe de transações atômicas entre múltiplas chaves, e a restauração de backup ou remoção de poemas pessoais envolve múltiplas escritas.
- **Decisão:** Exigir gravação verificada de um journal único (`pasargada_restore_journal_v1`) com snapshot bruto antes de alterar qualquer chave na restauração (sem modo forçado destrutivo), executando rollback conservador em falha parcial ou inicialização subsequente após interrupção, e manter o journal em falha dupla com download de recuperação. Na remoção de poemas pessoais, gravar primeiro cópia em fila FIFO (`pasargada_removed_poems_v1`, máx. 20) antes de remover do armazenamento principal.
- **Consequências:** Consome `~2×` espaço durante a restauração, mas protege contra perda silenciosa em quota esgotada, interrupções e abas concorrentes.

## D016 — Endurecimento da Revisão `1A-R` (TTL unificado, escopo de journal, bytes UTF-8, lixeira e metadados)
- **Data:** 2026-12-25
- **Contexto:** A revisão complementar `1A-R` identificou divergência de TTL (`5 s` vs. `30 s`), ausência de lista explícita de chaves autorizadas no journal, ausência de verificação de alteração entre prévia e aplicação, inconsistência entre bytes e caracteres no limite de backup (`5 MB`), ausência de validação pós-mesclagem, omissão da lixeira e descarte de `contexto_migracao` e propriedades extras legadas no round-trip, além de risco de exclusão de registros oficiais em colisão de IDs.
- **Decisão:** Unificar o TTL do journal em `15 s` (`JOURNAL_LOCK_TTL_MS`) com tolerância de clock drift (`5 s`); restringir rollback/validação a `AUTHORIZED_JOURNAL_KEYS`; exigir fingerprint local antes de aplicar restauração; adotar fallback de marcador mínimo (`estado: 'concluido', snapshot: {}`) + botão `#btn-retry-journal-cleanup` em falha de limpeza; unificar limite de backup/importação em `10 MiB` UTF-8 (com exportação compacta e opção reduzida); validar pós-mesclagem; incluir `poemas_removidos` no backup `v2`; persistir `contexto_migracao` em `pasargada_migration_meta_v1`; preservar até 30 propriedades extras seguras em poemas pessoais; bloquear remoção de associações quando houver colisão com poema oficial; e sinalizar divergências entre abas em anotações não salvas.
- **Consequências:** Mantém compatibilidade integral com as 8 chaves legadas, backups `v1` e backups `v2` pré-`1A-R`, preparando a migração da `1B` sem executá-la antecipadamente. `B010` e `B011` permanecem *"Em revisão"*, aguardando aceitação independente.

## D017 — Namespace exclusivo de cache e estratégia atômica de atualização do Service Worker (`1C` / `P06` / `N09` / `N10`)
- **Data:** 2026-12-25
- **Contexto:** Na origem compartilhada `digitton.github.io`, o `sw.js` legado (`pasargada-v4`) excluía caches de outros aplicativos no `activate`, servia `index.html` cache-first e `poemas.json` network-first (misturando versões), não usava `cache: 'reload'` nem `ignoreSearch: true`, e executava `skipWaiting()` incondicionalmente no `install`.
- **Decisão:** Adotar namespace exclusivo `pasargada-app-` (`CACHE_NAME = 'pasargada-app-0.4.0-1'`), lista explícita de caches legados removíveis (`pasargada-v1..v4`), escopo estrito de `fetch` sob `self.registration.scope`, precache atômico com `new Request(url, { cache: 'reload' })` e validação de `HTML`/`poemas.json`/`manifest.json` (com exclusão de cache parcial em falha), transição única automática apenas quando `pasargada-v1..v4` existir sem namespace novo, e ativação explícita via `waiting` + `{ type: 'SKIP_WAITING' }` entre versões novas (bloqueando recarga se houver anotação não salva ou restauração ativa, e sem recarregar abas secundárias).
- **Consequências:** Elimina o bloqueio de publicação registrado em `D010` (condicionado à aceitação e revisão independente da `1C`). Exige incrementar `CACHE_VERSION` em `sw.js` a cada release publicado.

## D018 — Fontes WOFF2 locais licenciadas (`SIL OFL 1.1`) e versionamento coerente `v0.4.0` (`1C` / `P04` / `N07` / `N08`)
- **Data:** 2026-12-25
- **Contexto:** As fontes tipográficas dependiam do Google Fonts (perdendo-se offline), o `manifest.json` restringia orientação para `portrait-primary` e misturava `purpose: "any maskable"`, e havia 4 versões divergentes entre `index.html`, `sw.js`, commits e `README.md`.
- **Decisão:** Incorporar 10 arquivos WOFF2 variáveis oficiais (`EB Garamond`, `Inter`, `Lora`, subsets `latin` + `latin-ext`, `509,2 KiB` total) em `assets/fonts/` com as 3 licenças `SIL OFL 1.1` em `assets/fonts/licenses/`, removendo todas as requisições externas de tipografia; remover `orientation` do `manifest.json` e separar ícones `any` e `maskable` com zona segura (`56%` diagonal vs. `80%` círculo seguro); e alinhar a versão do aplicativo em `0.4.0` (distinta de `CATALOG_SCHEMA_VERSION = 1`, `BACKUP_SCHEMA_VERSION = 2` e `CACHE_VERSION = '0.4.0-1'`).
- **Consequências:** Experiência tipográfica idêntica 100% offline (inclusive em cartões de versos PNG), maior acessibilidade em rotação horizontal e rastreabilidade clara entre código, backup, SW e documentação.

## D019 — Verificação criptográfica SHA-256 de release no SW e publicação seletiva no GitHub Pages (`1C` — encerramento)
- **Data:** 2026-12-25
- **Contexto:** Na preparação da publicação `v0.4.0`, constatou-se que: (a) a validação estrutural isolada no `sw.js` não impedia combinar arquivos estruturalmente válidos de builds diferentes; (b) uma aba aberta desde a 1ª visita (`hadController === false`) não exibia aviso quando outra aba ativava nova versão; e (c) publicar diretamente da raiz de `main` exporia `tests/` e `docs/` em `/pasargada/`.
- **Decisão:** Adicionar `CORE_ASSET_HASHES` (SHA-256 normalizado em LF para texto e bruto para binário) em `sw.js`, automatizado por `tests/audit/release-integrity.mjs` (`--sync`, verificação e `--stage`); corrigir `activeControllerSeen` / `state.updateActivatedPendingReload` em `index.html`; e adotar `.github/workflows/deploy-pages.yml` publicando exclusivamente `_site/` (21 arquivos de produção + 3 licenças OFL + `.nojekyll`) no GitHub Pages, mantendo `tests/` e `docs/` apenas no repositório (sem ambientes remotos separados DEV/PROD).
- **Consequências:** Garante coerência criptográfica real entre os recursos de cada release, aviso confiável em abas antigas desde a 1ª visita e artefato publicado mínimo e portátil entre provedores. Exige `npm run sync-release` antes de publicar alterações em `CORE_ASSETS`.

## D020 — Publicação conjunta da `v0.4.0` (`1A + 1A-R + 1C`) e diretriz de reversão segura preservando `P06`
- **Data:** 2026-12-25
- **Contexto:** Com a autenticação da conta `Digitton` restabelecida, GitHub Pages configurado para `build_type: "workflow"` e validação completa verde (`59/59` Playwright, `audit` e `check-release`), as subcampanhas `1A`, `1A-R` e `1C` foram integradas em `main` (`--no-ff`, sem force push).
- **Decisão:** Publicar conjuntamente como **`v0.4.0`** (merge `7b403a0e93c9fd5b9d59d9fd1f0ce9e7357c72e4`, workflow `51812871013`) em `https://digitton.github.io/pasargada/`. Em qualquer reversão futura, **nunca** restaurar o `sw.js` legado (`pasargada-v4`) que excluía caches de outros aplicativos na origem compartilhada; qualquer rollback deve preservar o isolamento de namespace (`P06`) e incrementar `CACHE_VERSION`.
- **Consequências:** Desbloqueia a próxima fase após validação manual em Android real. `poemas.json` e os IDs legados seguem intactos para a Subcampanha `1B` (a ser autorizada separadamente).

## D021 — Antecipação parcial de `B045` (`1C-M`), proteção do cache ativo e bloqueio de reuso de `CACHE_VERSION` (`1C-R`)
- **Data:** 2026-12-25
- **Contexto:** Após a publicação da `v0.4.0`, o uso real no Android revelou transbordamento horizontal do catálogo causado por `grid-template-columns: 1fr` e ausência de `min-width: 0` em `.sidebar` (`1C-M`). Na simulação de publicação, constatou-se também que alterar recursos essenciais sem incrementar `CACHE_VERSION` passava no `check-release` e que uma falha em `install` reutilizando o mesmo `CACHE_NAME` apagava o cache ativo (`1C-R`).
- **Decisão:**
  1. Antecipar apenas a correção de responsividade do catálogo móvel (`1C-M`, parte de `B045`) com `minmax(0, 1fr)` e `min-width: 0`, mantendo o restante de `B045` na Onda 04 e preservando o leitor, o zoom acessível e o desktop.
  2. Pré-carregar e validar estrutura + SHA-256 de todos os 18 `CORE_ASSETS` em memória antes de abrir/modificar o `Cache Storage`, comparar o conteúdo/SHA-256 existente quando `CACHE_NAME` já existir (bloqueando qualquer escrita se houver conteúdo divergente e concluindo sem sobrescrita em republicação idêntica) e proibir `caches.delete(CACHE_NAME)` quando o cache já existia antes da tentativa de instalação.
  3. Tornar obrigatória em `release-integrity.mjs` e no workflow `deploy-pages.yml` a comparação somente leitura contra o `sw.js` da última publicação com sucesso (via API `github-pages` deployments com fallback para a URL oficial, nunca presumindo `HEAD~1`), bloqueando reutilização de `CACHE_VERSION` quando houver mudanças em `CORE_ASSETS` e mantendo permitidas alterações apenas de documentação ou republicações idênticas.
  4. Preparar localmente a candidata `v0.4.1` (`CACHE_VERSION = '0.4.1-1'`) para revisão antes de qualquer publicação.
- **Consequências:** Protege o cache ativo contra falhas em instalações futuras, reforça a disciplina de versionamento no CI e prepara a correção móvel sem misturar escopo com a `1B`. `B012`/`B013` permanecem em especificação até decisão editorial do responsável.

## D022 — Publicação da `v0.4.1` (`1C-M` + `1C-R`) e requisitos adicionais do planejamento `1B`
- **Data:** 2026-12-25
- **Contexto:** Após aprovação documental da candidata `v0.4.1` (incluindo a guarda pré-escrita na Fase 2 de `precacheVersionAtomically()` contra sobrescrita parcial em falhas de `cache.put()`), a branch foi integrada em `main` via `--no-ff` e publicada sem `--force` pela conta `Digitton`.
- **Decisão:**
  1. Registrar como publicada em produção a versão **`v0.4.1`** (merge `5e1f798b2a96de404a4ec6736dc6b37b3d3ea283`, workflow [`51871976477`](https://github.com/Digitton/pasargada/actions/runs/51871976477)) em `https://digitton.github.io/pasargada/`, mantendo validação manual pendente em Android físico.
  2. Manter a Subcampanha `1B` exclusivamente em especificação, incorporando ao [PLANO-1B.md](campanhas/ONDA-01B/PLANO-1B.md) os requisitos de: preservação do texto original na criação do grifo; correção futura da precedência em `buildBackupPayload`; migração de grifos legados sem metadados usando referência verificável; testes de salto de versões intermediárias; diferenciação entre alteração exclusivamente estrófica e alteração de versos; e compatibilidade futura entre identidade da obra e identidade da edição.
  3. Registrar como proposta futura da **Onda 03** (`B031`/`B032`) — fora do escopo da `1B` — a alternância entre edição histórica e edição atualizada mantendo vínculos pessoais na mesma obra.
- **Consequências:** Preserva `poemas.json`, IDs e `localStorage` intactos até decisão editorial (`E-01` a `E-07`) e autorização específica para implementação da `1B`.

## D023 — Aprovação de múltiplas edições (histórica e atualizada), critérios editoriais e distribuição por ondas
- **Data:** 2026-12-25
- **Contexto:** Aprovação formal do responsável para incluir a alternância entre edições históricas e atualizadas dos poemas no planejamento oficial do Pasárgada, sem atrasar a publicação da `v0.4.1` (já concluída em `5e1f798`, workflow `51871976477`) e evitando retrabalho estrutural nas ondas seguintes.
- **Decisão:**
  1. Modelar desde a Subcampanha `1B` a separação entre **identidade permanente da obra literária** (`id` legado congelado / compatível com futuro `obra_id`), **identidade individual de cada edição** (`edicao_id`) e **versionamento do conteúdo textual** (`versao_texto`), com **fonte bibliográfica individualizada por edição** (`livro`, `ano`, `fonte_url`, `tipo_edicao`, `criterio_editorial`) e plena **compatibilidade com registros que possuam apenas uma edição**.
  2. Definir o vínculo dos dados pessoais preservando integralmente os identificadores legados e os dados existentes:
     - **Favoritos:** vinculados à **obra** (`id_obra`).
     - **Grifos:** vinculados à **edição e ao verso** (`id_obra` + `edicao_id` + `versao_texto` + índice + `texto_verso` original + contexto vizinho).
     - **Anotações:** suporte compatível a **anotações gerais da obra** (preservando a chave legada `pasargada_notes_v1[id_obra]`) **e anotações específicas de uma edição** (`id_obra` + `edicao_id`).
  3. **Critérios editoriais obrigatórios:** qualquer atualização ortográfica deve preservar o vocabulário, a métrica, o ritmo, a pontuação autoral e as características literárias da obra, mediante critérios editoriais documentados. **É proibida modernização automática indiscriminada.**
  4. **Distribuição por ondas (sem implementar interface agora nem modificar o acervo existente):**
     - **Onda 01 (`1B` — `B012`/`B013`):** fundação de identidade, esquema compatível com 1 ou N edições e preservação/migração de dados pessoais (sem UI de alternância).
     - **Onda 02 (`B022`):** esquema versionado e validador automático cobrindo registros de edição única e múltipla.
     - **Onda 03 (`B030`, `B031`, `B032` e novo `B036`):** curadoria de edições históricas e atualizadas com fonte bibliográfica individualizada e critérios editoriais documentados.
     - **Onda 04 (novo `B047`):** interface de alternância entre edições históricas e atualizadas no leitor, exibindo fonte da edição ativa, grifos por edição/verso e anotações gerais ou por edição.
     - **Onda 06 (`B063`):** comparação lado a lado de edições reutilizando a mesma base estrutural.
- **Consequências:** Evita retrabalho estrutural posterior e preserva a integridade literária do acervo. Nenhuma interface de alternância será implementada antes da Onda 04 e nenhuma alteração editorial ocorre antes da autorização específica da `1B`/`03`.

## D024 — Aprovação das deliberações `E-01` a `E-07` da `1B` e aceite da responsividade da `v0.4.1` em Android físico
- **Data:** 2026-12-25 (registrada na abertura da branch local `1B` em 2026-12-26)
- **Contexto:** Luis confirmou a aprovação da responsividade da tela inicial/catálogo da versão `0.4.1` no Android físico e aprovou as sete deliberações editoriais e estruturais (`E-01` a `E-07`) para autorizar a implementação local da Subcampanha `1B` (`B012` e `B013`).
- **Deliberações aprovadas (diretrizes vs. conferência pendente):**
  - **`E-01`:** Admitir edições históricas e atualizadas. Preferir inicialmente a atualizada quando disponível e verificada. Quando houver uma só edição, exibi-la sem duplicação artificial.
  - **`E-02`:** Preservar a versão atualizada de *Canção do Exílio* com cinco estrofes e documentar a histórica (*transcrição histórica sujeita à conferência direta do fac-símile de Primeiros Cantos, 1846*).
  - **`E-03`:** Adotar *Relíquias de Casa Velha* (1906) como referência de *A Carolina* (*conferência final de texto, créditos e quatro estrofes sujeita ao fac-símile H. Garnier 1906*).
  - **`E-04`:** Preservar quatro estrofes em *Acrobata da Dor* e conferir o fac-símile de *Broquéis* (1893), inclusive a leitura de `"gavrochc"` e a pontuação (*fac-símile pendente de inspeção visual direta; leitura vigente mantida como provisória onde houver lacuna*).
  - **`E-05`:** Revisar, padronizar e enriquecer as 11 biografias divergentes com informações verificadas. Preservar também Mário de Andrade e Oswald de Andrade.
  - **`E-06`:** Manter separados os dois registros de *Amor é fogo…* durante a `1B`, preservando os 330 registros. A consolidação como edições da mesma obra fica para a Onda 03, com preservação de ambos os vínculos legados.
  - **`E-07`:** Adotar a Opção A: gravar explicitamente os 330 IDs atuais sem recalculá-los quando títulos e nomes mudarem, reservando `aliases` para futuras fusões verificadas.
- **Aceite em Android físico (`B045` parcial / `1C-M`):** responsividade da tela inicial/catálogo da `v0.4.1` **aprovada** em Android físico por Luis. Os demais itens do checklist físico (modo avião, cartão PNG offline, ícone `maskable`, rotação horizontal e cache de outros apps) permanecem com status pendente até relato específico.
- **Nomenclatura canônica adotada na `1B`:** `id` (identificador permanente da obra literária), `aliases` (IDs legados absorvidos em fusões futuras), `edicao_padrao` / `edicao_id` (identificador estável da edição), `versao_texto` (hash/revisão do conteúdo textual normalizado), `tipo_edicao` (`unica` | `atualizada` | `historica`), `criterio_editorial`, `edicoes` (array opcional presente apenas quando há mais de uma edição), `pasargada_highlight_records_v1` (registros estruturados de grifos por edição/verso), `pasargada_edition_notes_v1` (anotações específicas por edição) e `pasargada_migration_state_v1` (controle idempotente de migração).
- **Consequências:** Autoriza a implementação local da `1B` em branch dedicada, mantendo `poemas.json` como fonte única sem `BUILTIN_POEMS` após testes de compatibilidade. Sem merge, push, publicação, início da `1D`, seletor de edição (`B047`) ou comparação (`B063`).

## D025 — Revisão de fechamento da `1B`: Backup `v3`, validação integral do catálogo, reversão `0.4.1` e evidências visuais independentes
- **Data:** 2026-12-26
- **Contexto:** Na revisão independente da candidata local `v0.5.0`, foi verificado que `parseBackupText()` da `v0.4.1` aceitava backups `v2` contendo `grifos_detalhados` e `anotacoes_edicao` ignorando silenciosamente os novos campos, enquanto recusava corretamente `versao_esquema = 3`. Também foram recomendados o endurecimento da validação de runtime sobre todos os registros do catálogo, o teste real do ciclo de reversão `0.4.1 → 0.5.0 → 0.4.1 → 0.5.0` e a incorporação das conferências visuais realizadas pelo ChatGPT nos fac-símiles das três obras sobrepostas.
- **Decisões técnicas e registros:**
  1. **`BACKUP_SCHEMA_VERSION = 3` na `v0.5.0`:** novas exportações (incluindo `buildBackupFromSnapshot()`) passam a emitir `versao_esquema: 3`, garantindo recusa explícita pela `v0.4.1` sem perda silenciosa. A `v0.5.0` aceita e restaura integralmente `v1`, `v2` e `v3` (em `Mesclar` e `Substituir`), preservando as 8 chaves legadas do `localStorage`.
  2. **Validação mínima de runtime de todos os registros do catálogo (`index.html` e `sw.js`):** verifica todos os itens (objeto simples, `id` válido e único, `autor`/`titulo`/`texto` obrigatórios não vazios, `aliases` sem colisão com `id` oficial, `edicoes` válidas com `edicao_padrao` existente) antes de aceitar o catálogo ou executar `migrateLegacyPersonalData()`. Em `applyRestore()`, a migração só é executada quando `state.catalogStatus === 'ready'`. O validador estrutural completo permanece em `B022` (Onda 02).
  3. **Limitações reais de downgrade observadas no ciclo `v0.4.1 → v0.5.0 → v0.4.1 → v0.5.0` (spec `26`):** a `v0.4.1` não reconhece o prefixo `pessoal-` (recalcula `slug(autor)-slug(titulo)`, deixando vínculos `pessoal-*` temporariamente órfãos), volta a ocultar a colisão legada com Camões (`332` em vez de `333`) e ignora (sem apagar) as chaves auxiliares `pasargada_highlight_records_v1`, `pasargada_edition_notes_v1` e `pasargada_migration_state_v1`. Ao retornar à `v0.5.0`, todos os vínculos, textos em colisão, notas por edição, grifos estruturados e novos grifos feitos na `v0.4.1` são recuperados integralmente.
  4. **Conferência visual independente dos 3 fac-símiles (informada pelo ChatGPT):** registradas em `CURADORIA-1B.md` e aplicadas em `poemas.json` — em especial a correção da transcrição histórica de *Acrobata da Dor* (`"gavroche"` no v. 7, vírgula no v. 13 e ausência aparente de ponto final no v. 14). Epígrafe de Goethe, nota autoral e local/data de *Canção do Exílio* ficam registrados para avaliação na Onda 03 (`B031`/`B036`).
- **Consequências:** Mantém a candidata local `v0.5.0` (`CACHE_VERSION = '0.5.0-1'`, `CATALOG_SCHEMA_VERSION = 2`) pronta para autorização de publicação. Sem merge, push, publicação, início da `1D`, seletor de edição (`B047`) ou ampliação do acervo.

## D026 — Publicação oficial da versão `0.5.0` (Subcampanha `1B` / `D024` / `D025`)
- **Data:** 2026-12-26
- **Contexto:** Após aprovação documental da Subcampanha `1B` e da revisão de fechamento `D025`, Luis autorizou o encerramento da `1B`, a publicação da versão `0.5.0` no GitHub Pages e a elaboração exclusivamente documental do plano da Subcampanha `1D` (`B016`).
- **Publicação executada:**
  - **Conta GitHub:** `Digitton` (alternada via `gh auth switch --user Digitton; gh auth setup-git`).
  - **Esclarecimento da base local:** `origin/main` estava em `56613f0` (`v0.4.1` publicada); `main` local estava 1 commit à frente (`0` atrás) com `c780a02` (`D023`, `B036`, `B047`, `PLANO-1B`). Todo o histórico foi preservado sem force push.
  - **Commit de alinhamento pré-merge:** `21146f1` (referências de backup `v3`, registro do SHA `84a252b`, documentação das limitações reais de reversão para `0.4.1`).
  - **Merge `--no-ff` em `main`:** `51f96fb026f8607ff8df5f1aad630bca7c93324b` (`51f96fb`).
  - **Workflow GitHub Actions:** [`51970862224`](https://github.com/Digitton/pasargada/actions/runs/51970862224) — `success` (`15s`).
  - **URL oficial:** `https://digitton.github.io/pasargada/`.
- **Evidências pós-publicação confirmadas:**
  - `APP_VERSION = 0.5.0`, `CATALOG_SCHEMA_VERSION = 2`, `BACKUP_SCHEMA_VERSION = 3`, `CACHE_VERSION = '0.5.0-1'`, sem `BUILTIN_POEMS`.
  - **18/18 `CORE_ASSETS`** com SHA-256 exato na URL oficial (`mismatches: []`).
  - **Catálogo online:** `330` obras, `18` autores, `3` obras com múltiplas edições, ambas as variantes de Camões preservadas e correção de *Acrobata da Dor* (`"gavroche"` e vírgula no v. 13).
  - **Publicação seletiva:** as 3 licenças OFL retornam `200 OK` (`OFL-EB-Garamond.txt`, `OFL-Inter.txt`, `OFL-Lora.txt`); `tests/package.json`, `docs/DECISOES.md`, `README.md`, `_published-sw.js` e `.github/workflows/deploy-pages.yml` retornam `404`.
  - **PWA offline (Playwright contra URL oficial):** SW `pasargada-app-0.5.0-1` ativo (`18` recursos em cache), reabertura `100%` offline com `330` poemas, `18` autores, fontes locais (`EB Garamond`, `Inter`, `Lora`), `0` requisições externas de fontes e `errors: []`.
- **Pendências remanescentes:** validação física em Android da `v0.5.0` e demais itens do checklist físico não testados na `v0.4.1`; `1D` (`B016`) permanece apenas em nível documental ([PLANO-1D.md](campanhas/ONDA-01D/PLANO-1D.md)) até autorização específica.

## D027 — Solução técnica da Subcampanha `1D` (`B016` — `P08` e `N13`, versão `0.5.1`)
- **Data:** 2026-12-28 (aprovada por Luis em 2026-12-29)
- **Status:** **Aprovada por Luis em 2026-12-29** (autorizados fechamento da `1D`, integração em `main` e publicação da `v0.5.1`, condicionada às verificações pré-publicação).
- **Contexto:** Durante a implementação local da Subcampanha `1D` autorizada em branch isolada, foram consolidadas três decisões técnicas para resolver `P08` e `N13` sem introduzir controles interativos aninhados nem inflar a navegação por teclado em poemas longos.
- **Decisões técnicas propostas:**
  1. **Painel *Grifar versos* sem controles aninhados:** manter `.verse-line` como `<span>` neutro, copiável e legível continuamente, oferecendo o painel sob demanda `#verse-highlight-panel` (`#btn-highlight-tool`, `<select id="verse-select">`, prévia integral `#verse-highlight-preview`, botão `#btn-toggle-verse-highlight` com `aria-pressed` e `#btn-close-highlight-panel`). Garante paradas de `Tab` constantes mesmo em *Epistola a Marilia* (211 linhas não vazias) e reutiliza `toggleVerseHighlight(idx)`.
  2. **Glossário dentro do verso neutro:** renderizar termos de glossário como `<button type="button" class="gloss-word">` apenas quando `state.glossaryOn === true` (texto simples quando desligado), com `data-gloss-uid` para devolver o foco exatamente à ocorrência acionada ao fechar `#gloss-popover` (`role="region"` não modal).
  3. **Paleta de contraste `3 × 5` sem arredondamento:** ajustar `--text-secondary` e `--text-muted` nos três temas (`sepia`: `#574A3B` / `#685948`; `claro`: `#524D45` / `#686259`; `escuro`: `#BEB4A3` / `#A59B8B`) para atingir `>= 4.5:1` sobre todos os cinco fundos reais (`--bg-page`, `--bg-surface`, `--bg-elevated`, `--bg-hover`, `--bg-active`), mantendo `--text-primary` e `--accent` intactos e adicionando gate automático em `tests/audit/catalog-audit.mjs`.
- **Consequências (em revisão):** candidata local `v0.5.1` (`CACHE_VERSION = '0.5.1-1'`, `CATALOG_SCHEMA_VERSION = 2`, `BACKUP_SCHEMA_VERSION = 3`, `poemas.json` inalterado). Evidências automatizadas e roteiro manual pendente registrados em [RELATORIO-FINAL.md](campanhas/ONDA-01D/RELATORIO-FINAL.md). Sem merge, push, publicação ou início da Onda 02.
  - *Nota posterior:* revisado para `CACHE_VERSION = '0.5.1-2'` e publicado em `d9ed3db` — ver `D028`.

## D028 — Publicação oficial da versão `0.5.1` (Subcampanha `1D` / `B016` / `D027`)
- **Data:** 2026-12-29
- **Contexto:** Após aprovação formal de `D027` e autorização expressa de Luis, a Subcampanha `1D` (`P08`, `N13`, correções de contraste de foco e ajuste do painel **Grifar versos**) foi integrada em `main` e publicada no GitHub Pages mantendo `CATALOG_SCHEMA_VERSION = 2`, `BACKUP_SCHEMA_VERSION = 3` e `poemas.json` intacto.
- **SHAs separados da entrega:**
  - **Base anterior (`main`/`origin/main`):** `6f2c2ab4c66e57a7b5c8050e5d028e132b1dcd03` (produção anterior: `v0.5.0`, `51f96fb026f8607ff8df5f1aad630bca7c93324b`, cache `0.5.0-1`).
  - **Implementação final da candidata (`1D`):** `120c1cbe1622a5eb4ba10c90906aaa0643caf058` (`120c1cb`, após `075a410`, `0830107` e `eb81d87`).
  - **Consolidação documental pré-integração:** `7ee67e551080048813a308a8cdc85c328712e024` (`7ee67e5`).
  - **Merge `--no-ff` de publicação em `main`:** `d9ed3db25f7fbc30d189cfbe4f1536028cfe8a51` (`d9ed3db`).
  - **Workflow GitHub Actions:** [`52592707302`](https://github.com/Digitton/pasargada/actions/runs/52592707302) — `success` (`31s`).
  - **URL oficial:** `https://digitton.github.io/pasargada/`.
- **Evidências pós-publicação confirmadas:**
  - `APP_VERSION = 0.5.1`, `CACHE_VERSION = '0.5.1-2'`, `CATALOG_SCHEMA_VERSION = 2`, `BACKUP_SCHEMA_VERSION = 3`.
  - **18/18 `CORE_ASSETS`** com SHA-256 exato na URL oficial (`mismatches: []`; `index.html` LF = `08b80954...`, `poemas.json` LF = `ed5c50db...`).
  - **Publicação seletiva:** 3 licenças OFL retornam `200 OK`; `tests/package.json`, `docs/DECISOES.md`, `README.md`, `_published-sw.js` e `.github/workflows/deploy-pages.yml` retornam `404`.
  - **Perfil de teste limpo (desktop `1280×800` e mobile toque simulado `360×800`, sem tocar dados pessoais de Luis):** `pasargada-app-0.5.1-2` ativo com `18` entradas, `330` obras, `18` autores, fontes locais (`EB Garamond`, `Inter`, `Lora`) carregadas, `0` requisições ao Google Fonts, `0` erros de console/página; offline confirmados favorito, nota, cartão PNG, verso `211` de *Epistola a Marilia* (visível, atingido por `elementFromPoint`, confirmado, salvo em **Salvos → Grifos** e removido) e retorno exato de foco em `cismar` (2ª ocorrência) em *Canção do Exílio*.
  - **Nota sobre transição:** a atualização `v0.5.0 → v0.5.1` foi validada por simulação local automatizada (`07-acessibilidade.spec.js`, `0.5.0-1 → 0.5.1-2`); no site oficial foi verificado perfil limpo (sem acesso a perfil pessoal de Luis).
- **Pendências remanescentes:** validação física em Android (`TalkBack`), fechamento da lista nativa `<select>` com `Escape`, leitura em desktop com `NVDA` e revisão visual dos três temas sob luz ambiente (checklist atualizado em [PUBLICACAO-E-OPERACAO.md](PUBLICACAO-E-OPERACAO.md) §7). Onda 02 não iniciada.

## D029 — Modularização sem bundler, proteção de CI e validador de esquema v2 (Onda 02 / `B020–B022`)
- **Data:** 2026-12-29 (aprovada por Luis em 2026-12-30)
- **Status:** **Aprovada por Luis em 2026-12-30** (autorizada execução condicionada de revisão, push da branch `onda-02/modularizacao`, PR único, merge preservando histórico e publicação da `v0.5.2` mediante aprovação de todas as verificações).
- **Decisões técnicas adotadas localmente na candidata `v0.5.2`:**
  1. **Modularização nativa sem bundler (`B020`):** extração dos estilos para 5 arquivos em `src/css/` (ordem exata da cascata) e da lógica JavaScript para 18 módulos ES em `src/js/` com DAG acíclico (`0` ciclos) e caminhos relativos, preservando todas as 16 chaves de `localStorage`, o esquema de catálogo `v2`, o backup `v3`, as fontes locais e `poemas.json` intacto.
  2. **Blindagem de auditoria, release e CI (`B021`):** `catalog-audit.mjs` lê as fontes reais de CSS (`60/60` pares sem arredondar) e localiza `GLOSSARY_MAP`/`BUILTIN_POEMS` em `src/js/`; `release-integrity.mjs` verifica recursivamente o grafo runtime (HTML/CSS/ES modules/manifest) contra `CORE_ASSETS` e `PUBLISH_ALLOWLIST`, impedindo ciclos e ausências; adicionado `.github/workflows/ci.yml` separado de `deploy-pages.yml` (execução remota pendente de push/autorização).
  3. **Esquema e validador `B022`:** formalização em [ESQUEMA-CATALOGO-V2.md](ESQUEMA-CATALOGO-V2.md) e criação de `tests/audit/validate-catalog.mjs`, separando regras estruturais gerais das contagens específicas da base `v0.5.1` (`--expect-baseline-counts`).
  4. **Benchmark de referência `B070`:** script isolado `tests/audit/bench-catalogo.mjs` (fora do pacote publicado) e relatório [BENCHMARK-CATALOGO.md](campanhas/ONDA-02/BENCHMARK-CATALOGO.md) para subsidiar decisões futuras sem introduzir IndexedDB/SQLite nesta onda.
- **Limites preservados:** `poemas.json` inalterado (`ed5c50db...` LF), versão candidata local `APP_VERSION = '0.5.2'` / `CACHE_VERSION = '0.5.2-1'`, nenhuma validação física em Android/TalkBack/NVDA atribuída como concluída e nenhuma aprovação atribuída a Luis.
