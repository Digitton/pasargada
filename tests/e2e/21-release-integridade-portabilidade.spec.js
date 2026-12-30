import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  resetServer,
  setServerState,
  waitForCatalog,
  ensureControlledSW,
  installFaultInjector
} from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const ROOT_ORIGIN = 'http://localhost:4174';

test.describe('21 — Integridade SHA-256 de Release, Aba Antiga de 1ª Visita, Portabilidade e Staging', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@aceite-P06 SW rejeita combinação de arquivos estruturalmente válidos de versões diferentes (catálogo ou HTML com hash divergente)', async ({ browser, request }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();
    await ensureControlledSW(page);

    // 1. Catálogo estruturalmente válido, porém de build diferente (hash SHA-256 divergente)
    await setServerState(request, { variants: ['sw-bump', 'catalog-marker', 'hash-mismatch-catalog'] });
    const catMismatch = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
      await new Promise((r) => setTimeout(r, 900));
      return {
        caches: await caches.keys(),
        hasWaiting: Boolean(reg.waiting)
      };
    });
    expect(catMismatch.caches).toContain('pasargada-app-0.5.2-1');
    expect(catMismatch.caches).not.toContain('pasargada-app-0.5.2-2');
    expect(catMismatch.hasWaiting).toBe(false);

    // 2. HTML estruturalmente válido e com mesmo APP_VERSION, porém de build diferente (hash SHA-256 divergente)
    await setServerState(request, { variants: ['sw-bump', 'index-b', 'hash-mismatch-index'] });
    const htmlMismatch = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
      await new Promise((r) => setTimeout(r, 900));
      return {
        caches: await caches.keys(),
        hasWaiting: Boolean(reg.waiting)
      };
    });
    expect(htmlMismatch.caches).toContain('pasargada-app-0.5.2-1');
    expect(htmlMismatch.caches).not.toContain('pasargada-app-0.5.2-2');
    expect(htmlMismatch.hasWaiting).toBe(false);

    // Versão 0.5.2-1 permanece íntegra e operacional offline
    await setServerState(request, { offline: true });
    await context.setOffline(true);
    await page.reload();
    await waitForCatalog(page, '330');
    expect(await page.locator('meta[name="pasargada-test-build"]').count()).toBe(0);
    await context.close();
  });

  test('@aceite-P06 aba antiga aberta desde a 1ª visita exibe aviso quando outra aba ativa nova versão, preserva notas não salvas e atualiza offline ao recarregar', async ({ browser, request }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    await installFaultInjector(context);

    // Tab 1: primeira visita (hadControllerAtBoot === false)
    const tab1 = await context.newPage();
    await tab1.goto('./');
    await waitForCatalog(tab1, '330');
    await tab1.evaluate(async () => {
      await navigator.serviceWorker.ready;
      window.__tab1StillAlive = 'alive';
    });
    await expect.poll(() => tab1.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

    // Cria nota não salva em memória na Tab 1
    await tab1.evaluate(() => {
      window.__faultPlan = {
        shouldFail: (key) => key === 'pasargada_notes_v1'
          ? new DOMException('QuotaExceededError', 'QuotaExceededError')
          : null
      };
    });
    await tab1.locator('#poem-note-textarea').fill('Rascunho na aba antiga desde a 1ª visita');
    await expect(tab1.locator('#notes-status')).toContainText('Não salvo');

    // Tab 2: abre depois, dispara e confirma atualização para 0.4.1-2
    const tab2 = await context.newPage();
    await tab2.goto('./');
    await waitForCatalog(tab2, '330');
    await setServerState(request, { variants: ['sw-bump', 'index-b', 'catalog-marker'] });
    await tab2.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });
    await expect(tab2.locator('#update-banner')).toHaveClass(/visible/);
    await Promise.all([
      tab2.waitForNavigation({ waitUntil: 'load' }),
      tab2.locator('#btn-apply-update').click()
    ]);
    await waitForCatalog(tab2, '331');
    expect(await tab2.locator('meta[name="pasargada-test-build"]').count()).toBe(1);

    // Tab 1 (aberta desde a 1ª visita) NÃO recarrega sozinha, EXIBE aviso e sinaliza no modal
    expect(await tab1.evaluate(() => window.__tab1StillAlive)).toBe('alive');
    await expect(tab1.locator('#update-banner')).toHaveClass(/visible/);
    await expect(tab1.locator('#update-banner-text')).toContainText('Nova versão ativada');
    await expect(tab1.locator('#poem-note-textarea')).toHaveValue('Rascunho na aba antiga desde a 1ª visita');

    await tab1.locator('#btn-data-modal').click();
    await expect(tab1.locator('#offline-status')).toContainText('Nova versão ativada em segundo plano');
    await tab1.locator('#btn-close-modal').click();

    // Tentar recarregar com nota não salva é bloqueado
    await tab1.locator('#btn-apply-update').click();
    await expect(tab1.locator('#toast')).toContainText('anotações não salvas');
    expect(await tab1.evaluate(() => window.__tab1StillAlive)).toBe('alive');

    // Após salvar a nota, recarregar mesmo OFFLINE transita para 0.4.1-2 com dados preservados
    await tab1.evaluate(() => { window.__faultPlan = null; });
    await tab1.locator('#btn-retry-note').click();
    await expect(tab1.locator('#notes-status')).toContainText('Salvo no dispositivo');

    await setServerState(request, { offline: true });
    await context.setOffline(true);
    await Promise.all([
      tab1.waitForNavigation({ waitUntil: 'load' }),
      tab1.locator('#btn-apply-update').click()
    ]);
    await waitForCatalog(tab1, '331');
    expect(await tab1.locator('meta[name="pasargada-test-build"]').count()).toBe(1);
    await expect(tab1.locator('#poem-note-textarea')).toHaveValue('Rascunho na aba antiga desde a 1ª visita');
    await context.close();
  });

  test('@aceite-P04 @aceite-N08 portabilidade do aplicativo na raiz da origem (http://localhost:4174/) e em subdiretório (/pasargada/)', async ({ browser, request }) => {
    // 1. Raiz da origem (http://localhost:4174/)
    const rootCtx = await browser.newContext({ locale: 'pt-BR' });
    const rootPage = await rootCtx.newPage();
    await rootPage.goto(`${ROOT_ORIGIN}/`);
    await waitForCatalog(rootPage, '330');
    await rootPage.evaluate(() => navigator.serviceWorker.ready);
    await rootPage.reload();
    await waitForCatalog(rootPage, '330');

    const rootInfo = await rootPage.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      const cache = await caches.open('pasargada-app-0.5.2-1');
      const keys = (await cache.keys()).map((r) => r.url);
      const manifestResp = await fetch('./manifest.json');
      const manifest = await manifestResp.json();
      return {
        scope: reg ? reg.scope : null,
        keys,
        manifestStart: new URL(manifest.start_url, window.location.href).href,
        manifestScope: new URL(manifest.scope, window.location.href).href
      };
    });

    expect(rootInfo.scope).toBe(`${ROOT_ORIGIN}/`);
    expect(rootInfo.keys).toContain(`${ROOT_ORIGIN}/`);
    expect(rootInfo.keys).toContain(`${ROOT_ORIGIN}/poemas.json`);
    expect(rootInfo.keys).toContain(`${ROOT_ORIGIN}/assets/fonts/eb-garamond-normal-latin.woff2`);
    expect(rootInfo.manifestStart).toBe(`${ROOT_ORIGIN}/`);
    expect(rootInfo.manifestScope).toBe(`${ROOT_ORIGIN}/`);

    // Offline na raiz: catálogo, fontes locais e cartão PNG funcionando
    await setServerState(request, { offline: true });
    await rootCtx.setOffline(true);
    await rootPage.reload();
    await waitForCatalog(rootPage, '330');
    await rootPage.locator('#btn-share-card').click();
    await expect(rootPage.locator('#share-modal')).toHaveClass(/open/);
    const rootOfflineCheck = await rootPage.evaluate(async () => {
      await document.fonts.ready;
      const loaded = new Set();
      document.fonts.forEach((f) => {
        if (f.status === 'loaded') loaded.add(f.family.replace(/['"]/g, ''));
      });
      const canvas = document.getElementById('share-canvas');
      return { loaded: Array.from(loaded), pngLen: canvas.toDataURL('image/png').length };
    });
    expect(rootOfflineCheck.loaded).toContain('EB Garamond');
    expect(rootOfflineCheck.loaded).toContain('Inter');
    expect(rootOfflineCheck.loaded).toContain('Lora');
    expect(rootOfflineCheck.pngLen).toBeGreaterThan(10000);
    await rootCtx.close();

    // 2. Subdiretório (/pasargada/)
    await resetServer(request);
    const subCtx = await browser.newContext({ locale: 'pt-BR' });
    const subPage = await subCtx.newPage();
    await ensureControlledSW(subPage);
    await subPage.evaluate(async () => {
      const foreign = await caches.open('app-externo-subdiretorio');
      await foreign.put('/outro/dado.txt', new Response('intacto'));
    });
    const subScope = await subPage.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return {
        scope: reg ? reg.scope : null,
        caches: await caches.keys()
      };
    });
    expect(subScope.scope).toBe('http://localhost:4173/pasargada/');
    expect(subScope.caches).toContain('pasargada-app-0.5.2-1');
    expect(subScope.caches).toContain('app-externo-subdiretorio');
    await subCtx.close();
  });

  test('@aceite-N07 script release-integrity valida integridade e gera staging apenas com produção e licenças (sem tests/ nem docs/)', async () => {
    const scriptPath = path.join(REPO_ROOT, 'tests/audit/release-integrity.mjs');
    const stageDir = path.join(REPO_ROOT, 'tests/output/stage-test');
    try {
      execFileSync(process.execPath, [scriptPath, '--stage', stageDir, '--skip-published-check'], {
        cwd: REPO_ROOT,
        stdio: 'pipe'
      });

      const listRel = (dir, base = dir) => {
        const out = [];
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) out.push(...listRel(full, base));
          else out.push(path.relative(base, full).replace(/\\/g, '/'));
        }
        return out.sort();
      };

      const scriptSrc = fs.readFileSync(scriptPath, 'utf8');
      const licBlock = scriptSrc.match(/const\s+LICENSE_FILES\s*=\s*\[([\s\S]*?)\];/);
      const licFiles = licBlock ? Array.from(licBlock[1].matchAll(/['"]([^'"]+)['"]/g)).map((m) => m[1]) : [];
      const allowBlock = scriptSrc.match(/const\s+PUBLISH_ALLOWLIST\s*=\s*\[([\s\S]*?)\];/);
      const allowFiles = allowBlock ? Array.from(allowBlock[1].matchAll(/['"]([^'"]+)['"]/g)).map((m) => m[1]) : [];
      const expectedAllowlist = [...allowFiles, ...licFiles];

      const files = listRel(stageDir);
      expect(files).toContain('.nojekyll');
      for (const rel of expectedAllowlist) {
        expect(files).toContain(rel);
      }
      expect(files).toHaveLength(expectedAllowlist.length + 1); // allowlist + .nojekyll
      expect(files.some((f) => f.startsWith('tests/') || f.startsWith('docs/') || f.startsWith('.github/') || f === 'README.md')).toBe(false);
    } finally {
      fs.rmSync(stageDir, { recursive: true, force: true });
    }
  });
});
