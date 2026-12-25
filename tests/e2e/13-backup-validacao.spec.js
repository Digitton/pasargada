import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetServer, waitForCatalog, seedStorage, getAllStorage } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = {
  v99: path.resolve(__dirname, '../fixtures/backup-v2-versao-99.json'),
  badTypes: path.resolve(__dirname, '../fixtures/backup-v2-tipos-errados.json'),
  truncated: path.resolve(__dirname, '../fixtures/backup-truncado.json'),
  dangerous: path.resolve(__dirname, '../fixtures/backup-perigoso.json'),
  xssPoem: path.resolve(__dirname, '../fixtures/poema-xss.json'),
  v2Full: path.resolve(__dirname, '../fixtures/backup-v2-completo.json')
};

test.describe('13 — Validação de Arquivos Não Confiáveis e Proteção XSS', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@aceite-P01 rejeita arquivos inválidos, versão desconhecida e chaves perigosas sem tocar no localStorage', async ({ page }) => {
    await seedStorage(page, {
      pasargada_favorites_v1: ['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']
    });
    const before = await getAllStorage(page);

    await page.locator('#btn-data-modal').click();

    for (const [label, filePath, expectedMsg] of [
      ['truncado', FIXTURES.truncated, 'JSON inválido'],
      ['versao-99', FIXTURES.v99, 'versão mais nova'],
      ['tipos-errados', FIXTURES.badTypes, 'Backup rejeitado'],
      ['perigoso', FIXTURES.dangerous, 'Propriedades perigosas']
    ]) {
      await page.locator('#restore-file-input').setInputFiles(filePath);
      await expect(page.locator('#restore-message'), `Falha ao validar ${label}`).toContainText(expectedMsg);
      await expect(page.locator('#restore-preview')).toBeHidden();
      const after = await getAllStorage(page);
      expect(after, `localStorage modificado por ${label}`).toEqual(before);
    }

    // Arquivo de backup colado no importador de poemas deve ser recusado com orientação
    await page.locator('#json-file-input').setInputFiles(FIXTURES.v2Full);
    await expect(page.locator('#import-message')).toContainText('Restaurar backup');
    expect(await getAllStorage(page)).toEqual(before);

    // Texto multibyte excedendo 10 MiB em bytes UTF-8 (mesmo com menos de 10M caracteres) é rejeitado sem tocar no storage
    const hugeMultibyte = 'é'.repeat(5300000); // 10.600.000 bytes UTF-8
    await page.locator('#restore-paste-input').fill(hugeMultibyte);
    await page.locator('#btn-restore-analyze').click();
    await expect(page.locator('#restore-message')).toContainText('bytes');
    expect(await getAllStorage(page)).toEqual(before);
  });

  test('@aceite-P01 poema com markup HTML/script no título e texto é exibido como texto seguro sem XSS', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    await page.locator('#btn-data-modal').click();
    await page.locator('#json-file-input').setInputFiles(FIXTURES.xssPoem);
    await waitForCatalog(page, '331');

    const xssVal = await page.evaluate(() => window.__xss);
    expect(xssVal).toBeUndefined();

    const item = page.locator('.poem-item', { hasText: '<img src=x' });
    await expect(item).toBeVisible();
    await item.click();
    await expect(page.locator('.poem-title')).toContainText('<img src=x onerror="window.__xss=1">');
    await expect(page.locator('.poem-body img')).toHaveCount(0);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  });
});
