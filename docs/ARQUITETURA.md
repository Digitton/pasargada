# Pasárgada — Arquitetura Vigente

> Este documento descreve o estado **real e observado** do aplicativo na base de código atual, e não a arquitetura-alvo futura (ver [PLANO-DIRETOR.md](PLANO-DIRETOR.md) §3).

## 1. Identificação da Base Analisada

| Campo | Valor observado |
|---|---|
| Repositório | `Digitton/pasargada` (`main`) |
| Commit-base | `f001a93daa57dfb6acfebef701aa422919ef82b5` (*Implementa banner de nova versão disponível*, 2026-12-09 00:31:58 -0400) |
| Árvore Git (`HEAD^{tree}`) | `2a42032b10bb2cb1b1a66d921aff49e5637ea2dc` |
| Publicação observada | `https://digitton.github.io/pasargada/` (comprovadamente idêntica aos 4 arquivos principais de `HEAD` em 2026-12-10) |
| Stack de produção | HTML5, CSS3, JavaScript ES6+ em IIFE única, JSON estático e Service Worker (zero dependências de runtime ou bundler) |

## 2. Inventário de Arquivos de Produção

| Arquivo | Tamanho Git (LF) | Tamanho Working (CRLF) | Papel na aplicação |
|---|---:|---:|---|
| [index.html](../index.html) | 110.173 B | 112.846 B | Aplicação monolítica (2.674 linhas): metadados PWA, CSS, marcação HTML, JS, glossário e 13 poemas embutidos |
| [poemas.json](../poemas.json) | 492.100 B | 495.941 B | Catálogo externo com 320 registros (16 autores/heterônimos × 20 poemas, em blocos contíguos por autor) |
| [sw.js](../sw.js) | — | 2.174 B | Service Worker (`CACHE_NAME = 'pasargada-v4'`): precache, estratégias de fetch e limpeza de cache |
| [manifest.json](../manifest.json) | — | 686 B | Manifesto Web App (`start_url: "./"`, `scope: "./"`, `display: "standalone"`, `orientation: "portrait-primary"`) |
| [README.md](../README.md) | — | 1.838 B | Documentação inicial desatualizada (refere 101 poemas, 14 autores e `pasargada-v1`) |
| [icons/icon-192.png](../icons/icon-192.png), [icons/icon-512.png](../icons/icon-512.png) | binário | binário | Ícones PWA declarados com `purpose: "any maskable"` |

## 3. Mapa Estrutural de `index.html`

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

## 4. Modelo de Dados e Semântica de Identificação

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

## 5. Fluxo de Inicialização e Carga do Catálogo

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

## 6. Chaves de Armazenamento (`localStorage`) *(atualizado na 1A)*

Os nomes e formatos JSON das 8 chaves legadas permanecem inalterados para compatibilidade de downgrade e futura migração (`1B`). Toda leitura/gravação passou a utilizar a camada verificada `readKey` / `writeKey` / `writeRaw`, com validadores tipados, verificação por releitura, preservação de dados ilegíveis em quarentena e journal de restauração (ver [IMPLEMENTACAO.md](campanhas/ONDA-01A/IMPLEMENTACAO.md) e [FORMATO-BACKUP.md](campanhas/ONDA-01A/FORMATO-BACKUP.md)).

| Chave | Formato JSON | Natureza | Leitura / Gravação (após 1A) |
|---|---|---|---|
| `pasargada_theme_v2` | `'sepia' \| 'claro' \| 'escuro'` | Legada | `loadSingleKeyIntoState` / `persistPreference` (somente no clique) e `applyRestore` |
| `pasargada_fontsize_v2` | `number` (`0..4`) | Legada | `loadSingleKeyIntoState` / `persistPreference` e `applyRestore` |
| `pasargada_lineheight_v2` | `number` (`0..2`) | Legada | `loadSingleKeyIntoState` / `persistPreference` e `applyRestore` |
| `pasargada_glossary_v2` | `boolean` | Legada | `loadSingleKeyIntoState` / `persistPreference` e `applyRestore` |
| `pasargada_favorites_v1` | `string[]` (`poemId[]`) | Legada | `loadSingleKeyIntoState` / `#btn-favorite` (reverte em falha) e `applyRestore` |
| `pasargada_notes_v1` | `Record<poemId, string>` | Legada | `loadSingleKeyIntoState` / `persistNotesState` (retém em memória em falha), conflitos e `applyRestore` |
| `pasargada_highlights_v2` | `Record<poemId, number[]>` | Legada | `loadSingleKeyIntoState` / clique em `.verse-line` (reverte em falha) e `applyRestore` |
| `pasargada_custom_poems_v1` | `Array<RawPoem>` | Legada | `loadSingleKeyIntoState` / `importPoemsFromRawText`, remoção/restauração pessoal, conflitos e `applyRestore` |
| `pasargada_conflicts_v1` | `{ anotacoes, poemas_pessoais }` | Auxiliar (1A) | Conflitos preservados na mesclagem e resolvidos em `#conflicts-list` |
| `pasargada_quarantine_v1` | `Record<chave@ts, { chave, bruto, motivo, detectado_em }>` | Auxiliar (1A) | Quarentena de valores `corrupt`/`invalid` antes de sobrescrita |
| `pasargada_restore_journal_v1` | `{ versao: 1, id, aba, iniciado_em, estado, snapshot, alvo }` | Auxiliar (1A) | Snapshot/lock/rollback em `applyRestore` e `recoverInterruptedRestore` |
| `pasargada_removed_poems_v1` | `Array<{ poema, removido_em }>` (máx. 20 FIFO) | Auxiliar (1A / 1A-R) | Recuperação local após remoção de poemas pessoais; incluída no backup `v2` a partir da `1A-R` |
| `pasargada_migration_meta_v1` | `{ esquema_ids, poemas, grifos }` | Auxiliar (1A-R) | Preserva metadados originais de órfãos e grifos (`contexto_migracao`) através de múltiplos ciclos `export → restore → export` |
| `pasargada__probe` | `'1'` (efêmera) | Auxiliar (1A) | Gravada e removida em `probeStorage()` na carga |

## 7. Service Worker, Cache e Publicação

- **Constantes ([sw.js](../sw.js#L1-L9)):** `CACHE_NAME = 'pasargada-v4'`, `CORE_ASSETS = ['./', './index.html', './poemas.json', './manifest.json', './icons/icon-192.png', './icons/icon-512.png']`.
- **Instalação ([sw.js](../sw.js#L11-L17)):** faz `cache.addAll(CORE_ASSETS)` e chama `self.skipWaiting()` imediatamente.
- **Ativação ([sw.js](../sw.js#L19-L27)):** exclui **todas** as chaves em `caches.keys()` cujo nome difere de `CACHE_NAME` e chama `self.clients.claim()`. No domínio de publicação `https://digitton.github.io/pasargada/`, a origem (`https://digitton.github.io`) é compartilhada com quaisquer outros sites/PWAs sob o mesmo usuário GitHub.
- **Interceptação (`fetch`, [sw.js](../sw.js#L29-L63)):**
  - Só intercepta `GET` para a mesma origem ou `fonts.googleapis.com` / `fonts.gstatic.com`.
  - `url.pathname.endsWith('/poemas.json')`: **network-first** com fallback para `caches.match(event.request)`.
  - Demais recursos (shell, ícones, fontes): **cache-first com atualização em segundo plano** (`networkFetch` executa sempre em paralelo e grava no cache apenas se `response.status === 200`, sem `event.waitUntil`).
- **Aviso de atualização ([index.html](../index.html#L2621-L2661)):** exibe `#update-banner` quando `updatefound` leva um novo SW ao estado `installed` com controlador ativo ou em `controllerchange` quando já havia controlador; `#btn-apply-update` executa apenas `window.location.reload()`.

## 8. Dependências Externas e APIs do Navegador

- **Dependências externas:** Google Fonts (`fonts.googleapis.com` e `fonts.gstatic.com`) em [index.html#L15-L17](../index.html#L15-L17). Não há bibliotecas JS/CSS externas de runtime.
- **APIs Web utilizadas:** `localStorage`, `fetch`, `ServiceWorker` / `CacheStorage`, `FileReader`, `Blob` / `URL.createObjectURL`, `CanvasRenderingContext2D` (`fillText`, `measureText`, `toDataURL`, `toBlob`), `navigator.clipboard.writeText` (com fallback `document.execCommand('copy')`), `navigator.share` / `navigator.canShare`, `window.speechSynthesis` / `SpeechSynthesisUtterance`.

## 9. Mapa Funcionalidade → Implementação → Armazenamento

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

## 10. Divergências de Versionamento Observadas

| Fonte | Versão / Identificador exibido |
|---|---|
| Rodapé do modal Dados (`index.html#L1464`) | `Pasárgada v0.3.0 • PWA Offline` |
| Commit `0935c64` | `v0.2.0: amplia catálogo de poemas` |
| Service Worker ([sw.js#L1](../sw.js#L1)) | `CACHE_NAME = 'pasargada-v4'` |
| [README.md](../README.md) | `pasargada-v1` / 101 poemas / 14 autores |
