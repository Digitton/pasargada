# Onda 01A — Escopo da Subcampanha: Proteção dos Dados Pessoais

| Campo | Registro |
|---|---|
| Campanha | Onda 01 — Subcampanha **1A** (`B010`, `B011` e parcela de gestão/backup de `N03`) |
| Commit-base (Onda 00 aceita) | `497e4e9e2baec17faacc328e1a86dd7232bfe7c9` |
| Branch dedicada | `onda-01a/protecao-dados` |
| Arquivos de produção permitidos | Apenas [index.html](../../../index.html) (CSS/JS inline; nenhum arquivo novo de runtime) |
| Pré-requisito de publicação ([D010](../../DECISOES.md#d010--antecipa%C3%A7%C3%A3o-da-corre%C3%A7%C3%A3o-isolada-de-caches-alheios-p06-antes-de-publicar-em-produ%C3%A7%C3%A3o)) | **Não publicar a 1A em produção no GitHub Pages antes da correção isolada de `P06` em `sw.js`** (micro-subcampanha `1C-P06` ou subcampanha `1C` autorizada) |

## 1. Objetivos

1. **Corrigir `P01`:** tornar o backup completo (favoritos, grifos, anotações, poemas pessoais importados, preferências, conflitos e dados ilegíveis em quarentena), versionado, validado e restaurável com prévia e políticas explícitas de mesclagem e substituição, preservando suporte ao formato legado.
2. **Corrigir `P05`:** auditar todas as leituras e gravações das 8 chaves atuais de `localStorage`, verificar gravações por releitura, preservar dados corrompidos/ilegíveis sem sobrescrevê-los silenciosamente, eliminar falsas confirmações de salvamento e oferecer recuperação em memória (cópia/exportação/tentativa) quando houver falha de escrita.
3. **Corrigir parcela de `N03`:** incluir poemas pessoais importados no backup/restauração e permitir sua remoção individual segura com confirmação, visibilidade de registros associados (favoritos/grifos/notas) e recuperação local recente.
4. **Preparar migrações futuras:** incluir metadados auxiliares (`contexto_migracao`) no backup e preservar referências órfãs sem alterar os IDs vigentes.

## 2. Exclusões Obrigatórias

- **Não** alterar o catálogo oficial ([poemas.json](../../../poemas.json)).
- **Não** migrar IDs de poemas ou autores nesta subcampanha (`1B`).
- **Não** realizar curadoria textual (`1B` / Onda 03).
- **Não** implementar modularização ampla de arquivos (Onda 02).
- **Não** modificar fontes tipográficas nem [manifest.json](../../../manifest.json) (`1C`).
- **Não** alterar nem reformular [sw.js](../../../sw.js) (`1C` / `1C-P06`).
- **Não** alterar [README.md](../../../README.md) ou `icons/`.
- **Não** implementar funcionalidades das ondas posteriores (`P14`, busca avançada, modos de estudo etc.).
- **Não** realizar merge em `main`, push ou publicação sem autorização específica.
- **Não** iniciar a subcampanha `1C`.

## 3. Os 16 Cenários Obrigatórios de Teste

1. Exportação completa de todas as categorias (incluindo preferências, poemas pessoais, conflitos e `contexto_migracao`).
2. Round-trip completo em contexto de navegador limpo (simulando outro dispositivo).
3. Restauração de backup legado (`v1`).
4. Restauração via arquivo e via colagem de JSON.
5. Mesclagem com dados existentes (união sem duplicatas, sem sobrescrever preferências sem escolha).
6. Substituição mediante lista explícita e confirmação obrigatória.
7. Conflitos de anotações e poemas pessoais preservados e resolvidos pelo usuário.
8. Preservação de seções ausentes em backups antigos (tanto em mesclagem quanto em substituição).
9. Arquivos malformados, versões desconhecidas, dados incompatíveis, chaves perigosas (`__proto__`/`constructor`) e proteção contra XSS.
10. Erros de leitura e escrita do `localStorage` (`getItem`, `setItem`, quarentena de dados corrompidos, notas não salvas em memória).
11. `QuotaExceededError` durante diferentes etapas da restauração (no journal, durante gravação dos alvos, e falha dupla alvo + rollback).
12. Recuperação automática após restauração interrompida (`journal` pendente) e proteção contra journal de versão desconhecida ou aba concorrente.
13. Preservação dos registros órfãos na exportação, restauração e remoção de poemas pessoais.
14. Remoção segura de poemas pessoais com confirmação, indicação de associados, lixeira local e restauração.
15. Compatibilidade retroativa e de downgrade com o formato das oito chaves atuais.
16. Ausência de regressões nas demais funcionalidades (`@baseline` existentes).

## 4. Critérios de Encerramento da Subcampanha 1A

- O backup completo (`v2`) pode ser exportado e restaurado em outro contexto de navegador sem perdas.
- Os backups legados (`v1`) são aceitos por arquivo e por colagem.
- A aplicação deixa de exibir qualquer confirmação falsa de salvamento quando o armazenamento falha.
- Uma restauração inválida ou interrompida não provoca perda silenciosa dos dados anteriores.
- Registros conflitantes e órfãos são preservados.
- Os testes de aceitação e regressão (os 16 cenários + suíte pré-existente) estão implementados, executados duas vezes consecutivas e documentados em `docs/campanhas/ONDA-01A/TESTES.md`.
