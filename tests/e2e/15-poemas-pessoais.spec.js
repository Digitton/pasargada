import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetServer, waitForCatalog, importFixtureFile, installFaultInjector, getAllStorage } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_POEMA = path.resolve(__dirname, '../fixtures/poema-ficticio.json');
const POEM_ID = 'pessoal-autor-ficticio-de-teste-poema-ficticio-novo';

test.describe('15 — Gestão Segura de Poemas Pessoais', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@aceite-N03 remove poema com confirmação, preserva associados como órfãos e permite restaurar da lixeira local', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    await importFixtureFile(page, FIXTURE_POEMA);
    await waitForCatalog(page, '331');

    await page.locator(`.poem-item[data-poem-id="${POEM_ID}"]`).click();
    await page.locator('#btn-favorite').click();
    await page.locator('.verse-line[data-verse-idx="0"]').click();
    await page.locator('#poem-note-textarea').fill('Nota do poema pessoal');

    await page.locator('#btn-data-modal').click();
    const row = page.locator(`.personal-poem-item[data-personal-poem-id="${POEM_ID}"]`);
    await expect(row).toContainText('favorito');
    await expect(row).toContainText('1 grifo(s)');
    await expect(row).toContainText('anotação');

    await row.locator('[data-remove-personal]').click();
    await expect(page.locator('#remove-confirm')).toBeVisible();
    await expect(page.locator('#remove-confirm-text')).toContainText('1 favorito');
    await expect(page.locator('#remove-also-associated')).not.toBeChecked();
    await page.locator('#btn-remove-confirm').click();

    await waitForCatalog(page, '330');
    const storedAfterRemove = await getAllStorage(page);
    expect(JSON.parse(storedAfterRemove.pasargada_favorites_v1)).toContain(POEM_ID);
    expect(JSON.parse(storedAfterRemove.pasargada_notes_v1)[POEM_ID]).toBe('Nota do poema pessoal');
    expect(JSON.parse(storedAfterRemove.pasargada_removed_poems_v1)).toHaveLength(1);

    // Restaurar da recuperação local
    await page.locator('#removed-poems-list [data-restore-removed="0"]').click();
    await waitForCatalog(page, '331');
    await expect(page.locator(`.personal-poem-item[data-personal-poem-id="${POEM_ID}"]`)).toBeVisible();
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('pasargada_removed_poems_v1')))).toHaveLength(0);
  });

  test('@aceite-N03 falha de gravação ao remover poema pessoal aborta operação sem perda', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    await installFaultInjector(context);
    const page = await context.newPage();

    await page.goto('./');
    await waitForCatalog(page, '330');
    await importFixtureFile(page, FIXTURE_POEMA);
    await waitForCatalog(page, '331');

    await page.locator('#btn-data-modal').click();
    await page.locator(`[data-remove-personal="${POEM_ID}"]`).click();

    await page.evaluate(() => {
      window.__faultPlan = {
        shouldFail: (key) => (key === 'pasargada_removed_poems_v1' || key === 'pasargada_custom_poems_v1'
          ? new DOMException('Quota cheia', 'QuotaExceededError')
          : null)
      };
    });

    await page.locator('#btn-remove-confirm').click();
    await expect(page.locator('#personal-message')).toContainText('Remoção abortada');
    await waitForCatalog(page, '331');
    await expect(page.locator(`.personal-poem-item[data-personal-poem-id="${POEM_ID}"]`)).toBeVisible();

    await context.close();
  });
});
