# Onda 01C — Implementação

## 1. Commits Realizados na Branch `onda-01c/infraestrutura-offline`

Base: `9da2fd837833ad62785f7adaa2104a0e0cc2d0a3` (encerramento da `1A-R` em `onda-01a/protecao-dados`).

| Commit | Escopo | Resumo |
|---|---|---|
| `2be1f12` | `sw.js` | Isolamento prioritário de caches (`P06`), namespace `pasargada-app-*`, lista explícita de caches legados e escopo estrito de `fetch` |
| `a53f706` | `assets/fonts/`, `index.html`, `sw.js` | 10 fontes WOFF2 locais (`EB Garamond`, `Inter`, `Lora` — `latin` e `latin-ext`) + 3 licenças SIL OFL 1.1; remoção do Google Fonts; carregamento de fontes em `openShareModal()` (`P04`) |
| `c26a61c` | `manifest.json`, `icons/`, `sw.js` | Remoção de `orientation: portrait-primary`, adição de `id: "./"`, geração de `icon-maskable-192.png` e `icon-maskable-512.png` (`any` e `maskable` separados) e inclusão no `CORE_ASSETS` (`N08`) |
| `edad745` | `sw.js`, `index.html`, `README.md` | Precache atômico com `cache: 'reload'` e validação (`HTML`/`poemas.json`/`manifest.json`), transição única de `pasargada-v1..v4`, `waiting` + `SKIP_WAITING` entre versões novas, `#offline-status`, proteção de notas/restauração no banner e versionamento coerente `v0.4.0` (`P06`, `N07`, `N09`, `N10`) |
| `4b5bcaf` | `index.html` | Pré-carregamento das fontes de cartão na inicialização e guarda `document.fonts.check()` para evitar redesenho duplo desnecessário em `openShareModal()` |
| `c0bc07e` | `index.html` | Evitar que o toast informativo `OFFLINE_READY` sobrescreva um toast de erro ativo (`toast-error`) |
| `703d704` | `index.html` | Generalizar a guarda para não sobrescrever nenhum toast ativo de ação do usuário com o aviso `OFFLINE_READY` |
| `5fc54a5` | `tests/` | Testes de aceitação e regressão da `1C` (55 testes) |
| `3712dc7` | `docs/` | Documentação inicial da `1C` |
| `2788df2` | `index.html`, `sw.js`, `tests/audit/release-integrity.mjs`, `tests/package.json` | Verificação SHA-256 de todos os `CORE_ASSETS` no `sw.js` (normalização LF para texto), script `release-integrity.mjs` (`--sync`, verificação, `--stage`) e correção de aba antiga aberta desde a 1ª visita (`activeControllerSeen` / `updateActivatedPendingReload`) |
| `6debbe6` | `.github/workflows/deploy-pages.yml` | Workflow de publicação seletiva no GitHub Pages (apenas `_site/` com runtime + licenças + `.nojekyll`, sem `tests/` e `docs/`) |
| `7ac8bc3` | `tests/server/serve.mjs`, `tests/e2e/21-release-integridade-portabilidade.spec.js` | Servidor dual (`/` e `/pasargada/`), recálculo dinâmico de hashes e 4 novos testes de integridade SHA-256, aba antiga de 1ª visita, portabilidade e staging |

*(Os commits de testes e documentação finais são registrados em [RELATORIO-FINAL.md](RELATORIO-FINAL.md).)*

## 2. Alterações por Componente

### 2.1 Service Worker (`sw.js`)
- Constantes explícitas: `APP_VERSION = '0.4.0'`, `CATALOG_SCHEMA_VERSION = 1`, `CACHE_NAMESPACE = 'pasargada-app-'`, `CACHE_VERSION = '0.4.0-1'`, `CACHE_NAME = 'pasargada-app-0.4.0-1'`.
- `LEGACY_CACHE_NAMES = ['pasargada-v1', 'pasargada-v2', 'pasargada-v3', 'pasargada-v4']`.
- `isOwnedCacheKey(key)` garante que apenas caches `pasargada-app-*` (diferentes da versão ativa) e os 4 nomes legados sejam removidos no `activate`.
- `precacheVersionAtomically()` busca todos os 18 itens de `CORE_ASSETS` com `new Request(url, { cache: 'reload' })`, valida status `200`, tipo não opaco, meta `pasargada-app-version`, esquema mínimo de `poemas.json` e `manifest.json`, e **apaga o cache parcial** em qualquer falha.
- `fetch` restrito a `GET` dentro de `self.registration.scope`, servindo **cache-first** exclusivamente do `CACHE_NAME` ativo com `{ ignoreSearch: true }`, fallback de navegação para `./index.html` e sem gravar recursos externos no cache versionado.
- Mensagens: `SKIP_WAITING` (ativação explícita) e `GET_STATUS` / `OFFLINE_READY` (sinalização real de disponibilidade offline).

### 2.2 Aplicação (`index.html`)
- `<meta name="pasargada-app-version" content="0.4.0" />`, `const APP_VERSION = '0.4.0'`, `const CATALOG_SCHEMA_VERSION = 1`, rodapé `#app-version-footer` atualizado dinamicamente para `Pasárgada v0.4.0 • PWA Offline`.
- Remoção total dos 3 `<link>` do Google Fonts e adição das 10 regras `@font-face` locais (`font-display: swap`, `unicode-range` exatos para `latin` e `latin-ext`).
- `CARD_FONT_SPECS` pré-carregado na inicialização e checado em `openShareModal()` antes de agendar redesenho do Canvas.
- `#offline-status` adicionado à seção de saúde do modal de dados.
- `loadCatalogJson()` valida a estrutura mínima de `poemas.json` antes de substituir `state.catalogData`; se incompatível, mantém os poemas em memória e exibe aviso visível (`state.catalogIncompatible`).
- `#update-banner` gerencia `waitingWorker` e `userRequestedUpdate`: bloqueia recarga se houver restauração ativa (`ownJournalId !== null || isLockedByOtherTab()`) ou anotações não salvas (`state.unsavedNotes.size > 0`), e **nunca** recarrega automaticamente outra aba em `controllerchange`.

### 2.3 Manifesto e Ícones (`manifest.json`, `icons/`)
- `orientation` removida (permite modo vertical e horizontal).
- `id: "./"`, `start_url: "./"`, `scope: "./"`, `display: "standalone"`, `background_color: "#F6F1E5"`, `theme_color: "#8B3A2B"`, `lang: "pt-BR"`.
- 4 entradas separadas em `icons`: `icon-192.png` (`any`), `icon-512.png` (`any`), `icon-maskable-192.png` (`maskable`), `icon-maskable-512.png` (`maskable`).
- Ícones maskable gerados a partir do monograma serifado creme **`P`** de `icon-512.png` (sem a moldura externa), fundo `#8b3a2b` *full-bleed*, diagonal do glifo em **`56%`** (muito dentro do círculo seguro de `80%` da especificação W3C/Android).

### 2.4 Versionamento Coerente (`N07`)
| Conceito | Identificador | Onde aparece |
|---|---|---|
| Versão do aplicativo | `0.4.0` | `<meta name="pasargada-app-version">`, `APP_VERSION` (`index.html` e `sw.js`), `#app-version-footer`, `backup.app_versao`, `README.md` |
| Versão do esquema de catálogo | `1` | `CATALOG_SCHEMA_VERSION` (`index.html` e `sw.js`) |
| Versão do esquema de backup | `2` | `BACKUP_SCHEMA_VERSION` (`index.html`), `backup.versao_esquema` |
| Namespace e versão de cache | `pasargada-app-0.4.0-1` | `CACHE_NAMESPACE` + `CACHE_VERSION` (`sw.js`), `README.md` |

`README.md` foi atualizado removendo menções obsoletas a `pasargada-v1`, `101 poemas` e `14 autores`.
