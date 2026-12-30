# Benchmark de Referência do Catálogo — Onda 02 (`B070`)

> **Gerado em:** 2026-12-30T12:58:39.007Z
> **Script (fora de `PUBLISH_ALLOWLIST`):** `tests/audit/bench-catalogo.mjs`
> **Ambiente:** Node.js `v24.19.0`, Chromium via Playwright (`channel: 'chrome'`), plataforma `win32/x64`.
> **Nota:** Medições de referência para apoiar a decisão futura `B070`. Nenhuma otimização de produto, virtualização, IndexedDB ou SQLite foi implementada na Onda 02.

## Tamanhos do arquivo real `poemas.json` vs. JSON compacto
- **Arquivo real em disco (checkout atual):** `631.127 B` (`0.60 MiB`)
- **Arquivo real normalizado em LF (publicado no GitHub Pages):** `625.120 B` (`0.60 MiB`)
- **JSON serializado compacto sem espaços (`JSON.stringify`):** `590.862 B` (`0.56 MiB`)

## Metodologia
- **Acervo real:** `poemas.json` (`330` obras, `18` autores).
- **Amostras sintéticas determinísticas:** geradas em diretório temporário fora do repositório a partir da repetição de registros reais com `id` e `titulo` únicos (`1.000`, `5.000`, `10.000` obras), serializadas sem espaços.
- **Consultas medidas:** `"Camões"`, `"palmeiras"`, `"saudade"` (média das 3 consultas).
- **Etapas separadas e escopo da medição:**
  1. **Preparo (Node):** `JSON.parse` + criação de índices em memória (`authorMap` / `slugify`).
  2. **Consulta (Node):** varredura linear equivalente a `getFilteredPoems` (sem pré-indexação de texto normalizado).
  3. **Carga + Renderização (Chromium):** tempo até `#count-poemas` refletir o total no DOM (soma `fetch`, parse, `rebuildPoems` e montagem do DOM em `renderList`).
  4. **Busca + Renderização (Chromium):** média do disparo `input` até a atualização síncrona do DOM da lista (soma processamento JS + atualização do DOM).
- **O que não é medido aqui:** tempo de pintura/compositing, consumo de memória RAM/heap e desempenho em celular Android físico.

## Resultados

| Amostra | JSON compacto (`JSON.stringify`) | Parse (Node) | Preparo (Node) | Busca média (Node) | Boot + JS/DOM (Chromium) | Busca + JS/DOM (Chromium) | Nós `.poem-item` no DOM |
|---|---:|---:|---:|---:|---:|---:|---:|
| Real (330) | 0.56 MiB | 1.11 ms | 0.69 ms | 2.75 ms | 235.2 ms | 3.3 ms | 330 |
| Sintético (1.000) | 1.72 MiB | 3.7 ms | 1.39 ms | 11.7 ms | 319.3 ms | 8.77 ms | 1000 |
| Sintético (5.000) | 8.62 MiB | 11.42 ms | 2.92 ms | 33.37 ms | 826.3 ms | 44.57 ms | 5000 |
| Sintético (10.000) | 17.28 MiB | 32.38 ms | 9.6 ms | 83.98 ms | 1854.5 ms | 88.27 ms | 10000 |

## Leitura para `B070` (Onda 07 ou anterior)
- **Acervo atual (`330` obras):** mantém excelente folga tanto em memória quanto na renderização completa do DOM em lista simples com busca linear.
- **Amostras sintéticas (`1.000–10.000` obras):** servem como linha de base reproduzível para observar o crescimento de (a) custo de `normalizeStr` repetido por busca, (b) tamanho do payload JSON no precache e (c) número de nós `.poem-item` renderizados sem paginação/virtualização.
- **Diretriz:** manter JSON estático + módulos ES na Onda 02; reavaliar índice pré-normalizado, paginação de lista ou IndexedDB/SQLite FTS5 apenas quando a expansão real do acervo na Onda 03+ se aproximar dos patamares que degradem UX móvel.
