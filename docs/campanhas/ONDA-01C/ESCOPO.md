# Onda 01C — Escopo (Infraestrutura Offline e PWA)

## 1. Identificação da Subcampanha

- **Branch:** `onda-01c/infraestrutura-offline`
- **Commit-base (encerramento da 1A-R):** `9da2fd837833ad62785f7adaa2104a0e0cc2d0a3` (`onda-01a/protecao-dados`)
- **Sequência aprovada ([D009](../../DECISOES.md)):** `1A → 1C → 1B → 1D`
- **Versão do aplicativo definida na `1C`:** `0.4.0` (cache `pasargada-app-0.4.0-1`, esquema de backup `v2` inalterado)

## 2. Objetivos e Achados Cobertos

| Achado | Item de backlog | Descrição |
|---|---|---|
| `P06` | `B015` | Isolar namespace de caches (`pasargada-app-*`) sem apagar caches de outros apps em `digitton.github.io`; eliminar mistura de versões entre HTML e catálogo |
| `P04` | `B014` | Disponibilizar localmente fontes WOFF2 licenciadas (`EB Garamond`, `Inter`, `Lora`) e remover dependência de Google Fonts |
| `N07` | `B015` / `B022` | Coerência de versionamento entre `index.html`, `sw.js`, modal de dados, backups, `README.md` e documentação |
| `N08` | `B045` / `B072` (antecipado pela `D011`) | Remover bloqueio de orientação (`portrait-primary`) e separar ícones `any` e `maskable` com área segura no `manifest.json` |
| `N09` | `B015` | `ignoreSearch: true`, fallback de navegação offline para `./index.html` e escopo estrito de cache/interceptação |
| `N10` | `B015` | `new Request(url, { cache: 'reload' })` na instalação do Service Worker para contornar cache HTTP do GitHub Pages (`max-age=600`) |

## 3. Decisões e Diretrizes Respeitadas

- **D003:** manter stack web pura (HTML/CSS/JS + JSON + SW, zero dependências de runtime).
- **D008 / D013:** inverter testes de caracterização `@achado-P04` e `@achado-P06` para `@aceite-P04` e `@aceite-P06`, mantendo os demais `@achado-…` ainda abertos intactos.
- **D009:** sequência `1A → 1C → 1B → 1D`.
- **D010:** correção prioritária de `P06` entregue em commit próprio (`2be1f12`) logo na abertura da `1C`, desbloqueando a avaliação de publicação conjunta (`1A + 1A-R + 1C`).
- **D011:** inclusão de `N08` nesta subcampanha.

## 4. Exclusões Obrigatórias de Escopo

Não foram executadas na `1C`:
- Migração de IDs de poemas/autores ou alterações editoriais em `poemas.json`.
- Novas funcionalidades de leitura ou estudo.
- Modularização ampla de CSS/JS (Onda 02).
- Reformulação visual geral ou mudança de tecnologia de armazenamento.
- Correções de acessibilidade e contraste dos 3 temas reservadas à `1D` (`P08`, `N13`).
- Push, merge em `main`, publicação ou início automático da Subcampanha `1B`.
