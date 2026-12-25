# Onda 00 — Relatório Final de Consolidação e Auditoria

## 1. Resumo Executivo

A **Onda 00 — Consolidação e Auditoria** do projeto Pasárgada foi concluída integralmente na branch dedicada `onda-00/consolidacao-auditoria`, a partir do commit-base `f001a93daa57dfb6acfebef701aa422919ef82b5`.

**Declarações obrigatórias de conformidade:**
- **Nenhum arquivo de produção foi alterado** (`index.html`, `sw.js`, `manifest.json`, `poemas.json`, `README.md`, `icons/*`).
- **Nenhum push para o remoto, merge em `main` ou publicação foi realizado.**
- **A Onda 01 não foi iniciada**, aguardando revisão e autorização do responsável.

Todos os 14 achados preliminares (`P01–P14`) foram auditados com evidências reproduzíveis e 13 novos achados (`N01–N13`) foram documentados. Após a versão final dos scripts, foram realizadas duas execuções consecutivas da suíte de referência (`npm run audit` + `23` testes Playwright E2E) com resultados idênticos (**23/23 aprovações** em `44,0s` e `40,2s`), confirmadas por novas execuções na Onda 00-R (`23/23` em `38,6s`) e no encerramento (`23/23` em `33,9s`).

## 2. Identificação Git e Inventário de Arquivos Criados

| Campo | Registro |
|---|---|
| Commit-base (`main`) | `f001a93daa57dfb6acfebef701aa422919ef82b5` (*Implementa banner de nova versão disponível*) |
| Árvore-base (`HEAD^{tree}` no `main`) | `2a42032b10bb2cb1b1a66d921aff49e5637ea2dc` |
| Branch de trabalho | `onda-00/consolidacao-auditoria` (local; sem push) |
| Commits locais | (1) `Onda 00: cópias fiéis do Plano Diretor e da proposta` (`295d529`); (2) `Onda 00: infraestrutura de testes de referência` (`17ccf8b`); (3) `Onda 00: diagnóstico, arquitetura, backlog, decisões, baseline e plano da Onda 01` |

### Entregáveis criados em `docs/`
- [docs/PLANO-DIRETOR.md](../../PLANO-DIRETOR.md) (cópia fiel, SHA-256 `EC587C4F9E69843AB7872252A6316D3D728C07BC5F0BF25940223A4BE6871C54`)
- [docs/VISAO-DO-PROJETO.md](../../VISAO-DO-PROJETO.md) (cópia fiel, SHA-256 `F0BAF2391B926F9FEDEA795547E24BEC14C09D3BA1EE03C52E82F837F6D38A31`)
- [docs/ARQUITETURA.md](../../ARQUITETURA.md)
- [docs/BACKLOG.md](../../BACKLOG.md)
- [docs/DECISOES.md](../../DECISOES.md)
- [docs/campanhas/ONDA-00/DIAGNOSTICO.md](DIAGNOSTICO.md)
- [docs/campanhas/ONDA-00/BASELINE-TESTES.md](BASELINE-TESTES.md)
- [docs/campanhas/ONDA-00/PLANO-ONDA-01.md](PLANO-ONDA-01.md)
- [docs/campanhas/ONDA-00/RELATORIO-FINAL.md](RELATORIO-FINAL.md)

### Infraestrutura isolada de testes criada em `tests/` (21 arquivos versionados; `node_modules/` e `output/` ignorados)
- [tests/package.json](../../../tests/package.json), [tests/package-lock.json](../../../tests/package-lock.json), [tests/.gitignore](../../../tests/.gitignore)
- [tests/server/serve.mjs](../../../tests/server/serve.mjs), [tests/playwright.config.js](../../../tests/playwright.config.js)
- [tests/audit/catalog-audit.mjs](../../../tests/audit/catalog-audit.mjs)
- [tests/fixtures/](../../../tests/fixtures/) (`poema-ficticio.json`, `poema-recuado.json`, `poema-sombreado.json`, `backup-legado-ficticio.json`)
- [tests/e2e/](../../../tests/e2e/) (`helpers.mjs` e `01` a `10` `.spec.js`)

## 3. Comandos Executados e Resultados

| Comando | Resultado | Observação |
|---|---|---|
| `npm run audit` | Sucesso (`0`) | 320 catálogo, 13 embutidos, 3 sobreposições, 330 união, 18 autores, 0 recuos, 40 sem ano, 249 sem linha em branco entre estrofes, contraste `--text-muted` `< 4,5:1` nos 3 temas |
| `npx playwright test` (Passagem 1 final) | **23/23 passou** (`44,0s`) | Zero falhas, zero pulos; Google Chrome `158.0.8127.109` |
| `npx playwright test` (Passagem 2 final) | **23/23 passou** (`40,2s`) | Resultado idêntico ao da passagem 1 (23/23) |
| Comparação SHA-256 com `https://digitton.github.io/pasargada/` | Idêntico (4/4 arquivos) | `index.html`, `sw.js`, `manifest.json`, `poemas.json` publicados correspondem a `HEAD` |

## 4. Resumo de Status dos Achados (`P01–P14` e `N01–N13`)

| Achados | Status |
|---|---|
| `P01`, `P02` (ressalva editorial), `P03` (estrofes não deslocam; inserção/renomeação sim), `P04` (woff2 no cache, CSS opaco fora, fallback offline), `P05`, `P06` (cache alheio + versões misturadas), `P10` (com fixture; latente nos dados atuais), `P14` | **Reproduzido em execução** |
| `P07`, `P09` | **Reproduzido em execução (mock/DOM)** |
| `P08` | **Reproduzido em execução** (Tab/Enter/Escape/setas) + estático |
| `P13` | **Parcialmente reproduzido** (corte em 12 versos e limite de 6 estrofes reproduzidos; extravasamento/sobreposição **não confirmado**) |
| `P11`, `P12` | **Confirmado (estático)** |
| `N01`, `N03`, `N04`, `N05` (6 estrofes) | **Reproduzido em execução** |
| `N02`, `N06`, `N07`, `N08`, `N09`, `N11` (metadados + epígrafe em *A visão dos mortos*), `N13` (contraste + `axe-core`) | **Confirmado (estático / visual / axe-core)** |
| `N05` (palavra sem espaço / `fonts.ready`), `N10`, `N11` (13/15 versos como sonetos danificados), `N12` | **Hipótese** (latente ou não testável localmente) |

## 5. Pendências, Limitações e Recomendações

- **Limitações:** sem execução em dispositivo físico Android/iOS, sem modo avião real, sem leitor de tela, sem áudio real, sem folha nativa `navigator.share` e servidor local usa `Cache-Control: no-cache` (GitHub Pages usa `max-age=600`).
- **Decisões pendentes do responsável (detalhadas em [PLANO-ONDA-01.md](PLANO-ONDA-01.md) §6):**
  1. Edição escolhida para os 3 poemas divergentes (*Canção do Exílio*, *A Carolina*, *Acrobata da Dor*) e as 11 biografias divergentes;
  2. Política sobre manter `tests/` na `main` considerando a publicação direta da raiz pelo GitHub Pages ([D006](../../DECISOES.md));
  3. Aprovação formal de `D006`;
  4. Confirmação da sequência `1A → 1B → 1C → 1D` (ou `1C` antes de `1B`);
  5. Eventual antecipação de `P14` e revisão de `orientation`/`maskable` no `manifest.json` (`N08`).
- **Recomendação de sequência:** iniciar pela **Subcampanha 1A** (armazenamento com erro visível + backup completo e restauração retrocompatível) para proteger imediatamente os dados dos leitores antes de qualquer migração de IDs ou catálogo na **1B**.

## 6. Verificação de Integridade Git

Comandos executados após os commits finais para comprovar ausência de modificações em produção:

```text
> git diff --stat main...HEAD -- index.html sw.js manifest.json poemas.json README.md icons
(saída vazia — zero alterações em arquivos de produção)

> git diff --name-only main...HEAD
docs/ARQUITETURA.md
docs/BACKLOG.md
docs/DECISOES.md
docs/PLANO-DIRETOR.md
docs/VISAO-DO-PROJETO.md
docs/campanhas/ONDA-00/BASELINE-TESTES.md
docs/campanhas/ONDA-00/DIAGNOSTICO.md
docs/campanhas/ONDA-00/PLANO-ONDA-01.md
docs/campanhas/ONDA-00/RELATORIO-FINAL.md
tests/.gitignore
tests/audit/catalog-audit.mjs
tests/e2e/01-inicializacao.spec.js
tests/e2e/02-catalogo.spec.js
tests/e2e/03-ids-grifos.spec.js
tests/e2e/04-backup.spec.js
tests/e2e/05-armazenamento.spec.js
tests/e2e/06-pwa.spec.js
tests/e2e/07-acessibilidade.spec.js
tests/e2e/08-leitura.spec.js
tests/e2e/09-cartao.spec.js
tests/e2e/10-voz-copia.spec.js
tests/e2e/helpers.mjs
tests/fixtures/backup-legado-ficticio.json
tests/fixtures/poema-ficticio.json
tests/fixtures/poema-recuado.json
tests/fixtures/poema-sombreado.json
tests/package-lock.json
tests/package.json
tests/playwright.config.js
tests/server/serve.mjs
```

### Como revisar localmente
```powershell
git log --oneline main..onda-00/consolidacao-auditoria
git diff main...onda-00/consolidacao-auditoria
```

## 7. Onda 00-R — Verificações Pré-publicação e Bloqueio de Push

Em 2026-12-10, antes da publicação da branch para revisão independente, foram verificados: `git fsck --no-dangling` sem erros; ausência de alterações em produção; ausência de `node_modules/`, `output/`, `test-results/` e `playwright-report/` no índice Git; ausência de credenciais, segredos ou caminhos absolutos locais no diff; árvore de trabalho limpa; e reexecução integral da auditoria e dos `23/23` testes Playwright (`38,6s`). O comando `git push -u origin onda-00/consolidacao-auditoria` foi bloqueado por **HTTP 403** (`remote: Permission to Digitton/pasargada.git denied to geapaufmt`), permanecendo a branch e `main` inalteradas no remoto.

## 8. Encerramento da Onda 00

Onda 00 **aceita documentalmente** (revisão independente do ChatGPT: conferência dos **44** itens efetivos do backlog com o Plano Diretor e integridade SHA-256 de [PLANO-DIRETOR.md](../../PLANO-DIRETOR.md) e [VISAO-DO-PROJETO.md](../../VISAO-DO-PROJETO.md)) e **validada pelo executor** mediante nova execução da auditoria estática e da suíte Playwright em `2026-12-11` (**23/23 aprovações**, `33,9s`). Ressalva explícita: os scripts de teste em `tests/` e sua execução **não** foram auditados independentemente pelo ChatGPT.
