# Pasárgada — Guia de Publicação, Operação e Reversão

> Este documento define o procedimento oficial de publicação, verificação de integridade e reversão do Pasárgada no GitHub Pages.
> **Situação atual:** última versão publicada em produção é **`v0.4.0`** (merge `7b403a0`, workflow `51812871013`). A candidata **`v0.4.1`** (`1C-M` + `1C-R`) encontra-se **apenas em branch local**, aguardando revisão e autorização antes de qualquer merge ou publicação.

## 1. Estratégia de Publicação no GitHub Pages

O repositório mantém `tests/` e `docs/` versionados em `main` (conforme `D006`), porém **não** os publica no site.

- **Workflow configurado:** [.github/workflows/deploy-pages.yml](../.github/workflows/deploy-pages.yml)
  - Acionado em `push` para `main` e `workflow_dispatch`.
  - Ambiente único: `github-pages` (sem ambientes remotos separados de `DEV` e `PROD`).
  - Executa `node tests/audit/catalog-audit.mjs`.
  - Obtém o `sw.js` da **última publicação com sucesso** (nunca presume que `HEAD~1` foi publicado).
  - Executa `node tests/audit/release-integrity.mjs --stage _site --baseline-sw _published-sw.js --require-published-baseline`.
  - Publica exclusivamente a pasta `_site` (21 arquivos + `.nojekyll`): `index.html`, `poemas.json`, `manifest.json`, `sw.js`, 4 ícones em `icons/`, 10 fontes `.woff2` em `assets/fonts/` e as **3 licenças `SIL OFL 1.1`** em `assets/fonts/licenses/`.
  - **Excluídos do artefato publicado:** `tests/`, `docs/`, `.github/`, `.git/`, `README.md` e o arquivo temporário `_published-sw.js`.
- **Fonte do GitHub Pages:** *Settings → Pages → Build and deployment* → **Source: GitHub Actions** (já configurado e validado na publicação da `v0.4.0`).

## 2. Resolução do Erro `HTTP 403` no Push

Na tentativa inicial de push da Onda 00-R, o Git retornou `HTTP 403` (`Permission to Digitton/pasargada.git denied to geapaufmt`) porque o GitHub CLI / credential manager estava autenticado na conta `geapaufmt`, sem permissão de escrita em `Digitton/pasargada`.

**Resolução aplicada e validada na publicação da `v0.4.0`:**
1. Autenticar a conta proprietária **`Digitton`** (`admin: true`, `push: true`) no GitHub CLI:
   ```powershell
   gh auth login
   gh auth status
   ```
2. Vincular o helper de credenciais do Git ao GitHub CLI:
   ```powershell
   gh auth setup-git
   ```
3. Confirmar `Digitton` como conta ativa antes de qualquer `git push origin main`.

## 3. Verificação contra a Última Versão Publicada (`1C-R`)

Para impedir a publicação de recursos alterados reutilizando o mesmo `CACHE_VERSION` (defeito reproduzido na simulação da `v0.4.0`), `tests/audit/release-integrity.mjs` compara a lista `CORE_ASSETS` e os hashes `CORE_ASSET_HASHES` atuais com o `sw.js` da **última publicação com sucesso**:

- **No CI (`.github/workflows/deploy-pages.yml`):**
  1. Consulta a API `GET /repos/<repo>/deployments?environment=github-pages&per_page=10` (permissão `deployments: read`) e localiza o deployment mais recente com status `success`.
  2. Baixa `sw.js` do SHA daquele deployment (`_published-sw.js`).
  3. Caso não haja deployment anterior consultável, faz fallback explícito para `https://digitton.github.io/pasargada/sw.js`.
  4. Exige a comparação com `--require-published-baseline` (falha fechado se não houver referência).
- **Na validação local (`cd tests`):**
  - Padrão (`npm run check-release`): consulta `https://digitton.github.io/pasargada/sw.js` (`cache: 'no-store'`).
  - Referência explícita por arquivo ou URL:
    ```powershell
    node audit/release-integrity.mjs --baseline-sw <caminho-ou-url> --require-published-baseline
    ```
  - Referência explícita por ref Git (apenas quando o operador souber exatamente qual commit foi publicado):
    ```powershell
    node audit/release-integrity.mjs --baseline-git-ref <sha-ou-tag-publicada>
    ```
  - Modo estritamente offline/diagnóstico: `--skip-published-check`.
- **Regras de bloqueio e permissão:**
  - **Bloqueia (exit 1):** se qualquer recurso for adicionado, removido, reordenado ou tiver hash SHA-256 diferente **enquanto `CACHE_VERSION` permanecer igual ao da última publicação**.
  - **Permite (exit 0):** alterações exclusivamente em `docs/`, `tests/` ou `README.md`, ou republicação idêntica (0 diferenças em `CORE_ASSETS`), mesmo com o mesmo `CACHE_VERSION`.
  - **Permite (exit 0):** mudanças em `CORE_ASSETS` acompanhadas de novo `CACHE_VERSION` e `npm run sync-release`.
  - **Garantia de somente leitura:** a verificação (`check-release`) **nunca** modifica `sw.js` nem recalcula hashes no disco.

> **Proteção adicional em runtime (`sw.js`):** a instalação valida estrutura e SHA-256 de todos os 18 recursos **em memória** antes de abrir ou escrever no `Cache Storage`. Mesmo que uma instalação reutilize indevidamente o `CACHE_NAME` ativo, uma falha de rede/HTTP ou divergência de hash não sobrescreve nem apaga o cache já existente.

## 4. Procedimento para Publicar uma Nova Versão (ex.: futura `v0.4.1`)

1. **Atualizar versão e cache:** sempre que alterar qualquer arquivo em `CORE_ASSETS` (`index.html`, `poemas.json`, `manifest.json`, `icons/`, `assets/fonts/`), atualize `CACHE_VERSION` em `sw.js` (e `APP_VERSION` quando aplicável, em `index.html`, `sw.js` e `README.md`).
2. **Sincronizar hashes e validar localmente:**
   ```powershell
   cd tests
   npm run sync-release
   npm run audit
   npm run check-release
   npx playwright test
   ```
   Confirmar `poemas.json` sem alterações indevidas, `0` erros na auditoria e suíte 100% verde.
3. **Revisão e autorização:** concluir revisão e obter autorização explícita do responsável.
4. **Merge e push para `main`** *(somente após autorização)*:
   ```powershell
   git checkout main
   git pull origin main
   git merge --no-ff <branch-aprovada> -m "Publicação v0.4.1: ..."
   git push origin main
   ```
5. **Acompanhar deploy:** verificar execução verde do workflow `Publicar Pasárgada no GitHub Pages` em *Actions*.
6. **Conferir artefatos publicados:**
   - Acessar `https://digitton.github.io/pasargada/` e confirmar versão no rodapé, `#offline-status` *"Pronto para uso offline"* e fontes locais carregadas.
   - Confirmar licenças `OFL-*.txt` acessíveis (`200 OK`) e `tests/`/`docs/`/`README.md`/`_published-sw.js` retornando `404`.
   - Executar o checklist manual em Android real (seção 7).

## 5. Procedimento de Reversão Segura (`D020`)

> [!CAUTION]
> **Nunca restaure o Service Worker legado (`pasargada-v4` / pré-`P06`)!** Ele excluía indiscriminadamente todos os caches de outros aplicativos na origem compartilhada `digitton.github.io`. Toda reversão deve preservar o isolamento de namespace (`pasargada-app-*`) da correção `P06`.

Se um defeito crítico for identificado após a publicação:

1. **Identificar o commit a reverter** e executar `git revert <sha>` (preferível a `push --force`, preservando histórico). Se a reversão atingir `sw.js`, **mantenha obrigatoriamente** o namespace `pasargada-app-*`, `LEGACY_CACHE_NAMES`, o filtro `isOwnedCacheKey()` e a pré-validação em memória antes de tocar no cache ativo.
2. **Incrementar `CACHE_VERSION` em `sw.js`** (ex.: `0.4.1-1` → `0.4.1-2`), garantindo que os clientes já atualizados recebam a versão revertida como uma nova atualização atômica.
3. **Recalcular hashes e validar contra a publicação ativa:**
   ```powershell
   cd tests
   npm run sync-release
   npm run check-release
   npx playwright test
   ```
4. **Publicar em `main`** via novo push (o workflow republica `_site/`).
5. **Lembrete crítico sobre dados pessoais:** reverter o código no servidor **não** restaura dados já sobrescritos no `localStorage` do navegador do leitor. Como as 8 chaves legadas mantêm seus nomes e formatos originais, a leitura continua compatível mesmo em downgrade; para recuperação de conteúdo alterado, orientar o leitor a restaurar um backup `.json` exportado previamente.

## 6. Portabilidade e Futura Migração de Hospedagem

O aplicativo não possui acoplamento ao GitHub Pages:

- Todos os caminhos em `index.html`, `manifest.json` (`id: "./"`, `start_url: "./"`, `scope: "./"`), `sw.js` (`new URL(..., self.registration.scope)`) e CSS `@font-face` (`./assets/fonts/...`) são estritamente relativos.
- A verificação automatizada (`tests/e2e/21-release-integridade-portabilidade.spec.js`) comprova funcionamento idêntico tanto na **raiz da origem** (`http://localhost:4174/`) quanto em **subdiretório** (`http://localhost:4173/pasargada/`).
- O mesmo diretório gerado por `node tests/audit/release-integrity.mjs --stage _site --skip-published-check` pode ser publicado diretamente em **Cloudflare Pages**, **Netlify**, **servidor estático próprio** ou empacotado via **Capacitor** (Onda 07), bastando garantir:
  - HTTPS em produção (requisito de Service Worker e `crypto.subtle`);
  - `Content-Type: font/woff2` para `.woff2` e `application/manifest+json` (ou `application/json`) para `manifest.json`;
  - revalidação de `sw.js` (idealmente `Cache-Control: no-cache` ou `max-age` curto para `sw.js`).
- *Observação sobre mudança de origem:* migrar de `digitton.github.io` para outro domínio troca a origem do navegador; portanto, `localStorage` e caches antigos não migram automaticamente — exigir aviso prévio e fluxo de exportação/importação de backup `v2`.

## 7. Checklist Manual Obrigatório em Celular Android (Pós-Publicação)

As verificações abaixo **não** são substituídas por emulação desktop/Playwright e devem ser executadas em um celular Android real após a publicação:

- [ ] **Catálogo móvel com zoom padrão (`1C-M`):** ao abrir o catálogo sem reduzir zoom, confirmar que cabeçalho, ações, busca inteira, as 3 abas (*Poemas*, *Autores*, *Salvos* com contadores) e cartões cabem na tela; deslizar a faixa temática até **Portugal**, tocar no filtro e confirmar que a página não se desloca lateralmente.
- [ ] **Fluxo catálogo → leitor → Modo Livro → retorno:** abrir um poema, confirmar aparência preservada no leitor, ativar/sair do Modo Livro e voltar ao catálogo.
- [ ] **Transição e atualização:** confirmar preservação de favoritos/grifos/anotações e atualização do rodapé para a nova versão.
- [ ] **Caches de outros apps:** se houver outro PWA em `digitton.github.io`, confirmar que continua intacto e offline.
- [ ] **Instalação PWA e ícone `maskable`:** conferir visualmente o ícone **"P"** em launcher com recorte circular/squircle/gota (sem corte do monograma e sem bordas brancas).
- [ ] **Orientação horizontal:** girar o celular para paisagem e confirmar que o layout acompanha sem travar em retrato e sem barra de rolagem horizontal.
- [ ] **Modo avião (offline completo):** fechar e reabrir o app pelo ícone; verificar leitura, fontes locais (`EB Garamond`, `Lora`, `Inter`) com acentos e geração/download de cartão PNG offline.
- [ ] **Backup e restauração:** exportar backup `v2` no modal de dados e validar a prévia de restauração.
