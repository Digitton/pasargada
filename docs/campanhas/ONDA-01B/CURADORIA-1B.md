# Pasárgada — Curadoria Editorial e Biográfica da Subcampanha `1B` (`1B.2`)

> **Deliberações aplicadas:** `E-01` a `E-07` aprovadas por Luis em 25/12/2026 ([D024](../../DECISOES.md)) e critérios editoriais de [D023](../../DECISOES.md).
> **Diretriz de honestidade documental:** nenhuma conferência visual de fac-símile (imagem/PDF original digitalizado) é declarada concluída neste documento. As verificações abaixo baseiam-se no código vigente da `v0.4.1` (`referencia-v0.4.1.json`) e nas transcrições wikitexto da **Wikisource em português (`pt.wikisource.org`)** consultadas via API em 26/12/2026. Os identificadores da **BBM Digital USP** são registrados para conferência visual direta posterior.

---

## 1. As 3 Obras Coincidentes (`E-02`, `E-03`, `E-04`)

### 1.1 *Canção do Exílio* (`goncalves-dias-cancao-do-exilio`) — `E-02`

- **Deliberação:** preservar a versão atualizada em **5 estrofes** como edição padrão (`primeiros-cantos-1846-atualizada`) e documentar a versão histórica (`primeiros-cantos-1846-historica`).
- **Fontes consultadas:**
  - *Wikisource (transcrição wikitexto consultada em 26/12/2026):* `Página:Primeiros cantos- poesias.pdf/13` (rev. `547074`, `pagequality level="3"`) e `Página:Primeiros cantos- poesias.pdf/14` (rev. `547083`, `pagequality level="3"`), páginas impressas 9–10 de *Primeiros Cantos* (1846).
  - *Referência para inspeção visual de fac-símile (pendente):* BBM Digital USP, *Primeiros Cantos* (Rio de Janeiro: Eduardo e Henrique Laemmert, 1846), item `45000018348`.
- **Causa da perda de estrofes no `poemas.json` anterior:** a transcrição da Wikisource divide o poema entre as páginas 13 e 14 do PDF com `{{nop}}`; o coletor original colapsou as estrofes em apenas 2 blocos.
- **Comparação textual resumida (24 versos; 11 divergências ortográficas/pontuação):**
  - *Edição padrão (`atualizada`, 5 estrofes, `versao_texto: fnv1a32:6b959da4`):* preserva texto e 5 estrofes da `v0.4.1` (`gorjeiam`, `céu`, `várzeas`, `têm`, `cismar, sozinho, à noite`, `tais`, `Deus`, `desfrute`, `qu'inda`), mantendo vocabulário, métrica e ritmo intactos.
  - *Edição histórica (`historica`, 5 estrofes restauradas conforme p. 13–14 da Wikisource):* preserva grafia histórica (`gorgeião`, `céo`, `varzeas`, `scismar — sósinho — á noite —`, `taes`, `Deos`, `eu desfructe`, `qu’inda`), marcada como **provisória** até inspeção visual do fac-símile de 1846.
  - *Nota editorial sobre verso 21:* a transcrição `Página:.../14` traz `"Sem que eu desfructe os primores"` (com pronome `"eu"`), enquanto a versão embutida da `v0.4.1` traz `"Sem que desfrute os primores"`. Mantida a leitura vigente na edição atualizada e registrada a variante na histórica.

### 1.2 *A Carolina* (`machado-de-assis-a-carolina`) — `E-03`

- **Deliberação:** adotar ***Relíquias de Casa Velha* (1906)** como referência oficial em **4 estrofes** (`reliquias-de-casa-velha-1906-atualizada`) e documentar a transcrição histórica (`reliquias-de-casa-velha-1906-historica`).
- **Fontes consultadas:**
  - *Wikisource (transcrição wikitexto consultada em 26/12/2026):* `Página:Reliquias de Casa Velha.djvu/10` (rev. `449799`, `pagequality level="3"`), *Relíquias de Casa Velha* (1906).
  - *Referência para inspeção visual de fac-símile (pendente):* BBM Digital USP, *Relíquias de Casa Velha* (Rio de Janeiro: H. Garnier, 1906), item `45000018598`.
- **Correção bibliográfica confirmada:** o metadado `Poesias Completas (1901)` no `poemas.json` anterior era anacrônico (Carolina Xavier de Novais faleceu em outubro de 1904; a página da própria Wikisource já transcluía `Reliquias de Casa Velha.djvu/10`). Ambas as edições passam a referenciar ***Relíquias de Casa Velha* (1906)**.
- **Comparação textual resumida (14 versos; 6 divergências):**
  - *Edição padrão (`atualizada`, 4 estrofes):* preserva a leitura em 4 estrofes da `v0.4.1` (`descansas`, `aquele afeto`, `existência apetecida`, `num recanto pôs`, `malferidos`).
  - *Edição histórica (`historica`, 4 estrofes conforme `Reliquias de Casa Velha.djvu/10`):* preserva `descanças`, `aquelle affecto`, `toda a humana lida`, `existencia appetecida`, `n’um recanto poz`, `mal feridos`.
  - **Lacuna registrada (provisória):** o verso 6 apresenta `"Que, a despeito de toda humana lida,"` na `v0.4.1` vs. `"Que, a despeito de toda a humana lida,"` em `Reliquias de Casa Velha.djvu/10`. Mantida a leitura vigente na edição atualizada como **provisória** até conferência direta do fac-símile H. Garnier (1906).

### 1.3 *Acrobata da Dor* (`cruz-e-sousa-acrobata-da-dor`) — `E-04`

- **Deliberação:** preservar **4 estrofes** e *Broquéis* (1893) como referência (`broqueis-1893-atualizada`), registrando a necessidade de conferir no fac-símile a leitura `"gavrochc"` e a pontuação.
- **Fontes consultadas:**
  - *Wikisource (transcrição wikitexto consultada em 26/12/2026):* `Página:Broqueis.pdf/109` (rev. `358881`, `pagequality level="4"`) e `Página:Broqueis.pdf/110` (rev. `358883`, `pagequality level="4"`).
  - *Referência para inspeção visual de fac-símile (pendente):* BBM Digital USP, *Broquéis* (Rio de Janeiro: Magalhães Editores / Typ. G. Leuzinger e Filhos, 1893), item `45000018780`.
- **Achado importante na Wikisource:** embora marcada como `level="4"`, a página `Broqueis.pdf/109` contém `"Salta, gavrochc, salta clown, varado"` (típico erro de OCR `e -> c` em tipografia do séc. XIX) e `Broqueis.pdf/110` omite vírgula/ponto final nos versos 13 e 14 (`"estuoso e quente"` / `"tristissimo palhaço"`). Como **não houve inspeção visual direta do fac-símile PDF/imagem**, o registro histórico mantém exatamente o texto capturado da Wikisource com alerta explícito de **provável erro de OCR pendente de conferência visual**.
- **Edições registradas:**
  - *Edição padrão (`atualizada`, 4 estrofes, `Broquéis`, 1893):* preserva a leitura vigente da `v0.4.1` (`num riso`, `dor`, `gavroche`, `Pedem-te`, `despreza`, `retesa`, `piruetas`, `embora caias`, `quente,`, `palhaço.`), marcada como **provisória** quanto à pontuação original de 1893 até conferência do fac-símile.
  - *Edição histórica (`historica`, 4 estrofes restauradas de p. 109–110, `Broquéis`, 1893):* documenta a transcrição exata da Wikisource com a lacuna de conferência de `"gavrochc"` e da pontuação final registrada em `criterio_editorial`.

---

## 2. As 10 Obras Exclusivas do HTML (`BUILTIN_POEMS`)

Todas as 10 obras exclusivas são migradas integralmente para `poemas.json` com seus **IDs legados congelados (`E-07`)**, `tipo_edicao: 'unica'` (sem duplicação artificial, `E-01`), preservando os 2 autores exclusivos (**Mário de Andrade** e **Oswald de Andrade**):

| ID legado congelado | Autor | Título | Livro / Ano | Observação |
|---|---|---|---|---|
| `luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver` | Luís de Camões | *Amor é fogo que arde sem se ver* | Rimas (1595) | **Separado** de `luis-de-camoes-amor-he-hum-fogo-que-arde-sem-se-ver` (`E-06`); consolidação reservada à Onda 03. |
| `bocage-ja-bocage-nao-sou-a-cova-escura` | Bocage | *Já Bocage não sou!... À cova escura* | Rimas (1805) | Migrado sem alteração textual. |
| `alvares-de-azevedo-se-eu-morresse-amanha` | Álvares de Azevedo | *Se eu morresse amanhã* | Obras de Manoel Antonio Alvares de Azevedo (1862) | Migrado sem alteração textual. |
| `castro-alves-adormecida` | Castro Alves | *Adormecida* | Espumas Flutuantes (1870) | Migrado sem alteração textual. |
| `olavo-bilac-via-lactea-soneto-xiii` | Olavo Bilac | *Via Láctea (Soneto XIII)* | Poesias (1888) | Migrado sem alteração textual. |
| `augusto-dos-anjos-psicologia-de-um-vencido` | Augusto dos Anjos | *Psicologia de um vencido* | Eu (1912) | Migrado sem alteração textual. |
| `florbela-espanca-fanatismo` | Florbela Espanca | *Fanatismo* | Livro de Sóror Saudade (1923) | Migrado sem alteração textual. |
| `fernando-pessoa-autopsicografia` | Fernando Pessoa | *Autopsicografia* | Revista Presença (1932) | Migrado sem alteração textual. |
| `mario-de-andrade-o-trovador` | **Mário de Andrade** | *O Trovador* | Pauliceia Desvairada (1922) | Autor exclusivo preservado (18 autores no total). |
| `oswald-de-andrade-pronominais` | **Oswald de Andrade** | *Pronominais* | Pau-Brasil (1925) | Autor exclusivo preservado (18 autores no total). |

---

## 3. Revisão e Padronização das 11 Biografias Divergentes + 2 Exclusivas (`E-05`)

Padrão editorial adotado: naturalidade/escopo histórico, gênero/movimento, obras de referência verificadas e tom descritivo equilibrado (evitando superlativos sem contextualização e corrigindo a grafia `"contensão"` → `"contenção"` em Machado de Assis).

| Autor | Texto anterior (HTML) | Texto anterior (JSON) | Biografia revisada e padronizada (`1B`) | Motivo do ajuste |
|---|---|---|---|---|
| **Luís de Camões** | Maior poeta da língua portuguesa, autor da epopeia Os Lusíadas e de uma extensa lírica reunida postumamente nas Rimas (1595). | Maior poeta da língua portuguesa, autor da epopeia Os Lusíadas e das Rimas (1595). | Poeta português do Classicismo, autor da epopeia *Os Lusíadas* (1572) e de extensa obra lírica reunida postumamente nas *Rimas* (1595). | Padroniza estilo informativo e inclui data verificada de *Os Lusíadas* (1572). |
| **Bocage** | Manuel Maria Barbosa du Bocage, nascido em Setúbal, foi mestre do soneto lírico e satírico, anunciando a sensibilidade pré-romântica em Portugal. | Manuel Maria Barbosa du Bocage, mestre do soneto lírico e pré-romântico em Portugal. | Manuel Maria Barbosa du Bocage, nascido em Setúbal, destacou-se no soneto lírico e satírico, representando a transição do Arcadismo para a sensibilidade pré-romântica em Portugal. | Mantém naturalidade, vertente satírica e precisão histórico-literária. |
| **Gonçalves Dias** | Poeta maranhense da primeira geração romântica, autor de Primeiros Cantos (1846) e referência da lírica indianista e nacional. | Poeta maranhense da primeira geração romântica, autor de Primeiros Cantos (1846). | Poeta maranhense da primeira geração romântica brasileira, autor de *Primeiros Cantos* (1846) e referência da lírica indianista e nacionalista. | Preserva caracterização completa e explicita contexto brasileiro. |
| **Álvares de Azevedo** | Poeta paulistano da segunda geração romântica brasileira, autor de Lira dos Vinte Anos, marcado pela melancolia, ironia e imaginação noturna. | Poeta paulistano da segunda geração romântica, autor de Lira dos Vinte Anos. | Poeta paulistano da segunda geração romântica brasileira, autor de *Lira dos Vinte Anos* (1853), marcado pela melancolia, ironia e imaginação noturna. | Acrescenta ano da edição póstuma de *Lira dos Vinte Anos* (1853). |
| **Castro Alves** | Poeta baiano da terceira geração romântica, autor de Espumas Flutuantes (1870), conhecido pelo lirismo apaixonado e pela poesia abolicionista. | Poeta baiano da terceira geração romântica, autor de Espumas Flutuantes (1870). | Poeta baiano da terceira geração romântica brasileira, autor de *Espumas Flutuantes* (1870), reconhecido pelo lirismo amoroso e pela poesia social e abolicionista. | Consolida e qualifica as duas vertentes centrais. |
| **Machado de Assis** | Romancista, contista e poeta carioca, fundador da Academia Brasileira de Letras, cuja poesia une **contensão** clássica e delicadeza afetiva. | Escritor carioca e fundador da Academia Brasileira de Letras, autor de Crisálidas e Ocidentais. | Romancista, contista e poeta carioca, fundador da Academia Brasileira de Letras, autor de *Crisálidas* (1864) e *Ocidentais* (1901), cuja poesia une contenção clássica e delicadeza afetiva. | **Corrige erro ortográfico (`"contensão"` → `"contenção"`)** e reúne os títulos poéticos do JSON. |
| **Olavo Bilac** | Poeta carioca e principal expoente do Parnasianismo brasileiro, autor de Poesias (1888), celebrado pelo apuro métrico e sonoro. | Principal expoente do Parnasianismo brasileiro, autor de Poesias (1888). | Poeta carioca e um dos principais nomes do Parnasianismo brasileiro, autor de *Poesias* (1888), reconhecido pelo apuro métrico e sonoro. | Preserva naturalidade e evita superlativo absoluto. |
| **Cruz e Sousa** | Poeta catarinense e principal nome do Simbolismo brasileiro, autor de Broquéis (1893), destacando-se pela musicalidade e intensidade espiritual. | Poeta catarinense e maior nome do Simbolismo brasileiro, autor de Broquéis (1893). | Poeta catarinense e referência central do Simbolismo brasileiro, autor de *Broquéis* (1893), destacado pela musicalidade e intensidade espiritual. | Evita superlativo absoluto e preserva os traços do HTML. |
| **Augusto dos Anjos** | Poeta paraibano autor de Eu (1912), célebre por fundir vocabulário científico, angústia existencial e rigor formal. | Poeta paraibano autor de Eu (1912), célebre pela fusão de vocabulário científico e rigor formal. | Poeta paraibano, autor de *Eu* (1912), conhecido por fundir vocabulário científico, angústia existencial e rigor formal. | Mantém as três marcas estéticas de forma padronizada. |
| **Florbela Espanca** | Poetisa alentejana nascida em Vila Viçosa, reconhecida pela força confessional e perfeição formal de seus sonetos. | Poetisa alentejana reconhecida pela força confessional e perfeição formal de seus sonetos. | Poeta portuguesa nascida em Vila Viçosa (Alentejo), autora de *Livro de Sóror Saudade* (1923), reconhecida pela força confessional e rigor formal de seus sonetos. | Inclui naturalidade e obra de referência presente no próprio acervo. |
| **Fernando Pessoa** | Poeta lisboeta e figura central do Modernismo português, criador de uma vasta obra assinada em nome próprio e através de heterônimos. | Poeta lisboeta e figura central do Modernismo português, criador de diversos heterônimos. | Poeta lisboeta e figura central do Modernismo português, autor de extensa obra assinada em nome próprio (ortônimo) e por meio de heterônimos como Alberto Caeiro, Ricardo Reis e Álvaro de Campos. | Explicita obra ortônima e os três heterônimos presentes na antologia. |
| **Mário de Andrade** *(só HTML)* | Escritor, musicólogo e crítico paulistano, autor de Pauliceia Desvairada (1922) e um dos principais articuladores da Semana de Arte Moderna. | *(ausente)* | Escritor, musicólogo e crítico paulistano, autor de *Pauliceia Desvairada* (1922) e um dos principais articuladores da Semana de Arte Moderna. | Preservado integralmente na consolidação. |
| **Oswald de Andrade** *(só HTML)* | Poeta e dramaturgo paulistano, autor de Pau-Brasil (1925), pioneiro na síntese poética, no humor crítico e na valorização da fala brasileira. | *(ausente)* | Poeta e dramaturgo paulistano, autor de *Pau-Brasil* (1925), pioneiro na síntese poética, no humor crítico e na valorização da fala brasileira. | Preservado integralmente na consolidação. |

*(Nota: as biografias no JSON final são gravadas em texto plano sem asteriscos de markdown, pois o leitor renderiza `escapeHtml(author.biografia)`.)*

---

## 4. Lacunas e Itens Deferidos para a Onda 03

- **Conferência visual direta de fac-símiles pendente:** BBM Digital USP `45000018348` (*Primeiros Cantos*, 1846), `45000018598` (*Relíquias de Casa Velha*, 1906 — verso 6 `toda humana lida` vs. `toda a humana lida`) e `45000018780` (*Broquéis*, 1893 — leitura de `"gavrochc"` e pontuação dos versos 13–14).
- **Fusão dos dois registros de Camões (`E-06`):** deferida para a Onda 03 (`B036`), preservando ambos os IDs legados na `1B`.
- **Reconstrução em massa de estrofes nos 249 registros do JSON (`catalogNoBlankLineStanza: 249`) e variantes próximas internas (`A Jovem Cativa`/`A joven captiva`, `escasso`/`scasso`):** deferidas para a Onda 03 (`B031`/`B032`/`B036`).
