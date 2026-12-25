import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetServer, setServerState, waitForCatalog, ensureControlledSW } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../output');
const EXPECTED_CACHE = 'pasargada-app-0.4.0-1';

const EXPECTED_CORE_PATHS = [
  '/pasargada/',
  '/pasargada/index.html',
  '/pasargada/poemas.json',
  '/pasargada/manifest.json',
  '/pasargada/icons/icon-192.png',
  '/pasargada/icons/icon-512.png',
  '/pasargada/icons/icon-maskable-192.png',
  '/pasargada/icons/icon-maskable-512.png',
  '/pasargada/assets/fonts/eb-garamond-normal-latin.woff2',
  '/pasargada/assets/fonts/eb-garamond-normal-latin-ext.woff2',
  '/pasargada/assets/fonts/eb-garamond-italic-latin.woff2',
  '/pasargada/assets/fonts/eb-garamond-italic-latin-ext.woff2',
  '/pasargada/assets/fonts/inter-normal-latin.woff2',
  '/pasargada/assets/fonts/inter-normal-latin-ext.woff2',
  '/pasargada/assets/fonts/lora-normal-latin.woff2',
  '/pasargada/assets/fonts/lora-normal-latin-ext.woff2',
  '/pasargada/assets/fonts/lora-italic-latin.woff2',
  '/pasargada/assets/fonts/lora-italic-latin-ext.woff2'
];

test.describe('06 — PWA, Service Worker, Cache e Offline', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@baseline @aceite-P04 precache contém CORE_ASSETS com fontes locais e ícones maskable sem Google Fonts', async ({ page }) => {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    await ensureControlledSW(page);

    const cacheNames = await page.evaluate(() => caches.keys());
    expect(cacheNames).toContain(EXPECTED_CACHE);

    const keys = await page.evaluate(async (name) => {
      const cache = await caches.open(name);
      const reqs = await cache.keys();
      return reqs.map((r) => r.url);
    }, EXPECTED_CACHE);

    fs.writeFileSync(path.join(OUT_DIR, 'pwa-cache-keys.json'), JSON.stringify(keys, null, 2), 'utf8');

    for (const rel of EXPECTED_CORE_PATHS) {
      expect(keys).toContain(`http://localhost:4173${rel}`);
    }
    expect(keys.some((u) => u.includes('fonts.googleapis.com'))).toBe(false);
    expect(keys.some((u) => u.includes('fonts.gstatic.com'))).toBe(false);
    expect(keys).toHaveLength(EXPECTED_CORE_PATHS.length);

    await page.locator('#btn-data-modal').click();
    await expect(page.locator('#offline-status')).toContainText('Pronto para uso offline');
    await expect(page.locator('#offline-status')).toContainText('v0.4.0');
  });

  test('@baseline @aceite-P04 leitura funciona offline com query string e fontes locais efetivamente carregadas', async ({ browser, request }) => {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();

    await ensureControlledSW(page);

    // Ativar offline no servidor local e no contexto do navegador
    await setServerState(request, { offline: true });
    await context.setOffline(true);

    // Recarregar offline inclusive com query string (?utm_source=teste)
    await page.goto('./?utm_source=teste');
    await waitForCatalog(page, '330');
    await expect(page.locator('.poem-title')).toHaveText('Amor é fogo que arde sem se ver');

    await page.locator('.poem-item[data-poem-id="goncalves-dias-cancao-do-exilio"]').click();
    await expect(page.locator('.poem-title')).toHaveText('Canção do Exílio');

    const fontStatus = await page.evaluate(async () => {
      await Promise.allSettled([
        document.fonts.load('400 21px "EB Garamond"'),
        document.fonts.load('italic 21px "EB Garamond"'),
        document.fonts.load('400 14px "Inter"'),
        document.fonts.load('400 16px "Lora"'),
        document.fonts.load('italic 16px "Lora"')
      ]);
      await document.fonts.ready;
      const loadedFamilies = new Set();
      let loadedFacesCount = 0;
      document.fonts.forEach((f) => {
        if (f.status === 'loaded') {
          loadedFacesCount += 1;
          loadedFamilies.add(f.family.replace(/['"]/g, ''));
        }
      });
      return {
        loadedFacesCount,
        loadedFamilies: Array.from(loadedFamilies).sort()
      };
    });

    expect(fontStatus.loadedFacesCount).toBeGreaterThanOrEqual(5);
    expect(fontStatus.loadedFamilies).toContain('EB Garamond');
    expect(fontStatus.loadedFamilies).toContain('Inter');
    expect(fontStatus.loadedFamilies).toContain('Lora');

    await page.screenshot({ path: path.join(OUT_DIR, 'pwa-offline.png'), fullPage: false });
    await context.close();
  });

  test('@aceite-P06 ativação do novo SW preserva caches alheios na mesma origem e remove apenas caches legados do Pasárgada', async ({ page, request }) => {
    await ensureControlledSW(page);

    // Simular caches de outros apps e caches legados do próprio Pasárgada
    await page.evaluate(async () => {
      const foreign1 = await caches.open('outro-app-na-mesma-origem');
      await foreign1.put('/outro-app/dado.json', new Response('{"outro":true}', {
        headers: { 'Content-Type': 'application/json' }
      }));
      const foreign2 = await caches.open('pasargada-outro-projeto');
      await foreign2.put('/pasargada-outro/dado.json', new Response('{"outro":2}', {
        headers: { 'Content-Type': 'application/json' }
      }));
      for (const leg of ['pasargada-v1', 'pasargada-v2', 'pasargada-v3', 'pasargada-v4']) {
        const lc = await caches.open(leg);
        await lc.put('/pasargada/velho.txt', new Response('velho'));
      }
    });

    // Disparar nova versão do SW (0.4.0-2): deve ficar aguardando confirmação no banner
    await setServerState(request, { variants: ['sw-bump'] });
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });

    await expect(page.locator('#update-banner')).toHaveClass(/visible/);
    // Enquanto aguarda clique, o cache novo ainda não substituiu o antigo
    expect(await page.evaluate(() => caches.keys())).toContain(EXPECTED_CACHE);

    // Usuário confirma atualização (aguarda reload disparado por controllerchange)
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'load' }),
      page.locator('#btn-apply-update').click()
    ]);
    await waitForCatalog(page, '330');
    await expect.poll(async () => page.evaluate(() => caches.keys())).toContain('pasargada-app-0.4.0-2');

    const afterCaches = await page.evaluate(() => caches.keys());
    expect(afterCaches).toContain('outro-app-na-mesma-origem');
    expect(afterCaches).toContain('pasargada-outro-projeto');
    expect(afterCaches).toContain('pasargada-app-0.4.0-2');
    expect(afterCaches).not.toContain(EXPECTED_CACHE);
    for (const leg of ['pasargada-v1', 'pasargada-v2', 'pasargada-v3', 'pasargada-v4']) {
      expect(afterCaches).not.toContain(leg);
    }
  });

  test('@aceite-P06 cache atômico impede mistura de HTML antigo com catálogo novo até ativação explícita', async ({ page, request }) => {
    await ensureControlledSW(page);

    // Servidor publica index-b + catalog-marker sem novo SW -> recarga mantém versão coerente em cache
    await setServerState(request, { variants: ['index-b', 'catalog-marker'] });
    await page.reload();
    await waitForCatalog(page, '330');
    expect(await page.locator('meta[name="pasargada-test-build"]').count()).toBe(0);
    await expect(page.locator('.poem-item[data-poem-id="autor-ficticio-de-teste-marcador-de-catalogo-b"]')).toHaveCount(0);

    // Agora servidor publica sw-bump junto -> somente após clicar atualizar ambos avançam juntos
    await setServerState(request, { variants: ['sw-bump', 'index-b', 'catalog-marker'] });
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });
    await expect(page.locator('#update-banner')).toHaveClass(/visible/);
    await page.locator('#btn-apply-update').click();

    await expect.poll(async () => page.locator('meta[name="pasargada-test-build"]').count()).toBe(1);
    await waitForCatalog(page, '331');
    await expect(page.locator('.poem-item[data-poem-id="autor-ficticio-de-teste-marcador-de-catalogo-b"]')).toBeVisible();
  });
});
