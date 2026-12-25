import { test, expect } from '@playwright/test';
import { resetServer, waitForCatalog } from './helpers.mjs';

test.describe('05 — Falhas de Armazenamento Local', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@aceite-P05 falha em localStorage.setItem não exibe falso sucesso e preserva nota apenas em memória', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    await context.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('Quota simulada excedida', 'QuotaExceededError');
      };
    });

    const page = await context.newPage();
    await page.goto('./');
    await waitForCatalog(page, '330');

    // Favorito deve reverter e exibir erro
    await page.locator('#btn-favorite').click();
    await expect(page.locator('#toast')).toHaveClass(/toast-error/);
    await expect(page.locator('#toast')).not.toHaveText('Salvo nos favoritos');
    await expect(page.locator('#btn-favorite')).toHaveAttribute('aria-pressed', 'false');

    // Grifo deve reverter e exibir erro
    await page.locator('.verse-line[data-verse-idx="0"]').click();
    await expect(page.locator('#toast')).toHaveClass(/toast-error/);
    await expect(page.locator('.verse-line[data-verse-idx="0"]')).not.toHaveClass(/highlighted/);

    // Nota deve mostrar status de erro, manter texto no textarea e exibir botões de recuperação
    await page.locator('#poem-note-textarea').fill('Nota mantida em memória');
    await expect(page.locator('#notes-status')).toHaveClass(/is-error/);
    await expect(page.locator('#notes-status')).toContainText('Não salvo');
    await expect(page.locator('#poem-note-textarea')).toHaveValue('Nota mantida em memória');
    await expect(page.locator('#btn-retry-note')).toBeVisible();
    await expect(page.locator('#btn-copy-note')).toBeVisible();

    await context.close();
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
    await expect(page.locator('#storage-alert')).toHaveClass(/visible/);
    await context.close();
  });
});
