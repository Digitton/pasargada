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

  test('@aceite-P02 fonte única poemas.json consolida 3 obras sobrepostas com edição padrão aprovada e preserva edição histórica', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    const catalogEditions = await page.evaluate(async () => {
      const data = await fetch('./poemas.json').then((r) => r.json());
      return ['goncalves-dias-cancao-do-exilio', 'machado-de-assis-a-carolina', 'cruz-e-sousa-acrobata-da-dor']
        .map((id) => {
          const p = data.find((x) => x.id === id);
          return p ? { id: p.id, edicao_padrao: p.edicao_padrao, tipos: (p.edicoes || []).map((e) => e.tipo_edicao) } : null;
        });
    });
    expect(catalogEditions).toEqual([
      { id: 'goncalves-dias-cancao-do-exilio', edicao_padrao: 'primeiros-cantos-1846-atualizada', tipos: ['atualizada', 'historica'] },
      { id: 'machado-de-assis-a-carolina', edicao_padrao: 'reliquias-de-casa-velha-1906-atualizada', tipos: ['atualizada', 'historica'] },
      { id: 'cruz-e-sousa-acrobata-da-dor', edicao_padrao: 'broqueis-1893-atualizada', tipos: ['atualizada', 'historica'] }
    ]);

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

  test('@aceite-N03 poema importado localmente não sombreia atualização posterior do catálogo oficial', async ({ page, request }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    await importFixtureFile(page, FIXTURE_SOMBREADO);
    await waitForCatalog(page, '331');

    // Ativa variante do servidor que injeta o mesmo poema no catálogo oficial com texto novo
    await setServerState(request, { variants: ['catalog-inject'] });
    await page.reload();
    await waitForCatalog(page, '332');

    // Oficial acessível com texto novo e pessoal preservado sob prefixo pessoal-
    await page.locator('.poem-item[data-poem-id="autor-ficticio-de-teste-poema-ficticio-sombreado"]').click();
    await expect(page.locator('.poem-body')).toContainText('Texto do catálogo (versão nova).');
    await page.locator('.poem-item[data-poem-id="pessoal-autor-ficticio-de-teste-poema-ficticio-sombreado"]').click();
    await expect(page.locator('.poem-body')).toContainText('Texto importado (versão antiga).');
  });

  test('@achado-P09 fonte_url do catálogo é descartada e leitor exibe apenas nota genérica', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    await page.locator('.poem-item[data-poem-id="luis-de-camoes-a-chaga-que-senhora-me-fizestes"]').click();
    const sheet = page.locator('#poem-sheet');
    await expect(sheet.locator('a[href]:not([href^="#"])')).toHaveCount(0);
    await expect(sheet).not.toContainText(/wikisource/i);
    await expect(sheet.locator('.poem-source-note')).toContainText('Obra em domínio público');
  });
});
