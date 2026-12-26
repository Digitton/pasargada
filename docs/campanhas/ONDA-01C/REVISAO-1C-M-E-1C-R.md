# Pasárgada — Revisão `1C-M`, Proteção `1C-R` e Candidata `v0.4.1`

> **Base:** `main` em `4514ed0` (versão anterior `v0.4.0`, merge `7b403a0`).
> **Publicação efetuada:** integrada em `main` via `--no-ff` (**`5e1f798b2a96de404a4ec6736dc6b37b3d3ea283`**) e publicada no GitHub Pages (workflow [`51871976477`](https://github.com/Digitton/pasargada/actions/runs/51871976477)) em `https://digitton.github.io/pasargada/`.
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

### 2.1 Proteção do cache ativo em `sw.js` (commits `5694777` e `24be1b2`)

Antes, `precacheVersionAtomically()` abria `CACHE_NAME` imediatamente, gravava cada arquivo no loop e chamava `caches.delete(CACHE_NAME)` no `catch`. Se uma instalação reutilizasse o mesmo `CACHE_NAME` ativo e falhasse ao baixar `poemas.json`, o cache em uso era apagado.

Na revisão de encerramento da candidata `v0.4.1`, um novo teste de regressão com falha artificial na 3ª chamada de `cache.put()` (após a Fase 1 passar 100% com conteúdo diferente `index-b` + `catalog-marker` e mesmo `CACHE_NAME`) **reproduziu sobrescrita parcial real** no commit `5694777`:

- **Recursos corrompidos na reprodução antes da correção:** `http://localhost:4173/pasargada/` e `http://localhost:4173/pasargada/index.html` (enquanto `poemas.json` e os outros 15 recursos permaneceram na versão anterior).
- **Republicação idêntica antes da correção:** também falhava ao passar por `cache.put()` desnecessariamente.

**Correção final aplicada (`24be1b2`):**
1. **Fase 1 (em memória):** baixa todos os 18 `CORE_ASSETS` (`cache: 'reload'`), valida estrutura (HTML com `APP_VERSION`, `poemas.json`, `manifest.json`) e verifica SHA-256 **antes** de abrir ou alterar o `Cache Storage`.
2. **Guarda de integridade pré-escrita (`cacheExistedBefore === true`):** lê cada entrada existente no `CACHE_NAME` e compara conteúdo/SHA-256 (com fallback byte a byte caso `crypto.subtle` não exista) **antes** de qualquer `cache.put()`.
   - Conteúdo divergente **bloqueia imediatamente a escrita** e lança erro explícito — preservando todos os 18 recursos anteriores bit a bit e nunca chamando `caches.delete(CACHE_NAME)`.
   - Republicação idêntica (18/18 conteúdos já coincidentes) conclui sem gravar nada.
3. **Fase 2:** grava apenas em cache novo (`cacheExistedBefore === false`) ou entradas ausentes compatíveis.
4. Isolamento de namespace (`pasargada-app-*`) e preservação de caches de outros aplicativos mantidos integralmente.

### 2.2 Comparação com a última publicação em `release-integrity.mjs` e CI

- [tests/audit/release-integrity.mjs](../../../tests/audit/release-integrity.mjs) passou a comparar `CORE_ASSETS` e `CORE_ASSET_HASHES` contra o `sw.js` da **última publicação com sucesso** (sem presumir que `HEAD~1` foi publicado).
- Suporta `--baseline-sw <caminho|url>`, `--baseline-git-ref <ref>`, `--require-published-baseline`, `--skip-published-check` e env `PASARGADA_PUBLISHED_SW`; por padrão consulta `https://digitton.github.io/pasargada/sw.js` (`cache: 'no-store'`).
- **Bloqueia (exit 1)** se qualquer recurso ou hash mudar mantendo o mesmo `CACHE_VERSION`.
- **Permite (exit 0)** mudanças só em `docs/`/`tests/`/`README.md` ou republicação idêntica, e mudanças com novo `CACHE_VERSION`.
- **Somente leitura:** a verificação nunca altera `sw.js` nem recalcula hashes no disco.
- [.github/workflows/deploy-pages.yml](../../../.github/workflows/deploy-pages.yml) agora consulta o deployment `github-pages` mais recente com status `success` (permissão `deployments: read`, com fallback explícito para `https://digitton.github.io/pasargada/sw.js`) e exige `--require-published-baseline`.

### 2.3 Guia de operação atualizado e candidata `v0.4.1`

- [docs/PUBLICACAO-E-OPERACAO.md](../../PUBLICACAO-E-OPERACAO.md) atualizado com:
  - resolução do erro `HTTP 403` (`Digitton` + `gh auth setup-git`);
  - diferença entre `git revert <sha>` (commit comum) e `git revert -m 1 <merge-sha>` (merge `--no-ff`), com comandos de inspeção prévia do parent principal;
  - preservação obrigatória de `P06`, do workflow de publicação seletiva e de todas as proteções da `1C-R` durante qualquer reversão (`D020`);
  - descrição atualizada da guarda pré-escrita da Fase 2 do `sw.js`;
  - obtenção da referência publicada em CI e localmente, e checklist Android incluindo `1C-M`.
- Versão candidata preparada localmente: **`APP_VERSION = '0.4.1'`**, **`CACHE_VERSION = '0.4.1-1'`** (`pasargada-app-0.4.1-1`), com 18 hashes SHA-256 sincronizados e referências atualizadas em `index.html`, `sw.js`, `README.md` e testes (`06`, `11`, `19`, `20`, `21`).
- Novo spec [23-protecao-atualizacao-release.spec.js](../../../tests/e2e/23-protecao-atualizacao-release.spec.js): **`5/5` aprovações**, cobrindo:
  1. falha HTTP 500 em `poemas.json` com reutilização de `CACHE_NAME` (preserva os 18 recursos ativos e caches alheios);
  2. atualização válida para `0.4.1-2` preservando caches alheios;
  3. 3 cenários de `release-integrity.mjs` (bloqueio, idêntico e `0.4.0-1 -> 0.4.1-1`) sem mutação de `sw.js`;
  4. **falha intermediária em `cache.put()` na Fase 2** com reutilização de `CACHE_NAME` e conteúdo divergente (snapshot exato `byteLength` + `SHA-256` dos 18 recursos idêntico antes e depois, cache alheio intacto);
  5. **republicação idêntica** com mesmo `CACHE_NAME` e bloqueio de `cache.put()` (conclui com `waiting: true` sem sobrescrever entradas).

### 2.4 Validações finais consolidadas da candidata `v0.4.1`

- **`npm run audit`:** OK (`320` em `poemas.json`, `13` embutidos, `3` sobreposições, `330` poemas, `18` autores, `0` IDs duplicados).
- **`npm run check-release`:** OK (`v0.4.1`, cache `0.4.1-1`, 18/18 SHA-256, comparação contra `https://digitton.github.io/pasargada/sw.js`: `2 alteração(ões) em CORE_ASSETS com novo CACHE_VERSION (0.4.0-1 -> 0.4.1-1)`).
- **Empacotamento seletivo (`--stage ../_stage_verify_tmp --require-published-baseline`):** OK — `22` arquivos (`21` da allowlist + `.nojekyll`), sem `tests/`, `docs/`, `.github/`, `README.md` ou `_published-sw.js`.
- **Suíte Playwright completa (2 execuções consecutivas):** **`74/74` aprovações** na Execução 1 (`RUN1_EXIT=0`) e **`74/74` aprovações** na Execução 2 (`RUN2_EXIT=0`), incluindo `10/10` em `22-mobile-catalogo-responsividade.spec.js` (`1C-M`) e `5/5` em `23-protecao-atualizacao-release.spec.js` (`1C-R`).
- **Integridade de dados e ausência de alterações editoriais:** `git diff main -- poemas.json` vazio; `git diff main -- index.html` restrito ao CSS mínimo `1C-M` e às 3 ocorrências de versão `0.4.0 -> 0.4.1`; nenhuma alteração em `BUILTIN_POEMS`, IDs ou chaves de `localStorage`.

### 2.5 Limitações remanescentes

- Em memória na Fase 1 do `sw.js`, os 18 recursos somam `~1,3 MiB` — valor pequeno para o acervo atual, mas que deverá ser reavaliado caso o catálogo ou os ativos cresçam significativamente (Onda 07 / `B070`).
- Em ambiente local sem internet, `npm run check-release` emite `[AVISO]` e executa apenas a validação interna; para bloqueio estrito offline, informar `--baseline-sw <arquivo>` ou `--baseline-git-ref <sha>`.
- A versão **`v0.4.1`** está publicada em `https://digitton.github.io/pasargada/`, restando a validação manual em dispositivo Android físico por Luis.
