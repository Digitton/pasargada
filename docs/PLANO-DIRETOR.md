# Pasárgada — Plano Diretor de Desenvolvimento

| Campo | Registro |
|---|---|
| Versão | 1.0 — proposta inicial consolidada |
| Data | 09/12/2026 |
| Repositório | [Digitton/pasargada](https://github.com/Digitton/pasargada) |
| Aplicativo | [Pasárgada PWA](https://digitton.github.io/pasargada/) |
| Base da análise | Proposta do Projeto: Pasárgada (`proposta_pasargada.md`) e inspeção estática da branch `main` em 09/12/2026 |
| Árvore Git observada | `f001a93daa57dfb6acfebef701aa422919ef82b5` (identificador da árvore, não do commit) |
| Situação | Diretrizes e propostas aprovadas em princípio pelo responsável; execução ainda não autorizada em bloco |

> Este documento é a referência estratégica do desenvolvimento. Aprovar uma ideia não significa autorizar sua implementação imediata. Cada campanha deve ter escopo, critérios de aceitação, testes e revisão próprios. O documento não substitui o código real nem a documentação de arquitetura vigente.

## 1. Identidade e objetivos

O Pasárgada é uma antologia digital de poesia clássica em língua portuguesa, inicialmente centrada em Brasil e Portugal, destinada a evoluir para uma biblioteca literária de referência, portátil e utilizável offline.

O produto deve atender leitores habituais, estudantes, professores e pesquisadores, combinando conforto de leitura, fidelidade textual, descoberta de literatura e ferramentas opcionais de estudo.

### 1.1 Princípios permanentes

- Poesia em primeiro lugar: evitar publicidade invasiva, excesso de controles e estímulos artificiais.
- Estética de livro impresso: EB Garamond para versos e títulos, Lora para biografias e notas, Inter para controles; tema sépia como padrão, claro e escuro como alternativas.
- Fidelidade editorial: preservar versos, estrofes, pontuação, grafia e indentação significativa; distinguir versões e edições; nunca modernizar ou reescrever silenciosamente.
- Offline por padrão: acervo oficial, leitura, busca e ferramentas essenciais disponíveis após instalação/download bem-sucedido. Recursos externos, se oferecidos, devem ser opcionais e identificados.
- Privacidade: sem login obrigatório; dados pessoais locais, exportáveis e restauráveis; nenhum envio de notas ou hábitos de leitura sem consentimento.
- Acessibilidade: navegação por teclado, leitores de tela, contraste, ampliação e interação por toque.
- Simplicidade técnica: preservar HTML, CSS e JavaScript puro com módulos ES enquanto atenderem às necessidades; evitar dependências e infraestrutura sem justificativa.
- Curadoria jurídica e editorial: verificar domínio público por obra, jurisdição, edição e tipo de conteúdo; respeitar atribuições e licenças de fontes, imagens, áudios e dados auxiliares.
- Mudanças incrementais e verificáveis: preservar funcionalidades existentes, dados do usuário e compatibilidade com GitHub Pages durante a evolução.

### 1.2 Divisão de responsabilidades

| Papel | Responsabilidade |
|---|---|
| Responsável pelo projeto | Visão, decisões, aprovação de escopos, validação de experiência e autorização de integração/publicação. |
| ChatGPT | Analisar o repositório e a proposta, planejar, investigar riscos, formular requisitos e prompts, revisar implementações de forma independente. Não implementar código por padrão. |
| Antigravity | Executar a campanha autorizada, implementar código, elaborar/rodar testes, documentar alterações e apresentar evidências. |

## 2. Estado inicial verificado

A análise é estática; não houve execução do aplicativo em navegador, medição de desempenho, teste em dispositivo móvel, verificação jurídica individual das obras ou alteração do repositório. Os números descrevem o snapshot observado, não necessariamente o estado futuro ou a versão publicada.

| Item | Estado em 09/12/2026 |
|---|---|
| Estrutura | `index.html`, `poemas.json`, `manifest.json`, `sw.js`, `README.md`, `icons/` |
| Arquivo principal | 2.674 linhas; 110.173 bytes, reúne CSS, HTML, JS, glossário e dados embutidos |
| Catálogo externo | 320 registros; 492.100 bytes (aprox. 481 KiB); 16 autores/heterônimos, 20 poemas de cada |
| Poemas embutidos | 13; 3 identificadores coincidem com o catálogo externo e têm textos divergentes |
| União teórica | 330 identificadores distintos no acervo oficial após a mesclagem atual, sem importações pessoais; requer confirmação em execução |
| Proveniência | 320 registros externos com `fonte_url`, descartado pela função de mesclagem |
| Datas | 40 registros sem ano informado |
| Estrofes | 249 registros sem linhas em branco entre estrofes; indicador de revisão, não prova de erro em cada registro |
| Duplicatas no JSON | Nenhuma pelo identificador derivado de autor e título empregado pelo código atual |
| Documentação | README ainda descreve 101 poemas/14 autores e instruções de cache antigas |
| Coletor | Script Python mencionado na proposta não consta da árvore observada |

### 2.1 Funcionalidades já existentes a preservar

- Poema do dia determinístico, poema aleatório e trilhas temáticas.
- Lista de autores, biografias, índice de poemas e busca normalizada sem acentos.
- Temas sépia/claro/escuro, cinco tamanhos de fonte, três níveis de entrelinha e Modo Livro.
- Síntese de voz via navegador (disponibilidade offline ainda não garantida).
- Favoritos, grifos por verso, caderno de citações, anotações pessoais e glossário.
- Cópia de poema, cartões de versos em PNG quadrado e Stories, compartilhamento quando suportado.
- Importação de poemas JSON, exportação parcial de dados pessoais, PWA e aviso de atualização.

### 2.2 Achados técnicos e editoriais

| ID | Achado | Evidência / natureza | Prioridade |
|---|---|---|---|
| P01 | Backup exportado não pode ser restaurado pela importação existente. | `index.html` 2552–2606: importação espera poemas; exportação contém dados pessoais. Confirmado por leitura. | Crítica |
| P02 | A mesclagem prioriza poemas embutidos e ignora atualizações de registros coincidentes. | `index.html` 1563–1608, 2609–2620; divergências em *Canção do Exílio*, *A Carolina* e *Acrobata da Dor*. | Crítica |
| P03 | IDs derivados de autor/título; grifos associados ao índice do verso. | `index.html` 1528–1530, 1580–1593, 1688–1690, 1748–1763, 2028–2043. Risco de perda de vínculo/deslocamento após correção. | Crítica |
| P04 | Google Fonts externos, ausentes do precache essencial. | `index.html` 15–17; `sw.js` CORE_ASSETS. Risco offline e dependência externa. | Alta |
| P05 | Falhas de armazenamento ignoradas; confirmação visual pode não representar gravação real. | `index.html` 1498–1513, 2114–2125. | Crítica |
| P06 | Cache pode misturar versões; limpeza abrange caches alheios à aplicação na mesma origem. | `sw.js`: ativação, estratégias network-first/cache-first e skipWaiting. Efeitos em execução a testar. | Alta |
| P07 | Síntese fixa em `pt-BR` e taxa 0,88, sem seleção de voz offline. | `index.html` 1775–1796. | Média |
| P08 | Versos e glossário interativos com `span`; gerenciamento de foco de diálogos não identificado. | `index.html` 1392–1435, 2002–2043 e eventos. Testes de acessibilidade necessários. | Alta |
| P09 | URL da fonte não preservada no modelo usado pelo leitor. | `poemas.json` e `index.html` 1586–1593, 2073–2076. | Alta |
| P10 | `trim()` remove indentação dos versos. | `index.html` 1688–1690, 2028–2043. | Alta |
| P11 | Soneto inferido apenas por 14 versos; temas por palavras-chave. | `index.html` 1700–1712. Classificação heurística, não curatorial. | Média |
| P12 | Documentação e coletor não refletem integralmente o projeto. | README e árvore Git observada. | Alta |
| P13 | Cartão limita a 12 linhas e dimensionamento não verifica todo o bloco após quebra. | `index.html` 2187–2243. Risco de corte/sobreposição; testar antes de afirmar falha visual. | Média |
| P14 | Seleção inicial sempre aponta para o primeiro poema; não há persistência explícita da última leitura no estado examinado. | `index.html` 1538–1612. | Média |

## 3. Arquitetura-alvo (proposta evolutiva)

Não criar toda a árvore de uma vez. Separar por responsabilidades reais e preservar caminhos de publicação e migração. A arquitetura vigente deve ser registrada separadamente em `docs/ARQUITETURA.md`.

```text
pasargada/
  index.html
  manifest.json
  sw.js
  README.md
  assets/
    fonts/                 # arquivos locais e respectivas licenças
    icons/
    images/                # somente imagens autorizadas e creditadas
  css/
    themes.css
    layout.css
    reader.css
    components.css
  js/
    app.js
    catalog.js
    storage.js
    backup.js
    reader.js
    search.js
    glossary.js
    speech.js
    share.js
    navigation.js
  data/
    authors.json
    works.json
    poems.json
    glossary.json
    catalog-meta.json
  scripts/
    collect_poems.py
    validate_catalog.py
  tests/
  docs/
    VISAO-DO-PROJETO.md
    PLANO-DIRETOR.md
    ARQUITETURA.md
    EDITORIAL.md
    BACKLOG.md
    DECISOES.md
    CHANGELOG.md
    campanhas/
      ONDA-00/
      ONDA-01/
      ...
```

### 3.1 Diretrizes de dados e desempenho

- Catálogo oficial com fonte de verdade única; IDs estáveis independentes de título e nome; relação entre autor, obra, edição e poema; versão do esquema e versão do catálogo separadas da versão do aplicativo.
- Migração explícita dos identificadores legados, com preservação de favoritos, notas e grifos. Não mapear grifos ambíguos silenciosamente: conservar dados antigos e apresentar conflitos.
- Registros pessoais separados do acervo oficial. Importar poemas não é restaurar backup. Backup versionado, validado, com prévia, política de mesclagem/substituição e recuperação em caso de erro.
- Preferir JSON enquanto desempenho for satisfatório. Avaliar armazenamento estruturado (IndexedDB) para dados locais e índices, se necessário; comparar SQLite/FTS5 para o pacote nativo quando o volume e as medições justificarem. A marca de mil poemas da proposta é ponto de reavaliação, não obrigação de migração.
- Precache do shell e dos recursos essenciais, fontes locais, isolamento de caches por aplicação, atualização consistente, validação do catálogo e fallback para a última versão válida.
- Testar desempenho com catálogo atual e amostras sintéticas maiores. Indexar texto normalizado quando necessário; evitar renderizações integrais desnecessárias e buscas repetidas.

## 4. Plano de curadoria literária

1. Revisar os 320 registros externos e os 13 embutidos, especialmente textos divergentes, formatação de estrofes, indentação, datas e fontes. Não excluir poemas embutidos exclusivos nem escolher edições sem revisão.
2. Manter URLs, edição/ano consultado, obra de origem, data de publicação/composição quando conhecida, autor e pseudônimo/heterônimo, país, movimento, forma poética e temas. Permitir valor desconhecido sem inventar informações.
3. Incluir status de revisão, proveniência, identificador estável, versão do texto e posição no livro. Documentar distinção entre transcrição, edição histórica e grafia modernizada.
4. Versionar o coletor (Wikisource/MediaWiki, Gutenberg, Portal Domínio Público), com limites de requisições, logs, validação, detecção de duplicatas e revisão humana antes da publicação. Não depender de um notebook externo como única fonte de reprodução.
5. Abandonar progressivamente a coleta de quantidade arbitrária por autor em favor de obras completas e antologias curatoriais. Preservar ordem original, sumário e identidade da edição.
6. Modelar Fernando Pessoa ortônimo e heterônimos como entidades literárias relacionadas, sem confundir identidade autoral ou contagens. Avaliar a inclusão de Álvaro de Campos e outros autores previstos na proposta original, como Mário de Andrade e Oswald de Andrade, após curadoria.
7. Verificar domínio público por obra e território. O critério inicial de falecimento até 1955 em 2026 deve ser conferido juridicamente antes de uso, considerando exceções, direitos de edição, traduções, imagens, gravações e licenças. Planejar atualização anual com revisão humana.

Obras sugeridas para expansão, sem afirmar que estejam integralmente no catálogo atual: *Eu* (Augusto dos Anjos), *Clepsidra* (Camilo Pessanha), *Livro de Mágoas* (Florbela Espanca), *Lira dos Vinte Anos* (Álvares de Azevedo), *Primeiros Cantos* (Gonçalves Dias), *Mensagem* (Fernando Pessoa), *Broquéis* (Cruz e Sousa) e *Poesias* (Olavo Bilac). Selecionar edição, verificar direitos e revisar transcrição antes de publicação.

## 5. Experiência e identidade visual

A interface deve evoluir sem perder a estética editorial. Os conceitos visuais apresentados na análise inicial são propostas, não especificações finais de layout.

| Área | Conteúdo proposto |
|---|---|
| Início | Poema do dia, trecho e acesso ao texto integral, continuar leitura, poema aleatório e descobertas discretas. |
| Biblioteca | Poemas, autores/heterônimos, livros completos, sumários e movimentos literários. |
| Explorar | Temas, formas poéticas, antologias curatoriais, cronologias e relações autorais. |
| Minha biblioteca | Favoritos, caderno de citações, notas, histórico e coleções pessoais. |
| Busca global | Acesso de qualquer área, pesquisa e filtros combinados. |
| Configurações | Preferências de leitura, voz, acessibilidade, armazenamento e backup. |

### 5.1 Leitor

- Modo Leitura: texto limpo, referência, navegação anterior/próximo e biografia discreta.
- Modo Livro: imersão, controles ocultáveis, retorno acessível e sem perda de posição.
- Modo Estudo: glossário opcional, versos numerados quando desejado, comentários, métricas e rimas revisados.
- Controle de tamanho de fonte, entrelinha, espaçamento de estrofes, largura e alinhamento; preservar recuos autorais e aplicar quebra de versos longos sem confundir quebra visual e verso original.
- Retomar último poema e posição; histórico local; marcadores em textos longos.
- Grifar sequências de versos/estrofes, anotações por trecho e desfazer ações acidentais.
- Mostrar fonte textual e referência bibliográfica, com indicação de links externos que exigem internet.
- Melhorar acesso por teclado, leitores de tela, foco, contraste, tamanho dos alvos de toque e redução de movimento. Testar em telas pequenas, grandes, zoom e orientação horizontal quando apropriado.

### 5.2 Pesquisa e descoberta

Pesquisa sem acentos e por verso já existe. Expandir para resultados por poema, autor e livro, filtros combinados (país, século, movimento, forma, tema), ordenação por relevância, frases exatas, flexões de palavras, termos relacionados e navegação até o verso encontrado. Diferenciar resultados textuais de recomendações temáticas.

Substituir classificação heurística de sonetos/temas por metadados revisados. Criar páginas de movimentos literários (Classicismo, Barroco, Arcadismo, Romantismo, Parnasianismo, Simbolismo, Modernismo e outros pertinentes), formas poéticas (soneto, ode, elegia, epigrama, balada, redondilha etc.), universos autorais e antologias temáticas (exílio, mar, brevidade da vida, filosofia, amor, natureza, melancolia).

A cronologia deve distinguir as periodizações brasileira e portuguesa, representar sobreposições e reconhecer que datas são aproximadas e dependem da historiografia adotada.

### 5.3 Estudo, memorização e compartilhamento

- Glossário contextual, notas históricas/culturais/mitológicas e comentários opcionais.
- Escansão, métrica, esquemas de rima e figuras de linguagem, apenas quando revisados; não apresentar inferência automática como análise autorizada.
- Comparação de edições, referência bibliográfica copiável e exportação do caderno em texto/Markdown.
- Memorização offline por estrofes: leitura integral, lacunas, recitação e revelação de versos; posteriormente reconstrução de versos e prática oral, sem gamificação obrigatória.
- Declamação: português brasileiro/europeu, seleção de vozes, velocidade, disponibilidade offline, controles de reprodução e erros compreensíveis. Gravações de domínio público ou licenciadas (ex.: LibriVox) como pacotes opcionais, após verificação de direitos.
- Cartões editoriais PNG 1:1 e 9:16: corrigir ajuste de texto, preservar seleção de versos, ampliar estilos com moderação e manter compartilhamento nativo com fallback.
- Impressão formatada e estatísticas pessoais discretas, locais e opcionais.

## 6. Backlog estratégico e ondas de desenvolvimento

Legenda: **P0** = crítico/fundacional; **P1** = alto valor; **P2** = evolução; **P3** = opcional/posterior. Todos os itens abaixo começam como planejados, não implementados, salvo indicação explícita. Os IDs são permanentes e não devem ser reutilizados. A ordem exata pode ser ajustada após a Onda 0.

| ID | Entrega / proposta | Onda | Prioridade | Situação |
|---|---|---|---|---|
| B000 | Inventário técnico, baseline, mapa de funcionalidades e riscos | 00 | P0 | Planejado |
| B001 | Documentação de visão, arquitetura atual, decisões, backlog e campanhas | 00 | P0 | Planejado |
| B002 | Plano de testes de referência e reprodução de achados | 00 | P0 | Planejado |
| B010 | Backup/restauração completa, incluindo preferências e poemas pessoais | 01 | P0 | Planejado |
| B011 | Validação de armazenamento, erros visíveis e integridade de dados | 01 | P0 | Planejado |
| B012 | IDs estáveis, compatibilidade e migração de favoritos/notas/grifos | 01 | P0 | Planejado |
| B013 | Fonte única do catálogo, atualização de registros e reconciliação dos embutidos | 01 | P0 | Planejado |
| B014 | Fontes locais licenciadas e offline | 01 | P1 | Planejado |
| B015 | Service Worker, isolamento de cache e atualização consistente | 01 | P0 | Planejado |
| B016 | Acessibilidade crítica (teclado/foco/contraste) e correções de navegação urgentes | 01 | P1 | Planejado |
| B020 | Separar CSS e JS em módulos sem regressões | 02 | P1 | Planejado |
| B021 | Testes automatizados e integração contínua adequada à base simples | 02 | P1 | Planejado |
| B022 | Esquema versionado, validador de catálogo e documentação técnica | 02 | P1 | Planejado |
| B030 | Entidades autor, obra, edição, poema e heterônimo; preservar IDs | 03 | P1 | Planejado |
| B031 | Fonte textual, referência bibliográfica, datas, grafia e metadados | 03 | P1 | Planejado |
| B032 | Revisão de estrofes, indentação, divergências, atribuição e edição | 03 | P1 | Planejado |
| B033 | Coletor reproduzível, validação e curadoria anual de domínio público | 03 | P1 | Planejado |
| B034 | Obras completas, sumário, ordem editorial e expansão do acervo | 03 | P1 | Planejado |
| B035 | Metadados curatoriais de tema e forma; abandonar heurísticas frágeis | 03 | P1 | Planejado |
| B040 | Navegação Início/Biblioteca/Explorar/Minha biblioteca | 04 | P1 | Planejado |
| B041 | Tela inicial editorial, poema do dia estável e descoberta aleatória | 04 | P1 | Planejado |
| B042 | Continuar leitura, posição, histórico e marcadores | 04 | P1 | Planejado |
| B043 | Modos Leitura/Livro/Estudo e controles tipográficos completos | 04 | P1 | Planejado |
| B044 | Grifos múltiplos, estrofes e anotações por verso | 04 | P1 | Planejado |
| B045 | Acessibilidade integral, responsividade, retorno e navegação mobile | 04 | P1 | Planejado |
| B046 | Cartões de versos: ajuste de texto, estilos e compartilhamento | 04 | P2 | Planejado |
| B050 | Busca global, filtros, relevância, flexões, frases e salto ao verso | 05 | P1 | Planejado |
| B051 | Coleções pessoais e antologias particulares | 05 | P1 | Planejado |
| B052 | Páginas de movimentos, formas e relações autorais | 05 | P2 | Planejado |
| B053 | Seleções temáticas curatoriais | 05 | P2 | Planejado |
| B054 | Cronologia literária BR/PT, sobreposições e fontes historiográficas | 05 | P2 | Planejado |
| B060 | Modo de memorização offline | 06 | P2 | Planejado |
| B061 | Glossário contextual e notas editoriais | 06 | P2 | Planejado |
| B062 | Escansão, rimas e figuras de linguagem revisadas | 06 | P2 | Planejado |
| B063 | Comparação de edições | 06 | P2 | Planejado |
| B064 | Exportação de citações/notas em texto/Markdown e impressão | 06 | P2 | Planejado |
| B065 | Declamação configurável BR/PT, vozes locais e áudios opcionais | 06 | P2 | Planejado |
| B066 | Estatísticas pessoais opcionais, sem metas impostas | 06 | P3 | Planejado |
| B070 | Reavaliar desempenho/armazenamento, JSON vs. IndexedDB/SQLite FTS5 | 07 ou antes, por evidência | P2 | Planejado |
| B071 | Capacitor, pacote Android AAB, ícones e abertura | 07 | P1 | Planejado |
| B072 | Política de privacidade, direitos, acessibilidade e testes reais | 07 | P0 | Planejado |
| B073 | Preparar publicação Play Store; conferir exigências vigentes e testes de distribuição | 07 | P1 | Planejado |
| B074 | Atualização versionada do catálogo, backup portátil e compartilhamento nativo | 07 | P1 | Planejado |
| B075 | Notificação e widget opcionais de Poema do Dia | 07 | P3 | Planejado |

### 6.1 Sequência, dependências e critérios de saída

| Onda | Escopo | Dependência / critério de saída |
|---|---|---|
| 00 — Consolidação e auditoria | Registrar baseline, reproduzir problemas, documentar arquitetura e dividir Onda 1. | Relatório com evidências, testes de referência e plano aprovado; nenhum código de produção alterado. |
| 01 — Correções e dados | Backup, armazenamento, IDs, catálogo, offline e acessibilidade crítica. | Round-trip de backup, migração sem perda, catálogo corrigível, leitura offline e ausência de regressões críticas demonstrados. |
| 02 — Modularização | CSS/JS/dados, testes e validação. | Paridade funcional com baseline, cache compatível, testes repetíveis e documentação atualizada. |
| 03 — Biblioteca editorial | Modelo literário, fontes, obras, curadoria. | Integridade referencial, textos revisados, edições identificadas e obras navegáveis em ordem. |
| 04 — Experiência de leitura | Navegação, início, leitor e histórico. | Fluxos mobile/desktop validados; preferências e leitura retomadas; sem perda de acessibilidade/offline. |
| 05 — Descoberta e biblioteca pessoal | Busca, coleções, movimentos, formas e cronologia. | Filtros e relevância testados, coleções persistentes e classificação editorial identificável. |
| 06 — Estudo e diferenciação | Memorização, análises, glossário e voz. | Recursos opcionais e offline quando prometido; dados de estudo revisados. |
| 07 — Publicação | Android, desempenho, distribuição e privacidade. | Testes em dispositivos reais, verificação de requisitos legais/loja vigentes e aprovação explícita de publicação. |

A Onda 1 não deve ser um único mega-commit. Sequência candidata: 1A — backup/restauração legada e erros de armazenamento; 1B — mapa de IDs e migração juntamente com a reconciliação do catálogo; 1C — fontes e cache offline; 1D — acessibilidade crítica. O Antigravity deverá propor divisão final na Onda 0, e cada subcampanha terá aceite independente. Fazer testes de referência antes de alterações estruturais.

## 7. Funcionalidades a evitar ou adiar

Rede social interna, rankings, sequências diárias obrigatórias, login compulsório, publicidade invasiva, chatbot literário dependente de serviços externos, reescrita automática de poemas e adoção prematura de frameworks/SQLite. Sincronização eventual deve ser opcional, não substituir backup portátil nem comprometer a filosofia offline. Reavaliar apenas por decisão explícita e documentada.

## 8. Governança das campanhas

Fluxo: análise → definição de requisitos → prompt aprovado → implementação pelo Antigravity → evidências e testes → revisão independente pelo ChatGPT → aprovação do responsável → integração/publicação autorizada → atualização dos documentos.

### 8.1 Regras de execução

- Uma campanha possui ID, escopo, exclusões, dependências, branch/base de referência, riscos, critérios de aceitação e estratégia de reversão.
- Antes de alterar, registrar commit-base real, inventário de funcionalidades e estado dos testes. Não confundir SHA de árvore com SHA de commit.
- Não excluir funcionalidades, dados ou poemas, não reformatar textos históricos e não mudar design fora do escopo sem autorização.
- Trabalhar em branch dedicada; evitar push direto para `main`. Não fazer merge, publicar ou executar alterações destrutivas sem autorização.
- Testar com dados fictícios ou cópias de segurança; nunca usar notas pessoais reais como fixtures. Preservar compatibilidade de dados legados e disponibilizar recuperação.
- Registrar testes efetivamente executados, comandos, resultados e limitações. Diferenciar inspeção estática de comportamento reproduzido. Se um teste não puder ser feito, registrar como pendente.
- Atualizar backlog e changelog após aceite, não apenas após implementação. Estados: planejado → em especificação → autorizado → em implementação → em revisão → aceito/concluído (ou bloqueado/rejeitado).
- Toda mudança de escopo ou arquitetura relevante gera registro em `docs/DECISOES.md` com alternativas, motivo, consequências e data.

### 8.2 Checklist mínimo de regressão

| Área | Verificação |
|---|---|
| Inicialização | Carrega com rede e, após preparação, sem rede; catálogo válido; erro/fallback compreensível. |
| Catálogo | Contagem, autoria, títulos, versos, estrofes, fontes, duplicatas e atualização de registros. |
| Busca | Título, autor, trecho, acentos, filtros, ausência de resultados. |
| Leitura | Temas, tamanho, entrelinha, Modo Livro, navegação, poemas longos, telas pequenas. |
| Dados pessoais | Favoritos, grifos, notas, preferências, importação, exportação, restauração e migração. |
| Compartilhamento | Cópia, cartões quadrados/Stories, texto sem corte, download e fallback. |
| Acessibilidade | Teclado, foco, leitores de tela, contraste, zoom, toque. |
| PWA | Instalação, precache, modo avião, atualização, isolamento de caches e rede instável. |
| Voz | Disponibilidade, idioma, interrupção e comportamento sem voz local. |

## 9. Primeira campanha: Onda 00 — consolidação e diagnóstico

**Objetivo:** preparar o projeto para execução segura de todas as propostas. A primeira tarefa do Antigravity não é redesenhar o aplicativo nem iniciar a modularização; é confirmar o estado atual e estabelecer condições para testar as correções.

**Entregas sugeridas:** `docs/ARQUITETURA.md` (estado atual, não idealizado), `docs/BACKLOG.md` (IDs e prioridades), `docs/campanhas/ONDA-00/DIAGNOSTICO.md` (achados e evidências), `docs/campanhas/ONDA-00/BASELINE-TESTES.md` (procedimentos e resultados) e `docs/campanhas/ONDA-00/PLANO-ONDA-01.md` (subcampanhas, dependências e aceite). Preservar a proposta original em `docs/VISAO-DO-PROJETO.md` mediante cópia fiel, se disponível.

### 9.1 Prompt inicial para o Antigravity

```text
Você atuará como agente de implementação do projeto Pasárgada.

Leia integralmente docs/PLANO-DIRETOR.md (ou o arquivo PLANO-DIRETOR-PASARGADA.md fornecido pelo responsável), a proposta original, o README e os arquivos atuais do repositório Digitton/pasargada. Trabalhe na Onda 00 — Consolidação e Auditoria, em uma branch dedicada a partir do commit-base vigente. Registre o SHA do commit-base.

OBJETIVO
Produzir um diagnóstico técnico e editorial verificável e preparar a execução incremental da Onda 01. Nesta campanha, não implementar correções de produção, novas funcionalidades, modularização, alterações de catálogo, redesign ou migração de dados.

ESCOPO
1. Inventariar a estrutura, fluxos de dados, mecanismos de armazenamento, catálogo, renderização, Service Worker, dependências e funcionalidades existentes.
2. Conferir os achados P01–P14 do Plano Diretor. Para cada um, informar status (confirmado, não confirmado, reproduzido em execução, não testável no ambiente ou superado), arquivo/linha ou referência de commit, evidência, impacto e risco. Registrar outros problemas separadamente.
3. Estabelecer baseline de testes das funcionalidades atuais, com dados fictícios. Se disponível, executar a PWA em ambiente local e navegador com suporte a Service Worker, simular rede offline e atualização. Não afirmar sucesso em dispositivo físico sem teste real.
4. Verificar especificamente o round-trip do backup atual, comportamento da mesclagem do catálogo, estabilidade de IDs/índices dos versos, falhas de armazenamento, fontes offline, isolamento de caches, foco/teclado e formatação de poemas.
5. Documentar arquitetura vigente, backlog com IDs do Plano Diretor, diagnóstico e baseline de testes. Preservar a proposta editorial e registrar divergências sem corrigi-las nesta campanha.
6. Propor subcampanhas da Onda 01, com dependências, arquivos prováveis, migração/reversão, riscos, testes e critérios objetivos de aceite. Priorizar a preservação dos dados pessoais.

RESTRIÇÕES
- Não modificar código de produção, acervo, dados existentes, manifest, Service Worker ou design. São permitidos documentos e, se necessário, testes isolados/fixtures não usados em produção.
- Não introduzir frameworks ou bibliotecas de runtime. Justificar qualquer ferramenta de teste proposta.
- Não excluir recursos, não reformatar poemas, não utilizar dados pessoais reais nos testes.
- Não fazer merge em main, push direto para main ou publicação. Entregar resultados para revisão; se não houver autorização para push da branch, manter as alterações localmente e relatar como revisá-las.
- Não tratar hipóteses como bugs reproduzidos; não esconder testes que falharam ou não foram executados.

ENTREGÁVEIS
- docs/ARQUITETURA.md
- docs/BACKLOG.md
- docs/campanhas/ONDA-00/DIAGNOSTICO.md
- docs/campanhas/ONDA-00/BASELINE-TESTES.md
- docs/campanhas/ONDA-00/PLANO-ONDA-01.md
- Relatório final: resumo executivo, commit-base, branch, arquivos alterados, testes/comandos/resultados, pendências, limitações e recomendação de sequência.

ACEITE
A Onda 00 estará pronta para revisão quando todos os achados tiverem status e evidências, os fluxos existentes estiverem documentados, o baseline for repetível ou suas limitações estiverem explícitas, e o plano da Onda 01 proteger dados do usuário. Nenhuma alteração de produção deve ter sido introduzida. Aguarde aprovação do responsável antes de iniciar a Onda 01.
```

## 10. Registro inicial de decisões e limites

- D001: todas as propostas da análise inicial foram aceitas em princípio pelo responsável; prioridade e implementação de cada item permanecem sujeitas a validação de campanha.
- D002: o ChatGPT atua predominantemente em análise, planejamento, proposição e revisão; o Antigravity executa implementação.
- D003 (proposta): manter a tecnologia web atual e a estratégia offline-first; não antecipar SQLite nem frameworks.
- D004 (proposta): versionar este documento como `docs/PLANO-DIRETOR.md` e usar campanhas independentes, começando pela Onda 00.
- D005 (proposta): adotar IDs estáveis de backlog e preservar a proposta original em documento separado.

Este plano incorpora as sugestões da análise inicial e detalha critérios e dependências para operacionalizá-las. A arquitetura-alvo, os IDs, as prioridades, a nomenclatura e o prompt de auditoria são decisões de planejamento propostas pelo ChatGPT. Não representam mudanças já implementadas. A contagem de 330 é derivada dos IDs examinados, não de teste em execução. Requisitos de publicação e domínio público ainda precisam de verificação específica antes da distribuição. Nenhum arquivo do GitHub foi alterado na elaboração deste documento.
