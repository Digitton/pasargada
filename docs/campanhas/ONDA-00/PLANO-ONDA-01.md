# Onda 00 — Planejamento da Onda 01 (Correções Estruturais e Proteção de Dados)

> **Status:** Diretrizes e sequência aprovadas em `2026-12-10` ([D009–D012](../../DECISOES.md)). Cada subcampanha exige autorização específica antes da implementação; **nenhuma foi iniciada no encerramento da Onda 00**.

## 1. Estratégia de Divisão e Sequência Aprovada (`1A → 1C → 1B → 1D`)

Conforme [PLANO-DIRETOR.md](../../PLANO-DIRETOR.md) §6.1 e decisão [D009](../../DECISOES.md#d009--altera%C3%A7%C3%A3o-da-sequ%C3%AAncia-da-onda-01-para-1a--1c--1b--1d), a Onda 01 será executada em **4 subcampanhas independentes**, cada uma em branch própria criada a partir da anterior aceita:

```text
onda-00/consolidacao-auditoria (Onda 00 aceita)
  └── 1A (Proteção de dados: armazenamento + backup/restauração + gestão pessoal)
        └── 1C (Fontes locais offline + isolamento/atualização do SW + N08)
              └── 1B (Fonte única do catálogo + IDs estáveis + migração + revisão editorial)
                    └── 1D (Acessibilidade crítica e contraste nos 3 temas)
```

- **Por que `1A` primeiro:** garante detecção visível de falhas de `localStorage` e permite ao usuário exportar um backup completo e restaurável *antes* de qualquer alteração estrutural nos IDs ou no catálogo (`1B`).
- **Por que `1C` antes de `1B` (`D009` / `D010`):** resolve offline/fontes e o isolamento de caches (`P06`) antes da publicação em produção e evita bloquear melhorias de PWA enquanto ocorre a comparação editorial exigida na `1B`. Além disso, conforme `D010`, a correção isolada da exclusão indevida de caches alheios (`P06`) deve ser antecipada antes da próxima publicação de produção.

---

## 2. Subcampanha 1A — Proteção de Dados e Backup Completo (`B011` + `B010`)

O escopo detalhado, o formato versionado de backup, a estratégia de integridade/recuperação e os critérios de encerramento estão especificados em [docs/campanhas/ONDA-01A/ESCOPO.md](../ONDA-01A/ESCOPO.md) e [FORMATO-BACKUP.md](../ONDA-01A/FORMATO-BACKUP.md).

---

## 3. Subcampanha 1C — Fontes Locais, Service Worker Confiável e Manifesto (`B014` + `B015` + `N08`)

- **Objetivo:** garantir tipografia editorial 100% offline, ciclo de cache/atualização seguro na origem compartilhada `digitton.github.io` e correção de orientação/ícones no manifesto.
- **Achados cobertos:** `P04`, `P06` (com possibilidade de antecipação isolada do isolamento de caches antes da próxima publicação, conforme `D010`), `N08`, `N09`, `N10`.
- **Escopo técnico provável (`index.html`, `sw.js`, `manifest.json`, `assets/fonts/`):**
  - Baixar e versionar fontes `EB Garamond`, `Lora` e `Inter` em `.woff2` (pesos/estilos efetivamente usados) em `assets/fonts/` com respectivas licenças **OFL** documentadas; declarar `@font-face` locais em `index.html` e remover links externos obrigatórios do Google Fonts ([L15–L17](../../../index.html#L15-L17)).
  - Incluir arquivos de fonte no `CORE_ASSETS` do `sw.js` e buscar assets no `install` usando `new Request(url, { cache: 'reload' })` (`N10`).
  - Isolar caches por prefixo próprio (ex.: `CACHE_PREFIX = 'pasargada-'`), excluindo no `activate` apenas caches com `k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME` (`P06`).
  - Remover `self.skipWaiting()` automático do `install` (ou só executar mediante mensagem `{ type: 'SKIP_WAITING' }` disparada pelo clique no `#btn-apply-update`), evitando troca de controlador no meio de uma sessão com HTML antigo + catálogo novo (`P06`).
  - Envolver `cache.put()` em `event.waitUntil()`, usar `ignoreSearch: true` no `caches.match()` e garantir fallback para `./index.html` em navegações offline (`N09`).
  - Revisar `manifest.json` (`N08`): remover `"orientation": "portrait-primary"` e separar ícones `any` e `maskable` com zona segura adequada.
- **Migração e reversão:** incremento de `CACHE_NAME` com o novo prefixo; reversível via bump de `CACHE_NAME`.
- **Riscos:** aumento do tamanho do precache inicial com fontes `.woff2` (~300–600 KiB estimados; manter apenas subsets `latin` / `latin-ext` necessários para português).
- **Testes:**
  - `@achado-P04` (invertido): offline sem acesso a `fonts.googleapis.com` / `fonts.gstatic.com`, `document.fonts` possui faces locais efetivamente carregadas (`loadedFacesCount > 0`) e renderização visual mantém `EB Garamond`/`Lora`/`Inter`.
  - `@achado-P06` (invertido): atualização do SW **não** apaga `outro-app-na-mesma-origem`, espera ação do usuário no `#update-banner` antes de ativar nova versão, e não mistura `index` antigo com atualização incompatível de forma descontrolada.
- **Critérios de aceite:** (1) `CORE_ASSETS` + fontes em cache local; (2) zero requisições externas obrigatórias offline; (3) cache alheio preservado na origem compartilhada; (4) fluxo de atualização via banner validado; (5) `manifest.json` sem bloqueio de orientação e com ícones `any`/`maskable` separados.
- **Exclusões:** não modularizar JS/CSS (reservado à Onda 02) e não alterar o catálogo ou IDs.

---

## 4. Subcampanha 1B — Fonte Única do Catálogo, IDs Estáveis e Migração (`B012` + `B013`)

- **Objetivo:** consolidar [poemas.json](../../../poemas.json) como fonte única de verdade, substituir IDs derivados de texto por IDs estáveis, migrar favoritos/notas/grifos existentes sem perdas e executar revisão editorial/factual documentada das divergências.
- **Achados cobertos:** `P02`, `P03`, `N02`, `N03` (sombreamento), `N04`, `P10` (coordenado com a migração textual e com a curadoria da Onda 03, conforme `D011`), parte de `N11` (inclusão de Mário e Oswald no catálogo).
- **Diretriz editorial obrigatória (`D012`):** não selecionar automaticamente nem as versões incorporadas (`BUILTIN_POEMS`) nem as versões de `poemas.json` para os **3 poemas divergentes** (*Canção do Exílio*, *A Carolina*, *Acrobata da Dor*). Realizar comparação editorial documentada das três obras e revisão factual das **11 biografias divergentes**, adotando edições textuais verificáveis que preservem grafia, pontuação, estrofes e atribuição.
- **Escopo técnico provável (`index.html`, `poemas.json`):**
  - Atribuir `id` estável permanente a cada poema e `autor_id` estável a cada autor em `poemas.json` (com mapa explícito `legacy_ids` ou tabela determinística de migração a partir de `slugify(autor)-slugify(titulo)`).
  - Mover os 10 poemas exclusivos de `BUILTIN_POEMS` (incluindo Mário de Andrade e Oswald de Andrade) e os 3 reconciliados após comparação editorial documentada para `poemas.json`, preservando todos os **330** registros sem exclusões.
  - Coordenar `P10` (preservação de recuos significativos na renderização e ingestão) sem alterar indevidamente textos não revisados, alinhado à curadoria da Onda 03 (`B032`).
  - Migração automática idempotente na carga inicial: salvar snapshot de backup em chave dedicada antes de migrar; mapear `favorites`, `notes` e `highlights` legados para os novos IDs sem apagar as chaves antigas em um primeiro ciclo; ancorar grifos por `{ idx, texto }` (ou hash do verso) para detectar deslocamentos e exibir conflitos ao usuário sem descartar dados.
  - Regras de precedência: catálogo oficial não deve ser sombreado silenciosamente por registro idêntico antigo em `customPoems` (distinguir escopo/origem); em `loadCatalogJson()`, exibir erro visível e opção de tentar novamente caso `./poemas.json` falhe (`N02`).
  - Corrigir contagem `#count-favoritos` para não contabilizar órfãos invisíveis (ou exibir seção de itens não resolvidos, `N04`).
- **Migração e reversão:** snapshot pré-migração + preservação temporária das chaves `v1`/`v2` permitem reverter para o código anterior sem perda de dados do usuário.
- **Riscos:** quebra de dados pessoais de usuários reais caso o mapa legado→novo falhe para algum dos 330 poemas, ou escolha editorial sem fonte verificável. Mitigado por teste automatizado com fixture populada cobrindo todos os IDs legados e comparação editorial documentada.
- **Testes:**
  - `@achado-P02` (invertido): catálogo oficial consolidado conforme revisão editorial documentada, sem perder nenhum dos 330 poemas e mantendo os 18 autores.
  - `@achado-P03` / `@achado-N04` (invertidos): inserir verso inicial (`catalog-shift`) preserva grifo ancorado por texto/sinaliza conflito; retitular mantendo `id` estável preserva favorito, nota e grifo; órfãos reais não inflam badge silenciosamente.
  - `@achado-N03` (invertido): importação local não bloqueia atualização oficial.
  - Novo teste para `N02`: falha ao baixar `poemas.json` exibe mensagem compreensível.
- **Critérios de aceite:** (1) 100% dos 330 poemas presentes via fonte única com comparação editorial/factual documentada; (2) migração idempotente com 0 perdas de favoritos/notas/grifos de fixture legada; (3) grifos sobrevivem a inserção de verso ou exibem conflito preservando o texto original; (4) falha de `poemas.json` exibida ao usuário.
- **Exclusões:** não reformatar em lote os demais 317 poemas sem curadoria da Onda 03; não redesignar UI.

---

## 5. Subcampanha 1D — Acessibilidade Crítica e Contraste (`B016`)

- **Objetivo:** remover barreiras bloqueantes de teclado, foco em diálogos, semântica de abas e contraste insuficiente.
- **Achados cobertos:** `P08`, `N13` (exigindo testes de contraste nos três temas).
- **Escopo técnico provável (`index.html`):**
  - Tornar versos grifáveis e termos do glossário operáveis por teclado (`<button type="button">` estilizado ou `tabindex="0"` + `role="button"` + `keydown` `Enter`/`Space` + `aria-pressed` no verso).
  - Gerenciar foco em `#data-modal`, `#share-modal` e `#gloss-popover`: mover foco para o primeiro elemento/título ao abrir, prender `Tab`/`Shift+Tab` dentro dos modais (`aria-modal="true"`), fechar com `Escape` e restaurar foco ao elemento que abriu.
  - Implementar navegação por setas (`ArrowLeft`/`ArrowRight`, `Home`/`End`) na `tablist` `.nav-tabs`.
  - Definir estilos visíveis de `:focus-visible` (removendo `outline: none` sem alternativa visível) e respeitar `@media (prefers-reduced-motion: reduce)`.
  - Ajustar `--text-muted` nos temas `sepia`, `claro` e `escuro` ([L28](../../../index.html#L28), [L47](../../../index.html#L47), [L66](../../../index.html#L66)) para atingir razão mínima `>= 4.5:1` contra `--bg-page`, `--bg-surface` e `--bg-elevated`.
- **Migração e reversão:** alteração puramente de UI/CSS/eventos; zero impacto em dados armazenados.
- **Riscos:** quebra visual na tipografia dos versos caso `<button>` herde estilos nativos. Mitigar com reset CSS explícito preservando espaçamento e quebra de linha.
- **Testes:**
  - `@achado-P08` (invertido): `Tab` atinge versos/glossário e `Enter`/`Space` alternam grifo/abrem popover; modal recebe foco, prende `Tab`, fecha com `Escape` e devolve foco; setas trocam abas na `tablist`.
  - Auditoria de contraste + `axe-core` **nos três temas (`sepia`, `claro`, `escuro`)**: `--text-muted` e demais tokens atingem `>= 4.5:1` nos 3 temas e `axe-core` reporta `0` violações de `color-contrast` em todos eles.
- **Critérios de aceite:** todos os itens acima verificados pelo Playwright (nos 3 temas) e `catalog-audit.mjs` sem regressão visual.
- **Exclusões:** não alterar layout estrutural das colunas nem implementar novas telas da Onda 04.

---

## 6. Estado das Decisões do Responsável (Atualizado em 2026-12-10)

| Questão da Onda 00 | Deliberação registrada | Referência |
|---|---|---|
| Ferramental de testes (`Playwright` + `axe-core`) e permanência de `tests/` | **Resolvida:** D006 aprovada; `tests/` mantido na `main` exclusivamente com dados fictícios e sem informações sensíveis. | [D006](../../DECISOES.md) |
| Sequência da Onda 01 | **Resolvida:** alterada para **`1A → 1C → 1B → 1D`**, com antecipação obrigatória da correção isolada de `P06` antes da próxima publicação em produção. | [D009](../../DECISOES.md), [D010](../../DECISOES.md) |
| Escopo de `P14`, `N08`, `N13` e `P10` | **Resolvida:** `P14` mantido na Onda 04; `N08` na `1C`; `N13` na `1D` com testes nos 3 temas; `P10` coordenado entre `1B` e Onda 03. | [D011](../../DECISOES.md) |
| Edição dos 3 poemas e 11 biografias divergentes (`P02`) | **Resolvida como diretriz:** nenhuma versão escolhida automaticamente; comparação editorial e factual documentada será executada na `1B`, preservando grafia, pontuação, estrofes e atribuição. | [D012](../../DECISOES.md) |
