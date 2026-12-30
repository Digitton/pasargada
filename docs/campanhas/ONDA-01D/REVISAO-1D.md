# Pasárgada — Revisão Local Complementar da Candidata `v0.5.1` (`1D` / `B016` — `P08` e `N13`)

> *Registro histórico da etapa; estado vigente publicado em `D028` (`v0.5.1`, `0.5.1-2`).*

> **Status:** **Revisão complementar concluída localmente — aguardando avaliação e autorização de Luis** (sem merge em `main`, sem `git push`, sem PR, sem publicação e sem início da Onda 02).
> **Decisão `D027`:** mantida como **em revisão / pendente de avaliação de Luis**.

---

## 1. Identificação da Candidata e Hashes

- **Branch:** `onda-01d/acessibilidade-contraste`
- **Base documental (`main` / `origin/main`):** `6f2c2ab4c66e57a7b5c8050e5d028e132b1dcd03` (`6f2c2ab`)
- **Publicação de referência (`origin/main`):** `v0.5.0` — merge `51f96fb026f8607ff8df5f1aad630bca7c93324b`, workflow [`51970862224`](https://github.com/Digitton/pasargada/actions/runs/51970862224), cache `pasargada-app-0.5.0-1`
- **Commits preservados da 1D:**
  - `075a410` — `feat(1d): implementar acessibilidade P08, contraste N13 e candidata local v0.5.1`
  - `0830107` — `docs(1d): atualizar plano, registrar D027 e entregar relatorio final e evidencias da 1D`
  - *(Mais o commit desta revisão local registrado em `git log --oneline main..HEAD`.)*
- **Versões vigentes na candidata local:** `APP_VERSION = '0.5.1'`, `CACHE_VERSION = '0.5.1-1'` (`pasargada-app-0.5.1-1`), `CATALOG_SCHEMA_VERSION = 2`, `BACKUP_SCHEMA_VERSION = 3`.

### 1.1 Hashes SHA-256 dos arquivos efetivamente testados (CRLF vs. LF)

| Arquivo | SHA-256 Checkout Windows (CRLF) | SHA-256 Normalizado (Git LF / `sw.js`) |
|---|---|---|
| `poemas.json` (`0` bytes de diff contra `main`) | `fdcd284e67c08b130b6ac15e8c522e108e77e38a13a2fb07691b22513f6a166b` | `ed5c50db01973c393170cb20e3dc9193c676f4c5f2ba5d37fd74503c62fe7a7b` |
| `index.html` | `eca8e8b94caabf7a77423488e3366883292431c03a1da2544d8e2c9d48b428a1` | `75b43cb40d760ec738bef7b00940c530bd0468f7d98aab1489af11022f9dc437` |
| `sw.js` | `21da8a42783bd4329787f7a0f2331309009e817845eba31654aa9ba8ceb429d7` | `515f9cc3fc48100ab587ea873a39d9c82d69889b988ddbf84884c3bab6a1733c` |
| `tests/e2e/07-acessibilidade.spec.js` | `cc4b36017a8f33c93c4ee0b147d2a81ab3a02f48719322da6112684d365e6258` | `55777e830b628ba9a2f2c30414cc6ae71c34913f3952900086a44d3c310f4fd2` |
| `tests/e2e/02-catalogo.spec.js` | `36f326f57d306d1463bd5d851ad66b7cf2cab1a77f1e352b37badbfe9c1c79bc` | `9248e8919e748f2bc8dc6954ccef96e563fc72a6beeced0d35a5f72d4e8460b4` |
| `tests/audit/catalog-audit.mjs` | `66a176279697c4aab9d1caf01316af7ebc7b17702c2a3c2fc12ab7a5a31dae48` | `d09ab0b5db7fed1f9f1860ddb610fdf2cdf6d9333e20e5f34bb2def08eae4531` |

- `sw.js` (`CORE_ASSET_HASHES['./poemas.json']`) utiliza **`ed5c50db01973c393170cb20e3dc9193c676f4c5f2ba5d37fd74503c62fe7a7b`** (blob Git em LF), coincidindo integralmente com `git cat-file -p HEAD:poemas.json`. O hash `fdcd284e...` decorre exclusivamente da conversão de finais de linha `CRLF` no checkout Windows.

---

## 2. Tabela Consolidada da Revisão

| Achado | Evidência | Conclusão | Providência |
|---|---|---|---|
| **982 nós `incomplete` atribuídos só a `.potd-*`** | `tests/output/axe-1d-revisao-detalhado.json` (`1280×720`, 15 varreduras) | **Atribuição anterior imprecisa.** Os 982 nós são: `4` em `.potd-card` (`bgGradient`), `977` em `.poem-item` abaixo da dobra de `#list-container` (`elmPartiallyObscured`) e `1` em `.ornament-divider` (`nonBmp`, `aria-hidden="true"`). Sem violações reais (`0`). | Gradiente mantido (pior contraste `>= 5.619:1` nos 101 pontos); `.ornament-divider` confirmado decorativo; [PLANO-1D.md](PLANO-1D.md) e [RELATORIO-FINAL.md](RELATORIO-FINAL.md) corrigidos. |
| **Foco em `.trail-chip.active:focus-visible`** | Medição antes da correção em Chromium: `outline-offset: -2px` + `--text-primary` sobre `--accent` → **`1.991:1`** (sepia), **`1.795:1`** (claro), **`1.864:1`** (escuro); `.trail-chip` tinha `transition: all 0.15s ease`. | **Defeito real comprovado** (< `3:1`, WCAG 2.2 SC 1.4.11). | Corrigido para `outline: 2.5px solid var(--text-primary); outline-offset: 2px;` + `scroll-margin-inline: 14px` + transições explícitas. Medição pós-correção: **`12.413:1`** (sepia), **`14.896:1`** (claro), **`13.009:1`** (escuro), `clips: 0` em desktop e `360px`. |
| **Foco em `.update-btn:focus-visible`** | Medição antes da correção: `outline-color: var(--text-primary); outline-offset: 2px` contra `#update-banner` (`var(--text-primary)`) → **`1.000:1`** nos 3 temas (invisível). | **Defeito real comprovado** (< `3:1`, WCAG 2.2 SC 1.4.11). | Corrigido para `outline: 2.5px solid var(--bg-page); outline-offset: 2px;`. Medição pós-correção: **`13.548:1`** (sepia), **`15.970:1`** (claro), **`14.125:1`** (escuro), `clips: 0`. |
| **Alegação geral de foco `>= 5.17:1`** | Matriz real por controle (seção 4) | **Alegação imprecisa antes da correção.** Falhava em `.trail-chip.active` e `.update-btn`. Após a correção, o menor valor medido entre os 24 pares testados é **`6.235:1`** (`.potd-card` no tema sépia). | Alegação reescrita em [PLANO-1D.md](PLANO-1D.md) e [RELATORIO-FINAL.md](RELATORIO-FINAL.md) com referência ao W3C WCAG 2.2 SC 1.4.11 (`>= 3:1`). |
| **Glossário e tabulação em obra real** | *Epistola a Marilia* (`0` termos), *Canção do Exílio* (`2` ocorrências de `cismar`), *À morte de Leandro e Hero* (`7` ocorrências, `pélago` 2×) | **Comportamento correto, redação anterior imprecisa.** O painel evita uma parada *por verso*; com glossário ativo, cada ocorrência reconhecida adiciona uma parada em `.poem-body` (`15` focáveis vs `8` com glossário desligado em *Leandro e Hero*). `#link-jump-notes` precede `.poem-body` e salta direto às notas. | Novo teste `@aceite-P08` em [07-acessibilidade.spec.js](../../../tests/e2e/07-acessibilidade.spec.js) validando *Leandro e Hero*, 2ª ocorrência de `pélago` e `Escape` em camadas coexistentes. Redação ajustada. |
| **`.skip-link:focus-visible` halo de contraste** | Medição após `2 rAF` + `40ms`: `13.548:1` (sepia), `15.970:1` (claro), `14.125:1` (escuro), `clips: 0`. | **Conforme.** Adicionado halo `box-shadow: 0 0 0 2px var(--bg-elevated), var(--shadow)` apenas em `.skip-link:focus, .skip-link:focus-visible`. | Mantido e coberto no novo teste `@aceite-N13`. |
| **SHA-256 de `poemas.json` CRLF vs LF** | Checkout Windows (`fdcd284e...`) vs Git blob LF / `sw.js` (`ed5c50db...`) | **Integridade preservada (`0` bytes de diff contra `main`).** Diferença puramente de quebra de linha no working tree Windows. | Ambos os hashes explicitamente documentados neste arquivo, no relatório e no manifesto do ZIP. |
| **Validação de `<select>` nativo com `Escape`** | Limitação de automação em Chromium headless | **Indeterminado na automação.** O popup nativo do SO não é inspecionável fielmente pelo Playwright. | Mantido explicitamente no roteiro manual (Android/TalkBack e desktop/NVDA). |

---

## 3. Reconciliação Exata dos 982 Resultados Inconclusivos do `axe-core`

Dados completos em `tests/output/axe-1d-revisao-detalhado.json` (`viewport: 1280×720`, `reducedMotion: 'reduce'`).

### 3.1 Contagem por tema e estado (15 varreduras)

| Tema | Estado | Regras violadas | Regra `incomplete` | Total de nós | Alvos distintos na varredura | Decomposição por componente / `messageKey` |
|---|---|---:|---|---:|---:|---|
| `sepia`, `claro`, `escuro` (cada) | `catalogo-e-leitor-glossario` | `0` | `color-contrast` | `982` | `982` | `potd-card (bgGradient)`: `4` · `poem-item (elmPartiallyObscured)`: `977` · `ornament-divider (nonBmp)`: `1` |
| `sepia`, `claro`, `escuro` (cada) | `painel-grifar-versos` | `0` | `color-contrast` | `982` | `982` | `potd-card (bgGradient)`: `4` · `poem-item (elmPartiallyObscured)`: `977` · `ornament-divider (nonBmp)`: `1` |
| `sepia`, `claro`, `escuro` (cada) | `salvos` | `0` | `color-contrast` | `1` | `1` | `ornament-divider (nonBmp)`: `1` |
| `sepia`, `claro`, `escuro` (cada) | `modal-dados` | `0` | — | `0` | `0` | — |
| `sepia`, `claro`, `escuro` (cada) | `modal-compartilhar` | `0` | — | `0` | `0` | — |

- **Total somado nas 15 varreduras:** `3 × (982 + 982 + 1 + 0 + 0) = 5.895` ocorrências.
- **Alvos distintos somando todas as varreduras:** **`982`**, sendo que **todos os `982`** aparecem repetidos em mais de uma varredura (catálogo aberto em 3 temas × 2 estados + `.ornament-divider` também em `salvos`).

### 3.2 Exemplos de seletores e motivos retornados pelo `axe-core`

- **`potd-card | bgGradient` (`4` nós):** `.potd-kicker`, `.potd-title`, `.potd-excerpt`, `.potd-meta` — `"Element's background color could not be determined due to a background gradient"`.
- **`poem-item | elmPartiallyObscured` (`977` nós em `1280×720`):** `button[data-poem-id="castro-alves-adormecida"] > .poem-item-top > .poem-item-title` (e nós filhos `.poem-item-author`, `.poem-item-sub` dos itens fora/na borda inferior da área rolável de `#list-container`) — `"Element's background color could not be determined because it's partially obscured by another element"`.
  - Não se trata de descendência de `.potd-card`: são itens irmãos de `#list-container` (`overflow-y: auto`) parcialmente ou totalmente recortados pela dobra de rolagem.
  - **Verificação após rolar `#list-container` para `scrollTop = 3000` (tema `sepia`):** `0` violações; `970` nós `incomplete` (`potd-card | bgGradient`: `4`, `sidebar-other | elmPartiallyObscured`: `2` — `.list-meta > span`, `poem-item | elmPartiallyObscured`: `963`, `ornament-divider | nonBmp`: `1`). Ou seja, o total varia conforme o recorte de rolagem — confirmando tratar-se de limitação geométrica de cálculo do `axe-core` sobre elementos fora da viewport rolável, e não de defeito visual.
- **`ornament-divider | nonBmp` (`1` nó):** `.ornament-divider` (`"❦"`, `aria-hidden="true"`, `role: null`) — `"Element content contains only non-text characters"`. Confirmado como **estritamente decorativo e oculto das tecnologias assistivas**.

### 3.3 Pior contraste efetivo das 4 classes de texto em `.potd-card` (101 stops lineares)

O cartão continua usando `linear-gradient(135deg, var(--bg-elevated), var(--bg-page))` sem opacidade reduzida nem sobreposição.

| Tema | Gradiente | `.potd-kicker` (`--accent`) | `.potd-title` (`--text-primary`) | `.potd-excerpt` (`--text-secondary`) | `.potd-meta` (`--text-muted`) |
|---|---|---:|---:|---:|---:|
| `sepia` | `#FAF6EC → #F6F1E5` | `6.805 – 7.107` | `13.548 – 14.149` | `7.611 – 7.949` | `5.989 – 6.254` |
| `claro` | `#FFFFFF → #FAF9F6` | `8.899 – 9.369` | `15.970 – 16.814` | `7.958 – 8.379` | `5.732 – 6.035` |
| `escuro` | `#282420 → #171513` | `6.410 – 7.579` | `11.946 – 14.125` | `7.515 – 8.886` | `5.619 – 6.644` |

- Todos os 12 piores casos excedem com folga `4.5:1` (mínimo absoluto: **`5.619:1`** em `.potd-meta` no tema escuro). **Gradiente mantido.**

### 3.4 O que está verificado, decorativo e indeterminado
- **Verificado:** contraste de `.potd-card` (`>= 5.619:1` nos 3 temas), itens do catálogo em fundo sólido (`>= 4.534:1` nos 5 fundos via `catalog-audit.mjs` + `0` violações no `axe-core`) e `.skip-link`/`.trail-chip.active`/`.update-btn` pós-correção.
- **Decorativo:** `.ornament-divider` (`❦`, `aria-hidden="true"`).
- **Indeterminado na automação:** renderização de subpixel/antialiasing de fontes em dispositivos físicos reais e contraste visual percebido sob diferentes condições de brilho/luz ambiente.

---

## 4. Medição Real do Contorno de Foco (`WCAG 2.2 SC 1.4.11`, `>= 3:1`)

Referência normativa: [W3C — Understanding Non-text Contrast (SC 1.4.11)](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).

### 4.1 Problemas encontrados e corrigidos (antes → depois)

| Controle | Tema | Antes (cor × fundo adjacente, lado) | Razão antes | Depois (cor × fundo adjacente, lado) | Razão depois | Cortes (desktop / `360px`) |
|---|---|---|---:|---|---:|---|
| `.trail-chip.active` | `sepia` | `#2C241B × #8B3A2B` (`-2px`, interno) | `1.991:1` ❌ | `#2C241B × #EFE7D6` (`+2px`, externo) | **`12.413:1`** ✅ | `0 / 0` |
| `.trail-chip.active` | `claro` | `#1F1D1A × #7A2E22` (`-2px`, interno) | `1.795:1` ❌ | `#1F1D1A × #F3F1EC` (`+2px`, externo) | **`14.896:1`** ✅ | `0 / 0` |
| `.trail-chip.active` | `escuro` | `#EAE2D0 × #D69B66` (`-2px`, interno) | `1.864:1` ❌ | `#EAE2D0 × #201D1A` (`+2px`, externo) | **`13.009:1`** ✅ | `0 / 0` |
| `.update-btn` | `sepia` | `#2C241B × #2C241B` (`+2px`, externo) | `1.000:1` ❌ | `#F6F1E5 × #2C241B` (`+2px`, externo) | **`13.548:1`** ✅ | `0 / 0` |
| `.update-btn` | `claro` | `#1F1D1A × #1F1D1A` (`+2px`, externo) | `1.000:1` ❌ | `#FAF9F6 × #1F1D1A` (`+2px`, externo) | **`15.970:1`** ✅ | `0 / 0` |
| `.update-btn` | `escuro` | `#EAE2D0 × #EAE2D0` (`+2px`, externo) | `1.000:1` ❌ | `#171513 × #EAE2D0` (`+2px`, externo) | **`14.125:1`** ✅ | `0 / 0` |

### 4.2 Demais controles medidos (pós-correção, todos `2px solid`, `clips = 0`)

| Controle | Lado (`offset`) | `sepia` | `claro` | `escuro` |
|---|---|---:|---:|---:|
| `#skip-to-list` | externo (`2px`) | `13.548:1` (`#2C241B × #F6F1E5`) | `15.970:1` (`#1F1D1A × #FAF9F6`) | `14.125:1` (`#EAE2D0 × #171513`) |
| `.trail-chip:not(.active)` | interno (`-2px`) | `7.107:1` (`#8B3A2B × #FAF6EC`) | `9.369:1` (`#7A2E22 × #FFFFFF`) | `6.410:1` (`#D69B66 × #282420`) |
| `#tab-poemas` | interno (`-2px`) | `7.107:1` (`#8B3A2B × #FAF6EC`) | `9.369:1` (`#7A2E22 × #FFFFFF`) | `6.410:1` (`#D69B66 × #282420`) |
| `.potd-card` | interno (`-2px`) | `6.235:1` (`#8B3A2B × #EFE7D6`) | `8.300:1` (`#7A2E22 × #F3F1EC`) | `6.980:1` (`#D69B66 × #201D1A`) |
| `.poem-item.active` | interno (`-2px`) | `7.107:1` (`#8B3A2B × #FAF6EC`) | `9.369:1` (`#7A2E22 × #FFFFFF`) | `6.410:1` (`#D69B66 × #282420`) |
| `#btn-highlight-tool` | externo (`2px`) | `6.805:1` (`#8B3A2B × #F6F1E5`) | `8.899:1` (`#7A2E22 × #FAF9F6`) | `7.579:1` (`#D69B66 × #171513`) |

- **Nota de medição sobre `outline-width`:** o CSS declara `2.5px`, e o Chromium arredonda a propriedade computada para `2px` em escala `1x` — o contraste foi validado com a geometria real renderizada.
- **Nota sobre `:hover:focus-visible`:** antes da correção, `.icon-btn.primary-action:hover:focus-visible` já usava `outline-color: var(--text-primary);` com `offset: 2px`; agora foi explicitado com `outline: 2.5px solid var(--text-primary); outline-offset: 2px;`.
- **Capturas visuais em `docs/campanhas/ONDA-01D/evidencias/`:**
  - `foco-trail-active-sepia.png`, `foco-trail-active-claro.png`, `foco-trail-active-escuro.png`
  - `foco-update-btn-sepia.png`, `foco-update-btn-claro.png`, `foco-update-btn-escuro.png`
  - `foco-mobile-360-trail-active.png`

---

## 5. Glossário em Obras Reais e Camadas Coexistentes de `Escape`

| Obra | Linhas não vazias | Ocorrências reconhecidas | Focáveis em `#poem-sheet` (glossário ON) | Focáveis em `#poem-sheet` (glossário OFF) | Observações |
|---|---:|---:|---:|---:|---|
| *Epistola a Marilia* (`bocage-epistola-a-marilia`) | `211` | `0` | `8` (`0` em `.poem-body`) | `8` (`0` em `.poem-body`) | Confirma ausência de parada *por verso*. |
| *Canção do Exílio* (`goncalves-dias-cancao-do-exilio`) | `24` | `2` (`cismar` 2×) | `10` (`2` em `.poem-body`) | `8` (`0` em `.poem-body`) | 2ª ocorrência de `cismar` aberta via `Enter`; `Escape` devolve foco exato (`data-gloss-uid`) sem grifar. |
| *À morte de Leandro e Hero* (`bocage-a-morte-de-leandro-e-hero`) | `202` | `7` (`pélago`, `procela`, `pélago`, `escarcéus`, `ledo`, `almo`, `derradeiro`) | `15` (`7` em `.poem-body`) | `8` (`0` em `.poem-body`) | `#link-jump-notes` precede `.poem-body` e salta direto a `#poem-note-textarea` sem atravessar as 7 palavras. |

- **Camadas coexistentes de `Escape` verificadas em *À morte de Leandro e Hero* (`07-acessibilidade.spec.js`):**
  1. `#verse-highlight-panel` aberto (com grifo aplicado no verso 0) + `#gloss-popover` aberto na 2ª ocorrência de `pélago` → 1º `Escape` fecha apenas `#gloss-popover`, devolve foco à 2ª ocorrência de `pélago`, mantém o painel aberto e o grifo intacto; focar `#verse-select` e pressionar `Escape` fecha o painel e devolve foco a `#btn-highlight-tool`.
  2. Modo Livro (`body.focus-mode`) + `#gloss-popover` aberto → 1º `Escape` fecha apenas o glossário mantendo `focus-mode`; 2º `Escape` sai de `focus-mode` e devolve foco a `#btn-focus-mode`.
- **Limitação registrada para teste manual:** o fechamento da lista suspensa nativa de `<select>` com `Escape` depende do widget do navegador/SO e não pode ser reproduzido fielmente no Chromium headless; permanece no roteiro manual em [RELATORIO-FINAL.md](RELATORIO-FINAL.md).

---

## 6. Verificações Executadas na Candidata Final

| Verificação | Resultado |
|---|---|
| `npm run sync-release` | `18` entradas sincronizadas (`./` e `./index.html` atualizados para `75b43cb4...`; `./poemas.json` mantido em `ed5c50db...`) |
| `npm run audit` | Aprovado (`exit 0`; `330` obras, `18` autores, `3` multi-edição, `contrastFailures: 0`) |
| `release-integrity.mjs --baseline-sw https://digitton.github.io/pasargada/sw.js --require-published-baseline` | Aprovado (`0.5.0-1 -> 0.5.1-1`, `2` alterações em `CORE_ASSETS`, `18` SHA-256, `3` OFL, `21` na allowlist) |
| Empacotamento seletivo (`--stage`) | `22` arquivos (`21` + `.nojekyll`), `0` itens proibidos (`tests/`, `docs/`, `node_modules/`) |
| `poemas.json` (`git diff main -- poemas.json`) | `0` bytes (CRLF `fdcd284e...` / Git LF e `sw.js` `ed5c50db...`) |
| `07-acessibilidade.spec.js` | `8/8` aprovados (inclui *Leandro e Hero* e contraste real de foco) |
| Suíte Playwright anterior (pré-revisão, histórico preservado) | `92/92` aprovados (2 rodadas consecutivas, `2.0m` cada) |
| **Suíte Playwright final — Rodada 1** | **`94/94` aprovados (`2.3m`)** — `0` falhas, `0` pulados |
| **Suíte Playwright final — Rodada 2 consecutiva** | **`94/94` aprovados (`2.3m`)** — `0` falhas, `0` pulados |

### 6.1 Distinção entre validação automatizada e manual pendente
Todos os resultados acima são **automatizados** (Chromium headless/Playwright, `axe-core`, auditoria estática). Continuam **pendentes** as validações físicas com:
- Android físico + TalkBack (leitura contínua, verso 211 de *Epistola a Marilia*, glossário em *Leandro e Hero*, `Escape`/voltar, foco de `.trail-chip.active` e `.update-btn`).
- Desktop + NVDA (ou leitor equivalente) e fechamento da lista nativa do `<select>` com `Escape`.
- O aceite físico registrado em `D024` cobriu apenas a responsividade da tela inicial/catálogo da `v0.4.1` (não cobre `v0.5.0` nem `v0.5.1`).
