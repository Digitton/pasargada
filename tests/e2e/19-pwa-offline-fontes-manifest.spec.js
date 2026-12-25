import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetServer, setServerState, waitForCatalog, ensureControlledSW } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');

test.describe('19 — Subcampanha 1C: Fontes Locais, Cartões Offline, Manifest e Orientação', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@aceite-P04 zero dependências externas de tipografia ou CDN no carregamento online', async ({ page }) => {
    const externalRequests = [];
    page.on('request', (req) => {
      const url = req.url();
      if (/^https?:/i.test(url) && !url.startsWith('http://localhost:4173')) {
        externalRequests.push(url);
      }
    });

    await ensureControlledSW(page);
    await page.waitForLoadState('networkidle');

    expect(externalRequests).toEqual([]);
    const externalFontLinks = await page.locator('link[href*="fonts.google"], link[href*="fonts.gstatic"]').count();
    expect(externalFontLinks).toBe(0);
  });

  test('@aceite-P04 geração de cartões de versos PNG offline utiliza fontes locais carregadas', async ({ browser, request }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();

    await ensureControlledSW(page);
    await setServerState(request, { offline: true });
    await context.setOffline(true);

    await page.reload();
    await waitForCatalog(page, '330');

    await page.locator('#btn-share-card').click();
    await expect(page.locator('#share-modal')).toHaveClass(/open/);

    const cardCheck = await page.evaluate(async () => {
      await document.fonts.ready;
      const loaded = new Set();
      document.fonts.forEach((f) => {
        if (f.status === 'loaded') loaded.add(f.family.replace(/['"]/g, ''));
      });
      const canvas = document.getElementById('share-canvas');
      return {
        width: canvas.width,
        height: canvas.height,
        dataLen: canvas.toDataURL('image/png').length,
        loaded: Array.from(loaded)
      };
    });

    expect(cardCheck.width).toBe(1080);
    expect(cardCheck.height).toBe(1080);
    expect(cardCheck.dataLen).toBeGreaterThan(10000);
    expect(cardCheck.loaded).toContain('EB Garamond');
    expect(cardCheck.loaded).toContain('Inter');
    expect(cardCheck.loaded).toContain('Lora');

    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-download-card').click()
    ]);
    expect(dl.suggestedFilename()).toMatch(/\.png$/);
    await context.close();
  });

  test('@aceite-N08 valida manifest.json, ícones any/maskable com área segura, versão 0.4.1 e orientação horizontal', async ({ page }) => {
    const manifestRaw = fs.readFileSync(path.join(REPO_ROOT, 'manifest.json'), 'utf8');
    const manifest = JSON.parse(manifestRaw);

    expect(manifest.orientation).toBeUndefined();
    expect(manifest.id).toBe('./');
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    expect(manifest.display).toBe('standalone');
    expect(manifest.background_color).toBe('#F6F1E5');
    expect(manifest.theme_color).toBe('#8B3A2B');
    expect(manifest.lang).toBe('pt-BR');
    expect(manifest.icons).toHaveLength(4);

    for (const expected of [
      { src: './icons/icon-192.png', sizes: '192x192', purpose: 'any' },
      { src: './icons/icon-512.png', sizes: '512x512', purpose: 'any' },
      { src: './icons/icon-maskable-192.png', sizes: '192x192', purpose: 'maskable' },
      { src: './icons/icon-maskable-512.png', sizes: '512x512', purpose: 'maskable' }
    ]) {
      const found = manifest.icons.find((i) => i.src === expected.src && i.purpose === expected.purpose && i.sizes === expected.sizes);
      expect(found, `Ícone ausente: ${JSON.stringify(expected)}`).toBeTruthy();
      const abs = path.join(REPO_ROOT, expected.src.replace(/^\.\//, ''));
      const buf = fs.readFileSync(abs);
      const dim = Number(expected.sizes.split('x')[0]);
      expect(buf.readUInt32BE(16)).toBe(dim);
      expect(buf.readUInt32BE(20)).toBe(dim);
    }

    // Verifica que o ícone maskable mantém o desenho dentro da zona segura central (círculo de 80% do diâmetro)
    await page.setViewportSize({ width: 844, height: 390 });
    await ensureControlledSW(page);
    const maskableSafe = await page.evaluate(async () => {
      const img = new Image();
      img.src = './icons/icon-maskable-512.png';
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      const bgR = d[0], bgG = d[1], bgB = d[2];
      const cx = c.width / 2, cy = c.height / 2;
      const safeRadius = c.width * 0.40; // diâmetro seguro = 80%
      let maxDist = 0;
      for (let y = 0; y < c.height; y++) {
        for (let x = 0; x < c.width; x++) {
          const i = (y * c.width + x) * 4;
          if (Math.abs(d[i] - bgR) + Math.abs(d[i + 1] - bgG) + Math.abs(d[i + 2] - bgB) > 40) {
            const dist = Math.hypot(x - cx, y - cy);
            if (dist > maxDist) maxDist = dist;
          }
        }
      }
      return { maxDist: Math.round(maxDist), safeRadius: Math.round(safeRadius) };
    });
    expect(maskableSafe.maxDist).toBeLessThanOrEqual(maskableSafe.safeRadius);

    // Orientação horizontal (844x390) sem overflow horizontal
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);

    // Consistência de versão 0.4.1 (meta, rodapé, backup exportado e SW)
    const metaVersion = await page.locator('meta[name="pasargada-app-version"]').getAttribute('content');
    expect(metaVersion).toBe('0.4.1');
    await page.locator('#btn-data-modal').click();
    await expect(page.locator('#app-version-footer')).toContainText('v0.4.1');
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-export-backup').click()
    ]);
    const backup = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    expect(backup.app_versao).toBe('0.4.1');
  });
});
