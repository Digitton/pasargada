# Onda 01C — Testes de Aceitação e Regressão

## 1. Ambiente e Execuções Finais Consecutivas

- **Navegador:** Google Chrome desktop (`channel: 'chrome'`, `locale: 'pt-BR'`)
- **Ferramentas:** `@playwright/test@1.65.2`, `axe-core@4.14.1`, Node `v24.19.0`
- **Commit dos testes:** `5fc54a5` (`Onda 01C: testes de aceitação e regressão de offline, fontes, SW e manifest`)
- **Comando executado em `tests/`:** `npm run audit; npx playwright test` (duas execuções consecutivas sem alterações entre elas, `task-747`):
  - **Execução Final 1:** `npm run audit` OK (`13` embutidos, `320` catálogo, `330` união, `18` autores, `3` sobreposições, `0` recuos) + Playwright **55 passed (`1.2m`)**.
  - **Execução Final 2:** `npm run audit` OK (idêntica) + Playwright **55 passed (`1.2m`)**.

> **Declaração sobre dispositivo móvel físico:** não houve teste manual em dispositivo Android/iOS físico nesta campanha (dispositivos físicos indisponíveis no ambiente de execução). A validação de orientação horizontal e ícones maskable foi automatizada em Google Chrome desktop com viewport `844×390` e inspeção visual direta das imagens PNG geradas (`icons/icon-maskable-192.png`, `icons/icon-maskable-512.png` e `tests/output/pwa-offline.png`).

## 2. Matriz dos 15 Cenários Obrigatórios da `1C`

| # | Cenário obrigatório (§5) | Spec / Teste | Execução 1 | Execução 2 |
|---|---|---|---|---|
| 1 | Instalação inicial online (`CORE_ASSETS` + 10 WOFF2 + 4 ícones + `#offline-status`) | `06-pwa.spec.js` (`@baseline @aceite-P04`) | Passou | Passou |
| 2 | Reabertura offline após instalação completa (inclusive `?utm_source=teste`) | `06-pwa.spec.js` (`@baseline @aceite-P04`) | Passou | Passou |
| 3 | Carregamento das fontes locais (`EB Garamond`, `Inter`, `Lora`) sem internet | `06-pwa.spec.js` (`@baseline @aceite-P04`) | Passou | Passou |
| 4 | Geração de cartões de versos PNG offline com fontes locais | `19-pwa-offline-fontes-manifest.spec.js` (`@aceite-P04`) | Passou | Passou |
| 5 | Ausência total de dependências externas de tipografia/CDN | `19-pwa-offline-fontes-manifest.spec.js` (`@aceite-P04`) | Passou | Passou |
| 6 | Preservação de caches de outros aplicativos (`outro-app-na-mesma-origem`, `pasargada-outro-projeto`) | `06-pwa.spec.js` (`@aceite-P06`) | Passou | Passou |
| 7 | Remoção segura dos caches legados (`pasargada-v1..v4`) | `06-pwa.spec.js` (`@aceite-P06`) | Passou | Passou |
| 8 | Atualização da versão antiga publicada (`legacy-index` + `legacy-sw`) para `0.4.0` | `20-pwa-atualizacao-consistencia.spec.js` (`@aceite-P06`) | Passou | Passou |
| 9 | Atualização entre duas versões consecutivas (`0.4.0-1` → `0.4.0-2` com `index-b` + `catalog-marker`) | `06-pwa.spec.js`, `20-pwa-atualizacao-consistencia.spec.js` (`@aceite-P06`) | Passou | Passou |
| 10 | Interrupção/falha HTTP durante atualização (`fail-font`) preservando versão anterior offline | `20-pwa-atualizacao-consistencia.spec.js` (`@aceite-P06`) | Passou | Passou |
| 11 | Incompatibilidade HTML/SW (`html-version-mismatch`) e HTML/catálogo (`catalog-incompatible`) | `20-pwa-atualizacao-consistencia.spec.js` (`@aceite-P06`) | Passou | Passou |
| 12 | Atualização com múltiplas abas abertas (aba 1 recarrega; aba 2 não recarrega sozinha) | `20-pwa-atualizacao-consistencia.spec.js` (`@aceite-P06`) | Passou | Passou |
| 13 | Preservação integral dos dados pessoais durante atualizações | `20-pwa-atualizacao-consistencia.spec.js` (`@aceite-P06`) | Passou | Passou |
| 14 | Proteção de anotações não salvas e restauração ativa durante atualização | `20-pwa-atualizacao-consistencia.spec.js` (`@aceite-P06`) | Passou | Passou |
| 15 | Validação do `manifest.json`, ícones `any`/`maskable`, área segura, versão `0.4.0` e orientação horizontal | `19-pwa-offline-fontes-manifest.spec.js` (`@aceite-N08`) | Passou | Passou |

## 3. Testes de Caracterização Invertidos (`D008` / `D013`)

Em [tests/e2e/06-pwa.spec.js](../../../tests/e2e/06-pwa.spec.js):
- `@achado-P04` → **`@aceite-P04`** (exige precache das 10 fontes WOFF2 locais, zero Google Fonts e carregamento real offline).
- `@achado-P06` → **`@aceite-P06`** (exige preservação de caches alheios, limpeza apenas de `pasargada-app-*` antigos e `pasargada-v1..v4`, ativação controlada via banner e consistência atômica entre HTML e catálogo).
- Em `19-pwa-offline-fontes-manifest.spec.js`, incluída a marca **`@aceite-N08`**.
- Permanecem intactos como `@achado-…`: `P02`, `P03`, `P07`, `P08`, `P09`, `P10`, `P13`, `P14`, `N01`, `N03` (sombreamento), `N04` (badge de órfãos) e `N05`.
- Ajustes de isolamento em testes existentes: `test.use({ serviceWorkers: 'block' })` adicionado em `02-catalogo.spec.js` e `03-ids-grifos.spec.js` (para testar variantes de catálogo sem SW cache-first), limpeza de SW/caches antes de `legacy-index` em `18-revisao-1a-r-integridade.spec.js`, e atualização da asserção `app_versao` para `'0.4.0'` em `11-backup-exportacao.spec.js`.

## 4. Falhas Encontradas Durante o Desenvolvimento (e Correções)

1. **1ª execução (`task-680`, 52/55):**
   - `06-pwa.spec.js:147`: `page.evaluate(() => caches.keys())` rodou durante o reload disparado por `controllerchange` (`Execution context was destroyed`) → ajustado para aguardar `waitForNavigation({ waitUntil: 'load' })` e `waitForCatalog(page, '330')`.
   - `09-cartao.spec.js:51`: `openShareModal()` redesenhava o Canvas duas vezes (`12 + 12 = 24` versos no spy) → corrigido em produção (`4b5bcaf`) pré-carregando `CARD_FONT_SPECS` na inicialização e só redesenhando se `!document.fonts.check(spec)`.
   - `11-backup-exportacao.spec.js:58`: asserção `app_versao` ainda esperava `'0.3.0'` → atualizada para `'0.4.0'`.
2. **2ª execução intermediária (`task-703`, 54/55 — bug real de UX):**
   - `05-armazenamento.spec.js:23`: o evento assíncrono `OFFLINE_READY` sobrescreveu o toast de erro ativo (`toast-error`) com *"Aplicativo pronto para uso offline (v0.4.0)"* → corrigido em produção (`c0bc07e`).
3. **3ª execução intermediária (`task-730`, R1: 54/55, R2: 55/55 — mesmo bug real em toast não-erro):**
   - `10-voz-copia.spec.js:50`: `OFFLINE_READY` sobrescreveu o toast ativo *"Poema copiado"* → guarda generalizada em produção (`703d704`) para não sobrescrever nenhum toast já visível (`els.toast.classList.contains('show')`).

## 5. Encerramento da `1C` — Integridade SHA-256, Aba Antiga de 1ª Visita e Portabilidade (`7ac8bc3`)

Foram preservados os **55 testes existentes** e adicionados **4 novos testes** em [21-release-integridade-portabilidade.spec.js](../../../tests/e2e/21-release-integridade-portabilidade.spec.js):

| # | Teste adicionado | Tag | Execução 1 | Execução 2 |
|---|---|---|---|---|
| 56 | SW rejeita combinação de arquivos estruturalmente válidos de versões diferentes (catálogo ou HTML com hash SHA-256 divergente) | `@aceite-P06` | Passou | Passou |
| 57 | Aba antiga aberta desde a 1ª visita exibe aviso quando outra aba ativa nova versão, preserva nota não salva e atualiza offline ao recarregar | `@aceite-P06` | Passou | Passou |
| 58 | Portabilidade do aplicativo na raiz da origem (`http://localhost:4174/`) e em subdiretório (`/pasargada/`) | `@aceite-P04 @aceite-N08` | Passou | Passou |
| 59 | Script `release-integrity.mjs` valida integridade e gera staging apenas com produção e licenças (sem `tests/`, `docs/`, `.github/` ou `README.md`) | `@aceite-N07` | Passou | Passou |

- **Duas execuções consecutivas finais (`task-800`):**
  - Comando em `tests/`: `npm run audit; npm run check-release; npx playwright test`
  - **Execução 1:** `npm run audit` OK (`13` embutidos, `320` catálogo, `330` união, `18` autores, `3` sobreposições, `0` recuos) + `npm run check-release` OK (`v0.4.0 | 18 CORE_ASSETS com SHA-256 | 3 licenças OFL | 21 arquivos na allowlist de publicação`) + Playwright **59 passed (`1.5m`)**.
  - **Execução 2:** `npm run audit` OK (idêntica) + `npm run check-release` OK (idêntica) + Playwright **59 passed (`1.3m`)**.
- **Verificações manuais pendentes em Android real:** listadas integralmente em [PUBLICACAO-E-OPERACAO.md](../../PUBLICACAO-E-OPERACAO.md) §6.
