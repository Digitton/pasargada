import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetServer, waitForCatalog, importFixtureFile } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../output');
const FIXTURE_POEMA = path.resolve(__dirname, '../fixtures/poema-ficticio.json');
const FIXTURE_BACKUP = path.resolve(__dirname, '../fixtures/backup-legado-ficticio.json');

test.describe('04 — Backup e Restauração', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@achado-P01 backup exportado omite preferências/poemas importados e não é restaurável pela importação', async ({ browser, page }) => {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    await page.goto('./');
    await waitForCatalog(page, '330');

    // Configurar dados fictícios: tema escuro, fonte 27px, 2 favoritos, 2 grifos, 1 nota e 1 poema importado
    await page.locator('[data-theme-btn="escuro"]').click();
    for (let i = 0; i < 2; i++) await page.locator('#btn-font-inc').click();
    await expect(page.locator('#font-size-label')).toHaveText('27px');

    await page.locator('#btn-favorite').click();
    await page.locator('.verse-line[data-verse-idx="0"]').click();
    await page.locator('.verse-line[data-verse-idx="1"]').click();
    await page.locator('#poem-note-textarea').fill('Nota fictícia de backup — Onda 00');

    await page.locator('.poem-item[data-poem-id="luis-de-camoes-a-chaga-que-senhora-me-fizestes"]').click();
    await page.locator('#btn-favorite').click();

    await importFixtureFile(page, FIXTURE_POEMA);
    await waitForCatalog(page, '331');

    // Exportar backup e capturar download
    await page.locator('#btn-data-modal').click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-export-backup').click()
    ]);
    const exportedPath = path.join(OUT_DIR, 'pasargada-backup-exportado.json');
    await download.saveAs(exportedPath);

    const exported = JSON.parse(fs.readFileSync(exportedPath, 'utf8'));
    expect(Object.keys(exported).sort()).toEqual([
      'anotacoes',
      'app',
      'exportado_em',
      'favoritos',
      'versos_grifados'
    ]);
    expect(exported.tema).toBeUndefined();
    expect(exported.preferencias).toBeUndefined();
    expect(exported.poemas_personalizados).toBeUndefined();
    expect(exported.versao).toBeUndefined();
    expect(exported.favoritos).toHaveLength(2);

    // Contexto limpo: tentar importar o arquivo exportado via arquivo e via colagem
    const cleanContext = await browser.newContext({ locale: 'pt-BR' });
    const cleanPage = await cleanContext.newPage();
    await cleanPage.goto('./');
    await waitForCatalog(cleanPage, '330');

    await cleanPage.locator('#btn-data-modal').click();
    await cleanPage.locator('#json-file-input').setInputFiles(exportedPath);
    await expect(cleanPage.locator('#toast')).toHaveText('Nenhum poema novo encontrado');

    const afterFileImport = await cleanPage.evaluate(() => ({
      favs: localStorage.getItem('pasargada_favorites_v1'),
      notes: localStorage.getItem('pasargada_notes_v1'),
      hl: localStorage.getItem('pasargada_highlights_v2')
    }));
    expect(afterFileImport).toEqual({ favs: null, notes: null, hl: null });

    // Tentar via colagem com o backup legado fictício
    const legadoText = fs.readFileSync(FIXTURE_BACKUP, 'utf8');
    await cleanPage.locator('#btn-data-modal').click();
    await cleanPage.locator('#json-paste-input').fill(legadoText);
    await cleanPage.locator('#btn-import-paste').click();
    await expect(cleanPage.locator('#toast')).toHaveText('Nenhum poema novo encontrado');
    await expect(cleanPage.locator('#count-favoritos')).toHaveText('0');

    await cleanContext.close();
  });
});
