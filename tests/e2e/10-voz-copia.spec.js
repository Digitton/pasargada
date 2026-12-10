import { test, expect } from '@playwright/test';
import { resetServer, waitForCatalog } from './helpers.mjs';

test.describe('10 — Síntese de Voz e Cópia de Poema', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@achado-P07 declamação usa lang pt-BR fixo, rate 0.88 e nenhuma seleção de voz', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    await context.addInitScript(() => {
      window.__spokenUtterances = [];
      if (!('speechSynthesis' in window)) {
        window.speechSynthesis = {
          cancel: () => {},
          speak: () => {},
          getVoices: () => []
        };
      }
      window.speechSynthesis.cancel = () => {};
      window.speechSynthesis.speak = (utter) => {
        window.__spokenUtterances.push({
          lang: utter.lang,
          rate: utter.rate,
          voice: utter.voice ? utter.voice.name : null,
          textSample: String(utter.text || '').slice(0, 80)
        });
      };
    });

    const page = await context.newPage();
    await page.goto('./');
    await waitForCatalog(page, '330');

    const envVoicesCount = await page.evaluate(() =>
      window.speechSynthesis && window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices().length : -1
    );
    console.log('[10-voz] getVoices().length no ambiente:', envVoicesCount);

    await page.locator('#btn-speak').click();
    const spoken = await page.evaluate(() => window.__spokenUtterances);
    expect(spoken).toHaveLength(1);
    expect(spoken[0].lang).toBe('pt-BR');
    expect(spoken[0].rate).toBeCloseTo(0.88, 2);
    expect(spoken[0].voice).toBeNull();

    await context.close();
  });

  test('@baseline copiar poema grava formato título, autor, livro/ano e texto na área de transferência', async ({ browser }) => {
    const context = await browser.newContext({
      locale: 'pt-BR',
      permissions: ['clipboard-read', 'clipboard-write']
    });
    const page = await context.newPage();
    await page.goto('./');
    await waitForCatalog(page, '330');

    await page.locator('#btn-copy').click();
    await expect(page.locator('#toast')).toHaveText('Poema copiado');

    const clipText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipText).toContain('Amor é fogo que arde sem se ver');
    expect(clipText).toContain('— Luís de Camões (Rimas, 1595)');
    expect(clipText).toContain('Amor é fogo que arde sem se ver;');

    await context.close();
  });
});
