# Onda 01C — Estratégia Offline e Atualizações do Service Worker

## 1. Princípios da Arquitetura Adotada

O Pasárgada usa um **cache versionado atômico e isolado** (`pasargada-app-<CACHE_VERSION>`):

1. **Isolamento de origem compartilhada (`P06`):** em `https://digitton.github.io/pasargada/`, o `Cache Storage` pertence a toda a origem `digitton.github.io`. O `sw.js` opera exclusivamente sobre:
   - `CACHE_NAME` ativo (`pasargada-app-0.4.0-1`);
   - caches antigos do namespace `pasargada-app-*`; e
   - a lista explícita de nomes legados `['pasargada-v1', 'pasargada-v2', 'pasargada-v3', 'pasargada-v4']`.
   Qualquer outro cache da mesma origem (ex.: `outro-app-na-mesma-origem`, `pasargada-outro-projeto`) jamais é lido, gravado ou apagado.
2. **Escopo estrito de interceptação:** `fetch` só intercepta requisições `GET` cuja origem seja idêntica à do aplicativo e cujo `pathname` comece com `new URL(self.registration.scope).pathname` (`/pasargada/`).
3. **Consistência entre versões (sem mistura HTML/catálogo):** todos os 18 recursos essenciais (`./`, `./index.html`, `./poemas.json`, `./manifest.json`, 4 ícones e 10 fontes WOFF2) são servidos em modo **cache-first** exclusivamente a partir do `CACHE_NAME` ativo, com `{ ignoreSearch: true }` (`N09`). Assim, `index.html` e `poemas.json` pertencem sempre à mesma versão publicada.
4. **Instalação verificada e atômica (`N10`):**
   - Cada recurso de `CORE_ASSETS` é buscado com `new Request(url, { cache: 'reload' })` para contornar o cache HTTP padrão do GitHub Pages (`max-age=600`).
   - Rejeita respostas não-`200` ou opacas (`type === 'opaque'`).
   - Valida a meta `pasargada-app-version` em `./` e `./index.html` (quando presente, deve coincidir com `APP_VERSION` do `sw.js`), a estrutura mínima de `poemas.json` e a presença de `name` em `manifest.json`.
   - **Verificação criptográfica SHA-256 de release (`CORE_ASSET_HASHES`):** além da validação estrutural, todos os 18 recursos de `CORE_ASSETS` têm digest SHA-256 declarado em `sw.js` (normalizado `\r\n` → `\n` para arquivos de texto, bruto para binários) e conferido via `crypto.subtle.digest('SHA-256', ...)`. Assim, arquivos estruturalmente válidos pertencentes a versões diferentes são rejeitados automaticamente. O manifesto de hashes é gerado/verificado por `tests/audit/release-integrity.mjs` (`npm run sync-release` / `npm run check-release`).
   - Em qualquer falha de rede, HTTP, validação ou integridade SHA-256, o cache parcial `CACHE_NAME` é imediatamente excluído e o evento `install` falha — mantendo a versão anterior intacta e operacional offline.

## 2. Transição da Produção Atual (`pasargada-v4`) vs. Atualizações Futuras (`0.4.0+`)

| Cenário | Comportamento no `install` | Comportamento no `activate` |
|---|---|---|
| **Primeira visita (sem cache)** | Baixa e valida todos os 18 recursos; entra em `waiting`→`active` | `clients.claim()`, emite `OFFLINE_READY` e app exibe toast *"Aplicativo pronto para uso offline"* |
| **Transição única da produção legada (`pasargada-v1..v4` sem nenhum `pasargada-app-*`)** | Como o `index.html` legado em produção não envia `SKIP_WAITING`, o `sw.js` executa `self.skipWaiting()` automaticamente após validar todos os 18 recursos | Remove `pasargada-v1..v4`, preserva caches alheios, reivindica clientes e emite `OFFLINE_READY` (o `index.html` legado apenas mostra seu banner sem recarregar à força) |
| **Atualização entre versões novas (`pasargada-app-*` já existe)** | **Não** chama `self.skipWaiting()`. Permanece em `waiting` até confirmação explícita do usuário | Ao receber `{ type: 'SKIP_WAITING' }`, ativa, remove somente `pasargada-app-*` antigos e legados, reivindica clientes e emite `OFFLINE_READY` |

## 3. Proteção de Múltiplas Abas, Anotações Não Salvas e Restaurações

- **Aba que clicou em *Atualizar agora*:**
  1. Se `ownJournalId !== null || isLockedByOtherTab()` → bloqueia e alerta para aguardar a conclusão da restauração de dados.
  2. Se `state.unsavedNotes.size > 0` → bloqueia e alerta para salvar ou copiar as anotações antes de atualizar (texto em memória permanece intacto).
  3. Caso seguro → envia `{ type: 'SKIP_WAITING' }` ao `waitingWorker` e recarrega ao receber `controllerchange`.
- **Demais abas abertas:**
  - `userRequestedUpdate` permanece `false`. Quando `controllerchange` dispara porque outra aba ativou a atualização, **a segunda aba nunca recarrega automaticamente**; apenas atualiza `#update-banner` com *"Nova versão ativada. Recarregue quando terminar para usar a versão mais recente."*
- **Dados pessoais (`localStorage`):** o Service Worker nunca lê, escreve, limpa ou migra nenhuma chave do `localStorage`.

## 4. Efeito do Cache HTTP do GitHub Pages

O GitHub Pages serve arquivos estáticos com `Cache-Control: max-age=600` (10 minutos). Sem `{ cache: 'reload' }`, um novo `sw.js` instalado dentro dessa janela poderia capturar `index.html` ou `poemas.json` antigos do cache HTTP do navegador e congelá-los sob o novo `CACHE_NAME`. Com `new Request(url, { cache: 'reload' })`, cada instalação/atualização revalida todos os recursos essenciais diretamente na origem. *(Nota: em produção real, a checagem de atualização do próprio `sw.js` continua sujeita ao limite HTTP do navegador, que normalmente ignora cache acima de 24 h para scripts de SW e revalida ao chamar `reg.update()`.)*

## 5. Garantias e Limitações

- **Garantias:** isolamento de caches alheios na origem; consistência atômica entre HTML, catálogo, ícones e fontes; preservação da versão anterior em falha parcial; ausência de recarga forçada em abas secundárias ou com notas não salvas; sinalização explícita de prontidão offline (`#offline-status` e mensagem `SW_STATUS`/`OFFLINE_READY`).
- **Limitações:**
  1. Se um arquivo for atualizado em `main` **sem** incrementar `CACHE_VERSION` em `sw.js`, clientes já instalados continuarão servindo a versão anterior em cache (disciplina de release obrigatória, documentada em [README.md](../../../README.md)).
  2. Como `./` e `./index.html` são pré-cacheados separadamente como chaves canônicas, o `Cache Storage` armazena aproximadamente `1,55 MiB` descompactados (vs. `1,28 MiB` de arquivos únicos).
  3. Na transição única do `index.html` legado (`f001a93`), se o usuário recarregar após o novo SW assumir automaticamente, o app passa diretamente para `0.4.0` preservando todos os dados em `localStorage`; porém, durante os segundos antes da recarga, a aba legada continua com a UI antiga em memória.
  4. `loadCatalogJson()` só detecta incompatibilidade estrutural quando acessa a rede diretamente (sem SW) ou se o SW não estiver ativo; com SW ativo, a proteção ocorre já na instalação via `verifyAssetResponse()`.
