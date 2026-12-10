import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetServer, waitForCatalog } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARDS_OUT = path.resolve(__dirname, '../output/cartoes');

test.describe('09 — Cartão de Versos (PNG)', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
    fs.mkdirSync(CARDS_OUT, { recursive: true });
  });

  test('@achado-P13 @achado-N05 cartão trunca em 12 linhas e limita a 6 estrofes; registra coordenadas de versos longos', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    await context.addInitScript(() => {
      window.__fillTextCalls = [];
      const origFillText = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text, x, y, maxWidth) {
        window.__fillTextCalls.push({
          text: String(text),
          x,
          y,
          font: this.font,
          w: this.canvas ? this.canvas.width : null,
          h: this.canvas ? this.canvas.height : null
        });
        return origFillText.call(this, text, x, y, maxWidth);
      };
    });

    const page = await context.newPage();
    await page.goto('./');
    await waitForCatalog(page, '330');

    // 1. Camões "A chaga que, Senhora, me fizestes" (14 versos numa única estrofe)
    await page.locator('.poem-item[data-poem-id="luis-de-camoes-a-chaga-que-senhora-me-fizestes"]').click();
    await page.locator('#btn-share-card').click();
    await expect(page.locator('#share-modal')).toHaveClass(/open/);

    const selectedExcerpt = await page.locator('#card-excerpt-select').inputValue();
    expect(selectedExcerpt.split('\n')).toHaveLength(14);

    const squareCalls = await page.evaluate(() => window.__fillTextCalls.slice());
    // Desenho esperado no quadrado: 1 ornamento + 12 versos + autor + título + colofão = 16 fillText (versos 13 e 14 descartados)
    const squareVerseCalls = squareCalls.filter(
      (c) => c.text !== '❦' && !c.text.startsWith('— ') && c.text !== 'A chaga que, Senhora, me fizestes' && !c.text.startsWith('PASÁRGADA')
    );
    expect(squareVerseCalls.length).toBe(12);

    const pngSquare = await page.evaluate(() => document.getElementById('share-canvas').toDataURL('image/png'));
    fs.writeFileSync(path.join(CARDS_OUT, 'camoes-a-chaga-square.png'), Buffer.from(pngSquare.split(',')[1], 'base64'));

    // Stories (9:16) também corta em 12 versos
    await page.evaluate(() => { window.__fillTextCalls = []; });
    await page.locator('[data-card-ratio="story"]').click();
    const storyCalls = await page.evaluate(() => window.__fillTextCalls.slice());
    const storyVerseCalls = storyCalls.filter(
      (c) => c.text !== '❦' && !c.text.startsWith('— ') && c.text !== 'A chaga que, Senhora, me fizestes' && !c.text.startsWith('PASÁRGADA')
    );
    expect(storyVerseCalls.length).toBe(12);

    const pngStory = await page.evaluate(() => document.getElementById('share-canvas').toDataURL('image/png'));
    fs.writeFileSync(path.join(CARDS_OUT, 'camoes-a-chaga-story.png'), Buffer.from(pngStory.split(',')[1], 'base64'));

    await page.locator('#btn-close-share').click();

    // 2. Castro Alves "A visão dos mortos" (linha de 312 caracteres + estrofe longa)
    await page.locator('.poem-item[data-poem-id="castro-alves-a-visao-dos-mortos"]').click();
    await page.evaluate(() => { window.__fillTextCalls = []; });
    await page.locator('#btn-share-card').click();
    await page.locator('[data-card-ratio="square"]').click();

    const castroCalls = await page.evaluate(() => window.__fillTextCalls.slice());
    const outOfFrame = castroCalls.filter((c) => c.y < 66 || c.y > c.h - 66);
    console.log('[09-cartao castro alves square] calls:', castroCalls.length, 'outOfFrame:', outOfFrame.length, JSON.stringify(outOfFrame));

    const pngCastro = await page.evaluate(() => document.getElementById('share-canvas').toDataURL('image/png'));
    fs.writeFileSync(path.join(CARDS_OUT, 'castro-alves-visao-square.png'), Buffer.from(pngCastro.split(',')[1], 'base64'));
    await page.locator('#btn-close-share').click();

    // 2b. Estrofe longa com muitas quebras: Olavo Bilac "A Morte de Tapir" (12 versos longos)
    await page.locator('.poem-item[data-poem-id="olavo-bilac-a-morte-de-tapir"]').click();
    await page.evaluate(() => { window.__fillTextCalls = []; });
    await page.locator('#btn-share-card').click();
    await page.locator('[data-card-ratio="square"]').click();

    const tapirCalls = await page.evaluate(() => window.__fillTextCalls.slice());
    const tapirOutOrColophon = tapirCalls.filter((c) => c.y < 66 || c.y > c.h - 66 || (c.text !== 'PASÁRGADA • POESIA CLÁSSICA' && c.y >= c.h - 110));
    console.log('[09-cartao tapir square] calls:', tapirCalls.length, 'outOrColophon:', JSON.stringify(tapirOutOrColophon));

    const pngTapir = await page.evaluate(() => document.getElementById('share-canvas').toDataURL('image/png'));
    fs.writeFileSync(path.join(CARDS_OUT, 'olavo-bilac-tapir-square.png'), Buffer.from(pngTapir.split(',')[1], 'base64'));
    await page.locator('#btn-close-share').click();

    // 3. Poema com > 6 estrofes: "O Navio Negreiro" ou encontrar um no catálogo com > 6 estrofes
    const multiStanzaPoemId = await page.evaluate(async () => {
      const resp = await fetch('./poemas.json');
      const data = await resp.json();
      const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
      const match = data.find((r) => r.texto.trim().split(/\n\s*\n/).filter((s) => s.trim()).length > 6);
      return match ? { id: `${slug(match.autor)}-${slug(match.titulo)}`, stanzas: match.texto.trim().split(/\n\s*\n/).filter((s) => s.trim()).length } : null;
    });
    expect(multiStanzaPoemId).not.toBeNull();
    await page.locator(`.poem-item[data-poem-id="${multiStanzaPoemId.id}"]`).click();
    await page.locator('#btn-share-card').click();
    const optCount = await page.locator('#card-excerpt-select option').count();
    expect(optCount).toBe(6);
    expect(optCount).toBeLessThan(multiStanzaPoemId.stanzas);

    await context.close();
  });

  test('@baseline download do cartão PNG gera arquivo válido', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    await page.locator('#btn-share-card').click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-download-card').click()
    ]);
    const dlPath = path.join(CARDS_OUT, 'download-baseline.png');
    await download.saveAs(dlPath);

    const bytes = fs.readFileSync(dlPath);
    // PNG magic header: 89 50 4E 47
    expect(bytes.slice(0, 4).toString('hex')).toBe('89504e47');
    expect(bytes.length).toBeGreaterThan(5000);
  });
});
