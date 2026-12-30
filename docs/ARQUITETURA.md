# Pasárgada — Arquitetura Vigente

> Este documento combina o **snapshot histórico da Onda 00** (nas seções explicitamente marcadas) com a arquitetura modular vigente na **Onda 02** (`v0.5.2` candidata local sobre a base publicada `v0.5.1`, merge `d9ed3db` / `D028`): estilos em `src/css/`, 18 módulos ES em `src/js/`, catálogo único `v2` (`330` obras, `18` autores, `3` multi-edição), backup `v3`, fontes locais e Service Worker isolado/atômico (`pasargada-app-0.5.2-1`). Não representa a arquitetura-alvo futura (ver [PLANO-DIRETOR.md](PLANO-DIRETOR.md) §3).

## 1. Identificação da Base Analisada *(snapshot histórico Onda 00 + evolução `1A/1A-R/1C`)*

| Campo | Valor observado |
|---|---|
| Repositório | `Digitton/pasargada` (`main`) |
| Commit-base | `f001a93daa57dfb6acfebef701aa422919ef82b5` (*Implementa banner de nova versão disponível*, 2026-12-09 00:31:58 -0400) |
| Árvore Git (`HEAD^{tree}`) | `2a42032b10bb2cb1b1a66d921aff49e5637ea2dc` |
| Publicação observada | `https://digitton.github.io/pasargada/` (comprovadamente idêntica aos 4 arquivos principais de `HEAD` em 2026-12-10) |
| Stack de produção | HTML5, CSS3, JavaScript ES6+ em IIFE única, JSON estático e Service Worker (zero dependências de runtime ou bundler) |

## 2. Inventário de Arquivos de Produção *(atualizado na Onda 02 / `v0.5.2` candidata)*

| Arquivo / Pasta | Papel na aplicação | Estado |
|---|---|---|
| [index.html](../index.html) | Estrutura HTML semântica (`380` linhas), meta `pasargada-app-version: 0.5.2`, 5 `<link>` para `src/css/` e entrada `<script type="module" src="./src/js/main.js">` | Modularizado (`2B`, `2C`) |
| `src/css/` | 5 folhas de estilo em ordem exata da cascata: `fonts.css`, `tokens.css`, `base.css`, `reader.css`, `components.css` | Extraído (`2B`) |
| `src/js/` | 18 módulos ES nativos sem bundler (DAG acíclico, `0` ciclos): `config`, `utils`, `glossary`, `validators`, `state`, `storage`, `catalog`, `highlights`, `backup`, `dom`, `a11y`, `speech`, `share`, `reader`, `navigation`, `data-modal`, `pwa`, `main` | Extraído (`2C.1`, `2C.2`) |
| [poemas.json](../poemas.json) | Fonte única oficial (`CATALOG_SCHEMA_VERSION = 2`): `330` obras, `18` autores, `3` com múltiplas edições (`ed5c50db...` LF) | Consolidado (`1B`), intacto (`1D`, `02`) |
| [sw.js](../sw.js) | Service Worker (`pasargada-app-0.5.2-1`): precache atômico isolado de `41` `CORE_ASSETS` com SHA-256, `cache: 'reload'`, guarda pré-escrita na Fase 2 (`1C-R`) e `TEXT_ASSET_EXTS` | Atualizado (`2A–2C`) |
| [manifest.json](../manifest.json) | Manifesto Web App (`id: "./"`, `start_url: "./"`, `scope: "./"`, `standalone`, sem `orientation`, ícones `any`/`maskable` separados) | Atualizado (`1C`) |
| [assets/fonts/](../assets/fonts/) | 10 arquivos WOFF2 variáveis locais (`EB Garamond`, `Inter`, `Lora`, `latin` + `latin-ext`) + 3 licenças `SIL OFL 1.1` em `licenses/` | Adicionado (`1C`) |
| [icons/](../icons/) | `icon-192.png`, `icon-512.png` (`any`) e `icon-maskable-192.png`, `icon-maskable-512.png` (`maskable`, zona segura `56%`) | Ampliado (`1C`) |
| [README.md](../README.md) | Documentação atualizada para `v0.5.2` candidata, layout modular, fontes locais e validação (`audit`, `validate-catalog`, `check-release`) | Atualizado (`2A`, `2D`) |

## 3. Mapa Estrutural de `index.html` *(snapshot histórico da Onda 00 — linhas deslocadas após `1A/1A-R/1C`)*

| Faixa de linhas | Bloco | Responsabilidades principais |
|---|---|---|
| [L1–L17](../index.html#L1-L17) | `<head>` e fontes | Metadados PWA, manifest, ícones e `<link rel="stylesheet">` para Google Fonts (`EB Garamond`, `Inter`, `Lora`) sem `crossorigin` |
| [L18–L1226](../index.html#L18-L1226) | `<style>` | Tokens dos 3 temas (`sepia` L20, `claro` L39, `escuro` L58), layout desktop de 2 colunas, estilos do leitor/modais e `@media (max-width: 880px)` (L1207) |
| [L1228–L1473](../index.html#L1228-L1473) | `<body>` | Botão sair do Modo Livro (L1229), `.topbar` (L1231–L1260), `.sidebar` (L1264–L1309), `.reader-pane` (L1312–L1388), `#gloss-popover` (L1392–L1398), `#share-modal` (L1401–L1432), `#data-modal` (L1435–L1466), `#update-banner` (L1468–L1471), `#toast` (L1473) |
| [L1475–L1496](../index.html#L1475-L1496) | Constantes JS | `STORAGE_KEYS` (8 chaves), `FONT_SIZES` (`[17, 19, 21, 24, 27]`), `LINE_HEIGHTS` (3 níveis), `GLOSSARY_MAP` (61 termos), `BUILTIN_POEMS` (13 poemas) |
| [L1498–L1562](../index.html#L1498-L1562) | Armazenamento e estado | `safeReadStorage`/`safeWriteStorage`, `normalizeStr`, `escapeHtml`, `slugify`, `GLOSSARY_NORM` e objeto `state` |
| [L1563–L1612](../index.html#L1563-L1612) | Carga e mesclagem | `mergeExternalPoems(items, persist)`, carga síncrona de `BUILTIN_POEMS` e `customPoems`, seleção inicial de `state.poems[0]` |
| [L1614–L1671](../index.html#L1614-L1671) | Referências DOM e toast | Mapeamento `els` e `showToast` (timeout de 2.500 ms) |
| [L1673–L1797](../index.html#L1673-L1797) | Consultas, filtros e voz | `getAuthorById`, `getPoemById`, `getPoemLines`, `getPoemOfTheDay`, `matchesTrail`, `findMatchingVerse`, `getFilteredPoems`, `getAllHighlightedQuotes`, `stopSpeech`, `toggleSpeech` |
| [L1799–L2139](../index.html#L1799-L2139) | Preferências e renderização | `applyTheme`, `applyFontSize`, `applyLineHeight`, `applyGlossaryToggle`, `updateCounts`, `renderList`, `renderPoemItemsHtml`, `renderSavedTab`, `renderAuthorsList`, `formatVerseWithGlossary`, `renderReader` |
| [L2141–L2298](../index.html#L2141-L2298) | Cartão, seleção e cópia | `buildCardOptions`, `drawShareCard`, `openShareModal`, `selectPoem`, `pickRandomPoem`, `copyCurrentPoem` |
| [L2300–L2606](../index.html#L2300-L2606) | Eventos e dados | Listeners de busca, abas, trilhas, lista, versos/glossário, preferências, modais, importação JSON e exportação de backup |
| [L2609–L2672](../index.html#L2609-L2672) | Catálogo async e SW | `loadCatalogJson()`, registro de `./sw.js`, banner `#update-banner`, inicialização da UI |

## 4. Modelo de Dados e Semântica de Identificação *(snapshot histórico da Onda 00 — migração pendente para `1B`)*

### 4.1 Registro bruto (`poemas.json`, `BUILTIN_POEMS` e importação)
```json
{
  "autor": "string",
  "datas": "string (ex.: 1524–1580)",
  "pais": "string",
  "movimento_literario": "string",
  "biografia": "string",
  "livro": "string",
  "ano": "number | string (ausente/vazio em 40 registros do catálogo)",
  "titulo": "string",
  "texto": "string (versos separados por \\n; estrofes por \\n\\s*\\n)",
  "fonte_url": "string (presente nos 320 registros de poemas.json; ausente nos 13 embutidos)"
}
```

### 4.2 Entidades em memória (`state`)
- **`state.authors`** (`id`, `nome`, `datas`, `pais`, `movimento_literario`, `biografia`): criado pelo **primeiro** registro encontrado para aquele `authorId`. Registros subsequentes do mesmo autor não atualizam a biografia nem os metadados autorais.
- **`state.poems`** (`id`, `autorId`, `titulo`, `livro`, `ano`, `texto`): criado pelo **primeiro** registro encontrado para aquele `poemId`. Registros subsequentes com o mesmo `poemId` são ignorados silenciosamente (`!state.poems.some((p) => p.id === poemId)`).
- **Campos descartados/transformados em `mergeExternalPoems` ([L1580–L1593](../index.html#L1580-L1593)):**
  - `fonte_url` é descartado e não entra em `state.poems`.
  - `livro` vazio ou iniciado por `"por "` (case-insensitive) é substituído por `"Obra em domínio público"`.
  - `texto` sofre `.trim()` na ingestão.

### 4.3 Esquema de IDs e índice de grifos
- **Normalização (`normalizeStr`, [L1515](../index.html#L1515)):** `.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()`.
- **Slug (`slugify`, [L1528](../index.html#L1528)):** `normalizeStr(str).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'`.
- **IDs derivados:** `authorId = slugify(raw.autor)` e `poemId = "${authorId}-${slugify(raw.titulo)}"`. Qualquer alteração em `autor` ou `titulo` gera um novo ID e rompe referências salvas.
- **Índice de grifo (`data-verse-idx`):** inteiro `0..N-1` atribuído sequencialmente em `renderReader` ([L2029–L2040](../index.html#L2029-L2040)) apenas aos versos **não vazios** após `.trim()`, de forma contínua através de todas as estrofes. `getAllHighlightedQuotes` ([L1748–L1764](../index.html#L1748-L1764)) usa `getPoemLines(poem)[idx]`, que também aplica `.trim().split('\n').map(l => l.trim()).filter(Boolean)`. Assim, linhas em branco de separação de estrofes não alteram o índice, mas inserir, remover, juntar ou dividir versos desloca todos os índices posteriores.

## 5. Fluxo de Inicialização e Carga do Catálogo *(snapshot histórico da Onda 00 — atualizado conceitualmente por `1A` e `1C`)*

```mermaid
sequenceDiagram
  participant U as Navegador / UI
  participant LS as localStorage
  participant SW as Service Worker (sw.js)
  participant NET as Rede / poemas.json

  U->>U: Executa IIFE (mergeExternalPoems(BUILTIN_POEMS, false)) -> 13 poemas
  U->>LS: safeReadStorage(customPoems, [])
  LS-->>U: Poemas importados anteriormente
  U->>U: mergeExternalPoems(savedCustom, false) -> 1º vence
  U->>U: selectedPoemId = state.poems[0].id
  U->>SW: register('./sw.js') no evento load
  U->>NET: fetch('./poemas.json') via loadCatalogJson()
  SW-->>NET: Network-first para poemas.json (fallback cache se offline)
  NET-->>U: 320 registros
  U->>U: mergeExternalPoems(data, false) -> 317 novos + 3 ignorados = 330 poemas
  U->>U: renderList() + renderReader() (recalcula Poema do Dia)
```

## 6. Chaves de Armazenamento (`localStorage`) *(16 chaves persistentes + 1 efêmera)*

Os nomes e formatos JSON das 8 chaves legadas permanecem inalterados para compatibilidade de reversão e preservação de dados. Toda leitura/gravação passa pela camada verificada em `src/js/storage.js` (`readKey` / `writeKey` / `writeRaw`), com validadores em `src/js/validators.js`, quarentena e journal de restauração (ver [IMPLEMENTACAO.md](campanhas/ONDA-01A/IMPLEMENTACAO.md) e [FORMATO-BACKUP.md](campanhas/ONDA-01A/FORMATO-BACKUP.md)).

| Chave | Formato JSON | Natureza | Leitura / Gravação (após 1B / Onda 02) |
|---|---|---|---|
| `pasargada_theme_v2` | `'sepia' \| 'claro' \| 'escuro'` | Legada | `storage.js` / `persistPreference` e `backup.js` (`applyRestore`) |
| `pasargada_fontsize_v2` | `number` (`0..4`) | Legada | `storage.js` / `persistPreference` e `backup.js` |
| `pasargada_lineheight_v2` | `number` (`0..2`) | Legada | `storage.js` / `persistPreference` e `backup.js` |
| `pasargada_glossary_v2` | `boolean` | Legada | `storage.js` / `persistPreference` e `backup.js` |
| `pasargada_favorites_v1` | `string[]` (`obra_id[]`) | Legada | `storage.js` / `#btn-favorite` e `backup.js` |
| `pasargada_notes_v1` | `Record<obra_id, string>` | Legada | `storage.js` / `reader.js` (retém em memória em falha), conflitos e `backup.js` |
| `pasargada_highlights_v2` | `Record<obra_id, number[]>` | Legada | `storage.js` / `highlights.js` / `reader.js` e `backup.js` |
| `pasargada_custom_poems_v1` | `Array<RawPoem>` | Legada | `storage.js` / `data-modal.js`, `catalog.js` (prefixo `pessoal-`) e `backup.js` |
| `pasargada_conflicts_v1` | `{ anotacoes, poemas_pessoais }` | Auxiliar (`1A`) | Conflitos preservados na mesclagem e resolvidos em `#conflicts-list` |
| `pasargada_quarantine_v1` | `Record<chave@ts, { chave, bruto, motivo, detectado_em }>` | Auxiliar (`1A`) | Quarentena de valores `corrupt`/`invalid` antes de sobrescrita |
| `pasargada_restore_journal_v1` | `{ versao: 1, id, aba, iniciado_em, estado, snapshot, alvo }` | Auxiliar (`1A`) | Snapshot/lock/rollback em `applyRestore` e `recoverInterruptedRestore` |
| `pasargada_removed_poems_v1` | `Array<{ poema, removido_em }>` (máx. 20 FIFO) | Auxiliar (`1A` / `1A-R`) | Recuperação local após remoção de poemas pessoais; incluída no backup `v2`/`v3` |
| `pasargada_migration_meta_v1` | `{ esquema_ids, poemas, grifos }` | Auxiliar (`1A-R`) | Preserva metadados originais de órfãos e grifos (`contexto_migracao`) |
| `pasargada_highlight_records_v1` | `Array<HighlightRecord>` | Auxiliar (`1B`) | Grifos estruturados com `obra_id`, `edicao_id`, `versao_texto`, `texto_original` e estado de ancoragem |
| `pasargada_edition_notes_v1` | `Record<obra_id, Record<edicao_id, string>>` | Auxiliar (`1B`) | Anotações isoladas por edição |
| `pasargada_migration_state_v1` | `{ versao, origem_versao, concluida_em, pendentes }` | Auxiliar (`1B`) | Estado de migração de dados pessoais legados |
| `pasargada__probe` | `'1'` (efêmera) | Auxiliar (`1A`) | Gravada e removida em `probeStorage()` na carga |

## 7. Service Worker, Cache e Publicação *(atualizado na Onda 02 / `v0.5.2` candidata)*

- **Constantes ([sw.js](../sw.js)):** `APP_VERSION = '0.5.2'`, `CATALOG_SCHEMA_VERSION = 2`, `CACHE_NAMESPACE = 'pasargada-app-'`, `CACHE_VERSION = '0.5.2-1'`, `CACHE_NAME = 'pasargada-app-0.5.2-1'`, `LEGACY_CACHE_NAMES = ['pasargada-v1', 'pasargada-v2', 'pasargada-v3', 'pasargada-v4']`.
- **`CORE_ASSETS` (`41` entradas com SHA-256):** `./`, `./index.html`, `5` CSS (`src/css/`), `18` módulos ES (`src/js/`), `./poemas.json`, `./manifest.json`, `4` ícones (`any` + `maskable`) e `10` arquivos WOFF2 locais. Nenhuma dependência externa de Google Fonts.
- **Publicação seletiva (`PUBLISH_ALLOWLIST`, `44` arquivos + `.nojekyll`):** gerada via `tests/audit/release-integrity.mjs --stage`, incluindo as `3` licenças OFL e excluindo `tests/`, `docs/`, `.github/`, `README.md` e `bench-catalogo.mjs`.
- **Instalação atômica (`install`):** busca todos os recursos com `new Request(url, { cache: 'reload' })` (`N10`), exige `status === 200` não opaco, valida meta `pasargada-app-version`, esquema de `poemas.json` e `manifest.json`, normaliza LF em `.html`/`.css`/`.js`/`.mjs`/`.json` (`isTextAsset`), confere SHA-256 e aplica guarda pré-escrita na Fase 2 (`1C-R`) antes de chamar `cache.put()`.
- **Ativação (`activate`):** remove exclusivamente caches do namespace `pasargada-app-*` diferentes do ativo e os 4 caches legados explícitos (`P06`), preservando integralmente caches de outros aplicativos na mesma origem. Emite `OFFLINE_READY` aos clientes.
- **Interceptação (`fetch`):** somente `GET` dentro de `self.registration.scope`, servindo **cache-first estritamente de `CACHE_NAME`** com `{ ignoreSearch: true }` (`N09`) e fallback de navegação para `./index.html`.
- Detalhes históricos em [ESTRATEGIA-OFFLINE-E-ATUALIZACOES.md](campanhas/ONDA-01C/ESTRATEGIA-OFFLINE-E-ATUALIZACOES.md) e [FONTES-E-LICENCAS.md](campanhas/ONDA-01C/FONTES-E-LICENCAS.md); validações da modularização em [RELATORIO-ONDA-02.md](campanhas/ONDA-02/RELATORIO-ONDA-02.md).

## 8. Dependências Externas e APIs do Navegador *(atualizado na `1C`)*

- **Dependências externas:** **nenhuma** em runtime. Fontes tipográficas (`EB Garamond`, `Inter`, `Lora`) foram internalizadas em [assets/fonts/](../assets/fonts/) na Subcampanha `1C` (removendo Google Fonts).
- **APIs Web utilizadas:** `localStorage`, `fetch`, `ServiceWorker` / `CacheStorage` / `MessageChannel`, `FileReader`, `Blob` / `URL.createObjectURL`, `CanvasRenderingContext2D` (`fillText`, `measureText`, `toDataURL`, `toBlob`), `FontFaceSet` (`document.fonts`), `navigator.clipboard.writeText` (com fallback `document.execCommand('copy')`), `navigator.share` / `navigator.canShare`, `window.speechSynthesis` / `SpeechSynthesisUtterance`.

## 9. Mapa Funcionalidade → Implementação → Armazenamento *(snapshot histórico da Onda 00 — ver `ONDA-01A` e `ONDA-01C` para backup/SW atuais)*

Cobertura integral das funcionalidades existentes listadas no Plano Diretor (§2.1):

| Funcionalidade | Implementação em `index.html` | Armazenamento |
|---|---|---|
| Poema do Dia determinístico | `getPoemOfTheDay()` ([L1693–L1698](../index.html#L1693-L1698)), exibido em `renderList()` ([L1873–L1887](../index.html#L1873-L1887)) | — |
| Poema aleatório | `pickRandomPoem()` ([L2265–L2271](../index.html#L2265-L2271)) | — |
| Trilhas temáticas (9 chips) | `matchesTrail()` ([L1700–L1713](../index.html#L1700-L1713)), `#trails-bar` ([L2321–L2326](../index.html#L2321-L2326)) | — |
| Lista de autores e biografias | `renderAuthorsList()` ([L1963–L1999](../index.html#L1963-L1999)), `.author-card` ([L2078–L2084](../index.html#L2078-L2084)) | — |
| Índice de poemas e paginação | `renderList()` ([L1838–L1926](../index.html#L1838-L1926)), `.poem-pager` ([L2097–L2107](../index.html#L2097-L2107)) | — |
| Busca normalizada sem acentos | `normalizeStr()` ([L1515](../index.html#L1515)), `getFilteredPoems()` ([L1730–L1746](../index.html#L1730-L1746)), `findMatchingVerse()` ([L1715–L1728](../index.html#L1715-L1728)) | — |
| Temas Sépia / Claro / Escuro | Tokens CSS ([L20–L75](../index.html#L20-L75)), `applyTheme()` ([L1799–L1805](../index.html#L1799-L1805)) | `pasargada_theme_v2` |
| 5 tamanhos de fonte e 3 entrelinhas | `FONT_SIZES` / `LINE_HEIGHTS` ([L1488–L1493](../index.html#L1488-L1493)), `applyFontSize()` / `applyLineHeight()` ([L1807–L1821](../index.html#L1807-L1821)) | `pasargada_fontsize_v2`, `pasargada_lineheight_v2` |
| Modo Livro | Classe `body.focus-mode`, `#btn-focus-mode` / `#btn-exit-focus` ([L2461–L2468](../index.html#L2461-L2468)) | — |
| Declamação por voz (`speechSynthesis`) | `toggleSpeech()` / `stopSpeech()` ([L1766–L1797](../index.html#L1766-L1797)) | — |
| Favoritos | `#btn-favorite` ([L2470–L2482](../index.html#L2470-L2482)), `renderSavedTab()` ([L1928–L1961](../index.html#L1928-L1961)) | `pasargada_favorites_v1` |
| Grifos por verso e Caderno de citações | `.verse-line` click ([L2380–L2403](../index.html#L2380-L2403)), `getAllHighlightedQuotes()` ([L1748–L1764](../index.html#L1748-L1764)) | `pasargada_highlights_v2` |
| Anotações pessoais por poema | `#poem-note-textarea` e `#btn-clear-note` ([L2110–L2138](../index.html#L2110-L2138)) | `pasargada_notes_v1` |
| Glossário poético e popover | `GLOSSARY_MAP` ([L1495](../index.html#L1495)), `formatVerseWithGlossary()` ([L2002–L2013](../index.html#L2002-L2013)), `#gloss-popover` ([L2361–L2377](../index.html#L2361-L2377)) | `pasargada_glossary_v2` |
| Cópia de poema | `copyCurrentPoem()` ([L2273–L2298](../index.html#L2273-L2298)) | — |
| Cartão de versos PNG (1:1 e 9:16) e compartilhamento | `buildCardOptions()`, `drawShareCard()`, `openShareModal()`, download/share ([L2142–L2253](../index.html#L2142-L2253), [L2513–L2544](../index.html#L2513-L2544)) | — |
| Importação JSON (arquivo/colagem) | `#json-file-input`, `#btn-import-paste`, `mergeExternalPoems(..., true)` ([L2552–L2586](../index.html#L2552-L2586)) | `pasargada_custom_poems_v1` |
| Exportação de backup parcial | `#btn-export-backup` ([L2588–L2606](../index.html#L2588-L2606)) | Lê `favorites`, `highlights`, `notes` em memória |
| PWA offline e aviso de atualização | [sw.js](../sw.js) + registro e `#update-banner` ([L2621–L2661](../index.html#L2621-L2661)) | Cache Storage (`pasargada-v4`) |

## 10. Versionamento Coerente *(base publicada `v0.5.1` / candidata local `v0.5.2`)*

| Identificador | Publicado (`origin/main`, `d9ed3db`) | Candidata local (Onda 02) | Finalidade |
|---|---|---|---|
| `APP_VERSION` / `<meta>` / rodapé / `backup.app_versao` | `0.5.1` | `0.5.2` | Versão do aplicativo |
| `CATALOG_SCHEMA_VERSION` | `2` | `2` | Versão do esquema do catálogo `poemas.json` ([ESQUEMA-CATALOGO-V2.md](ESQUEMA-CATALOGO-V2.md)) |
| `BACKUP_SCHEMA_VERSION` / `backup.versao_esquema` | `3` | `3` | Versão do formato de backup (leitura compatível com `v1`, `v2` e `v3`) |
| `CACHE_NAMESPACE` + `CACHE_VERSION` (`sw.js`) | `pasargada-app-0.5.1-2` | `pasargada-app-0.5.2-1` | Identificador isolado do cache atômico do Service Worker |

*(Notas históricas — snapshot da Onda 00: na Onda 00 havia divergência entre rodapé `v0.3.0`, commit `v0.2.0`, SW `pasargada-v4` e `README.md` `pasargada-v1`, unificada na `1C` em `0.4.0` / `CATALOG_SCHEMA_VERSION = 1` / `BACKUP_SCHEMA_VERSION = 2` / `pasargada-app-0.4.0-1`, atualizada na `1C-R` para `0.4.1` / `pasargada-app-0.4.1-1`, na `1B` para `0.5.0` / `CATALOG_SCHEMA_VERSION = 2` / `BACKUP_SCHEMA_VERSION = 3` / `pasargada-app-0.5.0-1` e na `1D` para `0.5.1` / `pasargada-app-0.5.1-2`.)*
