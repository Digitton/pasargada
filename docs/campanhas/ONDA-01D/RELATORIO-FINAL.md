# Pasárgada — Relatório Final da Subcampanha `1D` (`B016` — `P08` e `N13`)

> **Status:** **Publicado oficialmente na `v0.5.1`** (`d9ed3db`, workflow [`52592707302`](https://github.com/Digitton/pasargada/actions/runs/52592707302), `D027`/`D028`) — validações físicas em Android/TalkBack e desktop/NVDA permanecem pendentes.
> **Branch integrada:** `onda-01d/acessibilidade-contraste` → `main` (`--no-ff`)
> **Base documental anterior:** `6f2c2ab4c66e57a7b5c8050e5d028e132b1dcd03` (`6f2c2ab`; produção anterior: `v0.5.0`, `51f96fb026f8607ff8df5f1aad630bca7c93324b`, workflow [`51970862224`](https://github.com/Digitton/pasargada/actions/runs/51970862224), cache `pasargada-app-0.5.0-1`)
> **SHAs separados da `v0.5.1`:** implementação final `120c1cbe1622a5eb4ba10c90906aaa0643caf058` (`120c1cb`) · consolidação pré-integração `7ee67e551080048813a308a8cdc85c328712e024` (`7ee67e5`) · merge de publicação `d9ed3db25f7fbc30d189cfbe4f1536028cfe8a51` (`d9ed3db`)
> **Versão publicada:** `APP_VERSION = '0.5.1'`, `CACHE_VERSION = '0.5.1-2'` (`pasargada-app-0.5.1-2`), mantendo `CATALOG_SCHEMA_VERSION = 2` e `BACKUP_SCHEMA_VERSION = 3` *(ver [AJUSTE-PAINEL-GRIFOS.md](AJUSTE-PAINEL-GRIFOS.md))*
> **Integridade do catálogo (`poemas.json`):** `git diff main -- poemas.json` vazio (`0` bytes); SHA-256 `fdcd284e67c08b130b6ac15e8c522e108e77e38a13a2fb07691b22513f6a166b` (checkout Windows `CRLF`) / `ed5c50db01973c393170cb20e3dc9193c676f4c5f2ba5d37fd74503c62fe7a7b` (blob Git `LF` e `sw.js`) — `330` obras, `18` autores, `3` obras com múltiplas edições

---

## 1. Resumo Executivo

A Subcampanha `1D` (`B016`) corrigiu localmente os achados **`P08`** (acessibilidade crítica por teclado, foco, leitores de tela, diálogos e movimento reduzido) e **`N13`** (contraste WCAG AA nos três temas e cinco fundos), preservando integralmente o catálogo oficial, o esquema de backup `v3`, a estratégia offline atômica e a estética do leitor.

As correções propostas na revisão do plano ([PLANO-1D.md](PLANO-1D.md)) foram incorporadas integralmente, evitando o antipadrão de controles interativos aninhados e mantendo constante a quantidade de paradas de `Tab` mesmo em poemas longos como *Epistola a Marilia* (`bocage-epistola-a-marilia`, 211 linhas não vazias).

---

## 2. Alterações Implementadas

### 2.1 Achado `P08` — Leitura contínua, painel **Grifar versos**, teclado e foco (`index.html`)

- **Versos neutros e copiáveis:** `.verse-line` permanece `<span>` (sem botões aninhados nem dezenas/centenas de paradas de `Tab`). O clique/toque no verso continua alternando o grifo, exceto quando há seleção de texto ativa (`window.getSelection()`) ou interação em termo do glossário.
- **Painel compacto sob demanda — *Grifar versos*:**
  - Acionador `#btn-highlight-tool` (`aria-expanded`, `aria-controls="verse-highlight-panel"`) na barra do leitor.
  - Painel `#verse-highlight-panel` com `<select id="verse-select">` nativo, prévia integral `#verse-highlight-preview` (com quebra segura em `320px`/`360px`), botão `#btn-toggle-verse-highlight` (`aria-pressed` dinâmico e nome acessível estável) e botão `#btn-close-highlight-panel`.
  - Trocar a opção apenas evidencia o verso no poema (`.verse-preview-active`) e atualiza `aria-pressed`; o grifo só é alternado ao acionar explicitamente o botão (reutilizando `toggleVerseHighlight(idx)` com escrita em duas fases e rollback).
  - Em *Epistola a Marilia* (211 versos, `0` termos do glossário), o corpo do poema mantém `0` paradas de `Tab`. Quando o glossário está ligado em obras com termos reconhecidos, cada ocorrência adiciona uma parada em `.poem-body` (ex.: `2` em *Canção do Exílio*; `7` em *À morte de Leandro e Hero*, `15` focáveis em `#poem-sheet` vs `8` com glossário desligado). O link `#link-jump-notes` precede `.poem-body` e permite saltar diretamente às notas.
- **Glossário acessível:** `<button type="button" class="gloss-word">` embutido apenas quando `state.glossaryOn === true` (reset CSS tipográfico preservando o sublinhado pontilhado). Cada ocorrência recebe `data-gloss-uid` para devolver o foco exatamente à palavra acionada ao fechar `#gloss-popover` (`role="region"` não modal).
- **Salto direto e *skip links*:** `#skip-to-list`, `#skip-to-reader` e `#link-jump-notes` (`href="#notes-section"`), além de anúncio discreto via `#sr-live-region`.
- **Abas e subabas (`tablist`):** `.nav-tabs` e `.saved-subtabs` com *roving tabindex*, `ArrowLeft`/`ArrowRight`, `Home`/`End`, `aria-selected`, `aria-controls` e `aria-labelledby`.
- **Modais e pilha de `Escape`:** `#data-modal` e `#share-modal` com foco inicial interno, *focus trap* dinâmico, `inert` + `aria-hidden="true"` exclusivamente nos irmãos diretos de `<body>` (sem ocultar ancestral do modal), pilha ordenada de `Escape` (glossário → modal de dados → modal de compartilhar → painel de grifos → Modo Livro, respeitando `e.isComposing` e `e.defaultPrevented`) e recuperação de foco com fallback quando o acionador é recriado ou removido (ex.: `#btn-open-note-conflict` → `#poem-note-textarea`).
- **Mobile, recuperação de foco e movimento reduzido:** ao abrir poema em viewport móvel o foco vai para `#poem-heading`; ao voltar (`#btn-mobile-back`), retorna ao item de origem. Re-renderizações preservam/recuperam foco lógico (`captureListFocusDescriptor`/`restoreListFocusDescriptor`). `prefers-reduced-motion` é respeitado em CSS e em `safeScrollToTop()`. Entradas ocultas de arquivo receberam `tabindex="-1" aria-hidden="true"`.
- **Atributos de estado e rótulos:** `aria-label` em botões só de ícone e `aria-pressed` nos botões de tema, glossário, trilhas e opções de cartão.

### 2.2 Achado `N13` — Contraste WCAG AA (`>= 4.5:1` sem arredondamento) nos 3 temas × 5 fundos

| Tema | Token | `v0.5.0` | `v0.5.1` | `--bg-page` | `--bg-surface` | `--bg-elevated` | `--bg-hover` | `--bg-active` |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| `sepia` | `--text-primary` | `#2C241B` | `#2C241B` | `13.548` | `12.413` | `14.149` | `11.235` | `10.442` |
| `sepia` | `--text-secondary` | `#685948` | `#574A3B` | `5.989 → 7.611` | `5.487 → 6.974` | `6.254 → 7.949` | `4.966 → 6.312` | `4.616 → 5.866` |
| `sepia` | `--text-muted` | `#8C7B67` | `#685948` | `3.622 → 5.989` | `3.319 → 5.487` | `3.783 → 6.254` | `3.004 → 4.966` | `2.792 → 4.616` |
| `sepia` | `--accent` | `#8B3A2B` | `#8B3A2B` | `6.805` | `6.235` | `7.107` | `5.643` | `5.245` |
| `claro` | `--text-primary` | `#1F1D1A` | `#1F1D1A` | `15.970` | `14.896` | `16.814` | `13.607` | `12.655` |
| `claro` | `--text-secondary` | `#5C574F` | `#524D45` | `6.805 → 7.958` | `6.347 → 7.423` | `7.164 → 8.379` | `5.798 → 6.781` | `5.392 → 6.306` |
| `claro` | `--text-muted` | `#827C72` | `#686259` | `3.930 → 5.732` | `3.666 → 5.346` | `4.138 → 6.035` | `3.349 → 4.884` | `3.114 → 4.542` |
| `claro` | `--accent` | `#7A2E22` | `#7A2E22` | `8.899` | `8.300` | `9.369` | `7.582` | `7.051` |
| `escuro` | `--text-primary` | `#EAE2D0` | `#EAE2D0` | `14.125` | `13.009` | `11.946` | `10.864` | `9.639` |
| `escuro` | `--text-secondary` | `#ADA392` | `#BEB4A3` | `7.311 → 8.886` | `6.733 → 8.184` | `6.184 → 7.515` | `5.623 → 6.835` | `4.989 → 6.064` |
| `escuro` | `--text-muted` | `#7F7668` | `#A59B8B` | `4.070 → 6.644` | `3.749 → 6.119` | `3.443 → 5.619` | `3.131 → 5.110` | `2.778 → 4.534` |
| `escuro` | `--accent` | `#D69B66` | `#D69B66` | `7.579` | `6.980` | `6.410` | `5.829` | `5.172` |

- **Fundos reais auditados:**
  - `sepia`: `#F6F1E5`, `#EFE7D6`, `#FAF6EC`, `#E7DCC6`, `#E2D4BA`.
  - `claro`: `#FAF9F6`, `#F3F1EC`, `#FFFFFF`, `#EAE7DF`, `#E4DFD4`.
  - `escuro`: `#171513`, `#201D1A`, `#282420`, `#302B26`, `#3A332C`.
- `:focus-visible` revisado conforme [W3C WCAG 2.2 SC 1.4.11 (`>= 3:1`)](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html): a revisão complementar ([REVISAO-1D.md](REVISAO-1D.md)) identificou e corrigiu falhas reais em `.trail-chip.active` (`1.795–1.991:1 → 12.413–14.896:1`) e `.update-btn` (`1.000:1 → 13.548–15.970:1`). Entre todos os controles medidos nos 3 temas pós-correção, o menor contraste observado foi `6.235:1` (`.potd-card` no tema sépia), sem cortes em desktop nem em `360px`.
- `tests/audit/catalog-audit.mjs` passou a exigir `rawRatio >= 4.5` (sem arredondamento) em toda a matriz `3 × 5`, encerrando com código `1` em qualquer regressão de contraste.

### 2.3 Versionamento, Service Worker e Testes

- `sw.js`: atualizado para `APP_VERSION = '0.5.1'`, `CACHE_VERSION = '0.5.1-2'` (revisado de `0.5.1-1` após o ajuste do painel **Grifar versos**) e `CORE_ASSET_HASHES` recalculados via `npm run sync-release` (`18` entradas).
- `README.md`: atualizado para identificar a candidata local `0.5.1` (`pasargada-app-0.5.1-2`), mantendo `0.5.0` como última versão publicada antes do deploy.
- `tests/server/serve.mjs`: adicionadas variantes `v050-index` e `v050-sw` (a partir de `51f96fb`) para testar a transição local `v0.5.0 → v0.5.1`, e generalizado `sw-bump` para incrementar qualquer revisão `-N` para `-(N+1)`.
- `tests/e2e/07-acessibilidade.spec.js`: convertido integralmente de `@achado-P08` para **`10` testes** `@aceite-P08` / `@aceite-N13` / `@aceite-P06` (evolução histórica: `6` na implementação inicial → `8` na revisão complementar → `10` após o ajuste do painel **Grifar versos**).
- `tests/e2e/02-catalogo.spec.js:77`: seletor ajustado para `a[href]:not([href^="#"])` no teste `@achado-P09`, pois `#link-jump-notes` é um link âncora interno (`#notes-section`) dentro de `#poem-sheet`.
- `tests/e2e/22-mobile-catalogo-responsividade.spec.js`: adicionado `test.beforeEach` com `resetServer(request)` para evitar contaminação de estado offline entre specs.
- Specs `06`, `11`, `19`, `20`, `21`, `23`, `25` e `26`: constantes esperadas atualizadas para `0.5.1` / `0.5.1-2` / `0.5.1-3` (histórico anterior: `0.5.1-1` / `0.5.1-2`).

---

## 3. Verificações Automatizadas Executadas

| Verificação | Resultado | Observações |
|---|---|---|
| `npm run audit` | **Aprovado (`exit 0`)** | `builtinPoems: 0`, `catalogPoems: 330`, `catalogAuthors: 18`, `missingFromCatalog: 0`, `unexpectedInCatalog: 0`, `dupCatalogIds: 0`, `multiEditionWorks: 3`, `camoesBothPresent: true`, `bioInconsistencies: 0`, `missingRequiredFields: 0`, `contrastFailures: 0` |
| `node audit/release-integrity.mjs --baseline-sw https://digitton.github.io/pasargada/sw.js --require-published-baseline` | **Aprovado (`exit 0`)** | `v0.5.1` (`0.5.0-1 -> 0.5.1-2`), `2` alterações em `CORE_ASSETS`, `18` hashes SHA-256 válidos, `3` licenças OFL, `21` arquivos na allowlist |
| Empacotamento seletivo (`--stage`) | **Aprovado** | `22` arquivos (`21` da allowlist + `.nojekyll`), sem `tests/` nem `docs/` |
| Integridade de `poemas.json` | **Aprovado** | `git diff main -- poemas.json` vazio (`0` bytes); SHA-256 `fdcd284e67c08b130b6ac15e8c522e108e77e38a13a2fb07691b22513f6a166b` (CRLF) / `ed5c50db01973c393170cb20e3dc9193c676f4c5f2ba5d37fd74503c62fe7a7b` (Git LF e `sw.js`) |
| `axe-core` antes (`tests/output/axe-baseline-050.json`) | Baseline registrada | `3` temas: `1` regra violada (`color-contrast`, `serious`), `17` ocorrências por tema + `1` inconclusivo |
| `axe-core` depois (`tests/output/axe-1d-3-temas.json`) | **Aprovado (`15/15` varreduras)** | `3` temas × `5` estados (`catalogo-e-leitor-glossario`, `painel-grifar-versos`, `salvos`, `modal-dados`, `modal-compartilhar`): **`0` violações de `color-contrast`, `0` de `nested-interactive` e `0` outras violações** |
| `07-acessibilidade.spec.js` | **10/10 aprovados** *(histórico: `6/6` → `8/8` → `10/10`)* | Percurso teclado, *Epistola a Marilia* (211 linhas), *Canção do Exílio*, *À morte de Leandro e Hero* (7 ocorrências + `Escape` em camadas), contraste real `:focus-visible`, `axe-core` 3×5, transição `v0.5.0 → v0.5.1` offline, painel **Grifar versos** no verso 211 (**toque simulado no Playwright** `hasTouch: true` + `touchscreen.tap` em `320px`/`360px` e **teclado** `Tab`+`Space`/`Enter` em `1280px`) |
| `22-mobile-catalogo-responsividade.spec.js` | **10/10 aprovados** | 9 viewports (`320px` a `1280px`) + fluxos móveis a `360px` |
| Suíte Playwright (pré-revisão, histórico preservado) | **92/92 aprovados (`2.0m` × 2)** | `0` falhas, `0` pulados antes das correções de foco |
| Suíte Playwright (revisão complementar, histórico preservado) | **94/94 aprovados (`2.3m` × 2)** | `0` falhas, `0` pulados antes do ajuste do painel *Grifar versos* |
| Suíte Playwright final (`0.5.1-2`, [AJUSTE-PAINEL-GRIFOS.md](AJUSTE-PAINEL-GRIFOS.md)) | **96/96 aprovados (`2.3m` + `2.1m`)** | `0` falhas, `0` pulados (ensaios de `320px`/`360px` por toque simulado no Playwright e `1280px` por teclado; Android físico segue pendente) |
| `git diff --check` | **Aprovado** | Sem erros de espaço em branco ou marcadores de conflito |

### 3.1 Esclarecimento corrigido dos itens `incomplete` do `axe-core`
Nenhuma violação foi detectada nas 15 varreduras. A revisão detalhada (`tests/output/axe-1d-revisao-detalhado.json`, [REVISAO-1D.md](REVISAO-1D.md)) reconciliou exatamente os **`982` nós distintos** (`5.895` ocorrências somadas nas 15 varreduras, todos os `982` repetidos entre estados/temas):
- `catalogo-e-leitor-glossario` e `painel-grifar-versos` (cada tema): `potd-card (bgGradient)`: **`4` nós** (pior contraste efetivo `>= 5.619:1` nos 101 pontos lineares); `poem-item (elmPartiallyObscured)`: **`977` nós** em itens fora/na borda inferior da dobra rolável de `#list-container` (`1280×720`); `ornament-divider (nonBmp)`: **`1` nó** (`❦`, `aria-hidden="true"`).
- `salvos` (cada tema): `ornament-divider (nonBmp)`: **`1` nó** (`aria-hidden="true"`).
- `modal-dados` e `modal-compartilhar`: **`0` itens `incomplete`**.

---

## 4. Evidências Visuais (Antes e Depois)

Arquivos versionados em `docs/campanhas/ONDA-01D/evidencias/`:
- `antes-desktop-catalogo.png` / `depois-desktop-catalogo.png`
- `antes-desktop-leitor.png` / `depois-desktop-leitor.png`
- `depois-desktop-painel-grifos.png`
- `antes-mobile-catalogo-360.png` / `depois-mobile-catalogo-360.png`
- `antes-mobile-leitor-360.png` / `depois-mobile-leitor-360.png`
- `depois-mobile-painel-grifos-360.png`
- Capturas de foco pós-correção ([REVISAO-1D.md](REVISAO-1D.md)): `foco-trail-active-sepia.png`, `foco-trail-active-claro.png`, `foco-trail-active-escuro.png`, `foco-update-btn-sepia.png`, `foco-update-btn-claro.png`, `foco-update-btn-escuro.png`, `foco-mobile-360-trail-active.png`
- Capturas do painel **Grifar versos** no verso 211 antes da confirmação ([AJUSTE-PAINEL-GRIFOS.md](AJUSTE-PAINEL-GRIFOS.md)): `painel-grifos-v211-antes-confirmar-360x800.png`, `painel-grifos-v211-antes-confirmar-1280x800.png`

---

## 5. Validação Automatizada vs. Validação Manual Pendente

> [!IMPORTANT]
> Todos os resultados desta entrega são **automatizados** (Chromium headless/Playwright, `axe-core` e auditoria estática). O aceite em Android físico registrado em `D024` cobriu exclusivamente a **responsividade da tela inicial/catálogo da `v0.4.1`** — **não** cobre a `v0.5.0` nem esta candidata `v0.5.1`.

### Roteiro curto de validação manual pendente (pós-publicação da `v0.5.1` — ver [PUBLICACAO-E-OPERACAO.md](../../PUBLICACAO-E-OPERACAO.md) §7)

**Desktop + NVDA (ou leitor equivalente) e Android físico + TalkBack:**
1. **Leitura contínua:** abrir um poema curto e *Epistola a Marilia* (211 versos); conferir que o leitor percorre os versos continuamente sem anunciar um botão em cada linha e sem perder estrofes/pontuação.
2. **Grifar verso 211:** abrir **Grifar versos**, selecionar o verso 211, confirmar prévia integral sem corte horizontal em `360px`, acionar **Grifar verso**, recarregar e conferir persistência em **Salvos → Grifos**; depois desfazer pelo mesmo painel.
3. **Glossário:** com glossário ligado, acionar uma palavra sublinhada (`cismar` em *Canção do Exílio*), conferir anúncio e leitura do `#gloss-popover`, fechar e verificar retorno do foco à mesma ocorrência; repetir com glossário desligado (texto simples).
4. **Abas e salto às notas:** navegar entre `Poemas`, `Autores` e `Salvos` (e subabas) com setas/`Home`/`End` ou gestos de leitor de tela; no leitor, usar **Ir para anotações** e editar/salvar uma nota com teclado virtual/IME.
5. **Diálogos, `<select>` nativo e contraste:** abrir e fechar os modais **Dados e Backup** e **Compartilhar cartão**, verificando retenção de foco dentro do diálogo, bloqueio do fundo e retorno do foco ao fechar. No painel **Grifar versos**, abrir a lista suspensa nativa do `<select>` e pressionar `Escape` para confirmar que apenas a lista fecha sem encerrar o painel prematuramente (limitação de automação no Chromium headless). Conferir legibilidade dos três temas (`Sépia`, `Claro`, `Escuro`) sob luz ambiente real.

---

## 6. Limitações Remanescentes e Próximos Passos

- A validação real em dispositivos físicos (Android + TalkBack e desktop + NVDA) ainda não foi executada.
- Os itens `incomplete` do `axe-core` sobre o gradiente de `.potd-*` e `.ornament-divider` foram mantidos sem alterar o visual do cartão editorial (escopo reservado à Onda 04 se desejado).
- As demais frentes (`B020–B075`, incluindo `B047` seletor de edições, `B063` comparação e `B022` validador estrutural completo) permanecem fora do escopo desta subcampanha.
- Decisão `D027` **aprovada por Luis em 2026-12-29** e publicação oficial da `v0.5.1` registrada em `D028` ([DECISOES.md](../../DECISOES.md)) em `https://digitton.github.io/pasargada/` (merge `d9ed3db`, workflow [`52592707302`](https://github.com/Digitton/pasargada/actions/runs/52592707302)). Onda 01 encerrada para auditoria; Onda 02 não iniciada.
