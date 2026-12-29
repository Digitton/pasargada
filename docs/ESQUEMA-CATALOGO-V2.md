# Pasárgada — Esquema do Catálogo v2 (`B022`)

> **Status:** Formalizado na Onda 02 (`v0.5.2` candidata local, sobre a base publicada `v0.5.1`).
> **Fonte oficial única:** [`poemas.json`](../poemas.json) (`CATALOG_SCHEMA_VERSION = 2`).
> **Validador automatizado:** `tests/audit/validate-catalog.mjs` (`npm run validate-catalog`).

---

## 1. Visão Geral

O catálogo oficial do Pasárgada é um **array JSON não vazio** de registros de obras poéticas. Cada registro representa uma **obra literária** com identificador permanente (`id`) e, opcionalmente, múltiplas **edições** (`edicoes[]`) quando existem variantes editoriais documentadas (ex.: edição histórica e edição atualizada, conforme `D023`).

Este documento distingue explicitamente:

- **Regras estruturais gerais:** obrigatórias para qualquer catálogo v2 (inclusive expansões futuras na Onda 03+).
- **Invariantes da base `v0.5.1`:** contagens específicas verificadas apenas quando `--expect-baseline-counts` é informado (`330` obras, `18` autores, `3` obras com múltiplas edições).

---

## 2. Estrutura de cada Obra (nível superior)

### 2.1 Campos obrigatórios

| Campo | Tipo | Regra |
|---|---|---|
| `id` | `string` | Slug permanente (`^[a-z0-9]+(?:-[a-z0-9]+)*$`), não pode ser chave perigosa (`__proto__`, `constructor`, `prototype`), **único** em todo o catálogo. |
| `autor` | `string` | Não vazio após `.trim()`. |
| `titulo` | `string` | Não vazio após `.trim()`. |
| `texto` | `string` | Não vazio após `.trim()`. Versos separados por `\n`; estrofes por linha em branco (`\n\s*\n`). |
| `edicao_padrao` | `string` | Identificador da edição padrão exibida por omissão (não vazio, sem chaves perigosas). |
| `tipo_edicao` | `string` | Valores permitidos: `'unica'`, `'historica'` ou `'atualizada'`. |
| `criterio_editorial` | `string` | Não vazio; documenta a procedência ou critério textual adotado. |
| `versao_texto` | `string` | Hash FNV-1a 32 bits no formato `fnv1a32:<8 hex minúsculos>`, correspondendo exatamente a `fnv1a32(texto.trim())`. |

### 2.2 Campos opcionais

| Campo | Tipo | Regra |
|---|---|---|
| `aliases` | `string[]` | IDs legados alternativos. Cada item deve ser slug válido, sem chaves perigosas, **sem colidir com qualquer `id` oficial** e **sem ambiguidade entre obras distintas** (e sem duplicatas na mesma obra). |
| `datas` | `string \| null` | Datas biográficas do autor (ex.: `"1524–1580"`). |
| `pais` | `string \| null` | País/origem literária (ex.: `"Brasil"`, `"Portugal"`). |
| `movimento_literario` | `string \| null` | Movimento literário. |
| `biografia` | `string \| null` | Nota biográfica do autor. |
| `livro` | `string \| null` | Obra/livro de origem. |
| `ano` | `number \| string \| null` | Ano de publicação (finito se número). |
| `fonte_url` | `string \| null` | URL de referência (`http://` ou `https://`, quando string não vazia). |
| `edicoes` | `Edicao[]` | Presente apenas em obras com múltiplas edições (ver §3). |

---

## 3. Regras para Obras de Edição Única e Múltipla

### 3.1 Obra de edição única (`edicoes` ausente ou indefinido)
- `tipo_edicao` é normalmente `'unica'` (também aceito `'historica'` ou `'atualizada'` quando documentado).
- `edicao_padrao`, `versao_texto`, `criterio_editorial` e `texto` descrevem diretamente a única edição da obra.

### 3.2 Obra de edição múltipla (`edicoes` presente)
- `edicoes` deve ser um **array não vazio** de objetos simples (sem chaves perigosas).
- Cada item de `edicoes` deve conter:
  - `edicao_id` (`string`, não vazio, sem chaves perigosas, **único** dentro da obra);
  - `tipo_edicao` (`'unica' | 'historica' | 'atualizada'`);
  - `criterio_editorial` (`string`, não vazio);
  - `texto` (`string`, não vazio);
  - `versao_texto` (`fnv1a32:<8 hex>` igual a `fnv1a32(edicao.texto.trim())`);
  - opcionais: `livro`, `ano`, `fonte_url`.
- `item.edicao_padrao` **deve existir** entre os `edicao_id` de `item.edicoes`.
- **Coerência topo ↔ edição padrão:** os campos de nível superior `texto`, `versao_texto`, `tipo_edicao` e `criterio_editorial` devem coincidir exatamente com os da edição cujo `edicao_id === item.edicao_padrao`.

---

## 4. Invariantes da Base de Referência `v0.5.1` (`--expect-baseline-counts`)

Quando o validador é executado com `--expect-baseline-counts`, verifica adicionalmente:
- Total de obras: **`330`**
- Total de autores distintos: **`18`**
- Total de obras com múltiplas edições (`Array.isArray(edicoes)`): **`3`**

Essas contagens são separadas das regras estruturais para que a expansão editorial planejada na Onda 03 continue utilizando o mesmo validador sem alterar suas regras fundamentais.

---

## 5. Uso do Validador

```bash
# Validação estrutural geral do catálogo oficial
node tests/audit/validate-catalog.mjs

# Validação incluindo contagens da base v0.5.1
node tests/audit/validate-catalog.mjs --expect-baseline-counts

# Validação de arquivo alternativo (ex.: fixture ou candidata futura)
node tests/audit/validate-catalog.mjs --file caminho/para/catalogo.json
```

O validador **nunca modifica** `poemas.json`. Divergências editoriais eventuais devem ser registradas e encaminhadas à Onda 03 (`B031` / `B032` / `B036`).
