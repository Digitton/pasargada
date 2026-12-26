import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetServer, waitForCatalog, importFixtureFile } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_RECUADO = path.resolve(__dirname, '../fixtures/poema-recuado.json');

test.describe('08 — Leitura, Preferências, Busca e Navegação', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@baseline temas, tamanho da fonte, entrelinha e Modo Livro funcionam e preferências persistem', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    // Temas
    await page.locator('[data-theme-btn="claro"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'claro');
    await page.locator('[data-theme-btn="escuro"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'escuro');

    // Tamanho da fonte: 21px -> 17px (desabilita A-) -> 27px (desabilita A+)
    await expect(page.locator('#font-size-label')).toHaveText('21px');
    await page.locator('#btn-font-dec').click();
    await page.locator('#btn-font-dec').click();
    await expect(page.locator('#font-size-label')).toHaveText('17px');
    await expect(page.locator('#btn-font-dec')).toBeDisabled();

    for (let i = 0; i < 4; i++) await page.locator('#btn-font-inc').click();
    await expect(page.locator('#font-size-label')).toHaveText('27px');
    await expect(page.locator('#btn-font-inc')).toBeDisabled();

    // Entrelinha cicla Clássica -> Ampla -> Compacta -> Clássica
    await expect(page.locator('#spacing-label')).toHaveText('Clássica');
    await page.locator('#btn-spacing').click();
    await expect(page.locator('#spacing-label')).toHaveText('Ampla');
    await page.locator('#btn-spacing').click();
    await expect(page.locator('#spacing-label')).toHaveText('Compacta');

    // Persistência após recarga
    await page.reload();
    await waitForCatalog(page, '330');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'escuro');
    await expect(page.locator('#font-size-label')).toHaveText('27px');
    await expect(page.locator('#spacing-label')).toHaveText('Compacta');

    // Modo Livro
    await page.locator('#btn-focus-mode').click();
    await expect(page.locator('body')).toHaveClass(/focus-mode/);
    await page.locator('#btn-exit-focus').click();
    await expect(page.locator('body')).not.toHaveClass(/focus-mode/);
  });

  test('@baseline busca sem acentos, estado vazio, aba autores, filtro por autor, paginação e mobile', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    // Busca sem acentos
    await page.locator('#search-input').fill('exilio');
    await expect(page.locator('.poem-item[data-poem-id="goncalves-dias-cancao-do-exilio"]')).toBeVisible();
    await expect(page.locator('.poem-match-snippet mark').first()).toBeVisible();

    // Busca sem resultado
    await page.locator('#search-input').fill('zzzzinexistentexyz');
    await expect(page.locator('#list-container .empty-state')).toContainText('Nenhum poema encontrado');
    await page.locator('#search-clear').click();
    await expect(page.locator('#search-input')).toHaveValue('');

    // Aba Autores: 18 poetas
    await page.locator('.nav-tab[data-tab="autores"]').click();
    await expect(page.locator('#list-container .list-meta')).toContainText('18 poetas (A–Z)');

    // Selecionar autor -> banner de filtro
    await page.locator('.author-item[data-author-select="camillo-pessanha"], .author-item[data-author-select="camilo-pessanha"]').first().click();
    await expect(page.locator('#filter-banner')).toHaveClass(/visible/);
    await page.locator('#filter-clear').click();
    await expect(page.locator('#filter-banner')).not.toHaveClass(/visible/);

    // Anterior / Próximo
    const firstTitle = await page.locator('.poem-title').textContent();
    await page.locator('.pager-btn.next').click();
    const secondTitle = await page.locator('.poem-title').textContent();
    expect(secondTitle).not.toBe(firstTitle);
    await page.locator('.pager-btn.prev').click();
    await expect(page.locator('.poem-title')).toHaveText(firstTitle);

    // Mobile viewport (390x844): volta ao índice pelo botão mobile e abre um poema da lista
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('#btn-mobile-back')).toBeVisible();
    await expect(page.locator('#btn-mobile-back')).toContainText('Índice');
    await page.locator('#btn-mobile-back').click();
    await expect(page.locator('body')).not.toHaveClass(/mobile-reading/);
    await page.locator('.poem-item').first().click();
    await expect(page.locator('body')).toHaveClass(/mobile-reading/);
  });

  test('@achado-P10 importação e renderização removem recuo inicial de versos por trim()', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    await importFixtureFile(page, FIXTURE_RECUADO);
    await waitForCatalog(page, '331');

    await page.locator('.poem-item[data-poem-id="pessoal-autor-ficticio-de-teste-poema-ficticio-com-recuo"]').click();
    const verses = await page.locator('.poem-body .verse-line').allTextContents();
    expect(verses).toHaveLength(3);
    for (const v of verses) {
      expect(/^[ \t\u00a0]/.test(v)).toBe(false);
    }
  });

  test('@achado-P14 seleção inicial sempre retorna ao primeiro poema ao recarregar', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    await page.locator('.poem-item[data-poem-id="goncalves-dias-cancao-do-exilio"]').click();
    await expect(page.locator('.poem-title')).toHaveText('Canção do Exílio');

    await page.reload();
    await waitForCatalog(page, '330');
    await expect(page.locator('.poem-title')).toHaveText('Amor é fogo que arde sem se ver');
  });
});
