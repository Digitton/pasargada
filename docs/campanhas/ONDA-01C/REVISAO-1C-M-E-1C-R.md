# Pasárgada — Revisão `1C-M`, Proteção `1C-R` e Candidata `v0.4.1`

> **Base:** `main` em `4514ed0` (versão publicada `v0.4.0`, merge `7b403a0`).
> **Branch de trabalho (local):** `onda-01c/v0.4.1-mobile-protecao-plano-1b` — **sem merge, sem push e sem publicação.**
> **Escopo respeitado:** nenhuma alteração em `poemas.json`, `BUILTIN_POEMS`, IDs, `localStorage`, fontes, cores, `<meta name="viewport">` ou layout visual do leitor e do desktop `1280 px`.

---

## Parte 1 — `1C-M`: Responsividade do catálogo móvel (parte de `B045`)

### 1.1 Causa raiz reproduzida e confirmada na base `4514ed0`

Reproduzido em Playwright com emulação móvel (`hasTouch: true`, `isMobile: true`, `deviceScaleFactor: 2`, zoom inicial padrão), os **330 poemas** e as **fontes locais** carregadas:

- Em `320`, `360`, `390` e `412 px`, `.sidebar` expandia para **`654 px`** (transbordamento de `+294 px` em `360 px`), empurrando `#search-input` (`right: 640`), a aba `Autores 18` (`224..430`, cortada), `Salvos 0` (`434..640`, fora da tela), `.potd-card` (`right: 642`) e todos os `.poem-item` (`right: 642`) além da borda direita.
- **Prova de isolamento da causa (em `360 px`):**
  - Largura de `.sidebar` original: **`654 px`**.
  - Ocultando `.potd-card`: **`654 px`** (não é a causa).
  - Ocultando `.trails-bar`: **`360 px`** (causa confirmada).
- **Mecanismo CSS:** em `@media (max-width: 880px)`, `.workspace` usava `grid-template-columns: 1fr` (equivalente a `minmax(auto, 1fr)`) e `.sidebar` não declarava `min-width: 0`. A largura mínima intrínseca da coluna assumiu o `min-content` de `.trails-bar` (linha flex com `.trail-chip { flex-shrink: 0 }`).
- **Efeito adicional no lado direito do breakpoint (`881 px`):** `html.scrollWidth` atingia **`921 px`** (`+40 px`) porque `.workspace` usava `370px 1fr` e `.poem-pager` usava `1fr 1fr` sem `min-width: 0` em `.pager-btn`.

### 1.2 Menor correção CSS aplicada em `index.html` (commit `56e8a45`)

- `.workspace`: `grid-template-columns: 370px minmax(0, 1fr);` (desktop) e `grid-template-columns: minmax(0, 1fr);` em `@media (max-width: 880px)`.
- `.sidebar`, `.search-box`, `.search-wrap`, `.nav-tabs`, `.nav-tab`, `.list-scroll`, `.trails-bar`, `.potd-card`, `.poem-item`, `.author-item`, `.quote-item`, `.pager-btn`: `min-width: 0` (e `max-width: 100%` em `.trails-bar` e cartões).
- `.nav-tabs`: `grid-template-columns: repeat(3, minmax(0, 1fr));` e `.nav-tab`: `white-space: nowrap;`.
- `.poem-pager`: `grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);` (desktop) e `minmax(0, 1fr)` em `@media (max-width: 880px)`.
- `.potd-title`, `.poem-item-title`, `.poem-item-author`, `.poem-item-sub`, `.author-item-name`, `.author-item-meta`, `.author-item-bio`: `overflow-wrap: anywhere;`.
- **Não** foi necessário reduzir fonte, alterar `<meta name="viewport">`, bloquear zoom nem aplicar `overflow-x: hidden` global adicional.

### 1.3 Prova de falha na base afetada e aprovação após correção

O novo spec [22-mobile-catalogo-responsividade.spec.js](../../../tests/e2e/22-mobile-catalogo-responsividade.spec.js) foi criado **antes** da edição de `index.html`:

- **Base afetada (`4514ed0`):** **6 falhas / 4 aprovações** (`320x640`, `360x800`, `390x844`, `412x915` com `html.scrollWidth = 654`; `881x700` com `html.scrollWidth = 921`; fluxo `360px` com chip `Portugal` em `right = 640.36 px`).
- **Após correção (`56e8a45`):** **10/10 aprovações** (`8,9 s`).

### 1.4 Tabela de medidas antes vs. depois

| Viewport | `html.scrollWidth` Antes → Depois | `.sidebar.width` Antes → Depois | `#search-input.right` Antes → Depois | Aba `Salvos` (`right`) Antes → Depois | `.potd-card.right` Antes → Depois | `.trails-bar` (`sw`/`cw` Depois) |
|---|---:|---:|---:|---:|---:|---:|
| `320×640` (móvel) | `654` → **`320`** | `654` → **`320`** | `640` → **`306`** | `640` → **`306`** | `642` → **`308`** | `739 / 320` (rola só aqui) |
| `360×800` (móvel) | `654` → **`360`** | `654` → **`360`** | `640` → **`346`** | `640` → **`346`** | `642` → **`348`** | `739 / 360` (rola só aqui) |
| `390×844` (móvel) | `654` → **`390`** | `654` → **`390`** | `640` → **`376`** | `640` → **`376`** | `642` → **`378`** | `739 / 390` (rola só aqui) |
| `412×915` (móvel) | `654` → **`412`** | `654` → **`412`** | `640` → **`398`** | `640` → **`398`** | `642` → **`400`** | `739 / 412` (rola só aqui) |
| `667×375` (paisagem) | `667` → **`667`** | `667` → **`667`** | `653` → **`653`** | `653` → **`653`** | `655` → **`655`** | `739 / 667` (rola só aqui) |
| `800×360` (paisagem) | *(não medido antes)* → **`800`** | → **`800`** | → **`786`** | → **`786`** | → **`788`** | `800 / 800` |
| `880×700` | `880` → **`880`** | `880` → **`880`** | `866` → **`866`** | `866` → **`866`** | `868` → **`868`** | `880 / 880` |
| `881×700` | **`921`** → **`881`** | `370` → **`370`** | `355` → **`355`** | `355` → **`355`** | `357` → **`357`** | `739 / 369` |
| `1280×800` (desktop) | `1280` → **`1280`** | `370` → **`370`** | `355` → **`355`** | `355` → **`355`** | `357` → **`357`** | `739 / 369` |

*Evidências visuais comparáveis a `360×800`:*
- Antes: [catalogo-360px-antes.png](evidencias/catalogo-360px-antes.png)
- Depois: [catalogo-360px-depois.png](evidencias/catalogo-360px-depois.png)

### 1.5 Separação entre emulação e validação física

- **Validado neste ambiente:** emulação móvel Chromium/Playwright (`hasTouch: true`, `isMobile: true`, `deviceScaleFactor: 2`), rolagem da faixa temática até **Portugal**, abas *Poemas*/*Autores*/*Salvos*, busca por título longo, modal *Acervo*, abertura de poema, *Modo Livro* e retorno ao catálogo.
- **Pendente após eventual publicação:** validação manual no **Android físico** (zoom padrão, toque real no chip *Portugal*, barra de gestos do sistema e renderização na WebView/Chrome Android instalada).

---

## Parte 2 — `1C-R`: Proteção do cache ativo e da verificação de release (`B015`)

### 2.1 Proteção do cache ativo em `sw.js` (commit `5694777`)

Antes, `precacheVersionAtomically()` abria `CACHE_NAME` imediatamente, gravava cada arquivo no loop e chamava `caches.delete(CACHE_NAME)` no `catch`. Se uma instalação reutilizasse o mesmo `CACHE_NAME` ativo e falhasse ao baixar `poemas.json`, o cache em uso era apagado.

**Correção aplicada:**
1. **`precacheVersionAtomically()` em duas fases:**
   - **Fase 1 (em memória):** baixa todos os 18 `CORE_ASSETS` (`cache: 'reload'`), valida estrutura (HTML com `APP_VERSION`, `poemas.json`, `manifest.json`) e verifica SHA-256 **antes** de abrir ou alterar o `Cache Storage`.
   - **Fase 2 (gravação):** grava somente após 18/18 aprovados e **nunca** chama `caches.delete(CACHE_NAME)` se `cacheExistedBefore === true`.
2. Isolamento de namespace (`pasargada-app-*`) e preservação de caches de outros aplicativos mantidos integralmente.

### 2.2 Comparação com a última publicação em `release-integrity.mjs` e CI

- [tests/audit/release-integrity.mjs](../../../tests/audit/release-integrity.mjs) passou a comparar `CORE_ASSETS` e `CORE_ASSET_HASHES` contra o `sw.js` da **última publicação com sucesso** (sem presumir que `HEAD~1` foi publicado).
- Suporta `--baseline-sw <caminho|url>`, `--baseline-git-ref <ref>`, `--require-published-baseline`, `--skip-published-check` e env `PASARGADA_PUBLISHED_SW`; por padrão consulta `https://digitton.github.io/pasargada/sw.js` (`cache: 'no-store'`).
- **Bloqueia (exit 1)** se qualquer recurso ou hash mudar mantendo o mesmo `CACHE_VERSION`.
- **Permite (exit 0)** mudanças só em `docs/`/`tests/`/`README.md` ou republicação idêntica, e mudanças com novo `CACHE_VERSION`.
- **Somente leitura:** a verificação nunca altera `sw.js` nem recalcula hashes no disco.
- [.github/workflows/deploy-pages.yml](../../../.github/workflows/deploy-pages.yml) agora consulta o deployment `github-pages` mais recente com status `success` (permissão `deployments: read`, com fallback explícito para `https://digitton.github.io/pasargada/sw.js`) e exige `--require-published-baseline`.

### 2.3 Guia de operação atualizado e candidata `v0.4.1`

- [docs/PUBLICACAO-E-OPERACAO.md](../../PUBLICACAO-E-OPERACAO.md) atualizado com: resolução do erro `HTTP 403` (`Digitton` + `gh auth setup-git`), reversão segura (`D020`, nunca restaurar `sw.js` legado), obtenção da referência publicada em CI e localmente, e checklist Android incluindo `1C-M`.
- Versão candidata preparada localmente: **`APP_VERSION = '0.4.1'`**, **`CACHE_VERSION = '0.4.1-1'`** (`pasargada-app-0.4.1-1`), com 18 hashes SHA-256 sincronizados e referências atualizadas em `index.html`, `sw.js`, `README.md` e testes (`06`, `11`, `19`, `20`, `21`).
- Novo spec [23-protecao-atualizacao-release.spec.js](../../../tests/e2e/23-protecao-atualizacao-release.spec.js): **`3/3` aprovações**, cobrindo falha em `poemas.json` com reutilização de `CACHE_NAME` (preservando os 18 recursos ativos e caches alheios), atualização válida para `0.4.1-2` e os 3 cenários de `release-integrity.mjs` sem mutação de `sw.js`.

### 2.4 Limitações remanescentes

- Em memória na Fase 1 do `sw.js`, os 18 recursos somam `~1,3 MiB` — valor pequeno para o acervo atual, mas que deverá ser reavaliado caso o catálogo ou os ativos cresçam significativamente (Onda 07 / `B070`).
- Em ambiente local sem internet, `npm run check-release` emite `[AVISO]` e executa apenas a validação interna; para bloqueio estrito offline, informar `--baseline-sw <arquivo>` ou `--baseline-git-ref <sha>`.
- A candidata **`v0.4.1`** ainda **não** foi publicada nem validada em dispositivo Android físico.
