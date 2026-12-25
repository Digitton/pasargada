# Onda 01C — Fontes Tipográficas Locais e Licenças (`P04`)

## 1. Procedência e Licença

Todas as três famílias tipográficas foram mantidas exatamente para preservar a identidade visual editorial do Pasárgada, obtidas em formato **WOFF2 variável** a partir da distribuição oficial do Google Fonts (subsets `latin` e `latin-ext`, cobrindo integralmente os caracteres acentuados e a pontuação tipográfica do português):

- **EB Garamond** — Licença **SIL Open Font License 1.1** (`assets/fonts/licenses/OFL-EB-Garamond.txt`, origem: `https://raw.githubusercontent.com/google/fonts/main/ofl/ebgaramond/OFL.txt`)
- **Inter** — Licença **SIL Open Font License 1.1** (`assets/fonts/licenses/OFL-Inter.txt`, origem: `https://raw.githubusercontent.com/google/fonts/main/ofl/inter/OFL.txt`)
- **Lora** — Licença **SIL Open Font License 1.1** (`assets/fonts/licenses/OFL-Lora.txt`, origem: `https://raw.githubusercontent.com/google/fonts/main/ofl/lora/OFL.txt`)

A licença **SIL OFL 1.1** permite redistribuição gratuita junto ao aplicativo (web/PWA/Android), desde que os arquivos de licença sejam mantidos intactos no pacote e os nomes reservados não sejam usados para derivados não autorizados.

## 2. Inventário de Arquivos WOFF2 e Integridade SHA-256

| Arquivo | Família | Estilo | Pesos | Subset | Bytes | SHA-256 |
|---|---|---|---|---|---:|---|
| `assets/fonts/eb-garamond-italic-latin-ext.woff2` | EB Garamond | italic | `400 500` | `latin-ext` | 88.576 | `fa866520f8b7fb646ebc730fd0d3cbf8945db74d92f25fdd6fee486808652fdf` |
| `assets/fonts/eb-garamond-italic-latin.woff2` | EB Garamond | italic | `400 500` | `latin` | 47.940 | `c664773f7e1d42d36326aa457becf7674236168c74cf7d74e87e5778ef7640f9` |
| `assets/fonts/eb-garamond-normal-latin-ext.woff2` | EB Garamond | normal | `400 700` | `latin-ext` | 113.928 | `f8d3fa06e20989a938972165406a1b731cdc7fe33ff2b0b6798c75aa63709901` |
| `assets/fonts/eb-garamond-normal-latin.woff2` | EB Garamond | normal | `400 700` | `latin` | 44.336 | `88603384163d301aebd5bd769832a8bfe3c9004ec24178417b9817f0ad32c63b` |
| `assets/fonts/inter-normal-latin-ext.woff2` | Inter | normal | `400 600` | `latin-ext` | 85.164 | `8bfb02595f5ea5b0869793008207c2b3cd9f8bebb4760c53f761c23c5d80b110` |
| `assets/fonts/inter-normal-latin.woff2` | Inter | normal | `400 600` | `latin` | 48.368 | `7607354f1c7c3affaa83d5efbc70b35528d5f4a9d2976f5537c21a5ffc9caa90` |
| `assets/fonts/lora-italic-latin-ext.woff2` | Lora | italic | `400` | `latin-ext` | 12.460 | `3bb65e234cd07a69127592cafd08ce4242a1a4ace24dcc4c466881693fc74867` |
| `assets/fonts/lora-italic-latin.woff2` | Lora | italic | `400` | `latin` | 22.756 | `723cc14fe86bc9fadb2f5f34efb421d246edb240a18d2a7828d2edc041d79996` |
| `assets/fonts/lora-normal-latin-ext.woff2` | Lora | normal | `400 600` | `latin-ext` | 20.088 | `2a2d9c22c9863086a23f5013fede1428585321812b25f2662542c39d02967c5e` |
| `assets/fonts/lora-normal-latin.woff2` | Lora | normal | `400 600` | `latin` | 37.788 | `ddb8c66035104e233fc024669183aad3738b6daa16deee2ebb1241bd0f98ace1` |

- **Total das fontes (10 arquivos WOFF2):** **`521.404` bytes (`509,2 KiB`)**.

## 3. Arquivos de Licença Preservados

| Arquivo | Bytes | SHA-256 | Origem oficial |
|---|---:|---|---|
| `assets/fonts/licenses/OFL-EB-Garamond.txt` | 4.398 | `0985066662eb755ed3683ae5482a81a9195b49ce3f7e165cc2388b3dbece7dd7` | https://raw.githubusercontent.com/google/fonts/main/ofl/ebgaramond/OFL.txt |
| `assets/fonts/licenses/OFL-Inter.txt` | 4.377 | `5b9321a4298cfeb6b34354164a1c3afc3db114569984c502b9b35d988fd58c57` | https://raw.githubusercontent.com/google/fonts/main/ofl/inter/OFL.txt |
| `assets/fonts/licenses/OFL-Lora.txt` | 4.423 | `1d9a970809ac804b582a6ce7f0ebc4e7fefcbfd7ff6299cad35ee656a21be716` | https://raw.githubusercontent.com/google/fonts/main/ofl/lora/OFL.txt |

## 4. Impacto no Tamanho de Instalação (`CORE_ASSETS`)

| Recurso | Bytes |
|---|---:|
| `index.html` | 271.494 |
| `poemas.json` | 495.941 |
| `manifest.json` | 939 |
| `icons/icon-192.png` + `icon-512.png` | 6.873 |
| `icons/icon-maskable-192.png` + `icon-maskable-512.png` | 16.268 |
| 10 fontes WOFF2 locais | 521.404 |
| **Total de arquivos únicos** | **1.312.919 (`1.282,1 KiB`)** |

*Observação:* como o `sw.js` faz precache tanto de `./` quanto de `./index.html` para atendimento direto offline com ou sem `index.html` na URL, o volume total no `Cache Storage` fica em torno de `~1,55 MiB` (sem compressão HTTP). As 3 licenças `OFL-*.txt` ficam versionadas no repositório e não são baixadas no precache de execução.

## 5. Cobertura de Caracteres e Uso

- `latin` (`U+0000-00FF` + pontuação tipográfica `U+2000-206F`): cobre todas as letras acentuadas do português (`á à â ã é ê í ó ô õ ú ü ç Á À Â Ã É Ê Í Ó Ô Õ Ú Ü Ç`), aspas curvas, travessões (`—`) e reticências (`…`).
- `latin-ext` (`U+0100-02BA` + extensões): cobre diacríticos e sinais adicionais presentes em notas, epígrafes e obras estrangeiras ocasionais.
- Nenhuma requisição a `fonts.googleapis.com` ou `fonts.gstatic.com` é emitida em [index.html](../../../index.html) ou [sw.js](../../../sw.js).
- Os cartões de versos em Canvas 2D (`drawShareCard`) pré-carregam `CARD_FONT_SPECS` na abertura do app e aguardam carregamento apenas se necessário, garantindo tipografia local mesmo offline.
