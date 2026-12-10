import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resetServer, waitForCatalog } from './helpers.mjs';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../output');

test.describe('07 — Acessibilidade (Teclado, Foco, Diálogos e axe-core)', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@achado-P08 versos e glossário não são focáveis por Tab, modal não prende foco nem fecha com Escape, e setas não trocam abas', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    // 1. Navegar 60x com Tab e inspecionar elementos focados
    const focusedElements = [];
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        return el ? { tag: el.tagName, id: el.id || null, cls: el.className || '' } : null;
      });
      if (info) focusedElements.push(info);
    }
    const verseOrGlossFocused = focusedElements.some(
      (el) => String(el.cls).includes('verse-line') || String(el.cls).includes('gloss-word')
    );
    expect(verseOrGlossFocused).toBe(false);

    // 2. Abrir modal com Enter em #btn-data-modal
    await page.locator('#btn-data-modal').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#data-modal')).toHaveClass(/open/);

    const activeInsideModalOnOpen = await page.evaluate(() => {
      const modal = document.getElementById('data-modal');
      return modal.contains(document.activeElement);
    });
    expect(activeInsideModalOnOpen).toBe(false);

    // Escape não fecha o modal
    await page.keyboard.press('Escape');
    await expect(page.locator('#data-modal')).toHaveClass(/open/);

    // Tab continua fora/atrás do modal
    await page.keyboard.press('Tab');
    const activeInsideModalAfterTab = await page.evaluate(() => {
      const modal = document.getElementById('data-modal');
      return modal.contains(document.activeElement);
    });
    expect(activeInsideModalAfterTab).toBe(false);

    // Fechar modal manualmente para testar abas
    await page.locator('#btn-close-modal').click();
    await expect(page.locator('#data-modal')).not.toHaveClass(/open/);

    // 3. Setas na tablist não mudam de aba
    const firstTab = page.locator('.nav-tab[data-tab="poemas"]');
    await firstTab.focus();
    await page.keyboard.press('ArrowRight');
    await expect(firstTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.nav-tab[data-tab="autores"]')).toHaveAttribute('aria-selected', 'false');
  });

  test('@baseline diagnóstico informativo axe-core é salvo em output/axe.json', async ({ page }) => {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    await page.goto('./');
    await waitForCatalog(page, '330');

    const axePath = require.resolve('axe-core');
    await page.addScriptTag({ path: axePath });
    const results = await page.evaluate(async () => {
      return await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] }
      });
    });

    const summary = {
      url: results.url,
      timestamp: results.timestamp,
      violationsCount: results.violations.length,
      passesCount: results.passes.length,
      incompleteCount: results.incomplete.length,
      violations: results.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        description: v.description,
        help: v.help,
        nodesCount: v.nodes.length,
        sampleTargets: v.nodes.slice(0, 5).map((n) => n.target)
      }))
    };

    fs.writeFileSync(path.join(OUT_DIR, 'axe.json'), JSON.stringify(summary, null, 2), 'utf8');
    console.log('[07-acessibilidade axe] violations:', summary.violationsCount, summary.violations.map((v) => `${v.id}(${v.impact}:${v.nodesCount})`).join(', '));
    expect(Array.isArray(results.violations)).toBe(true);
  });
});
