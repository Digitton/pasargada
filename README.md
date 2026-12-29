# Pasárgada — Antologia de Poesia Clássica (PWA Offline)

Antologia digital de poesia clássica em língua portuguesa (Brasil e Portugal), publicada via **GitHub Pages** em `/pasargada/` e instalável como PWA 100% offline.

- **Versão do aplicativo:** `0.5.2` *(candidata local da Onda 02; última publicada: `0.5.1`)*
- **Esquema do catálogo:** `v2` (identidade explícita de obra e suporte a múltiplas edições)
- **Esquema de backup:** `v3` (compatível na restauração com `v1`, `v2` e `v3`)
- **Namespace / versão de cache do Service Worker:** `pasargada-app-0.5.2-1`
- **Acervo atual:** `330` obras (`18` autores) em fonte única oficial `poemas.json` (sem `BUILTIN_POEMS` embutido)

## Conteúdo principal
- `index.html` — Estrutura HTML semântica e entrada do módulo ES principal (`./src/js/main.js`).
- `src/css/` — Estilos modulares na ordem exata da cascata (`fonts.css`, `tokens.css`, `base.css`, `reader.css`, `components.css`).
- `src/js/` — 18 módulos ES nativos sem bundler (`config`, `utils`, `glossary`, `validators`, `state`, `storage`, `catalog`, `highlights`, `backup`, `dom`, `a11y`, `speech`, `share`, `reader`, `navigation`, `data-modal`, `pwa`, `main`).
- `poemas.json` — Catálogo oficial único com `330` obras em domínio público (`18` autores, IDs permanentes explícitos e múltiplas edições nas `3` obras sobrepostas; ver `docs/ESQUEMA-CATALOGO-V2.md`).
- `assets/fonts/` — Fontes tipográficas locais WOFF2 (`EB Garamond`, `Inter` e `Lora`, subsets `latin` e `latin-ext`) e respectivas licenças SIL OFL 1.1 em `assets/fonts/licenses/`.
- `manifest.json` — Metadados de instalação do PWA (orientação livre, escopo `./`, ícones `any` e `maskable` separados).
- `sw.js` — Service Worker com namespace exclusivo de cache (`pasargada-app-*`), precache atômico e validação de versão.
- `icons/` — Ícones convencionais (`icon-192.png`, `icon-512.png`) e maskable (`icon-maskable-192.png`, `icon-maskable-512.png`).

## Como publicar no GitHub Pages
1. Publique o repositório na branch `main` (pasta `/ (root)` em **Settings → Pages**).
2. Mantenha `index.html`, `poemas.json`, `manifest.json`, `sw.js`, `assets/fonts/` e `icons/`.
3. A aplicação é servida sob `https://<usuario>.github.io/pasargada/` sem interferir nos caches de outros aplicativos na mesma origem.

## Como instalar no Android
1. Abra o endereço do GitHub Pages no **Google Chrome** do celular.
2. No menu **⋮**, selecione **Instalar aplicativo** (ou **Adicionar à tela inicial**).
3. Abra o **Pasárgada** uma vez com internet até o painel de dados confirmar *"Pronto para uso offline"*.

## Como publicar uma nova versão do aplicativo ou catálogo
Para manter consistência atômica entre `index.html`, `src/css/`, `src/js/`, `poemas.json`, fontes e ícones:
1. Atualize `APP_VERSION` em `index.html` (`<meta name="pasargada-app-version">` e `#app-version-footer`), `src/js/config.js` e `sw.js` quando houver mudança de versão do aplicativo.
2. Sempre que adicionar/remover arquivos em `src/css/` ou `src/js/`, liste-os explicitamente em `CORE_ASSETS` (`sw.js`) e `PUBLISH_ALLOWLIST` (`tests/audit/release-integrity.mjs`).
3. Incremente `CACHE_VERSION` em `sw.js` (ex.: `0.5.2-1` → `0.5.2-2`) sempre que atualizar qualquer recurso essencial e execute `npm run sync-release` em `tests/`.
4. Valide com `npm run audit`, `npm run validate-catalog` e `npm run check-release` (que compara os hashes com a última versão publicada com sucesso antes de permitir novo deploy).
5. Os leitores receberão o aviso de nova versão disponível sem perder dados pessoais nem anotações não salvas.
