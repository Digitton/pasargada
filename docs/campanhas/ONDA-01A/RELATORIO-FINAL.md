# Onda 01A — Relatório Final (Proteção dos Dados Pessoais)

## 1. Resumo Executivo

A **Subcampanha 1A — Proteção dos Dados Pessoais** foi concluída na branch dedicada `onda-01a/protecao-dados`, criada a partir do commit final da Onda 00 aceita (`497e4e9e2baec17faacc328e1a86dd7232bfe7c9`).

**Declarações obrigatórias de conformidade:**
- **Somente [index.html](../../../index.html) foi alterado em produção** (zero arquivos novos de runtime; `sw.js`, `manifest.json`, `poemas.json`, `README.md` e `icons/` intactos).
- **Nenhum push, merge em `main` ou publicação foi realizado.**
- **A Subcampanha `1C` não foi iniciada.**
- **Pré-requisito de publicação ([D010](../../DECISOES.md#d010--antecipa%C3%A7%C3%A3o-da-corre%C3%A7%C3%A3o-isolada-de-caches-alheios-p06-antes-de-publicar-em-produ%C3%A7%C3%A3o)):** esta entrega **não deve ser publicada em produção** antes da correção isolada da exclusão indevida de caches alheios em `sw.js` (`P06`).
- **Os itens `B010` e `B011` constam como *"Em revisão (implementação concluída na 1A)"***, aguardando revisão independente.

## 2. Identificação Git e Commits da 1A

| Campo | Registro |
|---|---|
| Commit-base (Onda 00 aceita) | `497e4e9e2baec17faacc328e1a86dd7232bfe7c9` (`onda-00/consolidacao-auditoria`) |
| Branch da 1A | `onda-01a/protecao-dados` (local; sem push) |
| Commits anteriores ao relatório final | `4614a8d` (escopo/formato), `dfaecbc` (armazenamento verificado), `38dbe3e` (backup/restauração/recuperação), `3fc0d29` (gestão de poemas pessoais), `200496e` (testes de aceitação e regressão) |
| Commit documental final | `Onda 01A: documentação, decisões e backlog` (contém este relatório) |

## 3. Entregáveis em `docs/`

- [docs/campanhas/ONDA-01A/ESCOPO.md](ESCOPO.md)
- [docs/campanhas/ONDA-01A/FORMATO-BACKUP.md](FORMATO-BACKUP.md)
- [docs/campanhas/ONDA-01A/IMPLEMENTACAO.md](IMPLEMENTACAO.md)
- [docs/campanhas/ONDA-01A/TESTES.md](TESTES.md)
- [docs/campanhas/ONDA-01A/RELATORIO-FINAL.md](RELATORIO-FINAL.md)
- Atualizações em [docs/DECISOES.md](../../DECISOES.md) (`D013–D015`), [docs/ARQUITETURA.md](../../ARQUITETURA.md) (§6) e [docs/BACKLOG.md](../../BACKLOG.md) (`B010`, `B011`, nota parcial de `N03`).

## 4. Critérios de Encerramento (§8) e Evidências

| Critério | Evidência |
|---|---|
| Backup completo (`v2`) restaurável em outro contexto de navegador | `04-backup.spec.js` (`@aceite-P01`), `11-backup-exportacao.spec.js`, `12-backup-restauracao.spec.js` |
| Backups legados (`v1`) aceitos por arquivo e colagem | `04-backup.spec.js` (`@aceite-P01`), `12-backup-restauracao.spec.js` |
| Fim das falsas confirmações de salvamento | `05-armazenamento.spec.js` (`@aceite-P05`), `14-armazenamento-falhas.spec.js` |
| Restauração inválida ou interrompida sem perda silenciosa | `13-backup-validacao.spec.js`, `14-armazenamento-falhas.spec.js` (journal, rollback, falha dupla, journal v99) |
| Registros conflitantes e órfãos preservados | `11-backup-exportacao.spec.js`, `12-backup-restauracao.spec.js`, `15-poemas-pessoais.spec.js` |
| Os 16 cenários obrigatórios e regressão documentados | [TESTES.md](TESTES.md): **35/35 passou** em 2 execuções consecutivas (`52,1s` e `54,1s`) + `npm run audit` inalterado |

## 5. Limitações e Riscos Remanescentes

- Quota simulada por injeção em `Storage.prototype` e abas simuladas no mesmo contexto desktop do Chrome.
- `localStorage` não dispõe de lock distribuído rígido entre abas (*last-write-wins* residual fora da janela do journal).
- Journal exige `~2×` o tamanho das chaves afetadas durante a restauração.
- Sombreamento do catálogo por poemas pessoais importados (`N03`), IDs estáveis (`P03`), `poemas.json` como fonte única (`P02`/`N02`), offline/SW (`P04`/`P06`/`N08`) e acessibilidade (`P08`/`N13`) permanecem para suas respectivas subcampanhas (`1C`, `1B`, `1D`).
- Reverter o código **não** restaura dados já sobrescritos no navegador; apenas mantém compatibilidade de leitura das 8 chaves legadas.

## 6. Verificação de Integridade Git

```text
> git diff --stat 497e4e9e2baec17faacc328e1a86dd7232bfe7c9...HEAD -- sw.js manifest.json poemas.json README.md icons
(saída vazia — nenhum arquivo excluído foi alterado)
```

### Como revisar localmente
```powershell
git log --oneline 497e4e9e2baec17faacc328e1a86dd7232bfe7c9..onda-01a/protecao-dados
git diff 497e4e9e2baec17faacc328e1a86dd7232bfe7c9...onda-01a/protecao-dados
```

## 7. Adendo — Revisão e Endurecimento `1A-R`

A revisão complementar `1A-R` foi executada na mesma branch `onda-01a/protecao-dados` (preservando os commits `4614a8d` → `bd8d0de`) e documentada integralmente em [REVISAO-1A-R.md](REVISAO-1A-R.md).

- **Commits `1A-R`:** `918b77b` (concorrência, journal, prévia e recuperação), `87691d1` (integridade de backup, lixeira, metadados e preservação pessoal), `feebb5b` (testes de regressão `1A-R`), `1814c62` (documentação `1A-R`), `db8f840` (correção pontual contra rollback indevido em falha dupla de limpeza do journal + teste de regressão) e commit de encerramento documental da `1A-R`.
- **Resultado da verificação `1A-R`:** `npm run audit` inalterado + Playwright **46/46 passou** em 2 execuções consecutivas (`1.8m` e `1.4m`) e, após a correção pontual `db8f840`, **47/47 passou** (`1.6m`).
- **Status:** avaliação documental favorável pelo ChatGPT (sem auditoria independente do código/execução pelo ChatGPT); **publicado em produção na `v0.4.0`** (merge `7b403a0e93c9fd5b9d59d9fd1f0ce9e7357c72e4`, workflow [`51812871013`](https://github.com/Digitton/pasargada/actions/runs/51812871013)) em `https://digitton.github.io/pasargada/` em conjunto com a `1C` (bloqueio de `D010` resolvido). Verificações ao vivo pós-publicação: **8/8 OK**, incluindo preservação das 8 chaves legadas e remoção segura de `pasargada-v4` sem afetar caches alheios.
