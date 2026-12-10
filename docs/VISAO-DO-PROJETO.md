# Proposta do Projeto: Pasárgada

**Pasárgada** é uma antologia digital de poesia clássica em língua portuguesa (Brasil e Portugal), concebida para leitura **100% offline** em dispositivos móveis e navegadores. O projeto une a organização prática de catálogos de referência — como *English Poems and Poets* (Dictamp) e *Poèmes Français* — à serenidade visual de um livro de poesia impresso.

> **Sobre o nome:** embora evoque o célebre poema de Manuel Bandeira, *Pasárgada* é o nome histórico da antiga capital do Império Persa, o que permite sua adoção como título do aplicativo sem conflito de direitos autorais.

## 1. Visão e Identidade Editorial

Grande parte dos aplicativos de leitura sofre com excesso de estímulos, anúncios ou gamificação artificial que quebram o ritmo da poesia. O **Pasárgada** parte do princípio oposto:

- **Estética de livro impresso:** tipografia serifada de alta legibilidade (*EB Garamond* para versos e títulos; *Lora* para biografias e notas; *Inter* apenas em controles discretos), amplo respiro visual e ornamentos editoriais sutis.
- **Conforto em qualquer ambiente:** modo **Sépia** (papel quente) como padrão, acompanhado pelos modos **Claro** e **Escuro**, com controle fino de tamanho de fonte, espaçamento entre linhas e **Modo Livro** (tela cheia sem distrações).
- **Foco no texto:** preservação rigorosa de estrofes, quebras de verso e pontuação original, sem ruído visual.
- **Privacidade e funcionamento offline:** todo o acervo, favoritos, grifos e anotações pessoais permanecem armazenados localmente no dispositivo do leitor, dispensando cadastro, login ou conexão constante à internet.

## 2. Público-Alvo

- **Leitores habituais de poesia** que desejam ter uma antologia clássica lusófona sempre à mão, inclusive sem conexão.
- **Estudantes de ensino médio, pré-vestibular e graduação** que buscam acesso rápido a obras de referência, busca por versos, caderno de citações e apoio de vocabulário clássico.
- **Professores e pesquisadores** interessados em consultar, anotar e compartilhar trechos de poemas clássicos de Brasil e Portugal.

## 3. Acervo e Critérios Legais

Como o projeto prevê publicação na **Google Play Store**, o catálogo é composto exclusivamente por obras em **domínio público** (autores falecidos há mais de 70 anos — no ano de 2026, autores falecidos até 1955).

- **Fontes de texto:** Wikisource em português (via API oficial da MediaWiki), Projeto Gutenberg e Portal Domínio Público.
- **Recorte inicial:** grandes nomes da poesia brasileira e portuguesa do Classicismo ao Modernismo — incluindo Luís de Camões, Bocage, Gonçalves Dias, Álvares de Azevedo, Casimiro de Abreu, Castro Alves, Machado de Assis, Antero de Quental, Olavo Bilac, Cruz e Sousa, Camilo Pessanha, Augusto dos Anjos, Florbela Espanca, Fernando Pessoa (e heterônimos), Mário de Andrade e Oswald de Andrade.
- **Estrutura de dados:** cada poema é armazenado em formato estruturado (`JSON` na Fase 1; `SQLite` na Fase 2) com autor, datas, país, movimento literário, biografia breve, livro, ano, título, texto integral e URL de referência da fonte.
- **Curadoria anual:** a incorporação de novos autores que entram em domínio público a cada 1º de janeiro é planejada de forma semiautomática com revisão humana, garantindo segurança jurídica e qualidade textual.

## 4. Funcionalidades do Aplicativo

| Área | Recursos Atuais (Fase 1 — PWA) | Evolução Planejada (Fase 2 — Play Store) |
| :--- | :--- | :--- |
| **Descoberta** | Poema do Dia (determinístico offline), botão Poema Aleatório e trilhas temáticas (*Sonetos*, *Amor*, *Saudade & Exílio*, *Noite & Melancolia*, *Natureza*, *Curtos*, *Brasil*, *Portugal*) | Notificação opcional de Poema do Dia e *widget* para a tela inicial do Android |
| **Navegação e Busca** | Lista de autores (A–Z) com biografia, índice de poemas e busca instantânea por título, autor ou trecho de verso (ignorando acentos) | Busca avançada em texto completo com **SQLite FTS5** e filtros combinados por século e escola literária |
| **Leitura** | Temas Claro / Sépia / Escuro, 5 tamanhos de fonte, 3 níveis de entrelinha, Modo Livro em tela cheia e declamação por voz offline (`speechSynthesis`) | Áudios clássicos em domínio público (ex.: LibriVox) integrados opcionalmente |
| **Estudo e Curadoria** | Favoritos, grifos por verso ("Caderno de Citações"), anotações pessoais por poema e mini-glossário de vocabulário poético clássico | Sincronização/backup simplificado e expansão contínua do glossário e notas de época |
| **Compartilhamento** | Cópia rápida do poema e gerador offline de **Cartão de Versos** em PNG (formatos Quadrado 1:1 e Stories 9:16) | Novos estilos editoriais de cartão e compartilhamento nativo aprimorado |
| **Dados e Atualização** | Importação/exportação em JSON, Service Worker offline e aviso automático de nova versão/acervo | Empacotamento nativo Android (`.aab`) com atualizações de catálogo versionadas |

## 5. Arquitetura Técnica e Fluxo de Trabalho

O projeto adota uma base única em tecnologias web padrão (**HTML, CSS e JavaScript**), reduzindo complexidade de manutenção e permitindo evoluir do uso pessoal direto para a loja do Android:

1. **Coleta e curadoria (`coletar_poemas_pasargada.py`):** script em Python (compatível com Google Colab) que consulta a API da MediaWiki do Wikisource em português com controle de taxa, filtra apenas blocos de poesia (`<div class="poem">`), limpa marcações editoriais e gera o arquivo `poemas.json`.
2. **Aplicativo PWA (`index.html`, `poemas.json`, `manifest.json`, `sw.js`, `icons/`):** hospedado gratuitamente no **GitHub Pages** (`https://digitton.github.io/pasargada/`), instalável na tela inicial do Android e preparado para leitura em modo avião.
3. **Versionamento:** código e catálogo mantidos em repositório Git no GitHub (`digitton/pasargada`), permitindo atualizações independentes de interface e acervo, com controle de versão no Service Worker.
4. **Empacotamento nativo (Fase 2):** conversão da mesma base web em pacote Android (`.aab`) por meio do **Capacitor**, mantendo o comportamento 100% offline.

## 6. Roteiro de Evolução

1. **Validação no uso diário (concluído / em curso):** publicação do PWA no GitHub Pages com acervo inicial ampliado (320 poemas de 16 autores/heterônimos) e testes de leitura, ergonomia e modo offline no Android.
2. **Modularização e curadoria editorial:** separação de estilos e scripts (`css/` e `js/`), revisão ortográfica/editorial de obras coletadas e expansão gradual por livros fechados em domínio público.
3. **Escala do banco de dados:** migração do catálogo para **SQLite + FTS5** quando o acervo ultrapassar a casa do milhar de poemas.
4. **Publicação na Google Play Store:** empacotamento via Capacitor (`.aab`), definição de ícone final, tela de abertura, política de privacidade, cadastro na Google Play Console e cumprimento do teste fechado obrigatório de 14 dias.
