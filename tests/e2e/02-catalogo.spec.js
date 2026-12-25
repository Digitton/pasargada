import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetServer, setServerState, waitForCatalog, importFixtureFile } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_SOMBREADO = path.resolve(__dirname, '../fixtures/poema-sombreado.json');

test.describe('02 — Catálogo, Mesclagem e Proveniência', () => {
  test.use({ serviceWorkers: 'block' });
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@achado-P02 embutidos prevalecem sobre registros coincidentes do catálogo externo', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    // 1. Canção do Exílio (Gonçalves Dias)
    await page.locator('.poem-item[data-poem-id="goncalves-dias-cancao-do-exilio"]').click();
    await expect(page.locator('.poem-stanza')).toHaveCount(5);
    await expect(page.locator('.poem-body')).toContainText('gorjeiam');
    await expect(page.locator('.poem-body')).not.toContainText('gorgeião');

    // 2. A Carolina (Machado de Assis)
    await page.locator('.poem-item[data-poem-id="machado-de-assis-a-carolina"]').click();
    await expect(page.locator('.poem-stanza')).toHaveCount(4);
    await expect(page.locator('.poem-body')).toContainText('descansas');
    await expect(page.locator('.poem-body')).not.toContainText('descanças');

    // 3. Acrobata da Dor (Cruz e Sousa)
    await page.locator('.poem-item[data-poem-id="cruz-e-sousa-acrobata-da-dor"]').click();
    await expect(page.locator('.poem-stanza')).toHaveCount(4);
    await expect(page.locator('.poem-body')).toContainText('num riso');
    await expect(page.locator('.poem-body')).not.toContainText("n'um riso");
  });

  test('@achado-N03 poema importado localmente sombreia atualização posterior do catálogo oficial', async ({ page, request }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    await importFixtureFile(page, FIXTURE_SOMBREADO);
    await waitForCatalog(page, '331');

    // Ativa variante do servidor que injeta o mesmo poema no catálogo oficial com texto novo
    await setServerState(request, { variants: ['catalog-inject'] });
    await page.reload();
    await waitForCatalog(page, '331');

    await page.locator('.poem-item[data-poem-id="autor-ficticio-de-teste-poema-ficticio-sombreado"]').click();
    await expect(page.locator('.poem-body')).toContainText('Texto importado (versão antiga).');
    await expect(page.locator('.poem-body')).not.toContainText('Texto do catálogo (versão nova).');
  });

  test('@achado-P09 fonte_url do catálogo é descartada e leitor exibe apenas nota genérica', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    await page.locator('.poem-item[data-poem-id="luis-de-camoes-a-chaga-que-senhora-me-fizestes"]').click();
    const sheet = page.locator('#poem-sheet');
    await expect(sheet.locator('a[href]')).toHaveCount(0);
    await expect(sheet).not.toContainText(/wikisource/i);
    await expect(sheet.locator('.poem-source-note')).toContainText('Obra em domínio público');
  });
});
