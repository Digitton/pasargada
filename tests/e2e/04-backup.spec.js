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

  test('@aceite-P01 backup v2 exporta todas as categorias e restaura integralmente em contexto limpo; legado é aceito no restaurador', async ({ browser, page }) => {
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
    await page.locator('#poem-note-textarea').fill('Nota fictícia de backup — Onda 01A');

    await page.locator('.poem-item[data-poem-id="luis-de-camoes-a-chaga-que-senhora-me-fizestes"]').click();
    await page.locator('#btn-favorite').click();

    await importFixtureFile(page, FIXTURE_POEMA);
    await waitForCatalog(page, '331');

    // Exportar backup v2 e capturar download
    await page.locator('#btn-data-modal').click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-export-backup').click()
    ]);
    const exportedPath = path.join(OUT_DIR, 'pasargada-backup-v2-exportado.json');
    await download.saveAs(exportedPath);

    const exported = JSON.parse(fs.readFileSync(exportedPath, 'utf8'));
    expect(exported.formato).toBe('pasargada-backup');
    expect(exported.versao_esquema).toBe(2);
    expect(exported.dados.preferencias.tema).toBe('escuro');
    expect(exported.dados.preferencias.tamanho_fonte_idx).toBe(4);
    expect(exported.dados.favoritos).toHaveLength(2);
    expect(exported.dados.poemas_pessoais).toHaveLength(1);
    expect(exported.contexto_migracao.grifos).toHaveLength(2);

    // Contexto limpo: restaurar via arquivo no fluxo dedicado com preferências marcadas
    const cleanContext = await browser.newContext({ locale: 'pt-BR' });
    const cleanPage = await cleanContext.newPage();
    await cleanPage.goto('./');
    await waitForCatalog(cleanPage, '330');

    await cleanPage.locator('#btn-data-modal').click();
    await cleanPage.locator('#restore-file-input').setInputFiles(exportedPath);
    await expect(cleanPage.locator('#restore-preview')).toBeVisible();
    await cleanPage.locator('#restore-apply-prefs').check();
    await cleanPage.locator('#btn-restore-apply').click();

    await expect(cleanPage.locator('#restore-message')).toContainText('Restauração concluída');
    await expect(cleanPage.locator('html')).toHaveAttribute('data-theme', 'escuro');
    await expect(cleanPage.locator('#font-size-label')).toHaveText('27px');
    await waitForCatalog(cleanPage, '331');
    await expect(cleanPage.locator('#count-favoritos')).toHaveText('2');

    // Contexto limpo 2: importar backup legado via colagem no restaurador
    const legacyCtx = await browser.newContext({ locale: 'pt-BR' });
    const legacyPage = await legacyCtx.newPage();
    await legacyPage.goto('./');
    await waitForCatalog(legacyPage, '330');
    const legadoText = fs.readFileSync(FIXTURE_BACKUP, 'utf8');
    await legacyPage.locator('#btn-data-modal').click();
    await legacyPage.locator('#restore-paste-input').fill(legadoText);
    await legacyPage.locator('#btn-restore-analyze').click();
    await expect(legacyPage.locator('#restore-preview')).toContainText('Backup legado (v1)');
    await legacyPage.locator('#btn-restore-apply').click();
    await expect(legacyPage.locator('#count-favoritos')).toHaveText('2');

    await cleanContext.close();
    await legacyCtx.close();
  });
});
