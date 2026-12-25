import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resetServer, setServerState, waitForCatalog, ensureControlledSW } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const ACTIVE_CACHE = 'pasargada-app-0.4.1-1';
const NEXT_CACHE = 'pasargada-app-0.4.1-2';

test.describe('23 — Proteção de Cache Ativo e Bloqueio de Reutilização de CACHE_VERSION (1C-R / B015)', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@aceite-P06 instalação com mesmo CACHE_VERSION e falha em poemas.json preserva todos os 18 recursos ativos e caches alheios', async ({ browser, request }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();

    await ensureControlledSW(page);

    // Registra cache alheio e verifica estado inicial do cache ativo (18 recursos)
    const before = await page.evaluate(async (cacheName) => {
      const foreign = await caches.open('outro-app-v1');
      await foreign.put('/outro-app/estado.json', new Response('{"intacto":true}', {
        headers: { 'Content-Type': 'application/json' }
      }));
      const cache = await caches.open(cacheName);
      const keys = (await cache.keys()).map((r) => r.url);
      return { keysCount: keys.length, caches: await caches.keys() };
    }, ACTIVE_CACHE);

    expect(before.keysCount).toBe(18);
    expect(before.caches).toContain(ACTIVE_CACHE);
    expect(before.caches).toContain('outro-app-v1');

    // Simula cenário exato relatado na v0.4.0:
    // HTML alterado (index-b), SW alterado SEM trocar CACHE_VERSION (sw-reuse-cache),
    // e falha HTTP 500 ao baixar poemas.json (fail-catalog).
    await setServerState(request, { variants: ['sw-reuse-cache', 'index-b', 'fail-catalog'] });
    const afterAttempt = await page.evaluate(async (cacheName) => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
      await new Promise((r) => setTimeout(r, 900));
      const allCaches = await caches.keys();
      const activeExists = allCaches.includes(cacheName);
      let activeCount = 0;
      let hasBuildB = false;
      if (activeExists) {
        const c = await caches.open(cacheName);
        const reqs = await c.keys();
        activeCount = reqs.length;
        const idxResp = await c.match('./index.html', { ignoreSearch: true });
        if (idxResp) {
          const html = await idxResp.text();
          hasBuildB = html.includes('pasargada-test-build');
        }
      }
      const foreignCache = await caches.open('outro-app-v1');
      const foreignHit = await foreignCache.match('/outro-app/estado.json');
      return {
        allCaches,
        activeExists,
        activeCount,
        hasBuildB,
        hasWaiting: Boolean(reg.waiting),
        foreignText: foreignHit ? await foreignHit.text() : null
      };
    }, ACTIVE_CACHE);

    // O cache ativo NÃO pode ter sido apagado nem parcialmente sobrescrito com Build B
    expect(afterAttempt.activeExists).toBe(true);
    expect(afterAttempt.activeCount).toBe(18);
    expect(afterAttempt.hasBuildB).toBe(false);
    expect(afterAttempt.hasWaiting).toBe(false);
    expect(afterAttempt.foreignText).toBe('{"intacto":true}');

    // Aplicativo anterior segue 100% operacional offline com 330 poemas
    await setServerState(request, { offline: true });
    await context.setOffline(true);
    await page.reload();
    await waitForCatalog(page, '330');
    expect(await page.locator('meta[name="pasargada-test-build"]').count()).toBe(0);

    await context.close();
  });

  test('@aceite-P06 atualização válida para novo CACHE_VERSION substitui apenas o namespace do Pasárgada e preserva caches alheios', async ({ page, request }) => {
    await ensureControlledSW(page);

    await page.evaluate(async () => {
      const foreign = await caches.open('outro-app-preservado');
      await foreign.put('/outro/dado.json', new Response('{"ok":1}', {
        headers: { 'Content-Type': 'application/json' }
      }));
    });

    await setServerState(request, { variants: ['sw-bump', 'index-b'] });
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });

    await expect(page.locator('#update-banner')).toHaveClass(/visible/);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'load' }),
      page.locator('#btn-apply-update').click()
    ]);
    await waitForCatalog(page, '330');
    expect(await page.locator('meta[name="pasargada-test-build"]').count()).toBe(1);

    await expect.poll(async () => page.evaluate(() => caches.keys())).toContain(NEXT_CACHE);
    const afterCaches = await page.evaluate(() => caches.keys());
    expect(afterCaches).not.toContain(ACTIVE_CACHE);
    expect(afterCaches).toContain('outro-app-preservado');
  });

  test('@aceite-N07 @aceite-P06 release-integrity bloqueia reutilização de CACHE_VERSION, aceita mudança só de docs/idêntica e nunca altera sw.js', async () => {
    const scriptPath = path.join(REPO_ROOT, 'tests/audit/release-integrity.mjs');
    const swPath = path.join(REPO_ROOT, 'sw.js');
    const tmpDir = path.join(REPO_ROOT, 'tests/output/baseline-sw-tests');
    fs.mkdirSync(tmpDir, { recursive: true });

    const originalSw = fs.readFileSync(swPath, 'utf8');

    try {
      // 1. Baseline com MESMO CACHE_VERSION ('0.4.1-1') e hash de index.html diferente -> DEVE BLOQUEAR
      const sameVersionDiffHashSw = originalSw.replace(
        /'\.\/index\.html':\s*'[0-9a-f]{64}'/i,
        "'./index.html': '0000000000000000000000000000000000000000000000000000000000000000'"
      );
      const blockedBaseline = path.join(tmpDir, 'sw-same-version-diff-hash.js');
      fs.writeFileSync(blockedBaseline, sameVersionDiffHashSw, 'utf8');

      const resBlocked = spawnSync(
        process.execPath,
        [scriptPath, '--baseline-sw', blockedBaseline, '--require-published-baseline'],
        { cwd: REPO_ROOT, encoding: 'utf8' }
      );
      expect(resBlocked.status).not.toBe(0);
      expect(resBlocked.stderr).toContain('Reutilização bloqueada de CACHE_VERSION');
      expect(resBlocked.stderr).toContain('./index.html');
      expect(fs.readFileSync(swPath, 'utf8')).toBe(originalSw);

      // 2. Baseline IDÊNTICO (alteração apenas em docs/tests ou republicação idêntica) -> DEVE PERMITIR
      const identicalBaseline = path.join(tmpDir, 'sw-identical.js');
      fs.writeFileSync(identicalBaseline, originalSw, 'utf8');

      const resIdentical = spawnSync(
        process.execPath,
        [scriptPath, '--baseline-sw', identicalBaseline, '--require-published-baseline'],
        { cwd: REPO_ROOT, encoding: 'utf8' }
      );
      expect(resIdentical.status).toBe(0);
      expect(resIdentical.stdout).toContain('0 recursos essenciais alterados');
      expect(fs.readFileSync(swPath, 'utf8')).toBe(originalSw);

      // 3. Baseline anterior (CACHE_VERSION = '0.4.0-1') com hash diferente -> DEVE PERMITIR
      const olderVersionDiffHashSw = originalSw
        .replace(/const\s+CACHE_VERSION\s*=\s*'0\.4\.1-1';/, "const CACHE_VERSION = '0.4.0-1';")
        .replace(
          /'\.\/index\.html':\s*'[0-9a-f]{64}'/i,
          "'./index.html': '1111111111111111111111111111111111111111111111111111111111111111'"
        );
      const olderBaseline = path.join(tmpDir, 'sw-0.4.0-1.js');
      fs.writeFileSync(olderBaseline, olderVersionDiffHashSw, 'utf8');

      const resAllowed = spawnSync(
        process.execPath,
        [scriptPath, '--baseline-sw', olderBaseline, '--require-published-baseline'],
        { cwd: REPO_ROOT, encoding: 'utf8' }
      );
      expect(resAllowed.status).toBe(0);
      expect(resAllowed.stdout).toContain('0.4.0-1 -> 0.4.1-1');
      expect(fs.readFileSync(swPath, 'utf8')).toBe(originalSw);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
