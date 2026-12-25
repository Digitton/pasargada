# Onda 01A — Registro de Testes de Aceitação e Regressão

## 1. Ambiente e Comando de Execução

- **Navegador:** Google Chrome `158.0.8127.109` (`channel: 'chrome'`, `locale: 'pt-BR'`)
- **Ferramentas:** `@playwright/test@1.65.2`, `axe-core@4.14.1`, Node `v24.19.0`
- **Execução:** `cd tests; npm run audit; npx playwright test`
- **Duas passagens consecutivas finais (após versão definitiva do código e dos testes):**
  - **Passagem 1:** `npm run audit` OK (`320` catálogo, `13` embutidos, `330` união, `18` autores) + Playwright **35/35 passou** (`52,1s`).
  - **Passagem 2:** `npm run audit` OK (mesmos números) + Playwright **35/35 passou** (`54,1s`).

## 2. Matriz dos 16 Cenários Obrigatórios

| # | Cenário obrigatório (§5) | Spec / Teste(s) | Passagem 1 | Passagem 2 |
|---|---|---|---|---|
| 1 | Exportação completa de todas as categorias (`v2` + `contexto_migracao`) | `11-backup-exportacao.spec.js` (`@aceite-P01`), `04-backup.spec.js` | Passou | Passou |
| 2 | Round-trip em contexto de navegador limpo (outro dispositivo) | `04-backup.spec.js` (`@aceite-P01`) | Passou | Passou |
| 3 | Restauração de backup legado (`v1`) | `04-backup.spec.js` (`@aceite-P01`), `12-backup-restauracao.spec.js` | Passou | Passou |
| 4 | Restauração via arquivo e via colagem | `04-backup.spec.js` (`@aceite-P01`), `12-backup-restauracao.spec.js` | Passou | Passou |
| 5 | Mesclagem com dados existentes (sem sobrescrever preferências) | `12-backup-restauracao.spec.js` (`@aceite-P01`) | Passou | Passou |
| 6 | Substituição mediante confirmação explícita | `12-backup-restauracao.spec.js` (`@aceite-P01`) | Passou | Passou |
| 7 | Conflitos de anotações e poemas pessoais e resolução | `12-backup-restauracao.spec.js` (`@aceite-P01`) | Passou | Passou |
| 8 | Preservação de seções ausentes em backups legados | `12-backup-restauracao.spec.js` (`@aceite-P01`) | Passou | Passou |
| 9 | Malformados, versão `99`, tipos incompatíveis, `__proto__`/`constructor`, `>5 MB`, XSS e backup no importador de poemas | `13-backup-validacao.spec.js` (`@aceite-P01`) | Passou | Passou |
| 10 | Erros de leitura/escrita do `localStorage`, quarentena de corrompidos e notas em memória + retry | `05-armazenamento.spec.js` (`@aceite-P05`, `@baseline`), `14-armazenamento-falhas.spec.js` | Passou | Passou |
| 11 | `QuotaExceededError` em etapas da restauração (journal, alvo com rollback e falha dupla) | `14-armazenamento-falhas.spec.js` (`@aceite-P01`) | Passou | Passou |
| 12 | Recuperação após restauração interrompida, journal `versao: 99`, abas e lock | `14-armazenamento-falhas.spec.js` (`@aceite-P01`) | Passou | Passou |
| 13 | Preservação de registros órfãos (exportação, restauração, remoção) | `11-backup-exportacao.spec.js`, `12-backup-restauracao.spec.js`, `15-poemas-pessoais.spec.js` | Passou | Passou |
| 14 | Remoção segura de poemas pessoais, lixeira local, restauração e aborto em falha | `15-poemas-pessoais.spec.js` (`@aceite-N03`) | Passou | Passou |
| 15 | Compatibilidade com as 8 chaves legadas e downgrade (`legacy-index` = `f001a93`) | `16-compat-legado.spec.js` (`@aceite-P01`) | Passou | Passou |
| 16 | Ausência de regressões nas demais funcionalidades (`@baseline` e `@achado` ainda abertos) | `01`, `02`, `03`, `06`, `07`, `08`, `09`, `10` (21 testes restantes) | Passou | Passou |

## 3. Testes Invertidos (Conforme D008 / D013)

- `04-backup.spec.js`: `@achado-P01` → `@aceite-P01` (exige round-trip completo `v2` e restauração legada `v1`).
- `05-armazenamento.spec.js`: `@achado-P05` → `@aceite-P05` (exige reversão de favorito/grifo, erro visível e nota em memória com retry/cópia).
- Permanecem intactos como `@achado-…`: `P02`, `P03`, `P04`, `P06`, `P07`, `P08`, `P09`, `P10`, `P13`, `P14`, `N01`, `N03` (sombreamento do catálogo), `N04` (badge contando órfãos) e `N05`.

## 4. Falhas Ocorridas Durante o Desenvolvimento (e Correções)

Nenhuma falha de produção foi encontrada nas validações finais; as três ocorrências abaixo ocorreram nos próprios helpers/mocks de teste e foram corrigidas antes das duas execuções finais:

1. **`helpers.mjs` — `seedStorage()` (1ª execução, 4 falhas em `11`, `12`×2, `16`):** `seedStorage` aguardava `#count-poemas` igual a `expectedCount` (`331`) *antes* de gravar os dados no `localStorage`, causando timeout. **Correção:** aguardar `'330'` antes de semear e `expectedCount` após o `reload()`.
2. **`14-armazenamento-falhas.spec.js` — passo `(b)` (1ª execução, 1 falha):** o mock de falha do passo `(b)` lançava `QuotaExceededError` em *todas* as gravações de `pasargada_notes_v1`, inclusive durante o rollback automático. O aplicativo corretamente detectou falha dupla e preservou o journal. **Correção:** falhar apenas na 1ª tentativa em `pasargada_notes_v1` para testar o rollback bem-sucedido no passo `(b)`, mantendo a falha dupla dedicada no passo `(c)`.
3. **`helpers.mjs` — serialização de strings em `seedStorage()` (2ª execução, 4 falhas em `11`, `12`×2, `16`):** `seedStorage` gravava strings simples como `'escuro'` / `'claro'` sem `JSON.stringify`, levando o validador estrito da `1A` a classificá-las corretamente como JSON corrompido (`'corrupt'`), preservando-as e usando fallback `'sepia'`. **Correção:** serializar sempre com `JSON.stringify(v)`, reservando o formato `{ __raw: '...' }` para valores intencionalmente corrompidos/brutos nos testes de falha.

## 5. Limitações

- Simulação de `QuotaExceededError` realizada via interceptação de `Storage.prototype.setItem`/`removeItem` (não preenchendo fisicamente a quota real de ~5 MiB do Chrome).
- Teste de concorrência entre abas realizado com duas páginas no mesmo contexto Playwright em ambiente desktop (sem teste em dispositivos móveis reais ou abas suspensas pelo sistema operacional).
- Execução apenas em Google Chrome desktop; nenhuma auditoria independente pelo ChatGPT foi realizada ainda sobre o código e os testes da `1A`/`1A-R`.

## 6. Revisão `1A-R` — Regressão e Endurecimento

- **Duas passagens consecutivas finais (após endurecimento `1A-R` e correção dos 3 testes):**
  - **Passagem 1 (`task-502`):** `npm run audit` OK (`320` catálogo, `13` embutidos, `330` união, `18` autores) + Playwright **46/46 passou** (`1.8m`).
  - **Passagem 2 (`task-506`):** `npm run audit` OK (mesmos números) + Playwright **46/46 passou** (`1.4m`).

### Matriz dos 11 Cenários Adicionais da `1A-R`

| # | Cenário obrigatório `1A-R` | Spec / Teste | Passagem 1 | Passagem 2 |
|---|---|---|---|---|
| 1 | Restauração concorrente e recuperação do journal (TTL unificado `15 s`) | `17-revisao-1a-r-concorrencia.spec.js` (`@regressao-1AR`) | Passou | Passou |
| 2 | Alteração de dados entre prévia e aplicação | `17-revisao-1a-r-concorrencia.spec.js` (`@regressao-1AR`) | Passou | Passou |
| 3 | Falhas na finalização do journal (tombstone mínimo + retry) | `17-revisao-1a-r-concorrencia.spec.js` (`@regressao-1AR`) | Passou | Passou |
| 4 | Journal malformado, chave não autorizada e timestamp futuro | `17-revisao-1a-r-concorrencia.spec.js` (`@regressao-1AR`) | Passou | Passou |
| 5 | Exportação e restauração de backup grande (~1,4–1,5 MiB UTF-8) + limite multibyte `10 MiB` | `18-revisao-1a-r-integridade.spec.js`, `13-backup-validacao.spec.js` | Passou | Passou |
| 6 | Mesclagem que ultrapassa limites de validação (`2.000` poemas) | `18-revisao-1a-r-integridade.spec.js` (`@regressao-1AR`) | Passou | Passou |
| 7 | Preservação da lixeira no backup `v2`, merge FIFO `20` e falha parcial | `18-revisao-1a-r-integridade.spec.js` (`@regressao-1AR`) | Passou | Passou |
| 8 | Round-trip de `contexto_migracao` em múltiplos ciclos `export → restore → export` | `18-revisao-1a-r-integridade.spec.js` (`@regressao-1AR`) | Passou | Passou |
| 9 | Preservação de anotações não salvas com alerta de divergência | `17-revisao-1a-r-concorrencia.spec.js` (`@regressao-1AR`) | Passou | Passou |
| 10 | Colisão entre IDs de poemas oficiais e pessoais | `18-revisao-1a-r-integridade.spec.js` (`@regressao-1AR`) | Passou | Passou |
| 11 | Propriedades extras legadas + compatibilidade `v1`, `v2` antigo e `legacy-index` | `18-revisao-1a-r-integridade.spec.js` (`@regressao-1AR`) | Passou | Passou |

### Falhas na 1ª Execução da `1A-R` (todas nos testes; corrigidas antes das passagens finais)

1. `14-armazenamento-falhas.spec.js`: timeout padrão de `10 s` venceu antes do novo TTL unificado de `15 s` na recuperação pós-reload (ajustado para `{ timeout: 20000 }`).
2. `17-revisao-1a-r-concorrencia.spec.js`: `window.__faultPlan` ainda estava ativo durante o `localStorage.setItem` simulado da outra aba (limpo antes da simulação).
3. `18-revisao-1a-r-integridade.spec.js`: o teste inicial gravava `~1,32 MB` numa única nota acima de `MAX_NOTE_LEN` (`100.000`), corretamente quarentenada pela aplicação (ajustado para `16` notas válidas de `~88 KB`).

### Verificação Pontual de Encerramento da `1A-R` (commit `db8f840`)

- Adicionado teste em `17-revisao-1a-r-concorrencia.spec.js`: `@regressao-1AR reload após falha dupla de limpeza do journal não desfaz restauração concluída nem sobrescreve edições posteriores`.
- Execução (`task-604`): `npm run audit` OK + Playwright **47/47 passou (`1.6m`)**.
