# Benchmark de Referência do Catálogo — Onda 02 (`B070`)

> **Gerado em:** 2026-12-29T20:00:28.931Z
> **Script (fora de `PUBLISH_ALLOWLIST`):** `tests/audit/bench-catalogo.mjs`
> **Ambiente:** Node.js `v24.19.0`, Chromium via Playwright (`channel: 'chrome'`), plataforma `win32/x64`.
> **Nota:** Medições de referência para apoiar a decisão futura `B070`. Nenhuma otimização de produto, virtualização, IndexedDB ou SQLite foi implementada na Onda 02.

## Metodologia
- **Acervo real:** `poemas.json` (`330` obras, `18` autores).
- **Amostras sintéticas determinísticas:** geradas em diretório temporário fora do repositório a partir da repetição de registros reais com `id` e `titulo` únicos (`1.000`, `5.000`, `10.000` obras).
- **Consultas medidas:** `"Camões"`, `"palmeiras"`, `"saudade"` (média das 3 consultas).
- **Etapas separadas:**
  1. **Preparo (Node):** `JSON.parse` + criação de índices em memória (`authorMap` / `slugify`).
  2. **Consulta (Node):** varredura linear equivalente a `getFilteredPoems` (sem pré-indexação de texto normalizado).
  3. **Carga + Renderização (Chromium):** tempo até `#count-poemas` refletir o total no DOM (inclui `fetch`, parse, `rebuildPoems` e `renderList`).
  4. **Busca + Renderização (Chromium):** média do disparo `input` até o DOM da lista ser atualizado.

## Resultados

| Amostra | Tamanho JSON | Parse (Node) | Preparo (Node) | Busca média (Node) | Boot + Render (Chromium) | Busca + Render (Chromium) | Nós `.poem-item` no DOM |
|---|---:|---:|---:|---:|---:|---:|---:|
| Real (330) | 0.56 MiB | 0.9 ms | 0.96 ms | 2.93 ms | 205.3 ms | 3.57 ms | 330 |
| Sintético (1.000) | 1.72 MiB | 3.42 ms | 0.78 ms | 9.98 ms | 277.8 ms | 7.83 ms | 1000 |
| Sintético (5.000) | 8.62 MiB | 18.2 ms | 5.03 ms | 40.25 ms | 636.4 ms | 34.8 ms | 5000 |
| Sintético (10.000) | 17.28 MiB | 24.86 ms | 4.64 ms | 68.02 ms | 1841.1 ms | 85.7 ms | 10000 |

## Leitura para `B070` (Onda 07 ou anterior)
- **Acervo atual (`330` obras):** mantém excelente folga tanto em memória quanto na renderização completa do DOM em lista simples com busca linear.
- **Amostras sintéticas (`1.000–10.000` obras):** servem como linha de base reproduzível para observar o crescimento de (a) custo de `normalizeStr` repetido por busca, (b) tamanho do payload JSON no precache e (c) número de nós `.poem-item` renderizados sem paginação/virtualização.
- **Diretriz:** manter JSON estático + módulos ES na Onda 02; reavaliar índice pré-normalizado, paginação de lista ou IndexedDB/SQLite FTS5 apenas quando a expansão real do acervo na Onda 03+ se aproximar dos patamares que degradem UX móvel.
