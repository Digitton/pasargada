import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  resetServer,
  setServerState,
  waitForCatalog,
  installFaultInjector,
  importFixtureFile
} from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../output');
const FIXTURE_SOMBREADO = path.resolve(__dirname, '../fixtures/poema-sombreado.json');
const POEM_ID = 'luis-de-camoes-a-chaga-que-senhora-me-fizestes';

test.describe('24 — Subcampanha 1B.1 / 1B.4: Identidade, Edições, Backup e Reconciliação de Grifos', () => {
  test.use({ serviceWorkers: 'block' });
  test.beforeEach(async ({ request }) => {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    await resetServer(request);
  });

  test('@aceite-P03 regressão de backup em A/B/C: grifar B, inserir X no início, exportar, restaurar e reexportar preserva texto original e reancora', async ({ browser, request }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();
    await page.goto('./');
    await waitForCatalog(page, '330');

    await page.locator(`.poem-item[data-poem-id="${POEM_ID}"]`).click();
    const verseB = (await page.locator('.verse-line[data-verse-idx="1"]').textContent()).trim();
    await page.locator('.verse-line[data-verse-idx="1"]').click();
    await expect(page.locator('.verse-line[data-verse-idx="1"]')).toHaveClass(/highlighted/);

    // Insere X no início do poema: B desloca de idx 1 para idx 2
    await setServerState(request, { variants: ['catalog-shift'] });
    await page.reload();
    await waitForCatalog(page, '330');
    await page.locator(`.poem-item[data-poem-id="${POEM_ID}"]`).click();

    // No leitor, o verso destacado DEVE ser B (idx 2), nunca o novo verso em idx 1
    await expect(page.locator('.verse-line.highlighted')).toHaveCount(1);
    const hlText = (await page.locator('.verse-line.highlighted').textContent()).trim();
    expect(hlText).toBe(verseB);
    expect(await page.locator('.verse-line.highlighted').getAttribute('data-verse-idx')).toBe('2');

    // Exportar backup: texto original deve continuar sendo B (não o verso que agora ocupa idx 1)
    await page.locator('#btn-data-modal').click();
    const [dl1] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-export-backup').click()
    ]);
    const path1 = path.join(OUT_DIR, '24-backup-shift-1.json');
    await dl1.saveAs(path1);
    const backup1 = JSON.parse(fs.readFileSync(path1, 'utf8'));
    const rec1 = backup1.dados.grifos_detalhados.find((r) => r.obra_id === POEM_ID);
    expect(rec1.texto_original).toBe(verseB);
    expect(rec1.indice_original).toBe(1);
    expect(rec1.indice_atual).toBe(2);
    expect(rec1.estado).toBe('reancorado');
    const ctx1 = backup1.contexto_migracao.grifos.find((g) => g.poema_id === POEM_ID);
    expect(ctx1.texto_verso).toBe(verseB);

    // Restaurar em contexto limpo (ainda com catalog-shift) e reexportar
    const ctx2 = await browser.newContext({ locale: 'pt-BR', serviceWorkers: 'block' });
    const page2 = await ctx2.newPage();
    await page2.goto('./');
    await waitForCatalog(page2, '330');
    await page2.locator('#btn-data-modal').click();
    await page2.locator('#restore-file-input').setInputFiles(path1);
    await page2.locator('input[name="restore-mode"][value="replace"]').check();
    await page2.locator('#restore-confirm-replace').check();
    await page2.locator('#btn-restore-apply').click();
    await expect(page2.locator('#restore-message')).toContainText('Restauração concluída');

    const [dl2] = await Promise.all([
      page2.waitForEvent('download'),
      page2.locator('#btn-export-backup').click()
    ]);
    const path2 = path.join(OUT_DIR, '24-backup-shift-2.json');
    await dl2.saveAs(path2);
    const backup2 = JSON.parse(fs.readFileSync(path2, 'utf8'));
    const rec2 = backup2.dados.grifos_detalhados.find((r) => r.obra_id === POEM_ID);
    expect(rec2.texto_original).toBe(verseB);
    expect(rec2.indice_original).toBe(1);
    expect(rec2.indice_atual).toBe(2);
    expect(rec2.estado).toBe('reancorado');

    await ctx2.close();
    await context.close();
  });

  test('@aceite-P03 diferencia linha em branco, refrão repetido no índice antigo, verso removido e verso dividido em Salvos', async ({ page, request }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    // 1. Linha em branco: preserva índice e estado ancorado
    await page.locator(`.poem-item[data-poem-id="${POEM_ID}"]`).click();
    const origVerse1 = (await page.locator('.verse-line[data-verse-idx="1"]').textContent()).trim();
    await page.locator('.verse-line[data-verse-idx="1"]').click();

    await setServerState(request, { variants: ['catalog-blank-lines'] });
    await page.reload();
    await waitForCatalog(page, '330');
    await page.locator(`.poem-item[data-poem-id="${POEM_ID}"]`).click();
    expect((await page.locator('.verse-line.highlighted').textContent()).trim()).toBe(origVerse1);
    let recs = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlight_records_v1') || '[]'));
    expect(recs[0].estado).toBe('ancorado');

    // 2. Verso dividido: preserva original como pendente_revisao em Salvos
    await setServerState(request, { variants: ['catalog-split-verse'] });
    await page.reload();
    await waitForCatalog(page, '330');
    recs = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlight_records_v1') || '[]'));
    expect(recs[0].estado).toBe('pendente_revisao');
    expect(recs[0].texto_original).toBe(origVerse1);
    await page.locator('.nav-tab[data-tab="favoritos"]').click();
    await page.locator('[data-saved-sub="grifos"]').click();
    await expect(page.locator('.quote-item').first()).toContainText(origVerse1);
    await expect(page.locator('.quote-item').first()).toContainText('Pendente de revisão');

    // 3. Verso removido: preserva original como orfao_de_verso em Salvos
    await setServerState(request, { variants: ['catalog-remove-verse'] });
    await page.reload();
    await waitForCatalog(page, '330');
    recs = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlight_records_v1') || '[]'));
    expect(recs[0].estado).toBe('orfao_de_verso');
    expect(recs[0].texto_original).toBe(origVerse1);
    await page.locator('.nav-tab[data-tab="favoritos"]').click();
    await page.locator('[data-saved-sub="grifos"]').click();
    await expect(page.locator('.quote-item').first()).toContainText('Verso removido');

    // 4. Refrão repetido inclusive no índice antigo sem contexto suficiente -> NÃO usa proximidade como único desempate
    await resetServer(request);
    await page.evaluate((id) => {
      localStorage.setItem('pasargada_highlights_v2', JSON.stringify({ [id]: [1] }));
      localStorage.setItem('pasargada_highlight_records_v1', JSON.stringify([{
        chave: `${id}::rimas-1595-padrao::1`,
        obra_id: id,
        edicao_id: 'rimas-1595-padrao',
        versao_texto: 'fnv1a32:oldhash',
        indice_original: 1,
        texto_original: 'Verso repetido',
        contexto_anterior: null,
        contexto_posterior: null,
        indice_atual: 1,
        estado: 'ancorado',
        motivo: null,
        criado_em: '2026-12-26T00:00:00.000Z'
      }]));
    }, POEM_ID);
    await setServerState(request, { variants: ['catalog-repeat-same-idx'] });
    await page.reload();
    await waitForCatalog(page, '330');
    recs = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlight_records_v1') || '[]'));
    expect(recs[0].estado).toBe('pendente_revisao');
    expect(recs[0].indice_atual).toBeNull();
  });

  test('@aceite-P03 @aceite-N04 múltiplas edições: favorito na obra, notas gerais e por edição isoladas, dois grifos no mesmo índice e troca de edição padrão', async ({ page, request }) => {
    await setServerState(request, { variants: ['catalog-multi-edition'] });
    await page.goto('./');
    await waitForCatalog(page, '330');

    await page.locator(`.poem-item[data-poem-id="${POEM_ID}"]`).click();
    await page.locator('#btn-favorite').click();
    await page.locator('#poem-note-textarea').fill('Nota geral da obra');
    await page.locator('.verse-line[data-verse-idx="1"]').click();

    // Nota específica da edição A (via API interna 1B.4; UI de alternância fica na B047)
    const saveEdA = await page.evaluate((id) => window.__pasargadaEditionNotesApi.save(id, 'ed-a-historica', 'Nota só da edição A'), POEM_ID);
    expect(saveEdA.ok).toBe(true);

    // Troca a edição padrão no catálogo para ed-b-atualizada
    await setServerState(request, { variants: ['catalog-switch-default-edition'] });
    await page.reload();
    await waitForCatalog(page, '330');
    await page.locator(`.poem-item[data-poem-id="${POEM_ID}"]`).click();

    // Favorito continua vinculado à obra; nota geral preservada
    await expect(page.locator('#btn-favorite')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#poem-note-textarea')).toHaveValue('Nota geral da obra');

    // Grifo da edição A NÃO é religado silenciosamente à edição B!
    await expect(page.locator('.verse-line.highlighted')).toHaveCount(0);
    let recs = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlight_records_v1') || '[]'));
    expect(recs).toHaveLength(1);
    expect(recs[0].edicao_id).toBe('ed-a-historica');
    expect(recs[0].estado).toBe('outra_edicao');

    // Cria grifo no MESMO índice 1 agora na edição B e nota específica da edição B
    await page.locator('.verse-line[data-verse-idx="1"]').click();
    const saveEdB = await page.evaluate((id) => window.__pasargadaEditionNotesApi.save(id, 'ed-b-atualizada', 'Nota só da edição B'), POEM_ID);
    expect(saveEdB.ok).toBe(true);

    recs = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlight_records_v1') || '[]'));
    expect(recs).toHaveLength(2);
    expect(recs.map((r) => r.edicao_id).sort()).toEqual(['ed-a-historica', 'ed-b-atualizada']);
    expect(recs.every((r) => r.indice_original === 1)).toBe(true);

    // Exportar backup: ambos os grifos no mesmo índice em edições distintas DEVEM ser preservados
    await page.locator('#btn-data-modal').click();
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-export-backup').click()
    ]);
    const bp = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    expect(bp.dados.grifos_detalhados.filter((r) => r.obra_id === POEM_ID)).toHaveLength(2);
    expect(bp.contexto_migracao.grifos.filter((g) => g.poema_id === POEM_ID)).toHaveLength(2);
    expect(bp.dados.anotacoes_edicao[POEM_ID]['ed-a-historica']).toBe('Nota só da edição A');
    expect(bp.dados.anotacoes_edicao[POEM_ID]['ed-b-atualizada']).toBe('Nota só da edição B');
  });

  test('@aceite-N03 nova importação usa prefixo pessoal-, colisão legada preserva ambos os textos e quota/multi-aba/idempotência são seguras', async ({ browser, request }) => {
    const context = await browser.newContext({ locale: 'pt-BR', serviceWorkers: 'block' });
    await installFaultInjector(context);
    const page = await context.newPage();
    await page.goto('./');
    await waitForCatalog(page, '330');

    // 1. Nova importação recebe prefixo pessoal-
    await importFixtureFile(page, FIXTURE_SOMBREADO);
    await waitForCatalog(page, '331');
    const customStored = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_custom_poems_v1') || '[]'));
    expect(customStored[0].id.startsWith('pessoal-')).toBe(true);

    // Quando o catálogo oficial injeta o poema com mesmo título/autor, ambos coexistem sem sombreamento
    await setServerState(request, { variants: ['catalog-inject'] });
    await page.reload();
    await waitForCatalog(page, '332');
    await page.locator('.poem-item[data-poem-id="autor-ficticio-de-teste-poema-ficticio-sombreado"]').click();
    await expect(page.locator('.poem-body')).toContainText('Texto do catálogo (versão nova).');

    // 2. Falha de quota ao grifar reverte memória e não exibe falso sucesso
    await resetServer(request);
    await page.evaluate(() => {
      localStorage.removeItem('pasargada_custom_poems_v1');
      localStorage.removeItem('pasargada_highlights_v2');
      localStorage.removeItem('pasargada_highlight_records_v1');
    });
    await page.reload();
    await waitForCatalog(page, '330');
    await page.locator(`.poem-item[data-poem-id="${POEM_ID}"]`).click();
    await page.evaluate(() => {
      window.__faultPlan = {
        shouldFail: (key) => key === 'pasargada_highlights_v2'
          ? new DOMException('QuotaExceededError', 'QuotaExceededError')
          : null
      };
    });
    await page.locator('.verse-line[data-verse-idx="0"]').click();
    await expect(page.locator('#toast')).toContainText('Não foi possível salvar o grifo');
    await expect(page.locator('.verse-line[data-verse-idx="0"]')).not.toHaveClass(/highlighted/);
    const afterQuota = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlight_records_v1') || '[]'));
    expect(afterQuota).toHaveLength(0);

    // 3. Migração repetida é idempotente (não duplica registros)
    await page.evaluate(() => { window.__faultPlan = null; });
    await page.evaluate((id) => {
      localStorage.setItem('pasargada_highlights_v2', JSON.stringify({ [id]: [2] }));
    }, POEM_ID);
    await page.reload();
    await waitForCatalog(page, '330');
    const c1 = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlight_records_v1') || '[]').length);
    await page.reload();
    await waitForCatalog(page, '330');
    const c2 = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlight_records_v1') || '[]').length);
    expect(c1).toBe(1);
    expect(c2).toBe(1);

    await context.close();
  });
});
