import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resetServer, setServerState } from './helpers.mjs';

const TARGET_VERSION = '0.5.2';
const TARGET_CACHE_NAME = 'pasargada-app-0.5.2-1';

test.describe('28 — Fluxo integrado de atualização (0.5.1 → 0.5.2 → offline → backup v3 → perfil B)', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@onda02-integrado atualização 0.5.1 → 0.5.2 preserva cache alheio, funciona offline (verso 211 + glossários) e restaura backup v3 em perfil limpo', async ({ browser, request }) => {
    const tmpBackup = path.join(os.tmpdir(), `pasargada-onda02-backup-${Date.now()}.json`);
    const ctxA = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      locale: 'pt-BR',
      acceptDownloads: true
    });
    let storageA;
    let backupJson;
    try {
      const pageA = await ctxA.newPage();
      const errorsA = [];
      const extFontsA = [];
      pageA.on('pageerror', (e) => errorsA.push(e.message));
      pageA.on('request', (req) => {
        if (/fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(req.url())) extFontsA.push(req.url());
      });

      // 1. Perfil A inicia na v0.5.1 publicada (git show d9ed3db)
      await setServerState(request, { variants: ['v051-index', 'v051-sw'] });
      await pageA.goto('./', { waitUntil: 'load' });
      await pageA.waitForFunction(() => document.getElementById('count-poemas')?.textContent?.trim() === '330');
      await pageA.evaluate(() => navigator.serviceWorker.ready);
      await pageA.reload({ waitUntil: 'load' });
      await pageA.waitForFunction(() => document.getElementById('count-poemas')?.textContent?.trim() === '330');

      const initialVer = await pageA.locator('meta[name="pasargada-app-version"]').getAttribute('content');
      expect(initialVer).toBe('0.5.1');

      // Semeia cache alheio e dados sintéticos na v0.5.1
      await pageA.evaluate(async () => {
        const oc = await caches.open('outro-app-onda02');
        await oc.put('/outro-app/estado.txt', new Response('preservar-onda02'));
      });
      await pageA.locator('[data-theme-btn="escuro"]').click();
      await pageA.locator('.poem-item[data-poem-id="goncalves-dias-cancao-do-exilio"]').click();
      await pageA.locator('#btn-favorite').click();
      await pageA.locator('#poem-note-textarea').fill('Nota original na v0.5.1');
      await pageA.waitForTimeout(450);
      await pageA.locator('.verse-line[data-verse-idx="0"]').click();

      // Importa 1 poema pessoal sintético na v0.5.1
      await pageA.locator('#btn-data-modal').click();
      await pageA.locator('#json-paste-input').fill(JSON.stringify([{
        autor: 'Autor Integrado Onda 02',
        titulo: 'Poema Sintético Transição',
        texto: 'Verso um da transição\nVerso dois da transição'
      }]));
      await pageA.locator('#btn-import-paste').click();
      await pageA.waitForFunction(() => document.getElementById('count-poemas')?.textContent?.trim() === '331');
      await pageA.keyboard.press('Escape');

      // 2. Atualiza para a candidata local 0.5.2 (cache pasargada-app-0.5.2-1)
      await resetServer(request);
      await pageA.evaluate(async () => {
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg) throw new Error('SW registration missing');
        await reg.update();
      });
      await pageA.locator('#update-banner.visible').waitFor({ state: 'visible', timeout: 15000 });
      await Promise.all([
        pageA.waitForNavigation({ waitUntil: 'load' }),
        pageA.locator('#btn-apply-update').click()
      ]);
      await pageA.waitForFunction(() => document.getElementById('count-poemas')?.textContent?.trim() === '331');

      const updatedVer = await pageA.locator('meta[name="pasargada-app-version"]').getAttribute('content');
      expect(updatedVer).toBe(TARGET_VERSION);
      const updatedCaches = await pageA.evaluate(() => caches.keys());
      expect(updatedCaches).toContain(TARGET_CACHE_NAME);
      const otherAppIntact = await pageA.evaluate(async () => {
        const c = await caches.open('outro-app-onda02');
        const r = await c.match('/outro-app/estado.txt');
        return r ? await r.text() : null;
      });
      expect(otherAppIntact).toBe('preservar-onda02');

      // 3. Reabre 100% offline e testa nota + glossários repetidos + verso 211
      await setServerState(request, { offline: true });
      await ctxA.setOffline(true);
      await pageA.reload({ waitUntil: 'load' });
      await pageA.waitForFunction(() => document.getElementById('count-poemas')?.textContent?.trim() === '331');

      const offlineFonts = await pageA.evaluate(async () => {
        await document.fonts.ready;
        return [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/['"]/g, '')))];
      });
      expect(offlineFonts.length).toBeGreaterThan(0);
      expect(extFontsA).toEqual([]);

      await pageA.locator('.poem-item[data-poem-id="goncalves-dias-cancao-do-exilio"]').click();
      await expect(pageA.locator('#poem-note-textarea')).toHaveValue('Nota original na v0.5.1');
      await pageA.locator('#poem-note-textarea').fill('Nota editada offline na v0.5.2');
      await pageA.waitForTimeout(450);

      // Glossário "cismar" 2ª ocorrência
      const cismarBtns = pageA.locator('.poem-body button.gloss-word[data-gloss="cismar"]');
      const cismarUid2 = await cismarBtns.nth(1).getAttribute('data-gloss-uid');
      await cismarBtns.nth(1).focus();
      await pageA.keyboard.press('Enter');
      await pageA.keyboard.press('Escape');
      expect(await pageA.evaluate(() => document.activeElement?.getAttribute('data-gloss-uid'))).toBe(cismarUid2);

      // Glossário "pélago" 2ª ocorrência
      await pageA.locator('.poem-item[data-poem-id="bocage-a-morte-de-leandro-e-hero"]').click();
      const pelagoBtns = pageA.locator('.poem-body button.gloss-word[data-gloss="pelago"]');
      expect(await pelagoBtns.count()).toBeGreaterThanOrEqual(2);
      const pelagoUid2 = await pelagoBtns.nth(1).getAttribute('data-gloss-uid');
      await pelagoBtns.nth(1).focus();
      await pageA.keyboard.press('Enter');
      await pageA.keyboard.press('Escape');
      expect(await pageA.evaluate(() => document.activeElement?.getAttribute('data-gloss-uid'))).toBe(pelagoUid2);

      // Epístola a Marília — verso 211 sem obstrução por barra fixa
      await pageA.locator('.poem-item[data-poem-id="bocage-epistola-a-marilia"]').click();
      await pageA.locator('#btn-highlight-tool').click();
      await pageA.locator('#verse-select').selectOption('210');
      await pageA.waitForTimeout(200);
      const v211Geo = await pageA.evaluate(() => {
        const sticky = Math.max(
          document.querySelector('.topbar').getBoundingClientRect().bottom,
          document.querySelector('.reader-toolbar').getBoundingClientRect().bottom
        );
        const btn = document.getElementById('btn-toggle-verse-highlight').getBoundingClientRect();
        const hit = document.elementFromPoint(btn.left + btn.width / 2, btn.top + btn.height / 2);
        return { sticky, btnTop: btn.top, hitId: hit?.id || null };
      });
      expect(v211Geo.btnTop).toBeGreaterThanOrEqual(v211Geo.sticky - 1);
      expect(v211Geo.hitId).toBe('btn-toggle-verse-highlight');
      await pageA.keyboard.press('Tab');
      await pageA.keyboard.press('Space');
      await pageA.waitForTimeout(200);

      // 4. Exporta backup v3 offline
      await pageA.locator('#btn-data-modal').click();
      const [download] = await Promise.all([
        pageA.waitForEvent('download'),
        pageA.locator('#btn-export-backup').click()
      ]);
      await download.saveAs(tmpBackup);
      backupJson = JSON.parse(fs.readFileSync(tmpBackup, 'utf8'));
      expect(backupJson.versao_esquema).toBe(3);
      expect(backupJson.app_versao).toBe(TARGET_VERSION);

      storageA = await pageA.evaluate(() => {
        const out = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          out[k] = localStorage.getItem(k);
        }
        return out;
      });
      expect(errorsA).toEqual([]);
    } finally {
      await ctxA.close();
    }

    // 5. Restaura no Perfil B limpo
    await resetServer(request);
    const ctxB = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'pt-BR' });
    try {
      const pageB = await ctxB.newPage();
      const errorsB = [];
      pageB.on('pageerror', (e) => errorsB.push(e.message));
      await pageB.goto('./', { waitUntil: 'load' });
      await pageB.waitForFunction(() => document.getElementById('count-poemas')?.textContent?.trim() === '330');
      await pageB.locator('#btn-data-modal').click();
      await pageB.locator('#restore-paste-input').fill(JSON.stringify(backupJson));
      await pageB.locator('#btn-restore-analyze').click();
      await pageB.locator('input[name="restore-mode"][value="replace"]').check();
      await pageB.locator('#restore-confirm-replace').check();
      await pageB.locator('#btn-restore-apply').click();
      await pageB.waitForFunction(() => document.getElementById('count-poemas')?.textContent?.trim() === '331');
      await pageB.reload({ waitUntil: 'load' });
      await pageB.waitForFunction(() => document.getElementById('count-poemas')?.textContent?.trim() === '331');

      const storageB = await pageB.evaluate(() => {
        const out = {};
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          out[k] = localStorage.getItem(k);
        }
        return out;
      });

      expect(JSON.parse(storageB.pasargada_theme_v2)).toBe('escuro');
      expect(storageB.pasargada_favorites_v1).toBe(storageA.pasargada_favorites_v1);
      expect(storageB.pasargada_notes_v1).toBe(storageA.pasargada_notes_v1);
      expect(JSON.parse(storageB.pasargada_notes_v1)['goncalves-dias-cancao-do-exilio']).toBe('Nota editada offline na v0.5.2');
      expect(storageB.pasargada_highlights_v2).toBe(storageA.pasargada_highlights_v2);
      expect(storageB.pasargada_custom_poems_v1).toBe(storageA.pasargada_custom_poems_v1);
      expect(JSON.parse(storageB.pasargada_highlight_records_v1 || '[]')).toHaveLength(
        JSON.parse(storageA.pasargada_highlight_records_v1 || '[]').length
      );
      expect(errorsB).toEqual([]);
    } finally {
      await ctxB.close();
      fs.rmSync(tmpBackup, { force: true });
    }
  });
});
