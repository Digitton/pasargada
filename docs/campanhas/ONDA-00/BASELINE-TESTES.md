# Onda 00 — Baseline de Testes de Referência

## 1. Ambiente e Execução

| Item | Configuração |
|---|---|
| Diretório da suíte | [tests/](../../../tests/) (isolado do runtime; sem impacto em produção) |
| Dependências de desenvolvimento | `@playwright/test@1.65.2`, `axe-core@4.14.1` |
| Navegador | Google Chrome `158.0.8127.109` (`channel: 'chrome'`, `locale: 'pt-BR'`) |
| Servidor de teste | Node puro ([serve.mjs](../../../tests/server/serve.mjs)) em `http://localhost:4173/pasargada/` com variantes em memória e controle `/__test/reset` e `/__test/state` |
| Dados de teste | Apenas fixtures fictícias em [tests/fixtures/](../../../tests/fixtures/) |

### Como instalar e executar
```powershell
cd tests
npm ci
npm run audit
npx playwright test
```
> **Nota:** Não executar `npx playwright install`; a configuração utiliza o Chrome já instalado no sistema.

## 2. Convenção de Tags dos Testes (Decisão D008)

- **`@baseline`:** garante funcionalidades existentes que devem continuar passando em todas as ondas (guarda de regressão).
- **`@achado-Pxx` / `@achado-Nxx`:** **teste de caracterização** que reproduz e afirma o comportamento defeituoso atual na Onda 00. Nas subcampanhas da Onda 01+, cada correção inverterá intencionalmente a asserção do respectivo teste de caracterização para validar a correção.

## 3. Inventário de Testes e Resultados (Duas Passagens Finais)

> **Histórico de ajuste dos scripts (sem alteração de produção):** na 1ª tentativa inicial ocorreram 4 falhas por erros nos próprios testes — `04-backup` clicava `#btn-font-inc` 3 vezes quando `21px→27px` requer 2 cliques (3º botão já `disabled`); `06-pwa` verificava `caches.keys()` no evento `controllerchange` antes do `activate` assíncrono concluir `caches.delete()`; `08-leitura` mudava para viewport mobile com `body.mobile-reading` ativo; e `09-cartao` tentava clicar botão dentro de modal fechado. Corrigidos os scripts e ajustado o título do teste `09-cartao` para refletir com exatidão o observado (`outOfFrame: 0`), foram executadas **duas passagens consecutivas completas** sem alterações entre elas.

| Spec / Teste | Área §8.2 | Achado / Tipo | Passagem 1 | Passagem 2 |
|---|---|---|---:|---:|
| `01-inicializacao`: carrega 330 poemas, 18 autores e cartão Poema do Dia sem erros de console | Inicialização | `@baseline` | Passou (767ms) | Passou (794ms) |
| `01-inicializacao`: Poema do Dia sequencial por autor e instável após carga do catálogo | Inicialização | `@achado-N01` | Passou (3.0s) | Passou (3.3s) |
| `02-catalogo`: embutidos prevalecem sobre registros coincidentes do catálogo externo | Catálogo | `@achado-P02` | Passou (904ms) | Passou (894ms) |
| `02-catalogo`: poema importado localmente sombreia atualização posterior do catálogo oficial | Catálogo / Dados | `@achado-N03` | Passou (1.0s) | Passou (1.1s) |
| `02-catalogo`: `fonte_url` do catálogo é descartada e leitor exibe apenas nota genérica | Catálogo | `@achado-P09` | Passou (780ms) | Passou (801ms) |
| `03-ids-grifos`: deslocamento de verso quebra grifo e retitulação torna dados órfãos | Dados pessoais | `@achado-P03` `@achado-N04` | Passou (1.2s) | Passou (1.3s) |
| `04-backup`: backup exportado omite preferências/importados e não é restaurável | Dados pessoais | `@achado-P01` | Passou (2.3s) | Passou (2.2s) |
| `05-armazenamento`: falha silenciosa em `localStorage.setItem` exibe falso feedback | Dados pessoais | `@achado-P05` | Passou (1.5s) | Passou (1.6s) |
| `05-armazenamento`: app inicializa mesmo quando `localStorage.getItem` lança exceção | Inicialização | `@baseline` | Passou (808ms) | Passou (771ms) |
| `06-pwa`: precache contém `CORE_ASSETS` e CSS de Google Fonts não entra no cache | PWA | `@baseline` `@achado-P04` | Passou (6.2s) | Passou (1.3s) |
| `06-pwa`: leitura funciona offline após cache, sem fonte externa disponível | PWA / Inicialização | `@baseline` `@achado-P04` | Passou (1.5s) | Passou (1.2s) |
| `06-pwa`: ativação do novo SW apaga caches alheios e exibe banner de atualização | PWA | `@achado-P06` | Passou (4.7s) | Passou (4.7s) |
| `06-pwa`: cache-first no index + network-first no `poemas.json` mistura versões na 1ª recarga | PWA | `@achado-P06` | Passou (4.6s) | Passou (2.2s) |
| `07-acessibilidade`: versos/glossário não focáveis, modal sem trap/Escape, setas nas abas | Acessibilidade | `@achado-P08` | Passou (993ms) | Passou (1.0s) |
| `07-acessibilidade`: diagnóstico informativo `axe-core` salvo em `output/axe.json` | Acessibilidade | `@baseline` (indicativo) | Passou (1.6s) | Passou (6.7s) |
| `08-leitura`: temas, tamanho da fonte, entrelinha e Modo Livro persistem | Leitura | `@baseline` | Passou (1.3s) | Passou (1.4s) |
| `08-leitura`: busca sem acentos, estado vazio, autores, filtro, paginação e mobile | Busca / Leitura | `@baseline` | Passou (1.8s) | Passou (1.9s) |
| `08-leitura`: importação e renderização removem recuo inicial de versos por `trim()` | Leitura | `@achado-P10` | Passou (1.0s) | Passou (854ms) |
| `08-leitura`: seleção inicial sempre retorna ao primeiro poema ao recarregar | Leitura | `@achado-P14` | Passou (1.5s) | Passou (985ms) |
| `09-cartao`: cartão trunca em 12 linhas e limita a 6 estrofes; registra coordenadas | Compartilhamento | `@achado-P13` `@achado-N05` | Passou (1.5s) | Passou (1.1s) |
| `09-cartao`: download do cartão PNG gera arquivo válido | Compartilhamento | `@baseline` | Passou (1.1s) | Passou (892ms) |
| `10-voz-copia`: declamação usa `lang pt-BR`, `rate 0.88` e nenhuma seleção de voz | Voz | `@achado-P07` | Passou (955ms) | Passou (807ms) |
| `10-voz-copia`: copiar poema grava formato título, autor, livro/ano e texto | Compartilhamento | `@baseline` | Passou (1.2s) | Passou (804ms) |
| **Total Playwright (23 testes, 1 worker)** | — | — | **23/23 (44,0s)** | **23/23 (40,2s)** |
| **Auditoria estática (`npm run audit`)** | Catálogo / Contraste | Estático | **Passou** | **Passou** |

## 4. Cobertura por Área do Checklist (§8.2 do Plano Diretor)

| Área §8.2 | Testes automatizados cobrindo | Itens pendentes / não testáveis |
|---|---|---|
| Inicialização | `01-inicializacao`, `05-armazenamento` (`getItem` falha), `06-pwa` offline | Comportamento com cache HTTP real do GitHub Pages (`max-age=600`) |
| Catálogo | `catalog-audit.mjs`, `02-catalogo`, `08-leitura` (`@achado-P10`) | Conferência humana dos 320 textos contra edições impressas |
| Busca | `08-leitura` (sem acentos, `<mark>`, estado vazio) | — |
| Leitura | `08-leitura` (temas, fonte, entrelinha, Modo Livro, paginação, mobile `390x844`) | Dispositivo físico pequeno/toque e orientação horizontal bloqueada no manifest |
| Dados pessoais | `03-ids-grifos`, `04-backup`, `05-armazenamento` (`setItem` erro) | — |
| Compartilhamento | `09-cartao`, `10-voz-copia` (cópia) | `navigator.share` / folha de compartilhamento nativa do SO Android |
| Acessibilidade | `07-acessibilidade` (Tab, Enter, Escape, setas, `axe-core`), `catalog-audit.mjs` (contraste) | Teste real com leitor de tela (TalkBack/NVDA) e zoom 200%/400% |
| PWA | `06-pwa` (precache, offline emulado, `controllerchange`, cache alheio, versões misturadas) | Modo avião real em dispositivo físico, prompt de instalação Android, rede instável |
| Voz | `10-voz-copia` (parâmetros de `SpeechSynthesisUtterance` via mock) | Saída de áudio real e disponibilidade de vozes offline em Android/iOS |

## 5. Limitações Explícitas deste Baseline

1. **Offline emulado:** simulado via `context.setOffline(true)`, encerramento de socket em `serve.mjs` e bloqueio de rotas do Google Fonts; não equivale a modo avião em aparelho móvel.
2. **Cabeçalhos HTTP locais:** `serve.mjs` envia `Cache-Control: no-cache`, ao passo que o GitHub Pages usa `max-age=600` (portanto N10 não é reproduzível neste ambiente).
3. **Desktop Chrome apenas:** nenhum teste foi executado em celular físico Android/iOS, leitor de tela real, saída sonora real ou folha nativa de compartilhamento.
4. **Indicador `axe-core`:** executado como diagnóstico complementar no tema padrão sépia apenas (`output/axe.json`).
