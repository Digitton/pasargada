# Pasárgada — Ajuste Final no Painel *Grifar versos* (`1D` / candidata `v0.5.1`, cache `0.5.1-2`)

> *Registro histórico da etapa; estado vigente publicado em `D028` (`v0.5.1`, `0.5.1-2`).*

> **Status:** **Ajuste local concluído — aguardando decisão de Luis** (sem merge em `main`, sem `git push`, sem PR, sem publicação e sem início da Onda 02).
> **Decisão `D027`:** mantida **em avaliação por Luis**.
> **Branch:** `onda-01d/acessibilidade-contraste`
> **HEAD inicial verificado:** `eb81d8741d401229c9bbb64d9dbc76d261117f99` (`eb81d87`)
> **Base (`main` / `origin/main`):** `6f2c2ab4c66e57a7b5c8050e5d028e132b1dcd03` (`6f2c2ab`)
> **Publicação oficial de referência:** `v0.5.0` (`51f96fb026f8607ff8df5f1aad630bca7c93324b`, workflow [`51970862224`](https://github.com/Digitton/pasargada/actions/runs/51970862224), cache `pasargada-app-0.5.0-1`)
> **Candidata local:** `APP_VERSION = '0.5.1'`, `CACHE_VERSION = '0.5.1-2'` (`pasargada-app-0.5.1-2`), `CATALOG_SCHEMA_VERSION = 2`, `BACKUP_SCHEMA_VERSION = 3`
> **Integridade de `poemas.json`:** `0` bytes de diff contra `main` — CRLF `fdcd284e67c08b130b6ac15e8c522e108e77e38a13a2fb07691b22513f6a166b` / Git LF e `sw.js` `ed5c50db01973c393170cb20e3dc9193c676f4c5f2ba5d37fd74503c62fe7a7b`.

---

## 1. Problema Reproduzido e Causa

Na candidata `eb81d87`, selecionar o verso `211` (índice `210`) de *Epistola a Marilia* (`bocage-epistola-a-marilia`) disparava `targetEl.scrollIntoView(...)` tanto em `openHighlightPanel()` quanto no evento `change` de `els.verseSelect`. Além disso, `syncHighlightPanel()` reconstruía `els.verseSelect.innerHTML` a cada troca e focava o seletor sem `{ preventScroll: true }`. Em `320×640`, até a abertura inicial deslocava `window.scrollY` para `20`, deixando o topo do painel `20px` sob a barra fixa (`210 < 230`).

## 2. Alteração Aplicada (`index.html`, `sw.js`, `tests/`)

- **`index.html`:**
  - Removidas as duas chamadas `targetEl.scrollIntoView(...)` de `openHighlightPanel()` e do listener `change` de `els.verseSelect`.
  - Adicionados helpers `getReaderStickyOffset()`, `focusWithoutScroll(el)` e `ensureHighlightPanelVisible()`.
  - `syncHighlightPanel(opts = {})` só reconstrói `els.verseSelect.innerHTML` quando necessário (`opts.rebuildOptions !== false` ou mudança no número de versos), preservando a posição do painel e o foco no `<select>` durante a escolha, sem gravar dados prematuros.
  - Em `openHighlightPanel()`, `ensureHighlightPanelVisible()` reposiciona o painel apenas se ele estiver fora da viewport ou encoberto pelas barras fixas, sem rolagens concorrentes com o verso.
  - Adicionado `scroll-margin-top: 170px` em `.highlight-panel` (`240px` em `@media (max-width: 880px)`).
- **`sw.js`:** `CACHE_VERSION` incrementada de `'0.5.1-1'` para `'0.5.1-2'` (mantendo `APP_VERSION = '0.5.1'`), e hashes ressincronizados via `npm run sync-release` (`./` e `./index.html` = `08b8095487619c296f2cc62a91d7c100d10ec4d7809e53acfe3cb1a78811289d`; `./poemas.json` = `ed5c50db...`).
- **`tests/`:**
  - `tests/server/serve.mjs`: `sw-bump` generalizado para incrementar qualquer revisão `-N` para `-(N+1)`.
  - Constantes de cache atualizadas para `0.5.1-2` / `0.5.1-3` em `06`, `07`, `20`, `21`, `23`, `25` e `26` (incluindo o regex em `23-protecao-atualizacao-release.spec.js:181`).
  - `tests/e2e/07-acessibilidade.spec.js`: adicionados 2 testes `@aceite-P08` de regressão (`360×800`, `320×640` com `hasTouch: true` + `page.touchscreen.tap`, e `1280×800` com `Tab` + `Space`/`Enter`), testando `reducedMotion` `reduce` e `no-preference`, `elementFromPoint`, reabertura com verso 211 selecionado (`REOPEN-v211`), abertura do meio da obra (`MID-OPEN` a partir de `scrollY = 3000`) e poema curto.

## 3. Posições Medidas no Chromium Atual (Antes em `eb81d87` → Depois)

> Medições em pixels CSS após estabilização real de `window.scrollY` (12 frames estáveis; `+400ms` sem movimento reduzido), antes de confirmar o grifo.

| Viewport | `reducedMotion` | Estado | `scrollY` antes → depois | `stickyBottom` | `panelTop` antes → depois | `btnTop` antes → depois | `elementFromPoint` (depois) |
|---|---|---|---:|---:|---:|---:|---|
| `360 × 800` | `reduce` | `AFTER-v211` | `9396 → 0` | `190` | `-9206 → 190` | `-9142 → 254` | `btn-toggle-verse-highlight` ✅ |
| `360 × 800` | `no-preference` | `AFTER-v211` | `9396 → 0` | `190` | `-9206 → 190` | `-9142 → 254` | `btn-toggle-verse-highlight` ✅ |
| `360 × 800` | ambos | `REOPEN-v211` / `MID-OPEN` | `0` | `190` | `190` | `254` (`btnBottom=288`) | `btn-toggle-verse-highlight` ✅ |
| `320 × 640` | `reduce` | `BEFORE` | `20 → 0` | `230` | `210 → 230` | `274 → 294` | `btn-toggle-verse-highlight` ✅ |
| `320 × 640` | `reduce` | `AFTER-v211` | `13051 → 0` | `230` | `-12821 → 230` | `-12757 → 294` | `btn-toggle-verse-highlight` ✅ |
| `320 × 640` | `no-preference` | `AFTER-v211` | `13051 → 0` | `230` | `-12821 → 230` | `-12757 → 294` | `btn-toggle-verse-highlight` ✅ |
| `320 × 640` | ambos | `REOPEN-v211` / `MID-OPEN` | `0` | `230` | `230` | `294` (`btnBottom=328`) | `btn-toggle-verse-highlight` ✅ |
| `1280 × 800` | `reduce` | `AFTER-v211` | `8014 → 0` | `158` | `-7856 → 158` | `-7840 → 174` | `btn-toggle-verse-highlight` ✅ |
| `1280 × 800` | `no-preference` | `AFTER-v211` | `8014 → 0` | `158` | `-7856 → 158` | `-7840 → 174` | `btn-toggle-verse-highlight` ✅ |
| `1280 × 800` | ambos | `REOPEN-v211` | `0` | `158` | `158` | `174` (`btnBottom=208`) | `btn-toggle-verse-highlight` ✅ |
| `1280 × 800` | ambos | `MID-OPEN` | `0 → 3` | `155` | `155` | `171` (`btnBottom=205`) | `btn-toggle-verse-highlight` ✅ |

- Em todos os cenários pós-correção: `#verse-select` manteve o foco (`activeId === 'verse-select'`), a prévia integral (`Verso 211:`) e os botões permaneceram integralmente dentro da viewport e abaixo de `stickyBottom`.
- **Capturas antes da confirmação (inspecionadas visualmente):**
  - `docs/campanhas/ONDA-01D/evidencias/painel-grifos-v211-antes-confirmar-360x800.png`
  - `docs/campanhas/ONDA-01D/evidencias/painel-grifos-v211-antes-confirmar-1280x800.png`

## 4. Verificações Executadas

| Verificação | Resultado |
|---|---|
| `npm run sync-release` | `18` entradas sincronizadas (`./`/`./index.html` = `08b80954...`; `./poemas.json` = `ed5c50db...`) |
| `npm run audit` | Aprovado (`exit 0`; `330` obras, `18` autores, `3` multi-edição, `contrastFailures: 0`) |
| `release-integrity.mjs --baseline-sw https://digitton.github.io/pasargada/sw.js --require-published-baseline` | Aprovado (`0.5.0-1 -> 0.5.1-2`, `2` alterações em `CORE_ASSETS`, `18` SHA-256, `3` OFL, `21` na allowlist) |
| Empacotamento seletivo (`--stage`) | `22` arquivos (`21` + `.nojekyll`), `0` proibidos |
| `07-acessibilidade.spec.js` | `10/10` aprovados (`25.4s`, ensaios de `320px`/`360px` por toque simulado no Playwright e `1280px` por teclado; Android físico pendente) |
| Suíte Playwright completa (Rodada 1 — pós-ajuste final) | **`96/96` aprovados (`2.3m`)** — `0` falhas, `0` pulados |
| Suíte Playwright completa (Rodada 2 consecutiva) | **`96/96` aprovados (`2.1m`)** — `0` falhas, `0` pulados |

## 5. Validações Físicas Ainda Pendentes

Todos os resultados acima são **automatizados**. Continuam pendentes as verificações físicas com **Android + TalkBack** e **desktop + NVDA** (leitura contínua, verso 211 de *Epistola a Marilia*, toque real no painel **Grifar versos**, glossário em *À morte de Leandro e Hero*, fechamento da lista nativa `<select>` com `Escape` e contraste percebido nos três temas). O aceite físico em Android registrado em `D024` cobriu exclusivamente a responsividade da tela inicial/catálogo da `v0.4.1`.
