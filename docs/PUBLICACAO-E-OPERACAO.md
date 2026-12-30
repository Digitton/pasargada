# Pasárgada — Guia de Publicação, Operação e Reversão

> Este documento define o procedimento oficial de publicação, verificação de integridade e reversão do Pasárgada no GitHub Pages.
> **Situação atual:** versão publicada em produção é **`v0.5.1`** (merge `d9ed3db25f7fbc30d189cfbe4f1536028cfe8a51`, workflow [`52592707302`](https://github.com/Digitton/pasargada/actions/runs/52592707302), cache `pasargada-app-0.5.1-2`, `D027`/`D028`), integrando a Subcampanha **`1D`** (`B016` — acessibilidade crítica `P08`, contraste `WCAG AA` `N13`, correção de foco `WCAG 2.2 SC 1.4.11` e painel **Grifar versos** sem rolagem indesejada), preservando integralmente a **`1B`** (`330` obras, `18` autores, `3` multi-edição, backup `v3`, esquema de catálogo `2`). O aceite físico em Android restrito à responsividade da tela inicial/catálogo refere-se à `v0.4.1` (`D024`); as validações físicas da `v0.5.1` (Android + TalkBack e desktop + NVDA) seguem pendentes.

## 1. Estratégia de Publicação no GitHub Pages

O repositório mantém `tests/` e `docs/` versionados em `main` (conforme `D006`), porém **não** os publica no site.

- **Workflow configurado:** [.github/workflows/deploy-pages.yml](../.github/workflows/deploy-pages.yml)
  - Acionado em `push` para `main` e `workflow_dispatch`.
  - Ambiente único: `github-pages` (sem ambientes remotos separados de `DEV` e `PROD`).
  - Executa `node tests/audit/catalog-audit.mjs`.
  - Executa `node tests/audit/validate-catalog.mjs` (`B022`).
  - Obtém o `sw.js` da **última publicação com sucesso** (nunca presume que `HEAD~1` foi publicado).
  - Executa `node tests/audit/release-integrity.mjs --stage _site --baseline-sw _published-sw.js --require-published-baseline`.
  - Publica exclusivamente a pasta `_site` (na candidata modular `v0.5.2`: `44` arquivos + `.nojekyll`, incluindo `5` CSS em `src/css/`, `18` módulos ES em `src/js/`, `index.html`, `poemas.json`, `manifest.json`, `sw.js`, `4` ícones em `icons/`, `10` fontes `.woff2` em `assets/fonts/` e as **3 licenças `SIL OFL 1.1`** em `assets/fonts/licenses/`; na `v0.5.1` publicada eram `21` arquivos + `.nojekyll`).
  - **Excluídos do artefato publicado:** `tests/`, `docs/`, `.github/`, `.git/`, `README.md`, `tests/audit/bench-catalogo.mjs` e o arquivo temporário `_published-sw.js`.
- **Workflow de CI de PR (sem deploy):** [.github/workflows/ci.yml](../.github/workflows/ci.yml) — executa `catalog-audit.mjs`, `validate-catalog.mjs`, `release-integrity.mjs --skip-published-check` e a suíte Playwright completa com `fetch-depth: 0` e dependências travadas (`npm ci`).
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

> **Proteção adicional em runtime (`sw.js`):** a instalação executa duas garantias antes da Fase 2 de escrita:
> 1. **Pré-validação integral em memória (Fase 1):** baixa e valida estrutura + SHA-256 de todos os 18 `CORE_ASSETS` antes de abrir ou alterar o `Cache Storage`.
> 2. **Guarda de integridade pré-escrita (`cacheExistedBefore`):** se `CACHE_NAME` já existir, compara o conteúdo/SHA-256 de cada entrada existente com o recurso validado **antes** de executar qualquer `cache.put()`. Conteúdo divergente bloqueia imediatamente a escrita (sem sobrescrever e sem apagar o cache ativo), impedindo corrupção parcial mesmo diante de falha intermediária em `cache.put()`. Em republicação idêntica (18/18 conteúdos já coincidentes), a instalação conclui sem gravar nada. Atualizações legítimas usam um novo `CACHE_NAME` e nunca afetam caches de outros aplicativos.

## 4. Procedimento para Publicar uma Nova Versão (ex.: nova versão)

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
   git merge --no-ff <branch-aprovada> -m "Publicação v0.X.Y: ..."
   git push origin main
   ```
5. **Acompanhar deploy:** verificar execução verde do workflow `Publicar Pasárgada no GitHub Pages` em *Actions*.
6. **Conferir artefatos publicados:**
   - Acessar `https://digitton.github.io/pasargada/` e confirmar versão no rodapé, `#offline-status` *"Pronto para uso offline"* e fontes locais carregadas.
   - Confirmar licenças `OFL-*.txt` acessíveis (`200 OK`) e `tests/`/`docs/`/`README.md`/`_published-sw.js` retornando `404`.
   - Executar o checklist manual em Android real (seção 7).

## 5. Procedimento de Reversão Segura (`D020` / `1C-R`)

> [!CAUTION]
> **Nunca restaure o Service Worker legado (`pasargada-v4` / pré-`P06`)!** Ele excluía indiscriminadamente todos os caches de outros aplicativos na origem compartilhada `digitton.github.io`. Toda reversão deve preservar:
> - o isolamento de namespace (`pasargada-app-*`, `P06`);
> - o workflow de publicação seletiva (`.github/workflows/deploy-pages.yml` + `tests/audit/release-integrity.mjs`);
> - as proteções da `1C-R` (comparação somente leitura contra a última publicação com sucesso e bloqueio de sobrescrita sobre cache ativo divergente no `sw.js`).

Se um defeito crítico for identificado após a publicação:

1. **Identificar se o commit a reverter é comum ou de merge (`--no-ff`):**
   - **Commit comum (um único parent):**
     ```powershell
     git revert <sha>
     ```
   - **Commit de merge (criado pelo procedimento oficial `git merge --no-ff`):** exige `-m <numero-do-parent>`. Antes de executar, **inspecione sempre os parents** para identificar o parent principal da linha de `main`:
     ```powershell
     git show --no-patch --format="Commit: %H%nParents: %P%nAssunto: %s" <merge-sha>
     git log --merges --first-parent -n 5 --format="%h | parents=%P | %s"
     ```
     - O **1º parent (`-m 1`)** é o commit anterior na linha principal de `main` (normalmente o estado estável para o qual se deseja retornar).
     - O **2º parent (`-m 2`)** é a ponta da branch que foi integrada.
     - Confirme o conteúdo de cada SHA antes de reverter:
       ```powershell
       git log -n 1 --oneline <parent-1-sha>
       git log -n 1 --oneline <parent-2-sha>
       ```
     - Somente após confirmar qual parent representa a linha principal de `main`, execute:
       ```powershell
       git revert -m 1 <merge-sha>
       ```
   - **Preservação obrigatória após o `git revert`:** se o revert atingir `sw.js`, `.github/workflows/deploy-pages.yml` ou `tests/audit/release-integrity.mjs`, restaure/mantenha integralmente o namespace `pasargada-app-*`, `LEGACY_CACHE_NAMES`, `isOwnedCacheKey()`, a pré-validação em memória, o bloqueio de escrita sobre cache ativo divergente (`1C-R`), a publicação seletiva `_site/` e a verificação contra a última publicação com sucesso.
2. **Incrementar `CACHE_VERSION` em `sw.js`** (ex.: `0.4.1-1` → `0.4.1-2`), garantindo que os clientes já atualizados recebam a versão revertida como uma nova atualização atômica.
3. **Recalcular hashes e validar contra a publicação ativa:**
   ```powershell
   cd tests
   npm run sync-release
   npm run check-release
   npx playwright test
   ```
4. **Publicar em `main`** via novo push (o workflow republica `_site/`).
5. **Lembrete crítico sobre dados pessoais e limitações reais de reversão (`v0.5.0 → v0.4.1`, `D025`):** reverter o código no servidor **não** restaura dados já sobrescritos no `localStorage` do navegador do leitor. As 8 chaves legadas mantêm seus nomes e formatos originais, mas no ciclo real `v0.4.1 → v0.5.0 → v0.4.1 → v0.5.0` (spec `26`) foram comprovadas as seguintes limitações durante o uso da `v0.4.1`:
   - a `v0.4.1` **não reconhece o prefixo `pessoal-`**: recalcula `slug(autor)-slug(titulo)`, deixando vínculos `pessoal-*` (favoritos/notas/grifos) temporariamente órfãos;
   - a `v0.4.1` **volta a ocultar colisões legadas** entre poemas pessoais e oficiais (`332` em vez de `333` poemas visíveis);
   - a `v0.4.1` **ignora (sem apagar)** as chaves auxiliares `pasargada_highlight_records_v1`, `pasargada_edition_notes_v1` e `pasargada_migration_state_v1`;
   - a `v0.4.1` **recusa explicitamente backups `v3`** solicitando atualização do aplicativo;
   - ao **retornar à `v0.5.0`**, todos os vínculos `pessoal-*`, textos em colisão, notas por edição, grifos estruturados e novos grifos feitos na `v0.4.1` são recuperados integralmente.
   Para recuperação de conteúdo alterado ou excluído localmente, orientar o leitor a restaurar um backup `.json` exportado previamente.

## 6. Portabilidade e Futura Migração de Hospedagem

O aplicativo não possui acoplamento ao GitHub Pages:

- Todos os caminhos em `index.html`, `manifest.json` (`id: "./"`, `start_url: "./"`, `scope: "./"`), `sw.js` (`new URL(..., self.registration.scope)`) e CSS `@font-face` (`./assets/fonts/...`) são estritamente relativos.
- A verificação automatizada (`tests/e2e/21-release-integridade-portabilidade.spec.js`) comprova funcionamento idêntico tanto na **raiz da origem** (`http://localhost:4174/`) quanto em **subdiretório** (`http://localhost:4173/pasargada/`).
- O mesmo diretório gerado por `node tests/audit/release-integrity.mjs --stage _site --skip-published-check` pode ser publicado diretamente em **Cloudflare Pages**, **Netlify**, **servidor estático próprio** ou empacotado via **Capacitor** (Onda 07), bastando garantir:
  - HTTPS em produção (requisito de Service Worker e `crypto.subtle`);
  - `Content-Type: font/woff2` para `.woff2` e `application/manifest+json` (ou `application/json`) para `manifest.json`;
  - revalidação de `sw.js` (idealmente `Cache-Control: no-cache` ou `max-age` curto para `sw.js`).
- *Observação sobre mudança de origem:* migrar de `digitton.github.io` para outro domínio troca a origem do navegador; portanto, `localStorage` e caches antigos não migram automaticamente — exigir aviso prévio e fluxo de exportação/importação de backup `v3` (compatível com `v1` e `v2`).

## 7. Checklist Manual Obrigatório em Celular Android (Pós-Publicação)

As verificações abaixo **não** são substituídas por emulação desktop/Playwright e devem ser executadas em um celular Android real após a publicação:

- [x] **Catálogo móvel com zoom padrão (`1C-M` — aceite histórico na `v0.4.1`, `D024`; reconfirmar na `v0.5.1`):** ao abrir o catálogo sem reduzir zoom, confirmar que cabeçalho, ações, busca inteira, as 3 abas (*Poemas*, *Autores*, *Salvos* com contadores) e cartões cabem na tela; deslizar a faixa temática até **Portugal**, tocar no filtro e confirmar que a página não se desloca lateralmente.
- [ ] **Fluxo catálogo → leitor → Modo Livro → retorno:** abrir um poema, confirmar aparência preservada no leitor, ativar/sair do Modo Livro e voltar ao catálogo.
- [ ] **Transição e atualização:** confirmar preservação de favoritos/grifos/anotações e atualização do rodapé para `v0.5.1`.
- [ ] **Caches de outros apps:** se houver outro PWA em `digitton.github.io`, confirmar que continua intacto e offline.
- [ ] **Instalação PWA e ícone `maskable`:** conferir visualmente o ícone **"P"** em launcher com recorte circular/squircle/gota (sem corte do monograma e sem bordas brancas).
- [ ] **Orientação horizontal:** girar o celular para paisagem e confirmar que o layout acompanha sem travar em retrato e sem barra de rolagem horizontal.
- [ ] **Modo avião (offline completo):** fechar e reabrir o app pelo ícone; verificar leitura, fontes locais (`EB Garamond`, `Lora`, `Inter`) com acentos e geração/download de cartão PNG offline.
- [ ] **Backup e restauração:** exportar backup `v3` no modal de dados e validar a prévia de restauração.
- [ ] **Painel *Grifar versos* no verso 211 (`v0.5.1` / `1D`):** em *Epistola a Marilia*, abrir **Grifar versos**, selecionar o verso 211, confirmar prévia integral e botão **Grifar verso** visível sem rolagem, tocar para grifar, recarregar e conferir em **Salvos → Grifos**, e depois desfazer pelo painel.
- [ ] **Navegação com TalkBack (Android físico):** percorrer versos continuamente (sem anunciar um botão por linha), testar glossário com palavra repetida (`cismar` em *Canção do Exílio* e `pélago` em *À morte de Leandro e Hero*), abas e retorno à lista.
- [ ] **Fechamento da lista suspensa nativa `<select>` com `Escape`:** com a lista do seletor de versos aberta, pressionar `Escape` e confirmar que apenas a lista fecha, sem encerrar o painel prematuramente.
- [ ] **Leitura e navegação em desktop com NVDA (ou leitor equivalente):** conferir leitura contínua, *skip links*, salto **Ir para anotações**, *focus trap* dos modais e anúncio do `#gloss-popover`.
- [ ] **Três temas sob luz real:** conferir legibilidade e foco visual visível (`.trail-chip.active`, `.update-btn`, itens de lista e controles do leitor) em **Sépia**, **Claro** e **Escuro**.
