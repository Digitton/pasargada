# Pasárgada — Relatório Consolidado da Onda 02 (`B020`, `B021`, `B022`)

> **Status:** **Execução local concluída — em revisão por Luis** (`D029`, branch local `onda-02/modularizacao`).
> **Candidata local:** `APP_VERSION = '0.5.2'` | `CACHE_VERSION = '0.5.2-1'` (`pasargada-app-0.5.2-1`) | `CATALOG_SCHEMA_VERSION = 2` | `BACKUP_SCHEMA_VERSION = 3`.
> **Base publicada preservada (`main` e `origin/main`):** `cab93b210d392947896145899d8b010da4aaac81` (`v0.5.1`, merge `d9ed3db25f7fbc30d189cfbe4f1536028cfe8a51`, cache `pasargada-app-0.5.1-2`).
> **Limites respeitados:** sem merge em `main`, sem `git push`, sem PR, sem publicação, sem alteração de configurações remotas, sem início da Onda 03 e sem modificação em `poemas.json`.

---

## 1. Resumo para Luis

A Onda 02 separou integralmente o aplicativo monolítico em **5 arquivos CSS** (`src/css/`) e **18 módulos ES nativos sem bundler** (`src/js/`), mantendo exatamente a identidade visual, o funcionamento offline, as fontes locais, as 16 chaves persistentes de `localStorage`, o catálogo `v2` e o backup `v3`. Antes de extrair os arquivos, blindamos a auditoria de contraste (`60/60` pares em CSS externo), a verificação de integridade do pacote (grafo runtime + detecção de ciclos) e o fluxo integrado de atualização (`0.5.1 → 0.5.2 → offline → backup v3 → perfil B`). No fechamento (`2D`), formalizamos o esquema e o validador `B022` do catálogo, registramos o benchmark de referência `B070` (`330` a `10.000` obras) e conciliamos as remissões documentais da auditoria da Onda 01. Todos os **103 testes automatizados** (`96` originais + `7` novos) passaram sem falhas e sem testes pulados.

---

## 2. Tabela Consolidada por Etapa

| Etapa | SHA / Commit | Principais mudanças | Testes e verificações | Resultado | Riscos / Notas |
|---|---|---|---|---|---|
| **2A** | `20c0109` (`test(2a): ...`) | `APP_VERSION='0.5.2'`, `CACHE_VERSION='0.5.2-1'`, `sw.js` com `TEXT_ASSET_EXTS`/`isTextAsset()`; `catalog-audit.mjs` lê `<link rel="stylesheet">` + `<style>` e `GLOSSARY_MAP`/`BUILTIN_POEMS` em `src/js/`; `release-integrity.mjs` verifica grafo runtime e ciclos ES; `serve.mjs` com `v051-index`/`v051-sw`; `.github/workflows/ci.yml` sem deploy; specs `27` e `28`. | `catalog-audit` (`60/60`), `release-integrity` estrito contra `v0.5.1` publicada (`18 CORE_ASSETS`), suíte Playwright completa. | **100/100 passed** (`2.1m`) | `ci.yml` validado apenas localmente; execução remota em GitHub Actions depende de push/autorização futura. |
| **2B** | `5d4138d` (`refactor(2b): ...`) | Extração dos estilos na ordem exata da cascata para `src/css/{fonts,tokens,base,reader,components}.css` (`fonts.css` com `url('../../assets/fonts/...')`); atualização de `CORE_ASSETS` (`23`) e `PUBLISH_ALLOWLIST` (`26`); leitura dinâmica de listas/contagens em `06`, `21` e `23`; 9 capturas visuais (`3 temas × 320/360/1280px`). | `sync-release`, `catalog-audit` (5 CSS, `60/60`), `release-integrity` estrito (`23 CORE_ASSETS`), `_site` online e offline em `/pasargada/` (`overflowX: 0`), specs `06, 07, 19, 21, 22, 23, 27, 28`. | **30/30 passed** *(28/30 na 1ª rodada por contagens fixas `18`/`22` em `06` e `21`, corrigidas e reexecutadas `8/8`)* | Capturas representativas (`sepia-320px`, `claro-360px`, `escuro-1280px`) inspecionadas; não substitui revisão visual em aparelho real. |
| **2C.1** | `4ce08d7` (`refactor(2c): ...`) | Extração de 10 módulos ES de domínio: `config`, `utils`, `glossary`, `validators`, `state`, `storage`, `catalog`, `highlights`, `backup` e `main` provisório; `index.html` reduzido para `380` linhas com `<script type="module" src="./src/js/main.js">`; `CORE_ASSETS` (`33`) e `PUBLISH_ALLOWLIST` (`36`). | `sync-release`, `catalog-audit` (`glossarySource: "src/js/glossary.js"`), `release-integrity` estrito (`10` módulos ES, `0` ciclos), smoke check Chromium (`330`, `0` erros), 16 specs direcionados. | **26/26 passed** (`22.9s`) | Durante a extração foram corrigidas 1 chave `}` faltante em `renderLegacyCollisionsAlert` e 18 importações entre módulos detectadas por checagem estática. |
| **2C.2** | `2418ea3` (`refactor(2c): ...`) | Extração dos 8 módulos de UI: `dom`, `a11y`, `speech`, `share`, `reader`, `navigation`, `data-modal`, `pwa` (guarda `document.readyState === 'complete'`), deixando `src/js/main.js` fino (`419` linhas) com wiring de callbacks e registro único de eventos; `CORE_ASSETS` (`41`) e `PUBLISH_ALLOWLIST` (`44`). | Checagem estática (`18` módulos, `missing=0`, `cycles=0`), `sync-release`, `catalog-audit`, `release-integrity` estrito, `_site` offline (`cssCount: 5`, `jsCount: 18`, `cacheKeys: 41`, `0` 404, `0` Google Fonts), suíte Playwright completa. | **100/100 passed** (`2.5m`) | Corrigidos 11 vínculos inter-módulos (3 via hooks sem ciclo) e fechamentos de `data-modal.js`/`pwa.js` antes do run verde. |
| **2D** | *(commit final `2D` — ver `git log -n 1`)* | `docs/ESQUEMA-CATALOGO-V2.md`, `tests/audit/validate-catalog.mjs` (`--file`, `--expect-baseline-counts`), script `validate-catalog` em `tests/package.json`, spec `29`, passo no `ci.yml` e `deploy-pages.yml`; benchmark `tests/audit/bench-catalogo.mjs` (fora do pacote) e `BENCHMARK-CATALOGO.md`; atualização de `ARQUITETURA.md`, `BACKLOG.md`, `DECISOES.md` (`D027` nota + `D029` em revisão), remissões `ONDA-01D/*`, `README.md` e este relatório. | `catalog-audit` (`60/60`), `validate-catalog` (c/ e s/ `--expect-baseline-counts`), `release-integrity` estrito, `--stage` temporário (`44` arquivos + `.nojekyll`, `forbidden: []`), `bench-catalogo.mjs`, suíte Playwright completa. | **103/103 passed** (`2.3m`) | `bench-catalogo.mjs` mede amostras sintéticas até `10.000` obras apenas como referência para `B070`; nenhuma otimização de produto foi implementada. |

---

## 3. Invariantes e Integridade Confirmados

- **`poemas.json` intacto:** `git diff cab93b2 -- poemas.json` vazio; SHA-256 em `LF` = `ed5c50db01973c393170cb20e3dc9193c676f4c5f2ba5d37fd74503c62fe7a7b` (`330` obras, `18` autores, `3` obras multi-edição, `330/330` com `fnv1a32(texto.trim()) === versao_texto`).
- **Armazenamento e formatos preservados:** 8 chaves legadas + 8 chaves auxiliares de `localStorage` inalteradas; backup `v3` com compatibilidade `v1`/`v2`/`v3`, limite de `10 MiB` e rejeição de esquemas futuros (`v4+`).
- **Offline e publicação seletiva:** `41` `CORE_ASSETS` com SHA-256 em `sw.js` (`pasargada-app-0.5.2-1`), `44` arquivos na `PUBLISH_ALLOWLIST` + `.nojekyll` (incluindo as 3 licenças OFL e excluindo `tests/`, `docs/`, `.github/`, `README.md` e `bench-catalogo.mjs`). Zero dependências externas de Google Fonts.
- **Arquitetura:** `5` arquivos em `src/css/` + `18` módulos ES em `src/js/`, `0` ciclos de importação, `0` erros de console/página.

---

## 4. Cobertura de Testes: `96` Originais vs. `7` Novos (`103/103`)

- **96 testes originais preservados** (`68` `@aceite-*`, `12` `@regressao-1AR`, `4` `@fechamento-1B`, `6` `@baseline`, `6` `@achado-*`).
  - **Adaptações de asserções explicadas:**
    - Bump de constantes de versão/cache esperada para `0.5.2` / `0.5.2-1` / `0.5.2-2` nos specs `06`, `07`, `11`, `19`, `20`, `21`, `23`, `25`, `26`.
    - `06-pwa.spec.js`, `21-release-integridade-portabilidade.spec.js` e `23-protecao-atualizacao-release.spec.js` deixaram de comparar contagens estáticas antigas (`18`/`22`) e passaram a derivar a lista esperada diretamente de `CORE_ASSETS` (`sw.js`) e `PUBLISH_ALLOWLIST` (`release-integrity.mjs`), **sem enfraquecer nenhuma asserção** (cada recurso continua verificado individualmente).
- **7 novos testes adicionados na Onda 02:**
  - `27-onda02-protecoes-ci.spec.js` (**3 testes** `@onda02-protecao`): base válida e casos negativos em cópias temporárias para `catalog-audit.mjs` (tema ausente, cor inválida, CSS faltante, contraste `< 4.5` sem arredondar, `< 60` pares) e `release-integrity.mjs` (CSS/JS ausente do disco, fora de `CORE_ASSETS`/`PUBLISH_ALLOWLIST`, ciclo ES).
  - `28-fluxo-integrado-atualizacao.spec.js` (**1 teste** `@onda02-integrado`): atualização real simulada `0.5.1 → 0.5.2` preservando cache alheio (`outro-app-onda02`), reabertura offline, edição de nota, glossário em ocorrências repetidas (`cismar` e `pélago`), verso `211` sem obstrução (`elementFromPoint`), exportação `v3` e restauração integral em Perfil B limpo.
  - `29-validador-catalogo.spec.js` (**3 testes** `@onda02-b022`): `poemas.json` real com e sem `--expect-baseline-counts`, fixtures válidas de edição única e múltipla, e 8 casos negativos estruturais (`id` duplicado, alias ambíguo, colisão alias/`id`, `edicao_padrao` inexistente, campo obrigatório ausente, divergência topo/edição padrão, `edicao_id` duplicado, hash `versao_texto` divergente).

### 4.1 Os 6 testes `@achado-*` (documentando 7 achados futuros conhecidos)

Permanecem intactos como testes de caracterização até aprovação nas ondas futuras:
1. `01-inicializacao.spec.js:29` — **`@achado-N01`** (Onda 04 / `B041`): Poema do Dia adjacente por autor em dias consecutivos.
2. `02-catalogo.spec.js:71` — **`@achado-P09`** (Onda 03 / `B031`): `fonte_url` descartada no leitor.
3. `08-leitura.spec.js:99` — **`@achado-P10`** (Onda 03/04 / `B032`/`B043`): remoção de recuo inicial por `trim()`.
4. `08-leitura.spec.js:114` — **`@achado-P14`** (Onda 04 / `B042`): seleção inicial retorna ao primeiro poema ao recarregar.
5. `09-cartao.spec.js:16` — **`@achado-P13 @achado-N05`** (Onda 04 / `B046`): truncamento do cartão em 12 linhas / 6 estrofes.
6. `10-voz-copia.spec.js:9` — **`@achado-P07`** (Onda 06 / `B065`): declamação com `lang` `pt-BR` fixo, `rate 0.88` e sem seleção de voz.

---

## 5. Evidências e Artefatos Produzidos

- **Esquema e validador `B022`:** [ESQUEMA-CATALOGO-V2.md](../../ESQUEMA-CATALOGO-V2.md) e `tests/audit/validate-catalog.mjs`.
- **Benchmark `B070`:** [BENCHMARK-CATALOGO.md](BENCHMARK-CATALOGO.md) (real `330`: boot+render `205.3 ms`, busca+render `3.57 ms`; sintéticos `1.000`, `5.000` e `10.000` obras).
- **Capturas visuais da `2B` (`3 temas × 320/360/1280px`, `overflowX: 0`):** `docs/campanhas/ONDA-02/evidencias/2b-*.png`.
- **Diff consolidado base–candidata:** `c:\Users\lmtpu\Documents\GitHub\pasargada-onda02-diff.patch` (`git diff cab93b2..HEAD -- . ":!*.png"`).
- **Documentação atualizada:** [ARQUITETURA.md](../../ARQUITETURA.md), [BACKLOG.md](../../BACKLOG.md), [DECISOES.md](../../DECISOES.md) (`D027` nota + `D029` em revisão), remissões históricas em `docs/campanhas/ONDA-01D/*` e [README.md](../../../README.md).

---

## 6. Execução Local vs. GitHub Actions CI e Pendências Físicas

- **Local vs. Actions:** todas as checagens desta entrega (`audit`, `validate-catalog`, `release-integrity`, `--stage` e `103` testes Playwright) foram executadas **localmente** em Windows/Chrome. O novo workflow `.github/workflows/ci.yml` e a etapa de validação adicionada em `deploy-pages.yml` **ainda não foram executados remotamente no GitHub Actions**, pois push/PR/publicação dependem de autorização posterior de Luis.
- **Validações físicas ainda pendentes (não cobertas por simulação):**
  - Android físico (transição de perfil pessoal existente, catálogo sem zoom até Portugal, Modo Livro, ícone `maskable`, orientação horizontal, modo avião completo, backup `v3` e painel **Grifar versos** no verso `211` com toque real);
  - TalkBack (Android) e NVDA (desktop), incluindo fechamento nativo da lista suspensa `<select>` com `Escape`;
  - Revisão visual dos três temas (`Sépia`, `Claro`, `Escuro`) sob luz ambiente real.

---

## 7. Parecer de Prontidão

**Apta para revisão local da Onda 02 (`v0.5.2` candidata).** A base modular cumpre todos os critérios de integridade, cobertura automatizada e preservação de dados definidos para `2A–2D`. A integração em `main`, o push para execução do CI remoto e a publicação no GitHub Pages aguardam decisão e autorização expressa de Luis.
