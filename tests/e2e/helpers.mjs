import { expect } from '@playwright/test';

export const BASE_ORIGIN = 'http://localhost:4173';

export async function resetServer(request) {
  const resp = await request.get(`${BASE_ORIGIN}/__test/reset`);
  expect(resp.ok()).toBeTruthy();
}

export async function setServerState(request, { offline, variants } = {}) {
  const params = new URLSearchParams();
  if (offline !== undefined) params.set('offline', offline ? '1' : '0');
  if (variants !== undefined) {
    params.set('variants', Array.isArray(variants) ? variants.join(',') : variants);
  }
  const resp = await request.get(`${BASE_ORIGIN}/__test/state?${params.toString()}`);
  expect(resp.ok()).toBeTruthy();
}

export async function waitForCatalog(page, expectedCount = '330') {
  await expect(page.locator('#count-poemas')).toHaveText(String(expectedCount), { timeout: 15000 });
}

export async function ensureControlledSW(page) {
  await page.goto('./');
  await waitForCatalog(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await waitForCatalog(page);
  const hasController = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  expect(hasController).toBe(true);
}

export async function importFixtureFile(page, filePath) {
  await page.locator('#btn-data-modal').click();
  await expect(page.locator('#data-modal')).toHaveClass(/open/);
  await page.locator('#json-file-input').setInputFiles(filePath);
}

export async function seedStorage(page, obj, expectedCount = '330') {
  await page.goto('./');
  await waitForCatalog(page, '330');
  await page.evaluate((entries) => {
    window.localStorage.clear();
    for (const [k, v] of Object.entries(entries)) {
      if (v && typeof v === 'object' && Object.prototype.hasOwnProperty.call(v, '__raw')) {
        window.localStorage.setItem(k, String(v.__raw));
      } else {
        window.localStorage.setItem(k, JSON.stringify(v));
      }
    }
  }, obj);
  await page.reload();
  await waitForCatalog(page, expectedCount);
}

export async function installFaultInjector(context) {
  await context.addInitScript(() => {
    const origSet = Storage.prototype.setItem;
    const origRemove = Storage.prototype.removeItem;
    let callCount = 0;
    window.__faultLog = [];
    window.__faultPlan = null;
    Storage.prototype.setItem = function (key, value) {
      callCount += 1;
      const plan = window.__faultPlan;
      if (plan && typeof plan.shouldFail === 'function') {
        const err = plan.shouldFail(key, callCount, 'set', value);
        if (err) {
          window.__faultLog.push({ op: 'set', key, n: callCount });
          throw err;
        }
      }
      return origSet.call(this, key, value);
    };
    Storage.prototype.removeItem = function (key) {
      callCount += 1;
      const plan = window.__faultPlan;
      if (plan && typeof plan.shouldFail === 'function') {
        const err = plan.shouldFail(key, callCount, 'remove');
        if (err) {
          window.__faultLog.push({ op: 'remove', key, n: callCount });
          throw err;
        }
      }
      return origRemove.call(this, key);
    };
  });
}

export async function getAllStorage(page) {
  return page.evaluate(() => {
    const out = {};
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      out[k] = window.localStorage.getItem(k);
    }
    return out;
  });
}
