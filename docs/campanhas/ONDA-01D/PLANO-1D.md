# Pasárgada — Plano Atualizado da Subcampanha `1D` (`B016`)

> *Registro histórico da etapa; estado vigente publicado em `D028` (`v0.5.1`, `0.5.1-2`).*

> **Status:** **Implementação local e revisão complementar concluídas — candidata `v0.5.1` em revisão** na branch `onda-01d/acessibilidade-contraste` (base `6f2c2ab4c66e57a7b5c8050e5d028e132b1dcd03`; referência publicada `51f96fb026f8607ff8df5f1aad630bca7c93324b`, workflow `51970862224`, versão `0.5.0`, cache `0.5.0-1`). Ver resultados em [RELATORIO-FINAL.md](RELATORIO-FINAL.md) e [REVISAO-1D.md](REVISAO-1D.md).
> **Candidata local prevista:** `v0.5.1` (`CACHE_VERSION = '0.5.1-1'`, mantendo `CATALOG_SCHEMA_VERSION = 2` e `BACKUP_SCHEMA_VERSION = 3`).
> **Escopo:** **`B016`** — achados **`P08`** e **`N13`**.

---

## 1. Diagnóstico Inicial Registrado (Antes das Alterações)

### 1.1 Achado `P08` (`tests/e2e/07-acessibilidade.spec.js` na `v0.5.0`)
- Versos (`.verse-line`) e glossário (`.gloss-word`) não eram focáveis por `Tab` nem operáveis por teclado.
- Modais (`#data-modal`, `#share-modal`) não moviam foco ao abrir, não prendiam `Tab`/`Shift+Tab`, não fechavam com `Escape` e não restauravam o foco.
- Abas (`.nav-tabs` e `.saved-subtabs`) não respondiam a setas horizontais, `Home` ou `End`, nem usavam *roving tabindex*.
- Ausência de *skip links* e suporte a `prefers-reduced-motion`.

### 1.2 Achado `N13` (`catalog-audit.mjs` + `axe-core` nos 3 temas na `v0.5.0`)
- **Hash de `poemas.json` (referência imutável):** `FDCD284E67C08B130B6AC15E8C522E108E77E38A13A2FB07691B22513F6A166B` no checkout Windows (`CRLF`) / `ed5c50db01973c393170cb20e3dc9193c676f4c5f2ba5d37fd74503c62fe7a7b` no blob Git em `LF` e em `sw.js` (`330` obras, `18` autores, `3` obras com duas edições).
- **Baseline `axe-core` (`tests/output/axe-baseline-050.json`, 3 temas):** `1` regra violada (`color-contrast`, impacto `serious`) com **`17` ocorrências** em cada tema (`sepia`, `claro`, `escuro`) + `1` item inconclusivo.
- **Fundos reais da `v0.5.0` (corrigindo exemplo anterior do plano):**
  - `sepia`: `--bg-page: #F6F1E5`, `--bg-surface: #EFE7D6`, `--bg-elevated: #FAF6EC`, `--bg-hover: #E7DCC6`, `--bg-active: #E2D4BA`.
  - `claro`: `--bg-page: #FAF9F6`, `--bg-surface: #F3F1EC`, `--bg-elevated: #FFFFFF`, `--bg-hover: #EAE7DF`, `--bg-active: #E4DFD4`.
  - `escuro`: `--bg-page: #171513`, `--bg-surface: #201D1A`, `--bg-elevated: #282420`, `--bg-hover: #302B26`, `--bg-active: #3A332C`.

---

## 2. Revisão do Plano Técnico (Correções Incorporadas)

### 2.1 Leitura contínua e grifos acessíveis sem aninhamento interativo (`P08`)
> **Por que abandonamos "cada verso como botão":** `renderReader()` insere termos do glossário dentro de cada `.verse-line`. Transformar cada verso em botão criaria **controles interativos aninhados** (`nested-interactive`) e **211 paradas de Tab** em *Epistola a Marilia*.

- **Versos como texto neutro:** `.verse-line` permanece `<span>` selecionável, copiável e legível continuamente, preservando estrofes, fonte, quebras e recuos. O gesto de clique/toque continua alternando o grifo, exceto quando há seleção de texto ativa ou clique em termo do glossário.
- **Painel compacto sob demanda — *Grifar versos*:**
  - Botão discreto `#btn-highlight-tool` (**Grifar versos**, `aria-expanded`, `aria-controls="verse-highlight-panel"`) na barra do leitor.
  - Painel `#verse-highlight-panel` (oculto até ser solicitado) com:
    - seletor nativo `<select id="verse-select">` rotulado **Verso** (opções `Verso N — <texto>`);
    - prévia integral `#verse-highlight-preview` (quebra de linha segura em telas estreitas);
    - botão `<button id="btn-toggle-verse-highlight" aria-pressed="true|false">` com nome acessível estável (**Grifar verso**);
    - botão **Fechar** (`#btn-close-highlight-panel`).
  - Mudar a opção no `<select>` apenas evidencia o verso no poema (`.verse-preview-active`) e atualiza `aria-pressed`, **sem** modificar grifos. `Enter`/`Espaço` no botão alterna o grifo **uma única vez**, reutilizando `toggleVerseHighlight(idx)` (mesma escrita em duas fases, rollback e modelo de dados por edição).
  - O painel **evita uma parada de `Tab` por verso** (independente das 211 linhas de *Epistola a Marilia*). Quando o glossário está ativo, cada ocorrência interativa do glossário adiciona uma parada dentro de `.poem-body` (ex.: `0` em *Epistola a Marilia*, `2` em *Canção do Exílio*, `7` em *À morte de Leandro e Hero*); o link `#link-jump-notes` permite saltar diretamente às notas sem atravessar essas palavras, e desligar o glossário restaura `0` paradas em `.poem-body`.
  - Sair por `Escape` (quando nenhum `<select>` nativo está sendo fechado pelo navegador) ou pelo botão **Fechar** devolve o foco ao acionador `#btn-highlight-tool`.
- **Glossário:** `<button type="button" class="gloss-word">` embutido dentro do verso neutro apenas quando `state.glossaryOn === true` (com reset tipográfico preservando o sublinhado pontilhado). Com glossário desligado, renderiza texto comum sem botões na tabulação. Cada ocorrência recebe `data-gloss-uid` para devolver o foco exatamente à palavra acionada ao fechar `#gloss-popover` (camada não modal com `role="region"` e anúncio via `#sr-live-region`).
- **Acesso direto às notas:** link discreto `#link-jump-notes` (*"Ir para anotações"*) no cabeçalho do leitor para saltar diretamente sobre poemas longos até `#poem-note-textarea`.

### 2.2 Navegação por teclado, diálogos e recuperação de foco
- **Skip links:** `#skip-to-list` e `#skip-to-reader` visíveis no foco, permitindo chegar ao leitor sem percorrer 330 obras.
- **Mobile:** ao abrir poema, direciona foco a `#poem-heading`; ao voltar (`#btn-mobile-back`), restaura posição de scroll e foco na obra de origem (ou destino lógico se saiu da lista).
- **Abas e subabas (`tablist`):** `.nav-tabs` e `.saved-subtabs` com *roving tabindex*, `ArrowLeft`/`ArrowRight`, `Home`/`End`, `aria-selected`, `aria-controls` e `aria-labelledby`.
- **Recuperação de foco em re-renderizações:** ao re-renderizar `#list-container`, preserva o foco no item equivalente (ou vizinho / painel de subaba / aba ativa se o último item salvo for removido).
- **Modais (`#data-modal` e `#share-modal`):** foco inicial interno, *focus trap* dinâmico, `inert` + `aria-hidden="true"` exclusivamente nos irmãos de fundo do `<body>` (nunca em ancestral do modal), pilha de `Escape` (glossário → modal → painel de grifos → Modo Livro) e restauração de foco com fallback quando o acionador original é recriado ou removido (ex.: `#btn-open-note-conflict` → `#poem-note-textarea`).
- **Digitação e movimento reduzido:** preserva atalhos nativos, cursor e IME em `#search-input` e `#poem-note-textarea`; respeita `prefers-reduced-motion` no CSS e em `safeScrollToTop()`.

### 2.3 Paleta de contraste validada sem arredondamento (`>= 4.5:1` nos 5 fundos)

| Tema | Token | Anterior (`v0.5.0`) | Nova cor (`v0.5.1`) | Página | Superfície | Elevado | Hover | Ativo |
|---|---|---|---|---:|---:|---:|---:|---:|
| `sepia` | `--text-secondary` | `#685948` | `#574A3B` | `7.611` | `6.974` | `7.949` | `6.312` | `5.866` |
| `sepia` | `--text-muted` | `#8C7B67` | `#685948` | `5.989` | `5.487` | `6.254` | `4.966` | `4.616` |
| `claro` | `--text-secondary` | `#5C574F` | `#524D45` | `7.958` | `7.423` | `8.379` | `6.781` | `6.306` |
| `claro` | `--text-muted` | `#827C72` | `#686259` | `5.732` | `5.346` | `6.035` | `4.884` | `4.542` |
| `escuro` | `--text-secondary` | `#ADA392` | `#BEB4A3` | `8.886` | `8.184` | `7.515` | `6.835` | `6.064` |
| `escuro` | `--text-muted` | `#7F7668` | `#A59B8B` | `6.644` | `6.119` | `5.619` | `5.110` | `4.534` |

- Mantém hierarquia visual clara entre `--text-primary`, `--text-secondary` e `--text-muted`. Para o contorno `:focus-visible`, exige-se **contraste não textual `>= 3:1` (W3C WCAG 2.2 SC 1.4.11)** medido contra o fundo efetivamente adjacente (`outline-offset: 2px` em controles sólidos como `.trail-chip.active`, `.update-btn` e `#skip-to-list`). Na revisão complementar ([REVISAO-1D.md](REVISAO-1D.md)), os controles corrigidos atingiram `12.413:1–15.970:1`, e o menor contraste entre todos os pares medidos foi `6.235:1` (`.potd-card` no tema sépia).

---

## 3. Riscos e Mitigações

| Risco | Mitigação |
|---|---|
| Reset CSS do botão `.gloss-word` quebrar espaçamento ou altura de linha | `display: inline; font: inherit; padding: 0; margin: 0; border: 0; background: none;` + capturas comparativas antes/depois. |
| Painel **Grifar versos** introduzir overflow horizontal em `320px`/`360px` | Layout flexível com `flex-wrap: wrap; min-width: 0;`, `overflow-wrap: anywhere` na prévia e validação em `22-mobile-catalogo-responsividade.spec.js`. |
| Evento `click` disparado ao encerrar seleção de texto no verso | Guardar `window.getSelection().toString().trim()` antes de alternar o grifo. |
| `Escape` fechar modal enquanto o usuário fecha `<select>` nativo ou glossário | Pilha ordenada (glossário primeiro; `e.defaultPrevented` e `e.isComposing` respeitados). |

---

## 4. Critérios de Aceite

1. `@aceite-P08` em `tests/e2e/07-acessibilidade.spec.js`: percurso 100% teclado desde o carregamento; *Epistola a Marilia* (211 versos) sem aumento de paradas de `Tab`, grifo e desfaça no verso 211 persistidos após reload; glossário ligado/desligado com retorno à ocorrência exata; seleção de texto não grifa; roving tabindex + setas em abas e subabas; modais com focus trap, irmãos inertes, `Escape` em camada superior e recuperação de foco; navegação mobile com foco; digitação intacta; `prefers-reduced-motion`.
2. `@aceite-N13`: `catalog-audit.mjs` valida os 3 temas × 5 fundos (`>= 4.5` sem arredondamento) e `axe-core` retorna **`0` violações de `color-contrast` e `nested-interactive`** nos 3 temas e em catálogo, leitor com glossário, painel de grifos, Salvos e ambos os modais.
3. `22-mobile-catalogo-responsividade.spec.js` passando nas 9 larguras + fluxos a `360px`, com capturas comparativas antes/depois.
4. `poemas.json` idêntico byte a byte (`fdcd284e...` CRLF / `ed5c50db...` Git LF e `sw.js`), `CATALOG_SCHEMA_VERSION = 2`, `BACKUP_SCHEMA_VERSION = 3`, atualização local `0.5.0 → 0.5.1` offline, `release-integrity --require-published-baseline` e 2 rodadas consecutivas da suíte Playwright completa.
5. Roteiro manual (Android físico + TalkBack e desktop + NVDA) explicitamente registrado como pendente para revisão de Luis.
