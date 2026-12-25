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
| *(commit documental final)* | `Onda 01C: documentação, estratégia offline, fontes/licenças e atualização de arquitetura` | `docs/` |

## 3. Resultados de Verificação

- **Execução Final 1 (`task-747`):** `npm run audit` OK (`13` embutidos, `320` catálogo, `330` união, `18` autores, `3` sobreposições, `0` recuos) + Playwright **55/55 passed (`1.2m`)**.
- **Execução Final 2 (`task-747`):** `npm run audit` OK (idêntica) + Playwright **55/55 passed (`1.2m`)**.
- **Inspeção visual realizada:** `icons/icon-maskable-192.png`, `icons/icon-maskable-512.png` (monograma `P` creme centralizado sobre `#8b3a2b` dentro de `56%` diagonal) e `tests/output/pwa-offline.png` (EB Garamond, Lora e Inter carregadas 100% offline).

## 4. Entregáveis em `docs/`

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

**Recomendação: Favorável à publicação conjunta (`1A + 1A-R + 1C`) APÓS revisão independente e autorização explícita do responsável.**

**Justificativa:**
- A `1A`/`1A-R` não podia ser publicada sozinha por causa do bloqueio de `D010` (`P06` no `sw.js` legado, que apagaria caches de outros apps em `digitton.github.io`).
- A `1C` elimina exatamente esse risco com namespace isolado (`pasargada-app-*`), precache atômico, fontes 100% offline, ícones `maskable` e orientação livre — tornando o conjunto `1A + 1A-R + 1C` um pacote coerente, seguro para os dados dos leitores e seguro para os demais apps da origem compartilhada.

**Cuidados obrigatórios na transição da produção atual (`f001a93` / `pasargada-v4`):**
1. **Revisão prévia do repositório público (`D006`):** decidir antes do merge em `main` se `tests/` e `docs/` devem permanecer publicados sob `/pasargada/tests/` e `/pasargada/docs/` no GitHub Pages (não são carregados pela PWA e contêm apenas dados fictícios, mas ficam acessíveis via HTTP).
2. **Garantir inclusão de `assets/fonts/` e `icons/icon-maskable-*.png`** no deploy da branch `main` (sem eles, o precache atômico da `1C` abortará corretamente a instalação e manterá `pasargada-v4` ativo!).
3. **Orientar leitores sobre o 1º acesso online:** como `pasargada-v4` será substituído por `pasargada-app-0.4.0-1` após o download validado dos 18 recursos, a transição preserva `localStorage` e caches alheios; recomenda-se exportar um backup no próprio modal após atualizar.
4. **Testar em dispositivo Android real** logo após publicar em staging/produção (instalação PWA, ícone maskable em launcher, rotação horizontal e reabertura em modo avião).
5. **Confirmar permissão de push:** no episódio da Onda 00-R, o push para `Digitton/pasargada.git` retornou HTTP 403 (`geapaufmt`); verificar credenciais/permissões antes da publicação.
6. **Não republicar sem incrementar `CACHE_VERSION` em `sw.js`** em lançamentos futuros.
