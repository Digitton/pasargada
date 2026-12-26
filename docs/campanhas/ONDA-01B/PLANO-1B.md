# Pasárgada — Plano Detalhado da Subcampanha `1B` (`B012` e `B013`)

> **Status:** `Em implementação` (branch local `onda-01b/catalogo-unico-identidade-estavel`) — deliberações `E-01` a `E-07` aprovadas por Luis em 25/12/2026 ([D024](../../DECISOES.md)); transcrições/fac-símiles ainda pendentes de inspeção direta ficam explicitamente sinalizadas como provisórias.
> **Base de referência:** commit `4514ed0` (`v0.4.0`), inalterado no catálogo na **`v0.4.1`** (`5e1f798`), com cruzamento integral confirmado contra o inventário diagnóstico `PASARGADA-1B-INVENTARIO-330.csv` (o CSV é estritamente diagnóstico e **não** deve ser importado pelo aplicativo).
> **Decisões relacionadas:** [D002](../../DECISOES.md), [D009](../../DECISOES.md), [D011](../../DECISOES.md), [D012](../../DECISOES.md), [D016](../../DECISOES.md), [D019](../../DECISOES.md), [D021](../../DECISOES.md), [D022](../../DECISOES.md), [D023](../../DECISOES.md) e [D024](../../DECISOES.md).

## 0. Conferência da Base Atual vs. Inventário CSV

A comparação direta entre o código vigente (`index.html` + `poemas.json`) e o inventário CSV anexo confirmou **paridade exata (zero divergências)**:

| Métrica | Inventário CSV | Repositório (`4514ed0`) | Diferença |
|---|---|---|---|
| Registros exclusivos do `poemas.json` | 317 | 317 | 0 |
| Registros exclusivos do HTML (`BUILTIN_POEMS`) | 10 | 10 | 0 |
| Sobreposições (mesmo `id` legado) | 3 | 3 | 0 |
| Total mesclado (união exibida no app) | 330 | 330 | 0 |
| Autores no `poemas.json` | 16 | 16 | 0 |
| Autores exclusivos do HTML | 2 | 2 (*Mário de Andrade*, *Oswald de Andrade*) | 0 |
| Total de autores na união | 18 | 18 | 0 |
| Biografias divergentes (autores coincidentes) | 11 | 11 | 0 |

---

## 1B.1 — Identificadores Permanentes e Compatibilidade (`B012` / `P03` / `N04`)

Atualmente, os IDs dos poemas são recalculados dinamicamente por `slugify(autor) + '-' + slugify(titulo)` em tempo de execução. Qualquer correção editorial futura no título (ex.: *Amor he hum fogo* → *Amor é fogo*) ou no nome do autor/heterônimo quebraria silenciosamente favoritos, grifos e anotações.

### 1.1 Comparativo de estratégias de identificação

| Critério | **Opção A — Congelar IDs legados únicos como campo explícito `"id"`** *(recomendada)* | **Opção B — Novos IDs opacos (UUID/sequencial) + tabela `aliases`** |
|---|---|---|
| **Mapeamento inicial** | Os 330 IDs únicos existentes tornam-se o valor explícito de `"id"` em `poemas.json`. | Gera 330 novos IDs e exige tabela permanente `legacy_id -> new_id`. |
| **Desacoplamento de título/autor** | Total: futuras edições de `titulo` ou `autor` não alteram `"id"`. | Total. |
| **Compatibilidade com dados pessoais atuais** | Imediata (100% dos favoritos, grifos e notas já apontam para o ID oficial). | Exige rotina obrigatória de tradução em toda leitura e restauração. |
| **Compatibilidade com backups `v1` e `v2`** | Nativa sem tradução para registros existentes. | Exige tabela de aliases embarcada permanentemente no app. |
| **Reversibilidade / downgrade** | Simples: versões anteriores ainda reconhecem os IDs legados. | Arriscada: dados gravados com UUID novo viram órfãos em versão anterior. |
| **Custo de implementação e teste** | Baixo, determinístico e fácil de auditar. | Alto, com risco adicional de inconsistência em aliases. |
| **Quando reavaliar** | Quando houver fusão editorial de duplicatas (ex.: Camões abaixo), o ID descartado entra em um campo opcional `aliases: [...]` **apenas nesse caso**. | Apenas se o catálogo crescer drasticamente com geração automatizada ou multi-idioma. |

**Recomendação técnica:** adotar a **Opção A** com suporte pontual a `aliases: []` (somente quando um poema for efetivamente fundido a outro por decisão editorial de Luis), mantendo `slugify` exclusivamente como fallback para importações pessoais legadas que não possuam campo `id`.

### 1.2 Colisões entre poemas pessoais e oficiais (`N03`)

- **Novos poemas pessoais importados pelo leitor:** gerar ID em namespace exclusivo (ex.: `pessoal-<slug>-<sufixo-curto>` ou `pessoal-<hash>`), impedindo colisão futura com qualquer obra oficial adicionada ao catálogo.
- **Poemas pessoais já existentes (legados) cujo ID coincida com um poema oficial:**
  - Não permitir que um poema pessoal **sombreie silenciosamente** o registro oficial na listagem do catálogo (resolvendo o saldo pendente de `N03`).
  - Exibir o registro oficial como obra oficial e o registro pessoal de mesmo ID como entrada pessoal distinta (com rótulo/badge *"Pessoal"* ou em seção separada), preservando integralmente seu texto e suas associações.
  - Manter a proteção já entregue na `1A-R`: nunca apagar automaticamente favoritos, grifos ou anotações compartilhados quando houver colisão de ID na remoção de um poema pessoal.

### 1.3 Referências órfãs

- Favoritos, grifos e anotações cujo `id` não corresponda a nenhum poema do catálogo atual (seja por remoção editorial, backup de outro dispositivo ou teste) **devem permanecer preservados** no `localStorage` e nos backups `v2`.
- A interface deve continuar exibindo essas referências em estado transparente (*"Registro sem vínculo no catálogo atual"*), com título/autor/verso preservados de `pasargada_migration_meta_v1` quando disponíveis, permitindo remoção **somente por ação explícita do leitor**.

### 1.4 Identidade da obra, identidade de cada edição, versionamento textual e fonte bibliográfica (`D023`)

Conforme a decisão formal **[D023](../../DECISOES.md)**, a modelagem da `1B` deve evitar acoplamento que bloqueie múltiplas edições (histórica e atualizada) nas ondas seguintes, **sem implementar agora a interface de alternância nem modificar o acervo existente**:

- **Identidade permanente da obra literária (`id` legado congelado / futuro `obra_id`):** identifica permanentemente a obra em si (ex.: `goncalves-dias-cancao-do-exilio`), independente de alterações futuras de título, autor ou edição.
- **Identidade individual de cada edição (`edicao_id`):** distingue cada edição de uma mesma obra (ex.: `padrao`, `primeiros-cantos-1846-historica`, `primeiros-cantos-1846-atualizada`).
- **Versionamento do conteúdo textual (`versao_texto`):** identifica cada revisão/hash determinístico do texto normalizado dentro de uma edição específica (ex.: `fnv1a32` ou identificador editorial de revisão).
- **Fonte bibliográfica individualizada por edição:** cada edição carrega seus próprios metadados de proveniência (`livro`, `ano`, `fonte_url`, `tipo_edicao`, `criterio_editorial`), impedindo mistura entre dados de edições diferentes (ex.: `Relíquias de Casa Velha`, 1906 vs. `Poesias Completas`, 1901 em *A Carolina*).
- **Compatibilidade plena com registros de edição única:** a imensa maioria do acervo possui apenas uma edição; registros com edição única continuam plenamente válidos sem exigir duplicação artificial nem quebrar leitores, backups `v1`/`v2` ou código existente.
- **Preservação integral dos identificadores legados e dos dados pessoais existentes:** nenhum ID legado válido será descartado ou reescrito silenciosamente.

---

## 1B.2 — Reconciliação Editorial e Biográfica (`B013` / `P02` / `N11` / `D012`)

> **Diretriz obrigatória (`D012`):** nenhum texto, metadado ou biografia foi alterado nesta etapa e nenhuma edição foi escolhida automaticamente. As tabelas abaixo registram o estado real da base e as decisões que dependem de Luis.

### 2.1 As 10 obras exclusivas do HTML (`BUILTIN_POEMS`)

| ID legado | Autor | Título | Livro / Ano (HTML) | Estrofes / Versos | Situação no `poemas.json` |
|---|---|---|---|---|---|
| `luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver` | Luís de Camões | *Amor é fogo que arde sem se ver* | Rimas (1595) | 4 / 14 | Autor presente. **Atenção:** existe variante ortográfica no JSON (ver §2.4). |
| `bocage-ja-bocage-nao-sou-a-cova-escura` | Bocage | *Já Bocage não sou!... À cova escura* | Rimas (1805) | 4 / 14 | Autor presente; obra exclusiva do HTML. |
| `alvares-de-azevedo-se-eu-morresse-amanha` | Álvares de Azevedo | *Se eu morresse amanhã* | Obras de Manoel Antonio Alvares de Azevedo (1862) | 4 / 16 | Autor presente; obra exclusiva do HTML. |
| `castro-alves-adormecida` | Castro Alves | *Adormecida* | Espumas Flutuantes (1870) | 7 / 28 | Autor presente; obra exclusiva do HTML. |
| `olavo-bilac-via-lactea-soneto-xiii` | Olavo Bilac | *Via Láctea (Soneto XIII)* | Poesias (1888) | 4 / 14 | Autor presente; obra exclusiva do HTML. |
| `augusto-dos-anjos-psicologia-de-um-vencido` | Augusto dos Anjos | *Psicologia de um vencido* | Eu (1912) | 4 / 14 | Autor presente; obra exclusiva do HTML. |
| `florbela-espanca-fanatismo` | Florbela Espanca | *Fanatismo* | Livro de Sóror Saudade (1923) | 4 / 14 | Autor presente; obra exclusiva do HTML. |
| `fernando-pessoa-autopsicografia` | Fernando Pessoa | *Autopsicografia* | Revista Presença (1932) | 3 / 12 | Autor presente; obra exclusiva do HTML. |
| `mario-de-andrade-o-trovador` | **Mário de Andrade** | *O Trovador* | Pauliceia Desvairada (1922) | 2 / 10 | **Autor ausente no JSON** — obrigatório migrar para manter 18 autores. |
| `oswald-de-andrade-pronominais` | **Oswald de Andrade** | *Pronominais* | Pau-Brasil (1925) | 1 / 9 | **Autor ausente no JSON** — obrigatório migrar para manter 18 autores. |

### 2.2 As 3 sobreposições (mesmo `id` legado no HTML e no JSON)

Os números abaixo foram verificados diretamente em `tests/output/auditoria-catalogo.json`:

| Obra (`id` legado) | Estrofes HTML / JSON | Linhas divergentes | Livro / Ano (HTML vs. JSON) | `fonte_url` no JSON | Principais divergências observadas |
|---|---|---|---|---|---|
| **Canção do Exílio** (`goncalves-dias-cancao-do-exilio`) | 5 / 2 | 11 de 24 | *Primeiros Cantos* (1846) vs. *Primeiros Cantos* (1846) | `pt.wikisource.org/wiki/Can%C3%A7%C3%A3o_do_Ex%C3%ADlio_%28Gon%C3%A7alves_Dias%29` | Ortografia histórica no JSON (`gorgeião`, `céo`, `varzeas`, `scismar`, `sósinho`, `taes`, `Deos`, `desfructe`, `qu’inda`) vs. atualizada no HTML; separação de estrofes quebrada no JSON (2 blocos em vez de 5). |
| **A Carolina** (`machado-de-assis-a-carolina`) | 4 / 1 | 6 de 14 | *Relíquias de Casa Velha* (**1906**) vs. *Poesias Completas* (**1901**) | `pt.wikisource.org/wiki/A_Carolina` | Ortografia histórica no JSON (`descanças`, `aquelle affecto`, `existencia appetecida`, `n’um recanto poz`, `mal feridos`) vs. atualizada no HTML; JSON perdeu separação dos quartetos/tercetos (1 bloco em vez de 4). **Alerta factual:** verificar a fonte primária antes de decidir — Carolina faleceu em 1904 e o soneto integra *Relíquias de Casa Velha* (1906), tornando o metadado *Poesias Completas (1901)* suspeito de anacronismo. |
| **Acrobata da Dor** (`cruz-e-sousa-acrobata-da-dor`) | 4 / 2 | 10 de 14 | *Broquéis* (1893) vs. *Obra Poética* (1893) | `pt.wikisource.org/wiki/Acrobata_da_Dor` | Erros claros de OCR/pontuação no JSON (`"gavrochc"` no lugar de `"gavroche"`, ausência de vírgula/ponto final nos versos 13 e 14); grafia acentuada antiga (`dôr`, `Pédem-te`, `despréza`, `retéz`, `piruêtas`, `embóra cáias`); divisão em 2 estrofes no JSON vs. 4 no HTML. |

### 2.3 As 11 biografias divergentes (mais 2 exclusivas do HTML)

| Autor | Biografia no HTML (`BUILTIN_POEMS`) | Biografia no `poemas.json` | Observação para revisão factual |
|---|---|---|---|
| **Luís de Camões** | Maior poeta da língua portuguesa, autor da epopeia Os Lusíadas e de uma extensa lírica reunida postumamente nas Rimas (1595). | Maior poeta da língua portuguesa, autor da epopeia Os Lusíadas e das Rimas (1595). | HTML menciona publicação póstuma. |
| **Bocage** | Manuel Maria Barbosa du Bocage, nascido em Setúbal, foi mestre do soneto lírico e satírico, anunciando a sensibilidade pré-romântica em Portugal. | Manuel Maria Barbosa du Bocage, mestre do soneto lírico e pré-romântico em Portugal. | HTML acrescenta naturalidade e vertente satírica. |
| **Gonçalves Dias** | Poeta maranhense da primeira geração romântica, autor de Primeiros Cantos (1846) e referência da lírica indianista e nacional. | Poeta maranhense da primeira geração romântica, autor de Primeiros Cantos (1846). | HTML amplia caracterização literária. |
| **Álvares de Azevedo** | Poeta paulistano da segunda geração romântica brasileira, autor de Lira dos Vinte Anos, marcado pela melancolia, ironia e imaginação noturna. | Poeta paulistano da segunda geração romântica, autor de Lira dos Vinte Anos. | HTML acrescenta traços estéticos. |
| **Castro Alves** | Poeta baiano da terceira geração romântica, autor de Espumas Flutuantes (1870), conhecido pelo lirismo apaixonado e pela poesia abolicionista. | Poeta baiano da terceira geração romântica, autor de Espumas Flutuantes (1870). | HTML cita poesia abolicionista. |
| **Machado de Assis** | Romancista, contista e poeta carioca, fundador da Academia Brasileira de Letras, cuja poesia une **contensão** clássica e delicadeza afetiva. | Escritor carioca e fundador da Academia Brasileira de Letras, autor de Crisálidas e Ocidentais. | **Grafia no HTML:** `"contensão"` → verificar `"contenção"`. JSON cita livros de poesia. |
| **Olavo Bilac** | Poeta carioca e principal expoente do Parnasianismo brasileiro, autor de Poesias (1888), celebrado pelo apuro métrico e sonoro. | Principal expoente do Parnasianismo brasileiro, autor de Poesias (1888). | HTML acrescenta naturalidade e traço formal. |
| **Cruz e Sousa** | Poeta catarinense e principal nome do Simbolismo brasileiro, autor de Broquéis (1893), destacando-se pela musicalidade e intensidade espiritual. | Poeta catarinense e maior nome do Simbolismo brasileiro, autor de Broquéis (1893). | HTML evita superlativo absoluto (`"maior nome"`). |
| **Augusto dos Anjos** | Poeta paraibano autor de Eu (1912), célebre por fundir vocabulário científico, angústia existencial e rigor formal. | Poeta paraibano autor de Eu (1912), célebre pela fusão de vocabulário científico e rigor formal. | HTML inclui `"angústia existencial"`. |
| **Florbela Espanca** | Poetisa alentejana nascida em Vila Viçosa, reconhecida pela força confessional e perfeição formal de seus sonetos. | Poetisa alentejana reconhecida pela força confessional e perfeição formal de seus sonetos. | HTML acrescenta Vila Viçosa. |
| **Fernando Pessoa** | Poeta lisboeta e figura central do Modernismo português, criador de uma vasta obra assinada em nome próprio e através de heterônimos. | Poeta lisboeta e figura central do Modernismo português, criador de diversos heterônimos. | HTML inclui obra ortônima. |
| **Mário de Andrade** *(só HTML)* | Escritor, musicólogo e crítico paulistano, autor de Pauliceia Desvairada (1922) e um dos principais articuladores da Semana de Arte Moderna. | *(ausente no JSON)* | Migrar integralmente com a obra na consolidação. |
| **Oswald de Andrade** *(só HTML)* | Poeta e dramaturgo paulistano, autor de Pau-Brasil (1925), pioneiro na síntese poética, no humor crítico e na valorização da fala brasileira. | *(ausente no JSON)* | Migrar integralmente com a obra na consolidação. |

### 2.4 Achados adicionais no catálogo (delimitação `1B` vs. Onda 03)

Durante a conferência do catálogo (`poemas.json` + HTML) foram identificados casos que exigem decisão editorial (sem alteração agora):

1. **Duplicata provável entre HTML e JSON sob IDs diferentes (escopo de decisão da `1B`):**
   - `luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver` (HTML, 14 versos)
   - `luis-de-camoes-amor-he-hum-fogo-que-arde-sem-se-ver` (JSON, 14 versos, `pt.wikisource.org/wiki/Amor_he_hum_fogo_que_arde_sem_se_ver`)
   - São variantes ortográficas do **mesmo soneto de Camões**. Luis precisa decidir se ambos permanecem durante a `1B` (preservando os 330 registros) ou se um é fundido ao outro com `aliases` na `1B`/Onda 03.
2. **Variantes próximas internas ao `poemas.json` (recomenda-se tratar na Onda 03 — `B031`/`B032`):**
   - *Machado de Assis:* `machado-de-assis-a-jovem-cativa` (54 versos) vs. `machado-de-assis-a-joven-captiva` (54 versos).
   - *Ricardo Reis (Fernando Pessoa):* `ricardo-reis-fernando-pessoa-este-seu-escasso-campo-ora-lavrando` (17 versos) vs. `ricardo-reis-fernando-pessoa-este-seu-scasso-campo-ora-lavrando` (12 versos).
3. **Títulos apenas pontuados / fallback de slug (Onda 03 — `B031`):**
   - `casimiro-de-abreu-item` (título `"***"`, 72 versos) e `casimiro-de-abreu-a` (`"A***"`, 40 versos).
   - `alvares-de-azevedo-a-t` (`"A T..."`, 44 versos) e `alvares-de-azevedo-c` (`"C..."`, 32 versos).
4. **Formatação de estrofes em 249 registros do JSON (`catalogNoBlankLineStanza: 249`):** a reconstrução estrófica e de indentação (`P10`) deve seguir coordenada com a Onda 03 (`B032`), conforme [D011](../../DECISOES.md).
5. **Alternância entre edição histórica e atualizada — aprovada em [`D023`](../../DECISOES.md) (`B036` / `B047`):** a funcionalidade está formalmente aprovada no planejamento oficial, porém sua curadoria pertence à **Onda 03 (`B036`)** e sua interface ao leitor pertence à **Onda 04 (`B047`)**. A `1B` apenas prepara a fundação estrutural compatível (sem criar a UI de alternância agora).

### 2.4.1 Critérios editoriais para atualização ortográfica (`D023`)

Qualquer atualização ortográfica futura (na `1B`, quando decidida por Luis, ou na Onda 03 em `B036`) deverá obedecer obrigatoriamente aos seguintes princípios:
- **Preservar o vocabulário** original da obra (sem substituir palavras arcaicas ou regionais por sinônimos modernos).
- **Preservar a métrica, o ritmo e a escansão** (atenção especial a elisões, crases, apóstrofos e acentuações que afetem sílabas poéticas).
- **Preservar a pontuação autoral** e as características literárias da obra.
- **Documentar os critérios editoriais adotados** antes de publicar qualquer edição atualizada, mantendo a **fonte bibliográfica individualizada por edição**.
- **Proibição expressa:** **não** realizar modernização automática indiscriminada nem reescrever o acervo existente em lote sem revisão editorial documentada.

### 2.5 Deliberações aprovadas por Luis em 25/12/2026 (`D024`)

| Código | Diretriz aprovada | Situação de conferência editorial |
|---|---|---|
| **E-01** | Admitir edições históricas e atualizadas. Preferir inicialmente a atualizada quando disponível e verificada. Quando houver uma só edição, exibi-la sem duplicação artificial. | Diretriz aprovada; aplicada no modelo canônico. |
| **E-02** | Preservar a versão atualizada de *Canção do Exílio* com cinco estrofes e documentar a histórica. | Texto atualizado preservado; transcrição histórica documentada como provisória até conferência direta do fac-símile (1846). |
| **E-03** | Adotar *Relíquias de Casa Velha* (1906) como referência de *A Carolina*. Conferir texto, créditos e quatro estrofes. | Referência e 4 estrofes aplicadas; conferência direta do fac-símile (1906) pendente (ex.: `toda humana lida` vs. `toda a humana lida`). |
| **E-04** | Preservar quatro estrofes em *Acrobata da Dor* e conferir o fac-símile de *Broquéis* (1893), inclusive a leitura de `"gavrochc"` e a pontuação. | 4 estrofes preservadas; inspeção visual do fac-símile de *Broquéis* (1893) ainda pendente (leitura vigente marcada como provisória). |
| **E-05** | Revisar, padronizar e enriquecer as 11 biografias divergentes com informações verificadas. Preservar também Mário de Andrade e Oswald de Andrade. | Revisão documentada em `CURADORIA-1B.md`. |
| **E-06** | Manter separados os dois registros de *Amor é fogo…* durante a `1B`. Preservar os 330 registros. Consolidação como edições da mesma obra fica para a Onda 03, com preservação de ambos os vínculos legados. | Aplicado (`330` registros preservados). |
| **E-07** | Adotar a Opção A: gravar explicitamente os 330 IDs atuais, sem recalculá-los quando títulos e nomes mudarem. Reservar `aliases` para futuras fusões verificadas. | Aplicado no esquema e no código. |

---

## 1B.3 — Consolidação da Fonte Única do Catálogo e Transição Segura (`B012` + `B013`)

A transição deve seguir ordem estrita em que **compatibilidade, migração e recuperação estejam 100% testadas antes de remover `BUILTIN_POEMS` do `index.html`**:

1. **Fase 1 — Aprovação editorial (Luis):** decidir `E-01` a `E-07` (§1B.2) e registrar em `DECISOES.md`.
2. **Fase 2 — Consolidação de `poemas.json` com `"id"` explícito:**
   - Adicionar `"id"` explícito em todos os registros (Opção A) e `versao_texto` (ex.: hash curto do texto normalizado ou identificador de edição).
   - Incorporar as 10 obras exclusivas do HTML (incluindo Mário de Andrade e Oswald de Andrade), consolidar as 3 sobreposições e as 11 biografias conforme decisões de Luis.
   - Validar em script de auditoria: **330 poemas e 18 autores** (ou 329 se Luis aprovar a fusão `E-06`), 0 IDs duplicados, 0 campos obrigatórios ausentes.
3. **Fase 3 — Compatibilidade de leitura, reancoragem e separação de poemas pessoais:**
   - Adaptar `index.html` para ler `p.id` explícito (fallback `slugify` apenas para pessoais legados), aplicar namespace `pessoal-...` em novas importações, impedir sombreamento de oficiais por pessoais e implementar o motor de reconciliação da seção `1B.4` (mantendo `BUILTIN_POEMS` temporariamente como referência/verificação de transição até a Fase 4 passar).
4. **Fase 4 — Bateria obrigatória de testes antes da remoção de `BUILTIN_POEMS`:**
   - **Migração repetível (idempotente):** rodar a migração/reconciliação duas vezes seguidas produz exatamente o mesmo estado sem duplicar favoritos, grifos, metadados ou poemas.
   - **Migração reversível:** backup exportado antes da `1B` restaura integralmente após a `1B`, e dados após a `1B` preservam `id_legado`, `texto_verso` e `versao_texto`.
   - **Atualizações pulando versões intermediárias:** validar salto direto de dados/backups provenientes de versões anteriores (ex.: produção pré-`0.4.0`, `v0.4.0` e `v0.4.1`) diretamente para a `1B`, sem exigir passagem obrigatória por versões intermediárias.
   - **Catálogo indisponível ou corrompido:** comportamento claro e seguro (erro explícito sem sobrescrever nem perder dados pessoais; recuperação quando rede/cache retornar).
   - **Abertura offline após instalação:** confirmar carregamento completo dos 330 poemas e 18 autores sem rede, com fontes locais e leitura de grifos reancorados/pendentes.
   - **Conferência integral de catálogo:** 330 poemas (ou valor aprovado em `E-06`), 18 autores, zero duplicidade de IDs e integridade SHA-256 sincronizada no `sw.js`.
   - **Compatibilidade de backups `v1` e `v2`:** restaurar backups antigos (com e sem `contexto_migracao`) via *Mesclar* e *Substituir*.
   - **Cenários de grifo:** alteração exclusivamente estrófica (índices invariantes), verso inserido, verso repetido (com e sem contexto suficiente), verso dividido, verso removido, grifos legados sem metadados e colisão de poema pessoal com ID oficial.
5. **Fase 5 — Remoção controlada de `BUILTIN_POEMS` e inversão dos testes:**
   - Somente após a Fase 4 ficar 100% verde, remover `BUILTIN_POEMS` do `index.html` e garantir que a carga inicial e offline usem exclusivamente `poemas.json` (com cache versionado em `sw.js` e `CACHE_VERSION` incrementado).
   - Inverter os testes de caracterização `@achado-P02`, `@achado-P03`, `@achado-N03` e `@achado-N04` para `@aceite-*` conforme [D008](../../DECISOES.md) e [D013](../../DECISOES.md).

---

## 1B.4 — Migração e Preservação dos Dados Pessoais (`B012` / `P03`)

Antes de trocar a fonte do catálogo na `1B`, o aplicativo precisa garantir compatibilidade plena com:
- As 8 chaves legadas vigentes no `localStorage`;
- `pasargada_migration_meta_v1` (já preservado pela `1A-R` com `titulo`, `autor`, `id_legado`, `texto_verso`, `versao_texto`);
- Backups **`v1`** (legados, inclusive sem seções opcionais) e backups **`v2`** (produzidos na `v0.4.0` e `v0.4.1`).

### Preservação obrigatória mesmo com ID inalterado

#### Modelo de vínculo dos dados pessoais (`D023`)

- **Favoritos:** vinculados permanentemente à **obra literária** (`id_obra` / `id` legado congelado). Um poema favoritado permanece favoritado independentemente da edição exibida.
- **Grifos:** vinculados à **edição e ao verso** (`id_obra` + `edicao_id` + `versao_texto` + `indice_linha_original` + `texto_verso` original + contexto vizinho). Grifos feitos na edição histórica não são reatribuídos silenciosamente a um verso diferente da edição atualizada.
- **Anotações:** suportar evolução compatível para:
  - **anotações gerais da obra** (mantendo 100% de compatibilidade com a estrutura legada `pasargada_notes_v1[id_obra]` e backups `v1`/`v2`); e
  - **anotações específicas de uma edição** (`id_obra` + `edicao_id`), permitindo ao leitor registrar observações sobre uma transcrição ou variante específica sem perder as notas gerais.

Mesmo quando o `"id"` de um poema permanecer idêntico (ex.: `goncalves-dias-cancao-do-exilio`, `machado-de-assis-a-carolina`, `cruz-e-sousa-acrobata-da-dor`), uma mudança editorial no texto ou na grafia altera índices e strings de versos. Requisitos obrigatórios para a `1B`:

1. **Gravar o texto original na criação do grifo:** no momento exato em que o leitor cria o grifo, persistir imediatamente `texto_verso` original, `edicao_id`, `versao_texto` e contexto vizinho (`contexto_anterior` / `contexto_posterior`), sem depender de reconstrução tardia durante a exportação.
2. **Proteção em `buildBackupPayload` (defeito identificado na base atual):** em `index.html` (`buildBackupPayload`, linhas `4254–4267` na `v0.4.1`), a expressão `liveLine !== null ? liveLine : prevG.texto_verso` atualmente **sobrescreve** o texto original salvo caso o índice ainda aponte para alguma linha do poema novo. Na `1B`, `buildBackupPayload` **deve priorizar o `texto_verso` original preservado** (e nunca substituí-lo pelo conteúdo de um índice potencialmente desatualizado); `liveLine` só pode ser consultado quando não houver `texto_verso` prévio **e** a `versao_texto` corresponder à edição vigente.
3. **Migração de grifos legados sem metadados:** prever rotina dedicada para grifos antigos que contenham apenas `{ poema_id: [indices] }` sem `pasargada_migration_meta_v1`. Essa migração deve usar **referências verificáveis do catálogo anterior** (ex.: snapshot congelado/hash das versões textuais pré-`1B` das obras modificadas, como as 3 sobreposições) para tentar resolver o texto original; na ausência de referência verificável ou em qualquer ambiguidade, marcar como `pendente_revisao` sem inventar texto nem sobrescrever silenciosamente.
4. **Estrutura preservada por grifo:**
   - `id_poema` (obra estável);
   - `edicao_id` (edição na qual o grifo foi criado; assume edição padrão em registros legados);
   - `indice_linha_original` (`lineIndex`);
   - `texto_verso` (conteúdo exato no momento de criação do grifo);
   - `versao_texto` (identificador/hash curto da versão textual da edição sobre a qual o grifo foi criado);
   - `contexto_anterior` / `contexto_posterior` (trecho curto opcional dos versos vizinhos, usado para desambiguar repetições).

### Matriz determinística de reconciliação de grifos

| Cenário | Critério de detecção | Ação permitida | Estado do grifo |
|---|---|---|---|
| **Verso idêntico no mesmo índice** | Texto normalizado igual no mesmo `lineIndex` | Mantém vínculo direto | `ancorado` |
| **Alteração exclusivamente estrófica** | Inserção/remoção apenas de linhas em branco entre estrofes; `getPoemLines()`, quantidade e texto de todos os versos permanecem idênticos | **Não** tratar como inserção, remoção ou divisão de verso: índices `lineIndex` permanecem invariantes; atualizar apenas referência de `versao_texto` se necessário | `ancorado` |
| **1. Verso inserido** | `lineIndex` antigo contém outro texto, mas o `texto_verso` original aparece **exatamente uma vez** no poema novo | Atualiza o ponteiro visual para o novo índice preservando `texto_verso` e `versao_texto` originais | `reancorado` (informativo, reversível) |
| **2. Verso repetido** (ex.: refrões de *Canção do Exílio*) | `texto_verso` aparece **2 ou mais vezes** no poema novo | Compara vizinhos (`contexto_anterior` / `contexto_posterior`) e proximidade do índice. Só reancora se **exatamente um** candidato vencer de forma inequívoca; se empatar ou faltar contexto, **não adivinha** | `reancorado` (único) ou `pendente_revisao` (ambíguo) |
| **3. Verso dividido** (1 verso virou 2, ou 2 viraram 1) | `texto_verso` completo ausente, mas há sobreposição parcial (substring / alta similaridade) | **Não reassociar silenciosamente** a apenas metade do verso. Preservar `texto_verso` integral original e exibir alerta discreto para o leitor confirmar ou regrifar | `pendente_revisao` |
| **4. Verso removido** | `texto_verso` ausente e sem correspondência confiável | **Nunca apagar.** Manter o grifo listado na aba *Salvos* / seção de grifos do poema com o texto original salvo e rótulo *"Verso alterado ou removido na nova edição"* | `orfao_de_verso` |
| **Grifo legado sem metadados** | Sem `texto_verso` prévio e sem correspondência verificável no catálogo anterior | Não inferir silenciosamente contra texto novo divergente; usar snapshot verificável da versão anterior se disponível, senão preservar índice + alerta | `pendente_revisao` |
| **Regra geral de ambiguidade** | Qualquer dúvida entre ≥2 candidatos ou confiança baixa | **Preservar para revisão do leitor** — nunca mover silenciosamente um grifo para outro verso | `pendente_revisao` |

---

## Distribuição por Ondas — Múltiplas Edições (`D023`)

| Onda / Item | Escopo da frente de múltiplas edições | Limite explícito |
|---|---|---|
| **Onda 01 — `1B` (`B012` / `B013`)** | Identidade permanente da obra, `edicao_id`, `versao_texto`, fonte por edição, compatibilidade com edição única, favoritos na obra, grifos na edição/verso e suporte estrutural a notas gerais e por edição | **Sem** interface de alternância entre edições e **sem** modernização em lote do acervo |
| **Onda 02 (`B022`)** | Esquema versionado e validador automático cobrindo registros de edição única e múltipla | Sem alteração visual no leitor |
| **Onda 03 (`B030`, `B031`, `B032` e `B036`)** | Curadoria editorial de edições históricas e atualizadas com critérios documentados (preservando vocabulário, métrica, ritmo e pontuação autoral) e fonte bibliográfica individualizada | Sem modernização automática indiscriminada |
| **Onda 04 (`B047`)** | Interface de alternância entre edições históricas e atualizadas no leitor, exibindo fonte ativa, grifos por edição/verso e anotações gerais ou específicas da edição | — |
| **Onda 06 (`B063`)** | Comparação lado a lado de edições reutilizando integralmente a mesma base estrutural | Sem retrabalho de IDs ou dados pessoais |

---

## Riscos, Dependências e Critérios de Aceite da `1B`

| Subfrente | Dependências | Principais riscos | Critérios de aceite |
|---|---|---|---|
| **1B.1 — Identificadores permanentes** | Decisão `E-07` (Opção A) e `E-06` (eventual alias de Camões) | Colisão com poemas pessoais legados; quebra de IDs em downgrade | Todos os registros oficiais em `poemas.json` com `"id"` explícito e único; zero sombreamento de oficial por pessoal (`N03`); órfãos preservados e visíveis; backups `v1`/`v2` compatíveis |
| **1B.2 — Reconciliação editorial e biográfica** | Decisões `E-01` a `E-06` por Luis e checagem de fonte primária em *A Carolina* (`1901` vs. `1906`) | Escolha arbitrária de edição; perda de estrofes ou propagação de OCR (`"gavrochc"`) | 10 obras exclusivas do HTML preservadas (incluindo Mário e Oswald), 3 sobreposições e 11 biografias reconciliadas com fonte documentada; zero alterações não autorizadas |
| **1B.3 — Consolidação da fonte única** | Conclusão de `1B.1`, `1B.2` e aprovação da bateria `1B.4` | Remoção prematura de `BUILTIN_POEMS` deixando o app sem catálogo em falha de rede/cache | `poemas.json` único e validado (**330 poemas / 18 autores**, ou 329 se `E-06` fundir), abertura 100% offline, tratamento seguro de catálogo indisponível e `CACHE_VERSION` + SHA-256 atualizados |
| **1B.4 — Migração e preservação de dados pessoais** | `1B.1` e `pasargada_migration_meta_v1` (`1A-R`) | Sobrescrita de `texto_verso` em `buildBackupPayload`; deslocamento/perda silenciosa de grifos mesmo com ID inalterado; migração de grifos legados sem metadados; saltos de versão | Texto original gravado na criação do grifo; `buildBackupPayload` preserva `texto_verso` original sem sobrescrever por índice desatualizado; migração idempotente/reversível incluindo saltos de versão e grifos legados sem metadados; distinção entre alteração exclusivamente estrófica e alteração de versos; cobertura de verso inserido, repetido, dividido, removido e ambíguo; `@achado-P02`, `@achado-P03`, `@achado-N03` e `@achado-N04` invertidos para `@aceite-*` |

### 4.2 Sequência da Onda 01 após a `1B`

Conforme [D009](../../DECISOES.md) e [D011](../../DECISOES.md), a **`1D` (`B016` — acessibilidade crítica, teclado/foco e contraste `N13` nos três temas `sepia`, `claro` e `escuro`)** permanece como próxima etapa após o aceite da `1B`.
