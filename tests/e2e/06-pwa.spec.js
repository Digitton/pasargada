import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetServer, setServerState, waitForCatalog, ensureControlledSW } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../output');

async function isGoogleFontsReachable() {
  try {
    const resp = await fetch('https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400&display=swap', {
      signal: AbortSignal.timeout(5000)
    });
    return resp.ok;
  } catch {
    return false;
  }
}

test.describe('06 — PWA, Service Worker, Cache e Offline', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@baseline @achado-P04 precache contém CORE_ASSETS e CSS de Google Fonts (resposta opaca) não entra no cache', async ({ page }) => {
    const fontsOnline = await isGoogleFontsReachable();
    test.skip(!fontsOnline, 'Google Fonts inacessível no ambiente de teste');

    fs.mkdirSync(OUT_DIR, { recursive: true });
    await ensureControlledSW(page);
    await page.evaluate(() => document.fonts.ready);

    let keys = [];
    for (let i = 0; i < 16; i++) {
      keys = await page.evaluate(async () => {
        const cache = await caches.open('pasargada-v4');
        const reqs = await cache.keys();
        return reqs.map((r) => r.url);
      });
      if (keys.some((u) => u.includes('fonts.gstatic.com'))) break;
      await page.waitForTimeout(500);
    }

    fs.writeFileSync(path.join(OUT_DIR, 'pwa-cache-keys.json'), JSON.stringify(keys, null, 2), 'utf8');

    const expectedCore = [
      'http://localhost:4173/pasargada/',
      'http://localhost:4173/pasargada/index.html',
      'http://localhost:4173/pasargada/poemas.json',
      'http://localhost:4173/pasargada/manifest.json',
      'http://localhost:4173/pasargada/icons/icon-192.png',
      'http://localhost:4173/pasargada/icons/icon-512.png'
    ];
    for (const asset of expectedCore) {
      expect(keys).toContain(asset);
    }

    // CSS do Google Fonts vem de <link rel="stylesheet"> sem crossorigin -> status 0 (opaca) -> sw.js exige status === 200
    const hasGoogleCss = keys.some((u) => u.includes('fonts.googleapis.com'));
    const hasGoogleWoff = keys.some((u) => u.includes('fonts.gstatic.com'));
    expect(hasGoogleCss).toBe(false);
    // Registrar fato observado sobre fonts.gstatic.com
    console.log('[06-pwa] cache keys count:', keys.length, 'hasGoogleCss:', hasGoogleCss, 'hasGoogleWoff:', hasGoogleWoff);
  });

  test('@baseline @achado-P04 leitura funciona offline após cache, sem fonte externa disponível em contexto offline limpo', async ({ browser, request }) => {
    const fontsOnline = await isGoogleFontsReachable();
    test.skip(!fontsOnline, 'Google Fonts inacessível no ambiente de teste');

    fs.mkdirSync(OUT_DIR, { recursive: true });
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();

    await ensureControlledSW(page);
    await page.evaluate(() => document.fonts.ready);

    // Ativar offline no servidor local, no contexto do navegador e abortando fontes externas
    await setServerState(request, { offline: true });
    await context.setOffline(true);
    await context.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());

    // Comprovar que offline é efetivo
    const googleFetchFailed = await page.evaluate(async () => {
      try {
        await fetch('https://fonts.googleapis.com/css2?family=Inter&display=swap');
        return false;
      } catch {
        return true;
      }
    });
    expect(googleFetchFailed).toBe(true);

    // Recarregar offline
    await page.reload();
    await waitForCatalog(page, '330');
    await expect(page.locator('.poem-title')).toHaveText('Amor é fogo que arde sem se ver');

    await page.locator('.poem-item[data-poem-id="goncalves-dias-cancao-do-exilio"]').click();
    await expect(page.locator('.poem-title')).toHaveText('Canção do Exílio');

    const fontStatus = await page.evaluate(async () => {
      await document.fonts.ready;
      const loadedFaces = [];
      document.fonts.forEach((f) => {
        if (f.status === 'loaded') loadedFaces.push(`${f.family}:${f.weight}:${f.style}`);
      });
      return {
        ebGaramond21: document.fonts.check('21px "EB Garamond"'),
        loadedFacesCount: loadedFaces.length
      };
    });
    console.log('[06-pwa offline] fontStatus:', JSON.stringify(fontStatus));

    await page.screenshot({ path: path.join(OUT_DIR, 'pwa-offline.png'), fullPage: false });
    await context.close();
  });

  test('@achado-P06 ativação do novo SW apaga caches alheios na mesma origem e exibe banner de atualização', async ({ page, request }) => {
    await ensureControlledSW(page);

    // Simular outro aplicativo hospedado na mesma origem (ex.: digitton.github.io/outro-app)
    await page.evaluate(async () => {
      const foreign = await caches.open('outro-app-na-mesma-origem');
      await foreign.put('/outro-app/dado.json', new Response('{"outro":true}', {
        headers: { 'Content-Type': 'application/json' }
      }));
    });

    const beforeCaches = await page.evaluate(() => caches.keys());
    expect(beforeCaches).toContain('outro-app-na-mesma-origem');

    // Simular nova versão do SW e disparar atualização
    await setServerState(request, { variants: ['sw-bump'] });

    const controllerChanged = page.evaluate(() => new Promise((resolve) => {
      navigator.serviceWorker.addEventListener('controllerchange', () => resolve(true), { once: true });
    }));

    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });

    await controllerChanged;

    await expect.poll(async () => page.evaluate(() => caches.keys())).not.toContain('outro-app-na-mesma-origem');
    const afterCaches = await page.evaluate(() => caches.keys());
    expect(afterCaches).not.toContain('outro-app-na-mesma-origem');
    expect(afterCaches).not.toContain('pasargada-v4');
    expect(afterCaches).toContain('pasargada-v4-teste2');
    await expect(page.locator('#update-banner')).toHaveClass(/visible/);
  });

  test('@achado-P06 cache-first no index + network-first no poemas.json mistura versões na 1ª recarga', async ({ page, request }) => {
    await ensureControlledSW(page);

    await setServerState(request, { variants: ['index-b', 'catalog-marker'] });

    // 1ª recarga: index.html vem do cache antigo (sem meta B), mas poemas.json vem da rede (com Marcador B -> 331 poemas)
    await page.reload();
    await waitForCatalog(page, '331');
    const metaOnFirstReload = await page.locator('meta[name="pasargada-test-build"]').count();
    expect(metaOnFirstReload).toBe(0);
    await expect(page.locator('.poem-item[data-poem-id="autor-ficticio-de-teste-marcador-de-catalogo-b"]')).toBeVisible();

    // Aguardar background refresh gravar index-b no cache
    await page.waitForTimeout(1000);

    // 2ª recarga: index.html agora vem atualizado do cache
    await page.reload();
    await waitForCatalog(page, '331');
    const metaOnSecondReload = await page.locator('meta[name="pasargada-test-build"]').count();
    expect(metaOnSecondReload).toBe(1);
  });
});
