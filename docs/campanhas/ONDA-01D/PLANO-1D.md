# Pasárgada — Proposta Documental da Subcampanha `1D` (`B016`)

> **Status:** **Planejado — exclusivamente documental.** Nenhuma alteração de código da `1D` foi iniciada.
> **Base de referência:** `v0.5.0` publicada (`51f96fb`, workflow `51970862224`, `D026`).
> **Escopo:** item de backlog **`B016`** — acessibilidade crítica de teclado, foco, semântica e contraste nos três temas.
> **Achados cobertos:** **`P08`** e **`N13`**.

---

## 1. Diagnóstico Atual Medido na `v0.5.0`

### 1.1 Achado `P08` — Teclado, foco, diálogos e semântica (verificado em `tests/e2e/07-acessibilidade.spec.js`)
- **Versos grifáveis (`.verse-line`) e termos do glossário (`.gloss-word`):** não são focáveis via `Tab` nem ativáveis por `Enter`/`Space`; não expõem estado (`aria-pressed` / `aria-expanded`).
- **Modais (`#data-modal`, `#share-modal`) e popover (`#gloss-popover`):**
  - Ao abrir `#data-modal` com `Enter`, o foco permanece fora do diálogo;
  - `Tab` continua navegando por elementos atrás do modal (ausência de *focus trap*);
  - `Escape` não fecha o modal nem o popover;
  - Fechar não restaura o foco ao botão gatilho (`#btn-data-modal`, `#btn-share-card` ou termo do glossário).
- **Abas (`.nav-tabs` e subabas de *Salvos*):** setas `ArrowLeft`/`ArrowRight`, `Home` e `End` não alternam a aba ativa.
- **Indicador de foco e movimento reduzido:** revisar estilos `:focus-visible` (garantindo contorno nítido sem depender de `outline: none`) e respeitar `@media (prefers-reduced-motion: reduce)`.

### 1.2 Achado `N13` — Contraste WCAG AA insuficiente nos três temas
Medições atuais de `tests/audit/catalog-audit.mjs` (geradas na `v0.5.0`):

| Tema | Token com falha | Cor atual | vs. `--bg-page` | vs. `--bg-surface` | vs. `--bg-elevated` | Exigido (AA normal) |
|---|---|---|---|---|---|---|
| `sepia` | `--text-muted` | `#8C7B67` | `3.62:1` (**reprova**) | `3.32:1` (**reprova**) | `3.78:1` (**reprova**) | `>= 4.5:1` |
| `claro` | `--text-muted` | `#827C72` | `3.93:1` (**reprova**) | `3.67:1` (**reprova**) | `4.14:1` (**reprova**) | `>= 4.5:1` |
| `escuro` | `--text-muted` | `#7F7668` | `4.07:1` (**reprova**) | `3.75:1` (**reprova**) | `3.44:1` (**reprova**) | `>= 4.5:1` |

- Os demais tokens auditados (`--text-primary`, `--text-secondary` e `--accent`) já atingem `>= 5.49:1` nos três temas.
- Diagnóstico atual do `axe-core` (`tests/output/axe.json`, tema padrão `sepia`): `1` violação (`color-contrast`, impacto `serious`, **`16` ocorrências** — ex.: `.brand-sub`, `.list-meta > span`, `.poem-item-sub`).

---

## 2. Escopo Técnico Proposto para Implementação Futura

### 2.1 Operabilidade por teclado e semântica (`P08`)
1. **Versos grifáveis:**
   - Opção recomendada: adicionar `tabindex="0"`, `role="button"`, `aria-pressed="true|false"` e handler `keydown` (`Enter` e `Space` com `preventDefault()`) — ou `<button type="button">` com reset CSS explícito para preservar quebra de linha, altura, seleção de texto e tipografia em `EB Garamond`.
   - Avaliar impacto no leitor de tela (NVDA/TalkBack): garantir que a leitura contínua de um poema não fique fragmentada demais nem anuncie ruído excessivo.
2. **Palavras do glossário (`.gloss-word`):**
   - Tornar focáveis (`tabindex="0"`, `role="button"`, `aria-expanded`, `aria-controls="gloss-popover"`) e acionáveis via `Enter`/`Space`, mantendo clique/toque.
   - Ao abrir o popover, permitir fechar com `Escape` e devolver foco ao termo que o abriu.
3. **Gerenciamento de foco em diálogos (`#data-modal`, `#share-modal`):**
   - Garantir `role="dialog"`, `aria-modal="true"` e `aria-labelledby` apontando para o título do modal.
   - Salvar `document.activeElement` antes de abrir; mover foco para o botão de fechar ou primeiro elemento interativo ao abrir.
   - Prender `Tab` e `Shift+Tab` dentro do modal ativo (*focus trap*) usando lista dinâmica de elementos focáveis visíveis.
   - Fechar com `Escape` e restaurar foco ao gatilho original (com fallback seguro caso o gatilho tenha saído do DOM).
   - Aplicar `aria-hidden="true"` (ou `inert`) no fundo enquanto o modal estiver aberto, evitando navegação acidental em leitores de tela.
4. **Navegação por teclado em abas (`tablist`):**
   - Em `.nav-tabs` (*Poemas*, *Autores*, *Salvos*): implementar *roving tabindex* (`tabindex="0"` na aba ativa, `-1` nas demais) e suporte a `ArrowLeft`, `ArrowRight`, `Home` e `End`.
   - Estender o mesmo padrão às subabas de *Salvos* (*Poemas* / *Versos grifados*) e associar `aria-controls` / `role="tabpanel"` onde aplicável.
5. **Foco visível e preferência de movimento:**
   - Definir `:focus-visible` com contraste `>= 3:1` em todos os controles (botões, abas, chips de trilha, itens de lista, versos, termos do glossário e campos de texto).
   - Adicionar `@media (prefers-reduced-motion: reduce)` removendo/suavizando transições e `behavior: 'smooth'` no scroll.
   - Adicionar *skip link* ("Ir para o poema" / "Ir para a lista") visível no foco para usuários de teclado.

### 2.2 Contraste WCAG AA nos três temas (`N13`)
Ajustar o token `--text-muted` (e eventuais cores literais em placeholders/badges/avisos) em `sepia`, `claro` e `escuro` preservando o caráter editorial de cada paleta:

| Tema | Token | Cor atual | Direção de ajuste (meta `>= 4.5:1` contra os 3 fundos) |
|---|---|---|---|
| `sepia` | `--text-muted` | `#8C7B67` | Escurecer levemente na mesma família marrom-acinzentada (ex.: faixa `#6E5F4D`–`#695A49`, conferindo razão `>= 4.5:1` contra `#F6F1E5`, `#EDE4D3` e `#FAF7F0`). |
| `claro` | `--text-muted` | `#827C72` | Escurecer levemente na mesma família cinza-quente (ex.: faixa `#635E56`–`#5F5A52`). |
| `escuro` | `--text-muted` | `#7F7668` | Clarear na mesma família bege-cinza (ex.: faixa `#9B9283`–`#A39989`, conferindo `>= 4.5:1` contra `--bg-page`, `--bg-surface` e `--bg-elevated`). |

- Verificar também placeholders de `<input>`/`<textarea>`, textos de rodapé, badges `.tab-badge`, `.poem-item-sub`, mensagens `.msg-ok`/`.msg-warn`/`.msg-err`, banner `#storage-alert` e `#update-banner`, além dos cartões de citação em *Salvos*.
- *Nota:* os valores hexadecimais exatos deverão ser fechados e confirmados por `catalog-audit.mjs` + `axe-core` nos 3 temas durante a implementação autorizada da `1D`.

---

## 3. Exclusões Obrigatórias

- Não redesenhar o layout estrutural das colunas nem a identidade visual geral do Pasárgada.
- Não antecipar o seletor de edições (`B047`, Onda 04) nem comparação lado a lado (`B063`, Onda 06).
- Não ampliar o acervo nem alterar textos editoriais em `poemas.json`.
- Não alterar a estratégia de hospedagem, `BACKUP_SCHEMA_VERSION` ou o isolamento de cache (`P06`/`1C-R`).
- Não migrar tecnologia de armazenamento nem modularizar amplamente `index.html` (reservado à Onda 02).

---

## 4. Riscos e Mitigações

| Risco | Mitigação |
|---|---|
| Alteração na aparência ou espaçamento dos versos ao torná-los interativos por teclado | Preferir manter marcação limpa (`tabindex="0"` + `role="button"`) ou reset CSS completo; comparar capturas de tela antes/depois no leitor. |
| Regressão na responsividade móvel aceita (`1C-M` / `B045`) | Executar obrigatoriamente `tests/e2e/22-mobile-catalogo-responsividade.spec.js` (9 viewports + fluxos a `360px`). |
| Quebra de foco/teclado durante leitura de digitação no `#poem-note-textarea` ou na busca | Garantir que handlers globais de atalho/Escape não interfiram em digitação nem descartem anotações não salvas. |
| Mudança de contraste descaracterizar a hierarquia visual entre `--text-primary`, `--text-secondary` e `--text-muted` | Ajustar `--text-muted` no mínimo necessário para atingir `>= 4.5:1` nos 3 fundos e ajustar `--text-secondary` suavemente apenas se necessário para manter separação perceptível. |
| Esquecer de incrementar `CACHE_VERSION` ao alterar `index.html` | Seguir o guia [PUBLICACAO-E-OPERACAO.md](../../PUBLICACAO-E-OPERACAO.md): `CACHE_VERSION` (`0.5.x-y`), `npm run sync-release` e `release-integrity --require-published-baseline`. |

---

## 5. Plano de Testes e Critérios de Aceite

1. **Inversão de `@achado-P08` → `@aceite-P08` (`tests/e2e/07-acessibilidade.spec.js`, conforme `D008`/`D013`):**
   - `Tab` alcança versos e palavras do glossário; `Enter`/`Space` alterna grifo (e `aria-pressed`) e abre popover do glossário (`aria-expanded`).
   - `Escape` fecha `#gloss-popover`, `#data-modal` e `#share-modal` e restaura foco ao elemento gatilho.
   - *Focus trap* impede que `Tab` e `Shift+Tab` escapem de `#data-modal` e `#share-modal`.
   - `ArrowLeft`, `ArrowRight`, `Home` e `End` navegam entre as abas da `tablist` e atualizam `aria-selected`.
   - Verificação de `:focus-visible` e `@media (prefers-reduced-motion: reduce)`.
2. **Testes `axe-core` nos três temas (`sepia`, `claro`, `escuro`) — `N13`:**
   - Executar `axe-core` (`wcag2a`, `wcag2aa`, `wcag21aa`) **em cada um dos três temas** (incluindo tela inicial, leitor com poema aberto e `#data-modal` aberto).
   - **Critério de aceite:** **`0` violações de `color-contrast`** nos 3 temas e todas as combinações de `catalog-audit.mjs` (`--text-primary`, `--text-secondary`, `--text-muted`, `--accent` vs. `--bg-page`, `--bg-surface`, `--bg-elevated`) atingindo `AA = true` (`>= 4.5:1`).
3. **Regressão completa:**
   - Executar `npm run audit`, `release-integrity` e suíte Playwright completa (todos os testes existentes + novos da `1D`, 2 rodadas consecutivas).
   - Confirmar `poemas.json` inalterado (`330` obras, `18` autores, mesmos IDs).
4. **Validação manual / leitor de tela (etapa posterior, separada da automatizada):**
   - Navegação completa por teclado no desktop + NVDA (ou leitor equivalente) em 1 sessão.
   - Validação física em Android com TalkBack ativado (foco em poema, grifo, abas e modal de dados) e conferência visual de legibilidade dos três temas sob luz natural e ambiente escuro.

---

## 6. Dependências e Próximo Passo

- Nenhuma dependência técnica pendente após a publicação da `v0.5.0`.
- A execução da Subcampanha `1D` depende de **autorização explícita de Luis** em branch dedicada (`onda-01d/acessibilidade-contraste`) a partir de `main`.
