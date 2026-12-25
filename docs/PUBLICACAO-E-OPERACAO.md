# Pasárgada — Guia de Publicação, Operação e Reversão (`v0.4.0`)

> Este documento define o procedimento oficial para publicar conjuntamente as entregas **`1A` + `1A-R` + `1C`** (`v0.4.0`) no GitHub Pages, manter o repositório organizado sem expor `tests/` e `docs/` nos artefatos publicados, reverter versões com segurança e preparar uma futura migração de hospedagem.

## 1. Estratégia de Publicação no GitHub Pages

O repositório mantém `tests/` e `docs/` versionados em `main` (conforme `D006`), porém **não** precisa publicá-los no site.

- **Workflow configurado:** [.github/workflows/deploy-pages.yml](../.github/workflows/deploy-pages.yml)
  - Acionado em `push` para `main` e `workflow_dispatch`.
  - Ambiente único: `github-pages` (sem ambientes remotos separados de `DEV` e `PROD`).
  - Executa `node tests/audit/catalog-audit.mjs` e `node tests/audit/release-integrity.mjs --stage _site`.
  - Publica exclusivamente a pasta `_site` (21 arquivos + `.nojekyll`): `index.html`, `poemas.json`, `manifest.json`, `sw.js`, 4 ícones em `icons/`, 10 fontes `.woff2` em `assets/fonts/` e as **3 licenças `SIL OFL 1.1`** em `assets/fonts/licenses/`.
  - **Excluídos do artefato publicado:** `tests/`, `docs/`, `.github/`, `.git/` e `README.md`.
- **Comparação com deploy direto da branch `main`:**
  - *GitHub Actions + `--stage _site` (recomendado):* garante validação automática de versões e hashes SHA-256 antes do deploy e mantém `/pasargada/tests/` e `/pasargada/docs/` fora da URL pública.
  - *Deploy direto da raiz da `main`:* exigiria renomear/mover `tests/` ou aceitar que fiquem acessíveis via HTTP sob `/pasargada/tests/` (sem carregamento pela PWA).

> **Configuração única no GitHub (antes do primeiro deploy via workflow):** em *Settings → Pages → Build and deployment*, selecionar **Source: GitHub Actions**.

## 2. Diagnóstico das Permissões de Push (`HTTP 403`)

Na tentativa de push da Onda 00-R, o Git retornou `HTTP 403` (`Permission to Digitton/pasargada.git denied to geapaufmt`). A verificação local confirmou a causa raiz:

- **Remoto `origin`:** `https://github.com/Digitton/pasargada.git`
- **`git config user.name`:** `Digitton`
- **Conta autenticada no GitHub CLI (`gh auth status`) / credential manager:** `geapaufmt` (sem permissão de escrita em `Digitton/pasargada`).

**Como regularizar (escolher um caminho sancionado antes de autorizar o push):**
1. Autenticar localmente com a conta proprietária **`Digitton`** (`gh auth login` / Windows Credential Manager), **ou**
2. Conceder permissão de colaborador (*Write*) à conta `geapaufmt` nas configurações de `Digitton/pasargada` (*Settings → Collaborators*), **ou**
3. Abrir/realizar o merge e push diretamente pela conta `Digitton`.

## 3. Procedimento de Publicação da `v0.4.0`

1. **Pré-checagens locais (na branch `onda-01c/infraestrutura-offline`):**
   ```powershell
   cd tests
   npm run audit
   npm run check-release
   npx playwright test
   ```
   Confirmar `poemas.json` sem alterações em relação ao commit `497e4e9e2baec17faacc328e1a86dd7232bfe7c9`, `0` falhas na auditoria e suíte 100% verde.
2. **Revisão e autorização:** concluir revisão independente pendente e obter autorização explícita do responsável.
3. **Configurar Pages:** em *Settings → Pages*, definir **Source: GitHub Actions**.
4. **Merge e push para `main`** *(somente após autorização e regularização do passo 2)*:
   ```powershell
   git checkout main
   git pull origin main
   git merge --no-ff onda-01c/infraestrutura-offline -m "Publicação v0.4.0: proteção de dados (1A/1A-R) e infraestrutura offline (1C)"
   git push origin main
   ```
5. **Acompanhar deploy:** verificar execução verde do workflow `Publicar Pasárgada no GitHub Pages` em *Actions*.
6. **Conferir artefatos publicados:**
   - Acessar `https://digitton.github.io/pasargada/` e confirmar rodapé `v0.4.0`, `#offline-status` *"Pronto para uso offline"* e carregamento de fontes locais.
   - Confirmar `https://digitton.github.io/pasargada/assets/fonts/licenses/OFL-EB-Garamond.txt` acessível (`200 OK`).
   - Confirmar `https://digitton.github.io/pasargada/tests/package.json` e `/pasargada/docs/BACKLOG.md` retornando `404`.
   - Executar o checklist manual em Android real (seção 6).

> **Disciplina de releases futuros:** sempre que alterar qualquer arquivo em `CORE_ASSETS` (`index.html`, `poemas.json`, `manifest.json`, `icons/`, `assets/fonts/`), atualize `CACHE_VERSION` em `sw.js` (e `APP_VERSION` quando aplicável) e execute `npm run sync-release` antes do commit. Sem isso, o `check-release` e o workflow falharão intencionalmente para impedir publicação incoerente.

## 4. Procedimento de Reversão (Rollback)

Se um defeito crítico for identificado após a publicação:

1. **Identificar o commit a reverter** e executar `git revert <sha>` (preferível a `push --force`, preservando histórico).
2. **Incrementar `CACHE_VERSION` em `sw.js`** (ex.: `0.4.0-1` → `0.4.0-2` ou `0.3.1-1`), garantindo que os clientes já atualizados recebam a versão revertida como uma nova atualização atômica.
3. **Recalcular hashes e validar:**
   ```powershell
   cd tests
   npm run sync-release
   npm run check-release
   npx playwright test
   ```
4. **Publicar em `main`** via novo push (o workflow republica `_site/`).
5. **Lembrete crítico sobre dados pessoais:** reverter o código no servidor **não** restaura dados já sobrescritos no `localStorage` do navegador do leitor. Como as 8 chaves legadas mantêm seus nomes e formatos originais, a leitura continua compatível mesmo em downgrade; para recuperação de conteúdo alterado, orientar o leitor a restaurar um backup `.json` exportado previamente.

## 5. Portabilidade e Futura Migração de Hospedagem

O aplicativo não possui acoplamento ao GitHub Pages:

- Todos os caminhos em `index.html`, `manifest.json` (`id: "./"`, `start_url: "./"`, `scope: "./"`), `sw.js` (`new URL(..., self.registration.scope)`) e CSS `@font-face` (`./assets/fonts/...`) são estritamente relativos.
- A verificação automatizada (`tests/e2e/21-release-integridade-portabilidade.spec.js`) comprova funcionamento idêntico tanto na **raiz da origem** (`http://localhost:4174/`) quanto em **subdiretório** (`http://localhost:4173/pasargada/`).
- O mesmo diretório gerado por `node tests/audit/release-integrity.mjs --stage _site` pode ser publicado diretamente em **Cloudflare Pages**, **Netlify**, **servidor estático próprio** ou empacotado via **Capacitor** (Onda 07), bastando garantir:
  - HTTPS em produção (requisito de Service Worker e `crypto.subtle`);
  - `Content-Type: font/woff2` para `.woff2` e `application/manifest+json` (ou `application/json`) para `manifest.json`;
  - revalidação de `sw.js` (idealmente `Cache-Control: no-cache` ou `max-age` curto para `sw.js`).
- *Observação sobre mudança de origem:* migrar de `digitton.github.io` para outro domínio troca a origem do navegador; portanto, `localStorage` e caches antigos não migram automaticamente — exigir aviso prévio e fluxo de exportação/importação de backup `v2`.

## 6. Checklist Manual Obrigatório em Celular Android (Pós-Publicação)

As verificações abaixo **não** puderam ser executadas no ambiente desktop e devem ser realizadas em um celular Android real logo após o deploy da `v0.4.0`:

- [ ] **Transição a partir da versão antiga (`pasargada-v4`):** se o aparelho já tinha o Pasárgada instalado, abrir com internet, confirmar que favoritos/grifos/anotações foram preservados e que o rodapé passou para `v0.4.0`.
- [ ] **Caches de outros apps:** se houver outro PWA em `digitton.github.io`, confirmar que continua intacto e offline.
- [ ] **Instalação PWA:** instalar via Chrome Android (*Instalar aplicativo* / *Adicionar à tela inicial*).
- [ ] **Ícone `maskable`:** conferir visualmente o ícone **"P"** em launcher com recorte circular/squircle/gota (sem corte do monograma e sem bordas brancas).
- [ ] **Orientação horizontal:** girar o celular para paisagem e confirmar que o layout acompanha sem travar em retrato e sem barra de rolagem horizontal.
- [ ] **Modo avião (offline completo):** ativar modo avião, fechar e reabrir o app pelo ícone; verificar leitura dos poemas, tipografia editorial (`EB Garamond`, `Lora`, `Inter`) com acentos corretos e geração/download de cartão PNG offline.
- [ ] **Backup e restauração:** exportar backup `v2` no modal de dados e validar a prévia de restauração.
- [ ] **Rótulo offline e atualização:** confirmar exibição de *"Pronto para uso offline (v0.4.0)"* em *Acervo & Dados Pessoais* e ausência de travamento ou recarga inesperada ao digitar uma anotação.
