import { test, expect } from '@playwright/test';
import { resetServer, waitForCatalog } from './helpers.mjs';

test.describe('01 — Inicialização e Poema do Dia', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@baseline carrega 330 poemas, 18 autores e cartão Poema do Dia sem erros de console', async ({ page }) => {
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('./');
    await waitForCatalog(page, '330');

    await expect(page.locator('#count-autores')).toHaveText('18');
    await expect(page.locator('#count-favoritos')).toHaveText('0');
    await expect(page.locator('.potd-card')).toBeVisible();
    await expect(page.locator('.poem-title')).toHaveText('Amor é fogo que arde sem se ver');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('@achado-N01 Poema do Dia gera sequência adjacente por autor em dias consecutivos e muda após carga do catálogo', async ({ browser, request }) => {
    const pickedByDay = [];
    for (const dateStr of ['2026-12-10T12:00:00', '2026-12-11T12:00:00', '2026-12-12T12:00:00']) {
      await resetServer(request);
      const context = await browser.newContext({ locale: 'pt-BR' });
      const page = await context.newPage();
      await page.clock.setFixedTime(new Date(dateStr));
      await page.goto('./');
      await waitForCatalog(page, '330');

      const potdCard = page.locator('.potd-card');
      const poemId = await potdCard.getAttribute('data-poem-id');
      const title = await potdCard.locator('.potd-title').textContent();
      const meta = await potdCard.locator('.potd-meta').textContent();
      pickedByDay.push({ dateStr, poemId, title, meta });
      await context.close();
    }

    // Dez/2026 índices 200, 201, 202 pertencem todos a Cruz e Sousa (bloco contíguo de 20)
    expect(pickedByDay.every((d) => d.poemId.startsWith('cruz-e-sousa-'))).toBe(true);
    expect(new Set(pickedByDay.map((d) => d.poemId)).size).toBe(3);

    // Verificar instabilidade entre render inicial (13 embutidos) e após carga de poemas.json (330)
    await resetServer(request);
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-12-10T12:00:00'));

    let releaseCatalog;
    const catalogGate = new Promise((res) => { releaseCatalog = res; });
    await page.route('**/poemas.json', async (route) => {
      await catalogGate;
      await route.continue();
    });

    await page.goto('./');
    await expect(page.locator('#count-poemas')).toHaveText('13');
    const initialPotdId = await page.locator('.potd-card').getAttribute('data-poem-id');

    releaseCatalog();
    await waitForCatalog(page, '330');
    const finalPotdId = await page.locator('.potd-card').getAttribute('data-poem-id');

    expect(initialPotdId).not.toBe(finalPotdId);
    await context.close();
  });
});
