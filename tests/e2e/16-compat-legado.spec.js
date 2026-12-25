import { test, expect } from '@playwright/test';
import { resetServer, setServerState, waitForCatalog, seedStorage, getAllStorage } from './helpers.mjs';

test.describe('16 — Compatibilidade com as 8 Chaves Legadas e Downgrade', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@aceite-P01 lê 8 chaves legadas com propriedades extras, preserva formato e funciona em downgrade (legacy-index)', async ({ browser, request }) => {
    const context = await browser.newContext({ locale: 'pt-BR', serviceWorkers: 'block' });
    const page = await context.newPage();

    await seedStorage(page, {
      pasargada_theme_v2: 'escuro',
      pasargada_fontsize_v2: 3,
      pasargada_lineheight_v2: 0,
      pasargada_glossary_v2: false,
      pasargada_favorites_v1: ['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver'],
      pasargada_notes_v1: { 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver': 'Nota legada' },
      pasargada_highlights_v2: { 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver': [0, 1] },
      pasargada_custom_poems_v1: [
        {
          autor: 'Autor Legado',
          titulo: 'Poema Legado',
          texto: 'Linha 1\nLinha 2',
          campo_extra_legado: 'deve-ser-preservado'
        }
      ]
    }, '331');

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'escuro');
    await expect(page.locator('#font-size-label')).toHaveText('24px');
    await expect(page.locator('#spacing-label')).toHaveText('Compacta');
    await expect(page.locator('#count-favoritos')).toHaveText('1');

    // Fazer uma ação na 1A (adicionar grifo) e conferir que o formato legado permanece compatível
    await page.locator('.verse-line[data-verse-idx="2"]').click();
    const after1A = await getAllStorage(page);
    expect(JSON.parse(after1A.pasargada_highlights_v2)['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']).toEqual([0, 1, 2]);
    expect(JSON.parse(after1A.pasargada_custom_poems_v1)[0].campo_extra_legado).toBe('deve-ser-preservado');

    // Simular downgrade para index.html da Onda 00 (f001a93)
    await setServerState(request, { variants: ['legacy-index'] });
    await page.reload();
    await waitForCatalog(page, '331');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'escuro');
    await expect(page.locator('#count-favoritos')).toHaveText('1');

    await context.close();
  });
});
