import { test, expect } from '@playwright/test';
import { resetServer, setServerState, waitForCatalog } from './helpers.mjs';

const POEM_ID = 'luis-de-camoes-a-chaga-que-senhora-me-fizestes';

test.describe('03 — Instabilidade de IDs e Índices de Grifos', () => {
  test.use({ serviceWorkers: 'block' });
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@achado-P03 @achado-N04 deslocamento de verso quebra grifo e retitulação torna favoritos, notas e grifos órfãos', async ({ page, request }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    await page.locator(`.poem-item[data-poem-id="${POEM_ID}"]`).click();

    const verse2TextBefore = (await page.locator('.verse-line[data-verse-idx="2"]').textContent()).trim();
    const verse3TextBefore = (await page.locator('.verse-line[data-verse-idx="3"]').textContent()).trim();

    // Grifar verso idx 3, favoritar e salvar nota fictícia
    await page.locator('.verse-line[data-verse-idx="3"]').click();
    await page.locator('#btn-favorite').click();
    await page.locator('#poem-note-textarea').fill('Nota fictícia para teste P03');

    const storedHL = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlights_v2') || '{}'));
    expect(storedHL[POEM_ID]).toEqual([3]);
    await expect(page.locator('#count-favoritos')).toHaveText('1');

    // 1. Inserção de verso no início desloca o índice do grifo (idx 3 passa a apontar para antigo verso 2)
    await setServerState(request, { variants: ['catalog-shift'] });
    await page.reload();
    await waitForCatalog(page, '330');

    await page.locator(`.poem-item[data-poem-id="${POEM_ID}"]`).click();
    const highlightedAfterShift = (await page.locator('.verse-line.highlighted').textContent()).trim();
    expect(highlightedAfterShift).not.toBe(verse3TextBefore);
    expect(highlightedAfterShift).toBe(verse2TextBefore);

    // 2. Retitulação altera slug do ID e torna grifo, favorito e nota órfãos
    await setServerState(request, { variants: ['catalog-retitle'] });
    await page.reload();
    await waitForCatalog(page, '330');

    // Chave antiga continua no localStorage, e o badge conta o órfão (N04)
    const storageSnapshot = await page.evaluate(() => ({
      favs: JSON.parse(localStorage.getItem('pasargada_favorites_v1') || '[]'),
      notes: JSON.parse(localStorage.getItem('pasargada_notes_v1') || '{}'),
      hl: JSON.parse(localStorage.getItem('pasargada_highlights_v2') || '{}')
    }));
    expect(storageSnapshot.favs).toContain(POEM_ID);
    expect(storageSnapshot.notes[POEM_ID]).toBe('Nota fictícia para teste P03');
    expect(storageSnapshot.hl[POEM_ID]).toEqual([3]);
    await expect(page.locator('#count-favoritos')).toHaveText('1');

    // Aba Salvos fica vazia (Poemas e Versos Grifados não exibem o item órfão)
    await page.locator('.nav-tab[data-tab="favoritos"]').click();
    await expect(page.locator('#list-container .empty-state')).toBeVisible();
    await page.locator('[data-saved-sub="grifos"]').click();
    await expect(page.locator('#list-container .empty-state')).toBeVisible();
  });
});
