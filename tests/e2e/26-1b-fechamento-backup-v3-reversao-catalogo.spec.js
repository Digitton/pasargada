import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  resetServer,
  setServerState,
  waitForCatalog,
  ensureControlledSW,
  seedStorage,
  getAllStorage,
  importFixtureFile
} from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const FIXTURE_POEMA = path.resolve(__dirname, '../fixtures/poema-ficticio.json');

test.describe('26 — Revisão de Fechamento da 1B: Backup v3, Reversão v0.4.1, Validação Integral do Catálogo e Conferência Editorial', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@fechamento-1B exportação v3 preserva todos os campos estruturados, lixeira, conflitos e quarentena; restaura v1/v2/v3 em Mesclar e Substituir; rejeita v4 e metadados inválidos', async ({ browser, page, request }) => {
    const overlapId = 'goncalves-dias-cancao-do-exilio';
    const camoesId = 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver';

    await seedStorage(page, {
      pasargada_theme_v2: 'escuro',
      pasargada_favorites_v1: [overlapId],
      pasargada_highlights_v2: { [overlapId]: [0, 2] },
      pasargada_highlight_records_v1: [
        {
          chave: `${overlapId}::primeiros-cantos-1846-atualizada::2`,
          obra_id: overlapId,
          edicao_id: 'primeiros-cantos-1846-atualizada',
          versao_texto: 'fnv1a32:6b959da4',
          indice_original: 2,
          indice_atual: 2,
          texto_original: 'As aves, que aqui gorjeiam,',
          estado: 'ancorado',
          criado_em: '2026-12-26T10:00:00.000Z'
        },
        {
          chave: `${overlapId}::primeiros-cantos-1846-historica::2`,
          obra_id: overlapId,
          edicao_id: 'primeiros-cantos-1846-historica',
          versao_texto: 'fnv1a32:00000001',
          indice_original: 2,
          indice_atual: 2,
          texto_original: 'As aves, que aqui gorgeião,',
          estado: 'outra_edicao',
          criado_em: '2026-12-26T10:01:00.000Z'
        }
      ],
      pasargada_notes_v1: { [overlapId]: 'Nota geral da obra' },
      pasargada_edition_notes_v1: {
        [overlapId]: {
          'primeiros-cantos-1846-historica': 'Nota da edição histórica',
          'primeiros-cantos-1846-atualizada': 'Nota da edição atualizada'
        }
      },
      pasargada_removed_poems_v1: [
        {
          removido_em: '2026-12-26T09:00:00.000Z',
          poema: { id: 'pessoal-removido-v3', autor: 'Autor Lixeira', titulo: 'Guardado', texto: 'Verso na lixeira' }
        }
      ],
      pasargada_conflicts_v1: {
        anotacoes: { [camoesId]: ['Nota conflitante preservada'] },
        poemas_pessoais: {}
      },
      pasargada_quarantine_v1: {
        'pasargada_notes_v1@2026-12-26T08:00:00.000Z': {
          chave: 'pasargada_notes_v1',
          bruto: '{corrompido',
          motivo: 'JSON inválido',
          detectado_em: '2026-12-26T08:00:00.000Z'
        }
      }
    }, '330');

    // 1. Exportar backup v3 e conferir estrutura completa
    await page.locator('#btn-data-modal').click();
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-export-backup').click()
    ]);
    const b3Path = await dl.path();
    const b3 = JSON.parse(fs.readFileSync(b3Path, 'utf8'));
    expect(b3.formato).toBe('pasargada-backup');
    expect(b3.versao_esquema).toBe(3);
    expect(b3.dados.grifos_detalhados.length).toBeGreaterThanOrEqual(2);
    expect(b3.dados.grifos_detalhados.some((g) => g.edicao_id === 'primeiros-cantos-1846-historica' && g.texto_original === 'As aves, que aqui gorgeião,')).toBe(true);
    expect(b3.dados.anotacoes_edicao[overlapId]['primeiros-cantos-1846-historica']).toBe('Nota da edição histórica');
    expect(b3.dados.poemas_removidos).toHaveLength(1);
    expect(b3.dados.conflitos.anotacoes[camoesId]).toEqual(['Nota conflitante preservada']);
    expect(Object.keys(b3.dados.dados_ilegiveis)).toHaveLength(1);

    // 2. Round-trip v3: contexto limpo -> Mesclar -> Reexportar sem perdas
    const ctxClean = await browser.newContext({ locale: 'pt-BR', serviceWorkers: 'block' });
    const pClean = await ctxClean.newPage();
    await pClean.goto('./');
    await waitForCatalog(pClean, '330');
    await pClean.locator('#btn-data-modal').click();
    await pClean.locator('#restore-file-input').setInputFiles(b3Path);
    await expect(pClean.locator('#restore-preview')).toContainText('Backup completo (v3)');
    await pClean.locator('#btn-restore-apply').click();
    await expect(pClean.locator('#restore-message')).toContainText('Restauração concluída');

    const [dl2] = await Promise.all([
      pClean.waitForEvent('download'),
      pClean.locator('#btn-export-backup').click()
    ]);
    const b3Re = JSON.parse(fs.readFileSync(await dl2.path(), 'utf8'));
    expect(b3Re.versao_esquema).toBe(3);
    expect(b3Re.dados.grifos_detalhados.some((g) => g.edicao_id === 'primeiros-cantos-1846-historica' && g.texto_original === 'As aves, que aqui gorgeião,')).toBe(true);
    expect(b3Re.dados.anotacoes_edicao[overlapId]['primeiros-cantos-1846-historica']).toBe('Nota da edição histórica');
    expect(b3Re.dados.poemas_removidos).toHaveLength(1);
    expect(b3Re.dados.conflitos.anotacoes[camoesId]).toEqual(['Nota conflitante preservada']);
    expect(Object.keys(b3Re.dados.dados_ilegiveis).length).toBeGreaterThanOrEqual(1);

    // 3. Rejeição de esquema futuro (v4) e metadados inválidos em grifos_detalhados/anotacoes_edicao
    const storageBeforeReject = await getAllStorage(pClean);
    const badInputs = [
      ['v4', Object.assign({}, b3, { versao_esquema: 4 }), 'versão mais nova'],
      ['edicao-invalida', Object.assign({}, b3, { dados: Object.assign({}, b3.dados, { grifos_detalhados: [{ obra_id: overlapId, edicao_id: '', indice_original: 0 }] }) }), 'edicao_id inválido'],
      ['estado-invalido', Object.assign({}, b3, { dados: Object.assign({}, b3.dados, { grifos_detalhados: [{ obra_id: overlapId, edicao_id: 'padrao', indice_original: 0, estado: 'estado_inexistente' }] }) }), 'estado inválido'],
      ['indice-atual-invalido', Object.assign({}, b3, { dados: Object.assign({}, b3.dados, { grifos_detalhados: [{ obra_id: overlapId, edicao_id: 'padrao', indice_original: 0, indice_atual: -5 }] }) }), 'indice_atual inválido'],
      ['anotacao-edicao-invalida', Object.assign({}, b3, { dados: Object.assign({}, b3.dados, { anotacoes_edicao: { [overlapId]: { 'ed-x': 12345 } } }) }), 'texto inválido']
    ];
    for (const [label, payload, expectedText] of badInputs) {
      await pClean.locator('#restore-paste-input').fill(JSON.stringify(payload));
      await pClean.locator('#btn-restore-analyze').click();
      await expect(pClean.locator('#restore-message'), `Falha ao rejeitar ${label}`).toContainText(expectedText);
      expect(await getAllStorage(pClean), `localStorage alterado por ${label}`).toEqual(storageBeforeReject);
    }

    // 4. Backup v2 e v1 em Mesclar e Substituir sem apagar anotacoes_edicao ausentes
    const b2NoStruct = {
      formato: 'pasargada-backup',
      versao_esquema: 2,
      app: 'Pasárgada',
      app_versao: '0.4.1',
      exportado_em: '2026-12-25T12:00:00.000Z',
      dados: {
        favoritos: [camoesId],
        anotacoes: { [camoesId]: 'Nota v2 sem metadados' }
      }
    };
    await pClean.locator('#restore-paste-input').fill(JSON.stringify(b2NoStruct));
    await pClean.locator('#btn-restore-analyze').click();
    await expect(pClean.locator('#restore-preview')).toContainText('Backup completo (v2)');
    await pClean.locator('#btn-restore-apply').click();
    await expect(pClean.locator('#restore-message')).toContainText('Restauração concluída');
    const afterV2 = await getAllStorage(pClean);
    expect(JSON.parse(afterV2.pasargada_edition_notes_v1)[overlapId]['primeiros-cantos-1846-historica']).toBe('Nota da edição histórica');
    expect(JSON.parse(afterV2.pasargada_notes_v1)[camoesId]).toBe('Nota v2 sem metadados');

    // Substituir com v3 preserva tudo
    await pClean.locator('#restore-file-input').setInputFiles(b3Path);
    await pClean.locator('input[name="restore-mode"][value="replace"]').check();
    await pClean.locator('#restore-confirm-replace').check();
    await pClean.locator('#btn-restore-apply').click();
    await expect(pClean.locator('#restore-message')).toContainText('Restauração concluída');
    const afterV3Replace = await getAllStorage(pClean);
    expect(JSON.parse(afterV3Replace.pasargada_edition_notes_v1)[overlapId]['primeiros-cantos-1846-historica']).toBe('Nota da edição histórica');

    // Backup v1 em Substituir (não apaga anotacoes_edicao ausente)
    const b1 = { versao: 1, favoritos: [camoesId], versos_grifados: { [camoesId]: [1] }, anotacoes: { [camoesId]: 'Nota v1' } };
    await pClean.locator('#restore-paste-input').fill(JSON.stringify(b1));
    await pClean.locator('#btn-restore-analyze').click();
    await expect(pClean.locator('#restore-preview')).toContainText('Backup legado (v1)');
    await pClean.locator('input[name="restore-mode"][value="replace"]').check();
    await pClean.locator('#restore-confirm-replace').check();
    await pClean.locator('#btn-restore-apply').click();
    await expect(pClean.locator('#restore-message')).toContainText('Restauração concluída');
    const afterV1Replace = await getAllStorage(pClean);
    expect(JSON.parse(afterV1Replace.pasargada_notes_v1)[camoesId]).toBe('Nota v1');
    expect(JSON.parse(afterV1Replace.pasargada_edition_notes_v1)[overlapId]['primeiros-cantos-1846-historica']).toBe('Nota da edição histórica');
    await ctxClean.close();

    // 5. Prova real: v0.4.1 RECUSA backup v3 solicitando atualização do aplicativo
    const ctxOld = await browser.newContext({ locale: 'pt-BR', serviceWorkers: 'block' });
    const pOld = await ctxOld.newPage();
    await setServerState(request, { variants: ['v041-index', 'v041-catalog'] });
    await pOld.goto('./');
    await waitForCatalog(pOld, '330');
    expect(await pOld.locator('meta[name="pasargada-app-version"]').getAttribute('content')).toBe('0.4.1');
    await pOld.locator('#btn-data-modal').click();
    await pOld.locator('#restore-file-input').setInputFiles(b3Path);
    await expect(pOld.locator('#restore-message')).toContainText('versão mais nova');
    await expect(pOld.locator('#restore-message')).toContainText('v3');
    await expect(pOld.locator('#restore-preview')).toBeHidden();
    await ctxOld.close();
  });

  test('@fechamento-1B ciclo real de reversão v0.4.1 -> v0.5.0 -> v0.4.1 -> v0.5.0 e abas simultâneas antiga/nova', async ({ browser, request }) => {
    const camoesId = 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver';
    const overlapId = 'goncalves-dias-cancao-do-exilio';
    const legacyPersonalId = 'autor-legado-reversao-poema-legado';
    const newPersonalId = 'pessoal-autor-ficticio-de-teste-poema-ficticio-novo';

    const ctx = await browser.newContext({ locale: 'pt-BR', serviceWorkers: 'block' });

    // Fase 1: v0.4.1 com poema pessoal legado, colisão com oficial, favorito, nota e grifo
    await setServerState(request, { variants: ['v041-index', 'v041-catalog'] });
    const p = await ctx.newPage();
    await seedStorage(p, {
      pasargada_theme_v2: 'sepia',
      pasargada_favorites_v1: [camoesId, legacyPersonalId],
      pasargada_highlights_v2: { [overlapId]: [2], [camoesId]: [0] },
      pasargada_notes_v1: {
        [camoesId]: 'Nota em Camões',
        [legacyPersonalId]: 'Nota no pessoal legado'
      },
      pasargada_custom_poems_v1: [
        { autor: 'Autor Legado Reversão', titulo: 'Poema Legado', texto: 'Verso legado um\nVerso legado dois' },
        { autor: 'Luís de Camões', titulo: 'Amor é fogo que arde sem se ver', texto: 'Texto pessoal em colisão' }
      ]
    }, '331');
    expect(await p.locator('meta[name="pasargada-app-version"]').getAttribute('content')).toBe('0.4.1');

    // Fase 2: avança para v0.5.0 -> importa poema pessoal com prefixo pessoal-, cria grifo e nota por edição
    await resetServer(request);
    await p.reload();
    await waitForCatalog(p, '332'); // 330 oficiais + 1 pessoal legado + 1 colisão isolada
    expect(await p.locator('meta[name="pasargada-app-version"]').getAttribute('content')).toBe('0.5.0');

    await importFixtureFile(p, FIXTURE_POEMA);
    await waitForCatalog(p, '333');
    await p.locator(`.poem-item[data-poem-id="${newPersonalId}"]`).click();
    await p.locator('#btn-favorite').click();
    await p.locator('#poem-note-textarea').fill('Nota do poema pessoal-*');

    // Registra metadado estruturado de outra edição e nota por edição
    await p.evaluate(({ ovId }) => {
      const recs = JSON.parse(localStorage.getItem('pasargada_highlight_records_v1') || '[]');
      recs.push({
        chave: `${ovId}::primeiros-cantos-1846-historica::2`,
        obra_id: ovId,
        edicao_id: 'primeiros-cantos-1846-historica',
        versao_texto: 'fnv1a32:00000001',
        indice_original: 2,
        indice_atual: 2,
        texto_original: 'As aves, que aqui gorgeião,',
        estado: 'outra_edicao',
        criado_em: '2026-12-26T11:00:00.000Z'
      });
      localStorage.setItem('pasargada_highlight_records_v1', JSON.stringify(recs));
      window.__pasargadaEditionNotesApi.save(ovId, 'primeiros-cantos-1846-historica', 'Nota histórica preservada no downgrade');
    }, { ovId: overlapId });

    // Fase 3: reverte para v0.4.1 (aba simultânea antiga aberta junto com aba v0.5.0)
    await setServerState(request, { variants: ['v041-index', 'v041-catalog'] });
    const pOld = await ctx.newPage();
    await pOld.goto('./');
    await waitForCatalog(pOld, '332'); // 0.4.1 oculta colisão (sombreada), vê 330 + legado + pessoal-*
    expect(await pOld.locator('meta[name="pasargada-app-version"]').getAttribute('content')).toBe('0.4.1');

    // Limitação documentada: v0.4.1 carrega o poema pessoal-* mas usa slug(autor)-slug(titulo) sem prefixo
    const oldHasPrefixedId = await pOld.locator(`.poem-item[data-poem-id="${newPersonalId}"]`).count();
    expect(oldHasPrefixedId).toBe(0);
    // Na v0.4.1, o leitor edita um grifo legado (camoesId idx 1) -> dispara storage event na aba v0.5.0
    await pOld.locator(`.poem-item[data-poem-id="${camoesId}"]`).click();
    await pOld.locator('.verse-line[data-verse-idx="1"]').click();
    await pOld.close();

    // Fase 4: retorna à v0.5.0 e verifica recuperação integral sem perda nem sobrescrita
    await resetServer(request);
    await p.reload();
    await waitForCatalog(p, '333');
    expect(await p.locator('meta[name="pasargada-app-version"]').getAttribute('content')).toBe('0.5.0');

    const finalState = await getAllStorage(p);
    const customList = JSON.parse(finalState.pasargada_custom_poems_v1);
    expect(customList.some((x) => x.id === newPersonalId)).toBe(true);
    expect(customList.some((x) => x.autor === 'Autor Legado Reversão')).toBe(true);
    expect(customList.some((x) => x.autor === 'Luís de Camões' && x.texto === 'Texto pessoal em colisão')).toBe(true);

    expect(JSON.parse(finalState.pasargada_favorites_v1)).toEqual(expect.arrayContaining([camoesId, legacyPersonalId, newPersonalId]));
    expect(JSON.parse(finalState.pasargada_notes_v1)[newPersonalId]).toBe('Nota do poema pessoal-*');
    expect(JSON.parse(finalState.pasargada_notes_v1)[legacyPersonalId]).toBe('Nota no pessoal legado');
    expect(JSON.parse(finalState.pasargada_highlights_v2)[camoesId]).toEqual([0, 1]);

    const finalRecs = JSON.parse(finalState.pasargada_highlight_records_v1);
    expect(finalRecs.some((r) => r.edicao_id === 'primeiros-cantos-1846-historica' && r.texto_original === 'As aves, que aqui gorgeião,')).toBe(true);
    expect(finalRecs.some((r) => r.obra_id === camoesId && r.indice_original === 1)).toBe(true);

    const finalEdNotes = JSON.parse(finalState.pasargada_edition_notes_v1);
    expect(finalEdNotes[overlapId]['primeiros-cantos-1846-historica']).toBe('Nota histórica preservada no downgrade');

    // Aba v0.5.0 também enxerga novamente o poema pessoal-* com sua nota e a colisão isolada
    await p.locator(`.poem-item[data-poem-id="${newPersonalId}"]`).click();
    await expect(p.locator('#poem-note-textarea')).toHaveValue('Nota do poema pessoal-*');
    await expect(p.locator(`.poem-item[data-poem-id="pessoal-colisao-${camoesId}"]`)).toBeVisible();

    await ctx.close();
  });

  test('@fechamento-1B validação mínima de runtime rejeita catálogo com erro intermediário, ID duplicado, edição padrão inexistente, texto vazio e registro inválido sem migrar dados', async ({ browser, request }) => {
    const camoesId = 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver';
    const variants = [
      ['catalog-missing-mid-id', 'sem id válido'],
      ['catalog-duplicate-id', 'id oficial duplicado'],
      ['catalog-missing-default-edition', 'edicao_padrao inexistente'],
      ['catalog-missing-text', 'sem texto obrigatório'],
      ['catalog-partial-invalid', 'inválido']
    ];

    const ctx = await browser.newContext({ locale: 'pt-BR', serviceWorkers: 'block' });
    const page = await ctx.newPage();

    for (const [variant, expectedReason] of variants) {
      await resetServer(request);
      await page.goto('./');
      await waitForCatalog(page, '330');
      await page.evaluate((id) => {
        localStorage.clear();
        localStorage.setItem('pasargada_favorites_v1', JSON.stringify([id]));
        localStorage.setItem('pasargada_highlights_v2', JSON.stringify({ [id]: [0] }));
        localStorage.setItem('pasargada_notes_v1', JSON.stringify({ [id]: 'Nota protegida' }));
      }, camoesId);

      await setServerState(request, { variants: [variant] });
      await page.reload();

      await expect(page.locator('#catalog-error-banner'), `Falha em ${variant}`).toBeVisible();
      await expect(page.locator('#catalog-error-banner')).toContainText(expectedReason);
      await expect(page.locator('#btn-retry-catalog')).toBeVisible();
      await expect(page.locator('#count-poemas')).toHaveText('0');

      const st = await getAllStorage(page);
      expect(JSON.parse(st.pasargada_favorites_v1)).toEqual([camoesId]);
      expect(JSON.parse(st.pasargada_notes_v1)[camoesId]).toBe('Nota protegida');
      expect(st.pasargada_migration_state_v1).toBeUndefined();

      // Recuperação explícita ao normalizar o catálogo
      await resetServer(request);
      await page.locator('#btn-retry-catalog').click();
      await waitForCatalog(page, '330');
      await expect(page.locator('#catalog-error-banner')).toHaveCount(0);
    }
    await ctx.close();

    // Service Worker também rejeita precache de catálogo parcialmente inválido sem corromper cache ativo
    await resetServer(request);
    const swCtx = await browser.newContext({ locale: 'pt-BR' });
    const swPage = await swCtx.newPage();
    await ensureControlledSW(swPage);
    await setServerState(request, { variants: ['sw-bump', 'catalog-missing-mid-id'] });
    const swAttempt = await swPage.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
      await new Promise((r) => setTimeout(r, 800));
      return { caches: await caches.keys(), hasWaiting: Boolean(reg.waiting) };
    });
    expect(swAttempt.caches).toContain('pasargada-app-0.5.0-1');
    expect(swAttempt.caches).not.toContain('pasargada-app-0.5.0-2');
    expect(swAttempt.hasWaiting).toBe(false);
    await swCtx.close();
  });

  test('@fechamento-1B conferência editorial de Acrobata da Dor, Canção do Exílio e A Carolina no poemas.json', async () => {
    const catalog = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'poemas.json'), 'utf8'));

    const acrobata = catalog.find((p) => p.id === 'cruz-e-sousa-acrobata-da-dor');
    const acrHist = acrobata.edicoes.find((e) => e.edicao_id === 'broqueis-1893-historica');
    const acrAtu = acrobata.edicoes.find((e) => e.edicao_id === 'broqueis-1893-atualizada');
    expect(acrHist.texto.split('\n\n')).toHaveLength(4);
    expect(acrHist.texto).toContain('Salta, gavroche, salta clown, varado');
    expect(acrHist.texto).not.toContain('gavrochc');
    expect(acrHist.texto).toContain('Afogado em teu sangue estuoso e quente,\nRi! Coração, tristissimo palhaço');
    expect(acrHist.texto.endsWith('palhaço')).toBe(true);
    expect(acrAtu.texto.endsWith('palhaço.')).toBe(true);

    const cancao = catalog.find((p) => p.id === 'goncalves-dias-cancao-do-exilio');
    const canHist = cancao.edicoes.find((e) => e.edicao_id === 'primeiros-cantos-1846-historica');
    expect(canHist.texto.split('\n\n')).toHaveLength(5);
    expect(canHist.texto.split('\n').filter((l) => l.trim())).toHaveLength(24);
    expect(canHist.texto).toContain('Sem que eu desfructe os primores');

    const carolina = catalog.find((p) => p.id === 'machado-de-assis-a-carolina');
    const carHist = carolina.edicoes.find((e) => e.edicao_id === 'reliquias-de-casa-velha-1906-historica');
    expect(carHist.texto.split('\n\n')).toHaveLength(4);
    expect(carHist.texto).toContain('Que, a despeito de toda a humana lida,');
  });
});
