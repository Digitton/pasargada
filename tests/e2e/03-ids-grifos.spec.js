import { test, expect } from '@playwright/test';
import { resetServer, setServerState, waitForCatalog } from './helpers.mjs';

const POEM_ID = 'luis-de-camoes-a-chaga-que-senhora-me-fizestes';

test.describe('03 — Instabilidade de IDs e Índices de Grifos', () => {
  test.use({ serviceWorkers: 'block' });
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@aceite-P03 @aceite-N04 deslocamento de verso reancora grifo e retitulação com ID estável preserva favoritos, notas e grifos', async ({ page, request }) => {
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

    // 1. Inserção de verso no início reancora o grifo para o texto original (novo idx 4)
    await setServerState(request, { variants: ['catalog-shift'] });
    await page.reload();
    await waitForCatalog(page, '330');

    await page.locator(`.poem-item[data-poem-id="${POEM_ID}"]`).click();
    const highlightedAfterShift = (await page.locator('.verse-line.highlighted').textContent()).trim();
    expect(highlightedAfterShift).toBe(verse3TextBefore);
    expect(highlightedAfterShift).not.toBe(verse2TextBefore);
    const recAfterShift = await page.evaluate((id) => {
      const recs = JSON.parse(localStorage.getItem('pasargada_highlight_records_v1') || '[]');
      return recs.find((r) => r.obra_id === id);
    }, POEM_ID);
    expect(recAfterShift.estado).toBe('reancorado');
    expect(recAfterShift.indice_atual).toBe(4);

    // 2. Retitulação mantém o ID explícito da obra e preserva grifo, favorito e nota (N04)
    await setServerState(request, { variants: ['catalog-retitle'] });
    await page.reload();
    await waitForCatalog(page, '330');

    const storageSnapshot = await page.evaluate(() => ({
      favs: JSON.parse(localStorage.getItem('pasargada_favorites_v1') || '[]'),
      notes: JSON.parse(localStorage.getItem('pasargada_notes_v1') || '{}'),
      hl: JSON.parse(localStorage.getItem('pasargada_highlights_v2') || '{}')
    }));
    expect(storageSnapshot.favs).toContain(POEM_ID);
    expect(storageSnapshot.notes[POEM_ID]).toBe('Nota fictícia para teste P03');
    expect(storageSnapshot.hl[POEM_ID]).toEqual([3]);
    await expect(page.locator('#count-favoritos')).toHaveText('1');

    // Aba Salvos exibe tanto o poema quanto o verso grifado
    await page.locator('.nav-tab[data-tab="favoritos"]').click();
    await expect(page.locator(`.poem-item[data-poem-id="${POEM_ID}"]`)).toBeVisible();
    await expect(page.locator(`.poem-item[data-poem-id="${POEM_ID}"]`)).toContainText('(revisado)');
    await page.locator('[data-saved-sub="grifos"]').click();
    await expect(page.locator('#list-container .quote-item')).toContainText(verse3TextBefore);
  });
});
