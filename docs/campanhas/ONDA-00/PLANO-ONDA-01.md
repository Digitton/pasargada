# Onda 00 — Planejamento Proposto para a Onda 01 (Correções Estruturais e Proteção de Dados)

> **Status:** Proposta para aprovação do responsável. **Nenhuma subcampanha da Onda 01 foi iniciada.**

## 1. Estratégia de Divisão e Ordem Recomendada

Conforme [PLANO-DIRETOR.md](../../PLANO-DIRETOR.md) §6.1, a Onda 01 não deve ser implementada em um único mega-commit. Propõe-se a divisão em **4 subcampanhas independentes**, cada uma em branch própria criada a partir da anterior aceita, com revisão e aceite isolados:

```text
main (Onda 00 aceita)
  └── 1A (Proteção de dados: armazenamento + backup/restauração)
        └── 1B (Fonte única do catálogo + IDs estáveis + migração)
              └── 1C (Fontes locais offline + isolamento/atualização do SW)
                    └── 1D (Acessibilidade crítica e contraste)
```

- **Por que `1A` primeiro:** garante detecção visível de falhas de `localStorage` e permite ao usuário exportar um backup completo e restaurável *antes* de qualquer alteração estrutural nos IDs ou no catálogo (`1B`).
- **Flexibilidade entre `1B` e `1C`:** não há dependência técnica de dados entre `1B` e `1C`. Caso o responsável prefira aguardar a decisão editorial dos 3 poemas divergentes sem atrasar correções de offline/cache, **`1C` pode preceder `1B`**.

---

## 2. Subcampanha 1A — Proteção de Dados e Backup Completo (`B011` + `B010`)

- **Objetivo:** impedir perda silenciosa de dados pessoais e tornar o ciclo exportar → restaurar confiável e completo.
- **Achados cobertos:** `P01`, `P05`, parte de `N03` (inclusão/gestão de poemas importados no backup).
- **Escopo técnico provável (`index.html`):**
  - `safeWriteStorage` ([L1507–L1513](../../../index.html#L1507-L1513)): retornar `{ ok, error }` ou booleano e propagar falhas para `applyTheme`, `applyFontSize`, `applyLineHeight`, `applyGlossaryToggle`, favoritos ([L2479](../../../index.html#L2479)), grifos ([L2400](../../../index.html#L2400)), notas ([L2124](../../../index.html#L2124)) e importação ([L1600](../../../index.html#L1600)), exibindo alerta claro ao usuário em vez de toast/status de falso sucesso.
  - Exportação ([L2588–L2606](../../../index.html#L2588-L2606)): incluir `versao_esquema`, preferências (`tema`, `fonte_idx`, `entrelinha_idx`, `glossario_ativo`), `favoritos`, `versos_grifados`, `anotacoes` e `poemas_personalizados`.
  - Restauração na UI (`#data-modal`, [L1435–L1466](../../../index.html#L1435-L1466)): separar **"Importar poemas (JSON)"** de **"Restaurar backup (JSON)"**, com validação de formato, prévia numérica antes de aplicar, escolha entre **Mesclar** e **Substituir**, suporte explícito ao formato legado atual (`{ app: "Pasárgada", favoritos, versos_grifados, anotacoes }`) e criação de snapshot local de rollback antes da restauração.
  - Adicionar opção segura para remover poemas pessoais importados (`pasargada_custom_poems_v1`), evitando bloqueio permanente.
- **Migração e reversão:** não altera esquema das 8 chaves atuais de `localStorage`; snapshot pré-restauração permite desfazer em sessão. Reversão da branch é integralmente segura.
- **Riscos:** substituir dados atuais sem prévia ou rejeitar backups legados já exportados por usuários atuais. Mitigado por prévia obrigatória e parser dual (v1 legado + v2 completo).
- **Testes:**
  - `@achado-P01` (invertido): round-trip completo preserva favoritos, grifos, notas, preferências e poemas importados; backup legado fictício (`tests/fixtures/backup-legado-ficticio.json`) também é restaurado com prévia.
  - `@achado-P05` (invertido): sob `QuotaExceededError`, UI não exibe confirmação de gravação bem-sucedida e informa erro de armazenamento.
  - `@baseline`: todos os testes `@baseline` de leitura, inicialização e cópia seguem passando.
- **Critérios de aceite:** (1) exportação contém todas as seções; (2) restauração funciona via arquivo e colagem nos modos mesclar e substituir; (3) backup legado é aceito; (4) erro de escrita no `localStorage` é visível e não gera falso positivo; (5) importação de poemas continua funcionando de forma independente.
- **Exclusões:** não alterar IDs de poemas, catálogo oficial, Service Worker ou fontes.

---

## 3. Subcampanha 1B — Fonte Única do Catálogo, IDs Estáveis e Migração (`B012` + `B013`)

- **Objetivo:** consolidar [poemas.json](../../../poemas.json) como fonte única de verdade, substituir IDs derivados de texto por IDs estáveis e migrar favoritos/notas/grifos existentes sem perdas.
- **Achados cobertos:** `P02`, `P03`, `N02`, `N03` (sombreamento), `N04`, parte de `N11` (inclusão de Mário e Oswald no catálogo).
- **Pré-requisito bloqueante (Portão Editorial):** decisão expressa do responsável sobre a edição canônica dos **3 poemas divergentes** (*Canção do Exílio*, *A Carolina*, *Acrobata da Dor*) e das **11 biografias divergentes** (ver §6).
- **Escopo técnico provável (`index.html`, `poemas.json`):**
  - Atribuir `id` estável permanente a cada poema e `autor_id` estável a cada autor em `poemas.json` (com mapa explícito `legacy_ids` ou tabela determinística de migração a partir de `slugify(autor)-slugify(titulo)`).
  - Mover os 10 poemas exclusivos de `BUILTIN_POEMS` (incluindo Mário de Andrade e Oswald de Andrade) e os 3 reconciliados conforme decisão editorial para `poemas.json`, preservando todos os **330** registros sem exclusões.
  - Migração automática idempotente na carga inicial: salvar snapshot de backup em chave dedicada antes de migrar; mapear `favorites`, `notes` e `highlights` legados para os novos IDs sem apagar as chaves antigas em um primeiro ciclo; ancorar grifos por `{ idx, texto }` (ou hash do verso) para detectar deslocamentos e exibir conflitos ao usuário sem descartar dados.
  - Regras de precedência: catálogo oficial não deve ser sombreado silenciosamente por registro idêntico antigo em `customPoems` (distinguir escopo/origem); em `loadCatalogJson()`, exibir erro visível e opção de tentar novamente caso `./poemas.json` falhe (`N02`).
  - Corrigir contagem `#count-favoritos` para não contabilizar órfãos invisíveis (ou exibir seção de itens não resolvidos, `N04`).
  - Compatibilidade com `sw.js` vigente (enquanto `1C` não entra): manter `poemas.json` compatível com leitores em cache, preferindo campos aditivos (`id`, `autor_id`).
- **Migração e reversão:** snapshot pré-migração + preservação temporária das chaves `v1`/`v2` permitem reverter para o código anterior sem perda de dados do usuário.
- **Riscos:** quebra de dados pessoais de usuários reais caso o mapa legado→novo falhe para algum dos 330 poemas, ou regressão textual se o catálogo sobrescrever os embutidos sem curadoria. Mitigado por teste automatizado com fixture populada cobrindo todos os IDs legados e pelo portão editorial prévio.
- **Testes:**
  - `@achado-P02` (invertido): catálogo oficial prevalece conforme decisão editorial aprovada, sem perder os 10 poemas antes exclusivos de `BUILTIN_POEMS` (contagem >= 330, 18 autores).
  - `@achado-P03` / `@achado-N04` (invertidos): inserir verso inicial (`catalog-shift`) preserva grifo ancorado por texto/sinaliza conflito; retitular mantendo `id` estável preserva favorito, nota e grifo; órfãos reais não inflam badge silenciosamente.
  - `@achado-N03` (invertido): importação local não bloqueia atualização oficial.
  - Novo teste para `N02`: falha ao baixar `poemas.json` exibe mensagem compreensível.
- **Critérios de aceite:** (1) 100% dos 330 poemas presentes via fonte única; (2) migração idempotente com 0 perdas de favoritos/notas/grifos de fixture legada; (3) grifos sobrevivem a inserção de verso ou exibem conflito preservando o texto original; (4) falha de `poemas.json` exibida ao usuário.
- **Exclusões:** não alterar formatação de versos/estrofes dos demais 317 poemas sem curadoria específica (Onda 03), não remover `trim()` ainda se fora do escopo ou coordenar `P10` na Onda 03/04, não redesignar UI.

---

## 4. Subcampanha 1C — Fontes Locais e Service Worker Confiável (`B014` + `B015`)

- **Objetivo:** garantir tipografia editorial 100% offline e ciclo de cache/atualização seguro na origem compartilhada `digitton.github.io`.
- **Achados cobertos:** `P04`, `P06`, `N09`, `N10`.
- **Escopo técnico provável (`index.html`, `sw.js`, `assets/fonts/`):**
  - Baixar e versionar fontes `EB Garamond`, `Lora` e `Inter` em `.woff2` (pesos/estilos efetivamente usados) em `assets/fonts/` com respectivas licenças **OFL** documentadas; declarar `@font-face` locais em `index.html` e remover links externos obrigatórios do Google Fonts ([L15–L17](../../../index.html#L15-L17)).
  - Incluir arquivos de fonte no `CORE_ASSETS` do `sw.js` e buscar assets no `install` usando `new Request(url, { cache: 'reload' })` (`N10`).
  - Isolar caches por prefixo próprio (ex.: `CACHE_PREFIX = 'pasargada-'`), excluindo no `activate` apenas caches com `k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME` (`P06`).
  - Remover `self.skipWaiting()` automático do `install` (ou só executar mediante mensagem `{ type: 'SKIP_WAITING' }` disparada pelo clique no `#btn-apply-update`), evitando troca de controlador no meio de uma sessão com HTML antigo + catálogo novo (`P06`).
  - Envolver `cache.put()` em `event.waitUntil()`, usar `ignoreSearch: true` no `caches.match()` e garantir fallback para `./index.html` em navegações offline (`N09`).
- **Migração e reversão:** incremento de `CACHE_NAME` com o novo prefixo; reversível via bump de `CACHE_NAME`.
- **Riscos:** aumento do tamanho do precache inicial com fontes `.woff2` (~300–600 KiB estimados; manter apenas subsets `latin` / `latin-ext` necessários para português).
- **Testes:**
  - `@achado-P04` (invertido): offline sem acesso a `fonts.googleapis.com` / `fonts.gstatic.com`, `document.fonts` possui faces locais efetivamente carregadas (`loadedFacesCount > 0`) e renderização visual mantém `EB Garamond`/`Lora`/`Inter`.
  - `@achado-P06` (invertido): atualização do SW **não** apaga `outro-app-na-mesma-origem`, espera ação do usuário no `#update-banner` antes de ativar nova versão, e não mistura `index` antigo com atualização incompatível de forma descontrolada.
- **Critérios de aceite:** (1) `CORE_ASSETS` + fontes em cache local; (2) zero requisições externas obrigatórias offline; (3) cache alheio preservado na origem compartilhada; (4) fluxo de atualização via banner validado.
- **Exclusões:** não alterar `manifest.json` `orientation` sem autorização separada; não modularizar JS/CSS (reservado à Onda 02).

---

## 5. Subcampanha 1D — Acessibilidade Crítica e Contraste (`B016`)

- **Objetivo:** remover barreiras bloqueantes de teclado, foco em diálogos, semântica de abas e contraste insuficiente.
- **Achados cobertos:** `P08`, `N13` (e opcionalmente `N08` se autorizado).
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
  - Auditoria de contraste + `axe-core`: `--text-muted` atinge `>= 4.5:1` nos 3 temas e `axe-core` reporta `0` violações de `color-contrast` no estado padrão.
- **Critérios de aceite:** todos os itens acima verificados pelo Playwright e `catalog-audit.mjs` sem regressão visual nos temas.
- **Exclusões:** não alterar layout estrutural das colunas nem implementar novas telas da Onda 04.

---

## 6. Decisões Pendentes do Responsável Antes da Onda 01

1. **Edição dos 3 poemas divergentes (`P02`):** para *Canção do Exílio* (Gonçalves Dias), *A Carolina* (Machado de Assis) e *Acrobata da Dor* (Cruz e Sousa), adotar na fonte única (a) os textos embutidos (grafia modernizada e estrofes corretas), (b) os textos de `poemas.json` após correção editorial de estrofes e OCR (`"gavrochc"`), ou (c) manter uma edição específica e documentar a fonte? E quanto às **11 biografias divergentes** de autores: manter as versões embutidas (mais completas) ou as de `poemas.json`?
2. **Presença de `tests/` na branch `main`:** conforme [D006](../../DECISOES.md#d006--ferramental-de-testes-de-refer%C3%AAncia-playwrighttest-e-axe-core-em-tests), como o GitHub Pages serve diretamente da raiz de `main`, o responsável autoriza manter `tests/` versionado no repositório (ciente de que os scripts de teste ficam acessíveis por URL direta, embora não carregados pela PWA) ou prefere separar a publicação?
3. **Aprovação da Decisão D006:** confirmar adoção de `@playwright/test` + `axe-core` como ferramental oficial de regressão da Onda 01+.
4. **Sequência da Onda 01:** confirmar `1A → 1B → 1C → 1D`, ou antecipar `1C` antes de `1B` (`1A → 1C → 1B → 1D`) caso a decisão editorial do item 1 leve mais tempo.
5. **Escopo adicional opcional na Onda 01:** incluir já na Onda 01 (a) a persistência da última leitura (`P14`, originalmente na Onda 04 / `B042`), e (b) a remoção de `"orientation": "portrait-primary"` e separação de ícones `any` / `maskable` em [manifest.json](../../../manifest.json) (`N08`)?
