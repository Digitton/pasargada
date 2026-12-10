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
