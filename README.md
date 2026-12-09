# Pasárgada — Pacote PWA (Fase 1)

Antologia digital de poesia clássica em língua portuguesa (Brasil e Portugal), pronta para publicação gratuita no **GitHub Pages** e instalação no Android como aplicativo 100% offline.

## Conteúdo do pacote
- `index.html` — Interface editorial (temas Sépia/Claro/Escuro, busca instantânea, favoritos, anotações e Poema Aleatório).
- `poemas.json` — Acervo atual com 101 poemas de 14 autores em domínio público.
- `manifest.json` — Metadados de instalação do PWA (nome, tema e ícones).
- `sw.js` — Service Worker para cache local (funciona em modo avião após o primeiro acesso).
- `icons/` — Ícones do aplicativo (`192x192` e `512x512`).

## Como publicar no GitHub Pages (3 minutos)
1. Crie um repositório público no GitHub (por exemplo, `pasargada`).
2. Clique em **Add file → Upload files** e arraste **todos os arquivos e a pasta `icons/`** de dentro deste pacote.
3. Clique em **Commit changes**.
4. Vá em **Settings → Pages**. Em **Branch**, escolha `main` e pasta `/ (root)`, depois clique em **Save**.
5. Em cerca de 1 minuto o endereço `https://<seu-usuario>.github.io/pasargada/` ficará no ar.

## Como instalar no Android
1. Abra o link do GitHub Pages no **Google Chrome** do celular.
2. Toque no menu **⋮** (três pontinhos) e selecione **Instalar aplicativo** (ou **Adicionar à tela inicial**).
3. Abra o ícone do **Pasárgada** uma vez com internet para o Service Worker salvar os poemas e as fontes. Depois disso, ele funciona 100% offline.

## Como atualizar o catálogo no futuro
Quando coletar novos poemas no Colab, basta substituir o arquivo `poemas.json` no repositório do GitHub (e, se quiser forçar atualização imediata do cache, alterar `pasargada-v1` para `pasargada-v2` na primeira linha de `sw.js`).
