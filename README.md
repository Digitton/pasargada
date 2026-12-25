# Pasárgada — Antologia de Poesia Clássica (PWA Offline)

Antologia digital de poesia clássica em língua portuguesa (Brasil e Portugal), publicada via **GitHub Pages** em `/pasargada/` e instalável como PWA 100% offline.

- **Versão do aplicativo:** `0.4.1` (candidata local em revisão; última publicada: `0.4.0`)
- **Esquema de backup:** `v2`
- **Namespace / versão de cache do Service Worker:** `pasargada-app-0.4.1-1`
- **Acervo atual:** `320` registros em `poemas.json` (`330` poemas de `18` autores após mesclagem com os `13` poemas embutidos e `3` sobreposições)

## Conteúdo principal
- `index.html` — Interface editorial (temas Sépia/Claro/Escuro, busca instantânea, favoritos, grifos, anotações, backup/restauração v2, gestão de poemas pessoais e cartões de versos PNG).
- `poemas.json` — Catálogo externo com `320` registros em domínio público.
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
Para manter consistência atômica entre `index.html`, `poemas.json`, fontes e ícones:
1. Atualize `APP_VERSION` em `index.html` (constante e `<meta name="pasargada-app-version">`) e em `sw.js` quando houver mudança de versão do aplicativo.
2. Incremente `CACHE_VERSION` em `sw.js` (ex.: `0.4.1-1` → `0.4.1-2`) sempre que atualizar `index.html`, `poemas.json`, `manifest.json`, fontes ou ícones, e execute `npm run sync-release` em `tests/`.
3. Valide com `npm run check-release` (que compara os hashes com a última versão publicada com sucesso antes de permitir novo deploy).
4. Os leitores receberão o aviso de nova versão disponível sem perder dados pessoais nem anotações não salvas.
