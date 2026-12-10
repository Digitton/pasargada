import { test, expect } from '@playwright/test';
import { resetServer, waitForCatalog } from './helpers.mjs';

test.describe('05 — Falhas de Armazenamento Local', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@achado-P05 falha silenciosa em localStorage.setItem exibe falso feedback de gravação', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    await context.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('Quota simulada excedida', 'QuotaExceededError');
      };
    });

    const page = await context.newPage();
    await page.goto('./');
    await waitForCatalog(page, '330');

    await page.locator('#btn-favorite').click();
    await expect(page.locator('#toast')).toHaveText('Salvo nos favoritos');

    await page.locator('.verse-line[data-verse-idx="0"]').click();
    await expect(page.locator('#toast')).toHaveText('Verso salvo no caderno de citações');

    await page.locator('#poem-note-textarea').fill('Nota que não será persistida');
    await expect(page.locator('#notes-status')).toHaveText('Salvo automaticamente');

    const storageState = await context.storageState();
    await context.close();

    // Reabrir sem o mock de erro usando o mesmo storageState: nada foi gravado
    const verifyCtx = await browser.newContext({ locale: 'pt-BR', storageState });
    const verifyPage = await verifyCtx.newPage();
    await verifyPage.goto('./');
    await waitForCatalog(verifyPage, '330');

    await expect(verifyPage.locator('#count-favoritos')).toHaveText('0');
    await expect(verifyPage.locator('#poem-note-textarea')).toHaveValue('');
    await verifyCtx.close();
  });

  test('@baseline aplicativo inicializa mesmo quando localStorage.getItem lança exceção', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    await context.addInitScript(() => {
      Storage.prototype.getItem = () => {
        throw new DOMException('Acesso negado', 'SecurityError');
      };
    });

    const page = await context.newPage();
    await page.goto('./');
    await waitForCatalog(page, '330');
    await expect(page.locator('.poem-title')).toBeVisible();
    await context.close();
  });
});
