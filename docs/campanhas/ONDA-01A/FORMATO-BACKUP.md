# Onda 01A — Formato de Backup, Validação e Estratégia de Integridade e Recuperação

> Documento de especificação prévia à implementação da Subcampanha 1A (requisito 4.4). Qualquer ajuste verificado durante a implementação deve ser registrado em seção de divergências ao final deste arquivo.

## 1. Princípio de Compatibilidade das 8 Chaves Vigentes

As **8 chaves atuais de `localStorage`** mantêm exatamente seus nomes e formatos JSON legados para preservar compatibilidade com a versão anterior (downgrade seguro) e com a futura migração da `1B`:

| Chave | Formato aceito e validado |
|---|---|
| `pasargada_theme_v2` | `'claro' \| 'sepia' \| 'escuro'` |
| `pasargada_fontsize_v2` | inteiro `0..4` |
| `pasargada_lineheight_v2` | inteiro `0..2` |
| `pasargada_glossary_v2` | `boolean` |
| `pasargada_favorites_v1` | `string[]` (cada ID casando `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`, comprimento `<= 400`, deduplicado, `<= 10.000` itens) |
| `pasargada_notes_v1` | objeto simples `{ [poemId]: string }` (chaves casando `ID_RE`, valores `<= 100.000` chars, `<= 10.000` entradas) |
| `pasargada_highlights_v2` | objeto simples `{ [poemId]: number[] }` (inteiros `0..9999`, `<= 2.000` por poema, deduplicados e ordenados, `<= 10.000` poemas) |
| `pasargada_custom_poems_v1` | array (`<= 2.000`) de objetos com `autor`, `titulo` e `texto` strings não vazias após `.trim()` (propriedades extras legadas são preservadas na leitura e no repasse) |

Chaves auxiliares introduzidas na `1A` (ignoradas caso o código seja revertido para a Onda 00):
- `pasargada_conflicts_v1`: `{ anotacoes: Record<poemId, string[]>, poemas_pessoais: Record<poemId, RawPoem[]> }`
- `pasargada_quarantine_v1`: mapa de registros brutos ilegíveis preservados (`{ [chave@timestamp]: { chave, bruto, motivo, detectado_em } }`)
- `pasargada_restore_journal_v1`: registro de recuperação de restauração (`journal`)
- `pasargada_removed_poems_v1`: fila FIFO (até `20` itens) de poemas pessoais removidos recentemente (`{ poema, removido_em }`)
- `pasargada__probe`: chave transitória usada apenas em `probeStorage()`

## 2. Formato do Backup Versionado (`v2`)

Exportado como `pasargada-backup-AAAA-MM-DD.json` a partir do **estado em memória** (incluindo eventuais anotações ainda não persistidas por erro de armazenamento, funcionando como via adicional de recuperação):

```json
{
  "formato": "pasargada-backup",
  "versao_esquema": 2,
  "app": "Pasárgada",
  "app_versao": "0.3.0",
  "exportado_em": "2026-12-11T12:00:00.000Z",
  "dados": {
    "preferencias": {
      "tema": "sepia",
      "tamanho_fonte_idx": 2,
      "entrelinha_idx": 1,
      "glossario_ativo": true
    },
    "favoritos": ["luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver"],
    "versos_grifados": {
      "luis-de-camoes-a-chaga-que-senhora-me-fizestes": [0, 3]
    },
    "anotacoes": {
      "luis-de-camoes-a-chaga-que-senhora-me-fizestes": "Impressão de leitura"
    },
    "poemas_pessoais": [],
    "conflitos": {
      "anotacoes": {},
      "poemas_pessoais": {}
    },
    "dados_ilegiveis": {}
  },
  "contexto_migracao": {
    "esquema_ids": "slug(autor)-slug(titulo)",
    "poemas": {
      "luis-de-camoes-a-chaga-que-senhora-me-fizestes": {
        "titulo": "A chaga que, Senhora, me fizestes",
        "autor": "Luís de Camões",
        "id_legado": "luis-de-camoes-a-chaga-que-senhora-me-fizestes",
        "origem": "catalogo",
        "orfao": false,
        "versao_texto": "fnv1a32:1a2b3c4d",
        "total_versos": 14
      }
    },
    "grifos": [
      {
        "poema_id": "luis-de-camoes-a-chaga-que-senhora-me-fizestes",
        "indice": 3,
        "texto_verso": "Que bem descobre o intento que tivestes."
      }
    ]
  }
}
```

- **`versao_texto`:** hash FNV-1a 32 bits em hexadecimal sobre o `texto` do poema em memória.
- **Órfãos:** todo ID referenciado em `favoritos`, `versos_grifados` ou `anotacoes` sem poema correspondente no acervo em memória recebe entrada em `contexto_migracao.poemas` com `"orfao": true` e campos textuais nulos, e em `contexto_migracao.grifos` recebe `"texto_verso": null`.
- **Na restauração:** `contexto_migracao` é informativo e **ignorado** no parse de aplicação.

### 2.1 Compatibilidade com Backup Legado (`v1`)

O parser aceita backups gerados pela Onda 00 sem campos `formato` / `versao_esquema`, desde que:
- a raiz seja objeto simples com `app` ausente ou igual a `'Pasárgada'`; e
- contenha ao menos uma das chaves `favoritos`, `versos_grifados` ou `anotacoes`.

Seções ausentes no arquivo legado (`preferencias`, `poemas_pessoais`, `conflitos`, `dados_ilegiveis`) **não** entram no plano de alteração e nunca apagam os dados correspondentes já existentes no navegador (nem em `Mesclar`, nem em `Substituir`).

## 3. Validação e Tratamento como Dados Não Confiáveis

- Tamanho máximo do arquivo/texto: `5.000.000` bytes/caracteres (`file.size` verificado antes da leitura via `FileReader`).
- `JSON.parse` protegido; qualquer raiz que não seja objeto simples (ex.: array de poemas → mensagem orientando a usar *Importar poemas*) é rejeitada.
- `versao_esquema` em `v2`: apenas inteiro `2` é aceito; se `> 2`, rejeita com instrução para atualizar o aplicativo.
- Verificação recursiva de chaves perigosas (`__proto__`, `constructor`, `prototype`) em qualquer nível do JSON → rejeição imediata.
- Mapas construídos com `Object.create(null)`.
- Propriedades de poemas pessoais copiadas por **whitelist** (`autor`, `titulo`, `texto`, `datas`, `pais`, `movimento_literario`, `biografia`, `livro`, `ano`, `fonte_url`) com limites estritos de comprimento (`autor <= 300`, `titulo <= 500`, `texto <= 200.000`, `ano <= 50`, demais `<= 5.000`), sem aplicar `.trim()` interno nas linhas de `texto`.
- Qualquer erro de validação rejeita o arquivo inteiro (listando até 5 caminhos com erro) sem modificar o `localStorage`.
- Toda exibição em UI utiliza `textContent` ou `escapeHtml()`, impedindo injeção HTML/XSS.

## 4. Políticas de Restauração (`Mesclar` vs. `Substituir`)

### 4.1 Modo `Mesclar` (padrão)
- **Favoritos:** união preservando a ordem local e acrescentando novos ao final.
- **Grifos:** união por `poemId`, deduplicada e ordenada numericamente.
- **Anotações:** se ausente localmente, adota a do backup; se idêntica, mantém; se divergente, mantém a anotação local e registra a do backup em `conflitos.anotacoes[poemId]` (sem duplicar textos iguais).
- **Poemas pessoais:** comparados por ID derivado (`slugify(autor)-slugify(titulo)`). Se ausente localmente, adiciona; se igual nos campos de whitelist, mantém; se divergente, mantém o local e registra o do backup em `conflitos.poemas_pessoais[poemId]`.
- **Preferências:** somente incluídas no plano se o leitor marcar explicitamente a opção *"Aplicar preferências do backup"* (desmarcada por padrão).
- **Conflitos e `dados_ilegiveis` do backup:** unidos sem duplicatas; entradas de `dados_ilegiveis` vão para `pasargada_quarantine_v1` sob chave `nome@importado-<timestamp>`.
- **Órfãos:** preservados integralmente.

### 4.2 Modo `Substituir`
- Aplica os valores do backup para cada seção **presente** no arquivo.
- Seções **ausentes** no arquivo (ex.: preferências e poemas pessoais num backup `v1`) permanecem intactas.
- A quarentena local (`pasargada_quarantine_v1`) **nunca** é apagada na substituição (apenas mesclada).
- Exige exibição explícita da lista de seções afetadas, aviso caso existam anotações não salvas em memória e marcação obrigatória de checkbox de confirmação antes de habilitar o botão de aplicação.

## 5. Estratégia de Integridade e Recuperação de Falhas

### 5.1 Problema e limitações da Web Storage API
O `localStorage` do navegador não oferece transações atômicas entre múltiplas chaves: uma restauração que atualiza até 8 chaves pode ser interrompida no meio por `QuotaExceededError`, fechamento súbito da aba ou falha de acesso, deixando o conjunto em estado parcialmente aplicado. Além disso, em condições de quota esgotada ou armazenamento bloqueado, não se pode presumir que um snapshot local será gravado com sucesso.

### 5.2 Solução adotada: Journal em gravação única + Rollback conservador
1. **Snapshot prévio obrigatório antes de alterar qualquer chave:** antes de modificar as chaves de destino, `applyRestore(plan)` lê o conteúdo bruto (`getItem`) de todas as chaves afetadas e tenta gravar **um único item** `pasargada_restore_journal_v1` contendo:
   `{ versao: 1, id, aba: TAB_ID, iniciado_em, estado: 'pendente', app_versao, snapshot: { [key]: raw | null }, alvo: { [key]: rawString } }`, seguido de verificação por releitura.
2. **Aborte seguro se o journal falhar:** se a gravação ou verificação do journal falhar (ex.: falta de espaço), a restauração é **imediatamente abortada sem tocar em nenhuma chave**, exibindo explicação clara e oferecendo botão para baixar o backup atual. **Não existe modo forçado destrutivo.**
3. **Preservação de dados ilegíveis em quarentena:** se alguma chave presente em `targets` estava em estado `corrupt` ou `invalid` e ainda não havia sido arquivada, a atualização de `pasargada_quarantine_v1` entra no próprio plano (e no snapshot), impedindo perda silenciosa de dados ilegíveis.
4. **Aplicação ordenada e rollback em falha parcial:** os alvos são gravados um a um com verificação por releitura em ordem fixa (`favoritos`, `grifos`, `anotacoes`, `conflitos`, `quarentena`, `poemas_pessoais`, `preferencias`). Se qualquer escrita falhar:
   - Executa-se **rollback** imediato restaurando `snapshot[k]` para todas as chaves do plano.
   - Se o rollback tiver sucesso integral, o journal é removido e o usuário é informado de que os dados anteriores foram mantidos.
   - Se o rollback também falhar (falha dupla grave), o **journal é mantido** no `localStorage` e a interface oferece download imediato dos dados anteriores reconstruídos a partir do `snapshot`.
5. **Conclusão e limpeza do journal:** após todos os alvos serem gravados e verificados, `removeItem(journal)` é chamado e verificado (`getItem === null`). Caso a remoção falhe, tenta-se marcar `estado: 'concluido'` para que a próxima inicialização apenas limpe o registro sem fazer rollback indevido.
6. **Recuperação na inicialização (`recoverInterruptedRestore`):** ao abrir o aplicativo, antes de carregar `state`:
   - Se existir journal `estado: 'concluido'`, ele é removido.
   - Se existir journal `estado: 'pendente'` de outra aba há menos de 5 segundos, trata-se como bloqueio temporário de aba ativa e reagenda-se a checagem após 5 segundos.
   - Se existir journal `estado: 'pendente'` expirado ou órfão (ex.: aba fechada no meio da gravação), executa-se rollback automático a partir do `snapshot`, remove-se o journal em caso de sucesso e exibe-se alerta informando que os dados anteriores foram recuperados.
   - Se o journal estiver ilegível ou tiver `versao !== 1`, **não** é alterado nem removido, exibindo alerta e opção de download do registro bruto.
7. **Concorrência entre abas e versões:**
   - Um listener `storage` sincroniza alterações nas chaves vindas de outras abas e respeita um lock brando enquanto outra aba mantém um journal `pendente` ativo (`isLockedByOtherTab()`), recusando novas gravações concorrentes durante a restauração. Limitação documentada: edições simultâneas em milissegundos em chaves distintas não têm lock distribuído rígido (*last-write-wins* residual).
   - **Justificativa da escolha conservadora (rollback vs. roll-forward):** em falhas de armazenamento ou interrupção, voltar ao estado comprovadamente íntegro anterior à operação evita consolidar dados incompletos ou corrompidos; além disso, como os dados das 8 chaves mantêm o formato legado, o downgrade de código continua legível pela versão anterior, embora **reverter o código no servidor por si só não restaure dados já sobrescritos no navegador do usuário** (por isso o snapshot/rollback local e o backup exportável são indispensáveis).
   - **Limitação de espaço:** durante a janela da restauração, o journal exige aproximadamente `~2×` o tamanho das chaves afetadas em `localStorage`.

## 6. Ajustes Menores Observados na Implementação

- `looksLikeBackupObject()` (no importador de poemas) rejeita também objetos JSON genéricos que contenham `favoritos`, `versos_grifados` ou `anotacoes` sem `autor`/`titulo`, orientando o leitor a usar *Restaurar backup*.
- `isLockedByOtherTab()` considera ativo um journal `pendente` de outra aba com até `30 s` de idade, enquanto `recoverInterruptedRestore()` aguarda `5 s` antes de assumir interrupção e executar rollback automático.
- Durante a exportação (`buildBackupPayload()`), chaves atualmente em estado `corrupt`/`invalid` ainda não quarentenadas são incluídas em `dados.dados_ilegiveis` sob o sufixo `@nao-quarentenado-<timestamp>`, garantindo preservação mesmo se o leitor exportar antes de gravar qualquer alteração.
