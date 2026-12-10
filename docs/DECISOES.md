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
- **Consequências:** A suíte inteira roda verde (100% pass) na Onda 00 como linha de base verificável e fornece critério objetivo de inversão para o aceite da Onda 01.
