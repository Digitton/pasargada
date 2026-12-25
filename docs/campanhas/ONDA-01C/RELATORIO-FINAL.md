# Onda 01C — Relatório Final (Infraestrutura Offline e PWA)

## 1. Resumo Executivo

A **Subcampanha 1C — Infraestrutura Offline e PWA** foi concluída na branch `onda-01c/infraestrutura-offline`, criada a partir do encerramento da `1A-R` (`9da2fd837833ad62785f7adaa2104a0e0cc2d0a3` em `onda-01a/protecao-dados`).

Foram atendidos os achados **`P06`**, **`P04`**, **`N07`**, **`N08`**, **`N09`** e **`N10`**, com versionamento unificado em **`0.4.0`** (`CATALOG_SCHEMA_VERSION = 1`, `BACKUP_SCHEMA_VERSION = 2`, `CACHE_NAME = 'pasargada-app-0.4.0-1'`).

## 2. Commits Realizados na Branch `onda-01c/infraestrutura-offline`

| Commit | Mensagem | Escopo |
|---|---|---|
| `2be1f12` | `Onda 01C: isolamento de caches do Service Worker (P06)` | `sw.js` |
| `a53f706` | `Onda 01C: fontes locais licenciadas (EB Garamond, Inter e Lora) e remoção do Google Fonts (P04)` | `assets/fonts/`, `index.html`, `sw.js` |
| `c26a61c` | `Onda 01C: revisão do manifest, orientação livre e ícones maskable com área segura (N08)` | `manifest.json`, `icons/`, `sw.js` |
| `edad745` | `Onda 01C: estratégia atômica de atualização, consistência de versões e sinalização offline (P06/N07/N09/N10)` | `sw.js`, `index.html`, `README.md` |
| `4b5bcaf` | `Onda 01C: evitar redesenho duplo do cartão quando fontes locais já estão carregadas` | `index.html` |
| `c0bc07e` | `Onda 01C: não sobrescrever toast de erro ativo com aviso offline` | `index.html` |
| `703d704` | `Onda 01C: não sobrescrever toast ativo de ação do usuário com aviso offline` | `index.html` |
| `5fc54a5` | `Onda 01C: testes de aceitação e regressão de offline, fontes, SW e manifest` | `tests/` |
| `3712dc7` | `Onda 01C: documentação, estratégia offline, fontes/licenças e atualização de arquitetura` | `docs/` |
| `2788df2` | `Onda 01C: integridade SHA-256 de release no Service Worker e correção de aba antiga` | `index.html`, `sw.js`, `tests/audit/release-integrity.mjs`, `tests/package.json` |
| `6debbe6` | `Onda 01C: workflow de publicação no GitHub Pages somente com artefatos de produção e licenças` | `.github/workflows/deploy-pages.yml` |
| `7ac8bc3` | `Onda 01C: testes de integridade SHA-256, aba antiga de 1ª visita, portabilidade e staging` | `tests/server/serve.mjs`, `tests/e2e/21-release-integridade-portabilidade.spec.js` |
| *(commit de encerramento 1C)* | `Onda 01C: documentação de encerramento, publicação v0.4.0, reversão e portabilidade` | `docs/` |

## 3. Resultados de Verificação

- **Execução Final 1 (`task-747`, pré-SHA-256):** `npm run audit` OK (`13` embutidos, `320` catálogo, `330` união, `18` autores, `3` sobreposições, `0` recuos) + Playwright **55/55 passed (`1.2m`)**.
- **Execução Final 2 (`task-747`, pré-SHA-256):** `npm run audit` OK (idêntica) + Playwright **55/55 passed (`1.2m`)**.
- **Execuções de Encerramento 1 e 2 (`task-800`, com SHA-256 + aba antiga + portabilidade):** `npm run audit` OK + `npm run check-release` OK (`v0.4.0 | 18 CORE_ASSETS com SHA-256 | 3 licenças OFL | 21 arquivos`) + Playwright **59/59 passed** (`1.5m` e `1.3m`).
- **Inspeção visual realizada:** `icons/icon-maskable-192.png`, `icons/icon-maskable-512.png` (monograma `P` creme centralizado sobre `#8b3a2b` dentro de `56%` diagonal) e `tests/output/pwa-offline.png` (EB Garamond, Lora e Inter carregadas 100% offline).

## 4. Entregáveis em `docs/`

- [PUBLICACAO-E-OPERACAO.md](../../PUBLICACAO-E-OPERACAO.md) *(estratégia GitHub Pages, diagnóstico HTTP 403, publicação/reversão `v0.4.0`, portabilidade e checklist Android)*

- [ESCOPO.md](ESCOPO.md)
- [IMPLEMENTACAO.md](IMPLEMENTACAO.md)
- [ESTRATEGIA-OFFLINE-E-ATUALIZACOES.md](ESTRATEGIA-OFFLINE-E-ATUALIZACOES.md)
- [FONTES-E-LICENCAS.md](FONTES-E-LICENCAS.md)
- [TESTES.md](TESTES.md)
- [RELATORIO-FINAL.md](RELATORIO-FINAL.md)
- Atualizações em [BACKLOG.md](../../BACKLOG.md) (`B014`, `B015` → *"Em revisão"*, conciliação de `N07`/`N08`), [DECISOES.md](../../DECISOES.md) (`D017`, `D018`) e [ARQUITETURA.md](../../ARQUITETURA.md) (com marcação explícita das seções que ainda representam o snapshot histórico da Onda 00).

## 5. Limitações Remanescentes

1. **Sem teste em dispositivo móvel físico:** instalação PWA na tela inicial Android/iOS, ícone maskable em launchers reais e rotação física não puderam ser testados em aparelho real.
2. **Disciplina de release obrigatória:** alterações futuras em arquivos servidos exigem incrementar `CACHE_VERSION` em `sw.js` (e `APP_VERSION` quando aplicável).
3. **Volume em `Cache Storage`:** `~1,28 MiB` de arquivos únicos (`~1,55 MiB` no Cache Storage devido à duplicação canônica `./` e `./index.html`).
4. **Auditoria independente pendente:** os commits, scripts e testes da `1A`, `1A-R` e `1C` ainda não passaram por auditoria independente do código pelo ChatGPT.
5. **Pendências de outras subcampanhas:** `poemas.json` permanece inalterado (fonte única, IDs estáveis e comparação editorial ficam na `1B`); acessibilidade de teclado/foco/contraste nos 3 temas fica na `1D`.

## 6. Comprovação de Respeito ao Escopo

- **`poemas.json` intacto** (diff vazio contra `497e4e9e2baec17faacc328e1a86dd7232bfe7c9`).
- Nenhum ID migrado, nenhuma alteração editorial, nenhuma modularização ampla, nenhuma mudança de tecnologia de armazenamento, nenhuma correção de acessibilidade reservada à `1D`.
- Nenhum push, merge em `main` ou publicação foi realizado; a Subcampanha `1B` **não** foi iniciada.

## 7. Recomendação sobre Publicação Conjunta (`1A` + `1A-R` + `1C`)

O procedimento completo de publicação, diagnóstico de permissões (`HTTP 403`), reversão, portabilidade e checklist manual em Android real está consolidado em [PUBLICACAO-E-OPERACAO.md](../../PUBLICACAO-E-OPERACAO.md).

**Recomendação: Favorável à publicação conjunta (`1A + 1A-R + 1C` = `v0.4.0`) APÓS regularização do acesso de push (`Digitton`), revisão independente e autorização explícita do responsável.**

**Justificativa:**
- A `1A`/`1A-R` não podia ser publicada sozinha por causa do bloqueio de `D010` (`P06` no `sw.js` legado, que apagaria caches de outros apps em `digitton.github.io`).
- A `1C` elimina esse risco com namespace isolado (`pasargada-app-*`), verificação criptográfica SHA-256 de todos os 18 `CORE_ASSETS`, fontes 100% offline com licenças OFL, ícones `maskable`, orientação livre, aviso confiável em abas antigas e workflow seletivo do GitHub Pages excluindo `tests/` e `docs/`.

**Cuidados obrigatórios na transição da produção atual (`f001a93` / `pasargada-v4`):**
1. **Revisão prévia do repositório público (`D006`):** decidir antes do merge em `main` se `tests/` e `docs/` devem permanecer publicados sob `/pasargada/tests/` e `/pasargada/docs/` no GitHub Pages (não são carregados pela PWA e contêm apenas dados fictícios, mas ficam acessíveis via HTTP).
2. **Garantir inclusão de `assets/fonts/` e `icons/icon-maskable-*.png`** no deploy da branch `main` (sem eles, o precache atômico da `1C` abortará corretamente a instalação e manterá `pasargada-v4` ativo!).
3. **Orientar leitores sobre o 1º acesso online:** como `pasargada-v4` será substituído por `pasargada-app-0.4.0-1` após o download validado dos 18 recursos, a transição preserva `localStorage` e caches alheios; recomenda-se exportar um backup no próprio modal após atualizar.
4. **Testar em dispositivo Android real** logo após publicar em staging/produção (instalação PWA, ícone maskable em launcher, rotação horizontal e reabertura em modo avião).
5. **Confirmar permissão de push:** no episódio da Onda 00-R, o push para `Digitton/pasargada.git` retornou HTTP 403 (`geapaufmt`); verificar credenciais/permissões antes da publicação.
6. **Não republicar sem incrementar `CACHE_VERSION` em `sw.js`** em lançamentos futuros.

## 8. Registro de Publicação Efetiva — `v0.4.0`

- **Data:** `2026-12-25`
- **URL oficial:** `https://digitton.github.io/pasargada/`
- **Merge em `main`:** `7b403a0e93c9fd5b9d59d9fd1f0ce9e7357c72e4` (`--no-ff`, sem force push)
- **Workflow GitHub Actions:** [`51812871013`](https://github.com/Digitton/pasargada/actions/runs/51812871013) (`conclusion: success`, 15s)
- **Pré-integração (`task-847`):** `npm run audit` OK + `npm run check-release` OK + Playwright **59/59 passed (`1.5m`)**
- **Verificações ao vivo (8/8 OK, `errors: []`):**
  1. Versão `0.4.0` confirmada (`<meta>`, rodapé e backup exportado `v2`).
  2. Integridade SHA-256 de **18/18** `CORE_ASSETS` e **3/3** licenças `SIL OFL 1.1` (`200 OK`).
  3. SW ativo controlando `/pasargada/` (`pasargada-app-0.4.0-1`, `18/18` recursos, `#offline-status` OK).
  4. Fontes locais (`EB Garamond`, `Inter`, `Lora`) carregadas com `0` requisições a Google Fonts.
  5. **330 poemas** e **18 autores** carregados.
  6. Offline (`?utm_source=verificacao`): 330 poemas, 3 fontes locais e cartão PNG `1080×1080` (`141.758` chars base64).
  7. Transição legada: 8 chaves `localStorage` preservadas, `outro-app-verificacao-prod` intacto e `pasargada-v4` removido.
  8. Caminhos excluídos (`tests/package.json`, `docs/BACKLOG.md`, `README.md`, `.github/workflows/deploy-pages.yml`): todos **`404`**.
- **Ressalva:** ação de aviso informativo no runner do GitHub Actions sobre deprecação futura de Node 20 nas actions `@v4`/`@v5` (não bloqueante; atualizável na Onda 02). Validação manual em celular Android real continua pendente ([PUBLICACAO-E-OPERACAO.md](../../PUBLICACAO-E-OPERACAO.md) §6).
