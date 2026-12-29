import { test, expect } from '@playwright/test';

const CATALOG_VIEWPORTS = [
  { name: '320x640', width: 320, height: 640, mobile: true, expectTrailsScroll: true },
  { name: '360x800', width: 360, height: 800, mobile: true, expectTrailsScroll: true },
  { name: '390x844', width: 390, height: 844, mobile: true, expectTrailsScroll: true },
  { name: '412x915', width: 412, height: 915, mobile: true, expectTrailsScroll: true },
  { name: 'paisagem-667x375', width: 667, height: 375, mobile: true, expectTrailsScroll: true },
  { name: 'paisagem-800x360', width: 800, height: 360, mobile: true, expectTrailsScroll: false },
  { name: 'breakpoint-880x700', width: 880, height: 700, mobile: false, expectTrailsScroll: false },
  { name: 'breakpoint-881x700', width: 881, height: 700, mobile: false, expectTrailsScroll: true },
  { name: 'desktop-1280x800', width: 1280, height: 800, mobile: false, expectTrailsScroll: true }
];

async function waitCatalogReady(page) {
  await page.goto('./', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.getElementById('count-poemas')?.textContent?.trim() === '330');
  await page.evaluate(() => document.fonts.ready);
}

async function measureLayout(page) {
  return page.evaluate(() => {
    const vpWidth = document.documentElement.clientWidth;
    const measure = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        sw: Math.round(el.scrollWidth),
        cw: Math.round(el.clientWidth),
        left: Math.round(r.left * 10) / 10,
        right: Math.round(r.right * 10) / 10,
        width: Math.round(r.width * 10) / 10
      };
    };

    const tabs = Array.from(document.querySelectorAll('.nav-tab')).map((el) => {
      const r = el.getBoundingClientRect();
      const badge = el.querySelector('.tab-badge');
      const br = badge ? badge.getBoundingClientRect() : null;
      return {
        tab: el.dataset.tab,
        text: el.textContent.trim().replace(/\s+/g, ' '),
        left: Math.round(r.left * 10) / 10,
        right: Math.round(r.right * 10) / 10,
        sw: Math.round(el.scrollWidth),
        cw: Math.round(el.clientWidth),
        badgeRight: br ? Math.round(br.right * 10) / 10 : null
      };
    });

    const poemCards = Array.from(document.querySelectorAll('.poem-item')).slice(0, 12).map((el) => ({
      ...measure(el),
      title: (el.querySelector('.poem-item-title')?.textContent || '').trim().slice(0, 48)
    }));

    return {
      vpWidth,
      innerWidth: window.innerWidth,
      scrollX: window.scrollX,
      html: measure(document.documentElement),
      body: measure(document.body),
      topbar: measure(document.querySelector('.topbar')),
      btnRandom: measure(document.getElementById('btn-random')),
      btnDataModal: measure(document.getElementById('btn-data-modal')),
      workspace: measure(document.querySelector('.workspace')),
      sidebar: measure(document.querySelector('.sidebar')),
      searchInput: measure(document.getElementById('search-input')),
      navTabs: measure(document.querySelector('.nav-tabs')),
      tabs,
      trailsBar: measure(document.querySelector('.trails-bar')),
      listScroll: measure(document.querySelector('.list-scroll')),
      potdCard: measure(document.querySelector('.potd-card')),
      poemCards
    };
  });
}

test.describe('Responsividade do catálogo móvel (1C-M / B045 parcial)', () => {
  test.beforeEach(async ({ request }) => {
    await request.post('http://localhost:4173/__test/reset');
  });

  for (const vp of CATALOG_VIEWPORTS) {
    test(`@aceite-B045-mobile mantém catálogo contido na viewport em ${vp.name}`, async ({ browser }) => {
      const context = await browser.newContext({
        baseURL: 'http://localhost:4173/pasargada/',
        viewport: { width: vp.width, height: vp.height },
        hasTouch: vp.mobile,
        isMobile: vp.mobile,
        deviceScaleFactor: vp.mobile ? 2 : 1,
        locale: 'pt-BR'
      });

      const page = await context.newPage();
      await waitCatalogReady(page);

      const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
      expect(viewportMeta).toContain('width=device-width');
      expect(viewportMeta).toContain('initial-scale=1.0');
      expect(viewportMeta).not.toMatch(/user-scalable\s*=\s*no/i);
      expect(viewportMeta).not.toMatch(/maximum-scale\s*=\s*1(\.0)?(\s*,|$)/i);

      const m = await measureLayout(page);
      const tol = 1.5;

      // Verifica raiz e contêineres principais (não confia só em body com overflow-x: hidden)
      expect(m.html.sw, `html.scrollWidth em ${vp.name}`).toBeLessThanOrEqual(m.vpWidth + tol);
      expect(m.body.sw, `body.scrollWidth em ${vp.name}`).toBeLessThanOrEqual(m.vpWidth + tol);
      expect(m.workspace.sw, `.workspace.scrollWidth em ${vp.name}`).toBeLessThanOrEqual(m.vpWidth + tol);
      expect(m.topbar.right, `.topbar.right em ${vp.name}`).toBeLessThanOrEqual(m.vpWidth + tol);
      expect(m.btnRandom.right, `#btn-random.right em ${vp.name}`).toBeLessThanOrEqual(m.vpWidth + tol);
      expect(m.btnDataModal.right, `#btn-data-modal.right em ${vp.name}`).toBeLessThanOrEqual(m.vpWidth + tol);

      // Painel lateral / catálogo
      expect(m.sidebar.left, `.sidebar.left em ${vp.name}`).toBeGreaterThanOrEqual(-tol);
      expect(m.sidebar.right, `.sidebar.right em ${vp.name}`).toBeLessThanOrEqual(m.vpWidth + tol);
      expect(m.sidebar.sw, `.sidebar.scrollWidth em ${vp.name}`).toBeLessThanOrEqual(m.sidebar.cw + tol);

      // Campo de busca inteiro dentro da barra lateral e da viewport
      expect(m.searchInput.left, `#search-input.left em ${vp.name}`).toBeGreaterThanOrEqual(0);
      expect(m.searchInput.right, `#search-input.right em ${vp.name}`).toBeLessThanOrEqual(m.sidebar.right + tol);
      expect(m.searchInput.right, `#search-input.right na viewport em ${vp.name}`).toBeLessThanOrEqual(m.vpWidth + tol);

      // Três abas com contadores visíveis e sem clipping
      expect(m.navTabs.right, `.nav-tabs.right em ${vp.name}`).toBeLessThanOrEqual(m.sidebar.right + tol);
      expect(m.tabs).toHaveLength(3);
      for (const tab of m.tabs) {
        expect(tab.left, `aba ${tab.tab}.left em ${vp.name}`).toBeGreaterThanOrEqual(0);
        expect(tab.right, `aba ${tab.tab}.right em ${vp.name}`).toBeLessThanOrEqual(m.sidebar.right + tol);
        expect(tab.right, `aba ${tab.tab}.right na viewport em ${vp.name}`).toBeLessThanOrEqual(m.vpWidth + tol);
        expect(tab.badgeRight, `contador da aba ${tab.tab} em ${vp.name}`).toBeLessThanOrEqual(tab.right + tol);
      }

      // Faixa temática cabe no painel; só ela rola horizontalmente quando estreito
      expect(m.trailsBar.right, `.trails-bar.right em ${vp.name}`).toBeLessThanOrEqual(m.sidebar.right + tol);
      if (vp.expectTrailsScroll) {
        expect(m.trailsBar.sw, `.trails-bar deve permitir rolagem interna em ${vp.name}`).toBeGreaterThan(m.trailsBar.cw);
      }

      // Lista e cartões dentro da viewport
      expect(m.listScroll.sw, `.list-scroll.scrollWidth em ${vp.name}`).toBeLessThanOrEqual(m.listScroll.cw + tol);
      expect(m.potdCard.right, `.potd-card.right em ${vp.name}`).toBeLessThanOrEqual(m.sidebar.right + tol);
      expect(m.potdCard.right, `.potd-card.right na viewport em ${vp.name}`).toBeLessThanOrEqual(m.vpWidth + tol);
      for (const card of m.poemCards) {
        expect(card.right, `cartão "${card.title}" em ${vp.name}`).toBeLessThanOrEqual(m.sidebar.right + tol);
        expect(card.right, `cartão "${card.title}" na viewport em ${vp.name}`).toBeLessThanOrEqual(m.vpWidth + tol);
      }

      // Captura após correção quando variável de ambiente solicitar
      if (vp.name === '360x800' && process.env.CAPTURE_MOBILE_SCREENSHOT) {
        await page.screenshot({ path: process.env.CAPTURE_MOBILE_SCREENSHOT });
      }

      await context.close();
    });
  }

  test('@aceite-B045-mobile valida fluxos móveis a 360px: Portugal, abas, busca, Acervo, título longo, leitor e Modo Livro', async ({ browser }) => {
    const context = await browser.newContext({
      baseURL: 'http://localhost:4173/pasargada/',
      viewport: { width: 360, height: 800 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 2,
      locale: 'pt-BR'
    });

    const page = await context.newPage();
    await waitCatalogReady(page);

    const vpWidth = 360;
    const tol = 1.5;

    // 1. Somente a faixa temática rola horizontalmente; chip "Portugal" alcançável e clicável sem deslocar a página
    const trailsBar = page.locator('#trails-bar');
    const portugalChip = page.locator('#trails-bar button[data-trail="portugal"]');
    await trailsBar.evaluate((el) => { el.scrollLeft = el.scrollWidth; });
    await expect(portugalChip).toBeVisible();
    const portugalBox = await portugalChip.boundingBox();
    expect(portugalBox).not.toBeNull();
    expect(portugalBox.x).toBeGreaterThanOrEqual(0);
    expect(portugalBox.x + portugalBox.width).toBeLessThanOrEqual(vpWidth + tol);

    await portugalChip.click();
    await expect(portugalChip).toHaveClass(/active/);
    expect(await page.evaluate(() => window.scrollX)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vpWidth + tol);

    // Voltar para "Todos"
    await trailsBar.evaluate((el) => { el.scrollLeft = 0; });
    await page.locator('#trails-bar button[data-trail="todos"]').click();

    // 2. Busca por título longo real e quebra de linha sem esconder comandos
    const searchInput = page.locator('#search-input');
    await searchInput.fill('Obras de Manoel Antonio');
    await expect(page.locator('.poem-item')).toHaveCount(1);
    const longItem = await page.evaluate(() => {
      const card = document.querySelector('.poem-item');
      const r = card.getBoundingClientRect();
      const clearBtn = document.getElementById('search-clear').getBoundingClientRect();
      return {
        cardRight: Math.round(r.right),
        clearRight: Math.round(clearBtn.right),
        htmlSw: Math.round(document.documentElement.scrollWidth)
      };
    });
    expect(longItem.cardRight).toBeLessThanOrEqual(vpWidth + tol);
    expect(longItem.clearRight).toBeLessThanOrEqual(vpWidth + tol);
    expect(longItem.htmlSw).toBeLessThanOrEqual(vpWidth + tol);
    await page.locator('#search-clear').click();

    // 3. Abas Autores e Salvos dentro da viewport
    await page.locator('.nav-tab[data-tab="autores"]').click();
    await expect(page.locator('.author-item').first()).toBeVisible();
    const authorsMeasure = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('.author-item')).slice(0, 8);
      return {
        maxRight: Math.max(...cards.map((c) => c.getBoundingClientRect().right)),
        htmlSw: document.documentElement.scrollWidth
      };
    });
    expect(authorsMeasure.maxRight).toBeLessThanOrEqual(vpWidth + tol);
    expect(authorsMeasure.htmlSw).toBeLessThanOrEqual(vpWidth + tol);

    await page.locator('.nav-tab[data-tab="favoritos"]').click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vpWidth + tol);
    await page.locator('.nav-tab[data-tab="poemas"]').click();

    // 4. Abrir e fechar modal Acervo dentro da tela
    await page.locator('#btn-data-modal').click();
    const dataModal = page.locator('#data-modal .modal-panel');
    await expect(dataModal).toBeVisible();
    const modalBox = await dataModal.boundingBox();
    expect(modalBox.x).toBeGreaterThanOrEqual(0);
    expect(modalBox.x + modalBox.width).toBeLessThanOrEqual(vpWidth + tol);
    await page.locator('#btn-close-modal').click();
    await expect(dataModal).toBeHidden();

    // 5. Abrir poema, validar leitor, testar Modo Livro e retornar ao catálogo
    await page.locator('.poem-item').first().click();
    await expect(page.locator('body')).toHaveClass(/mobile-reading/);
    await expect(page.locator('#poem-sheet')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vpWidth + tol);

    // Favoritar e confirmar contador na volta ao catálogo
    await page.locator('#btn-favorite').click();
    await expect(page.locator('#count-favoritos')).toHaveText('1');

    // Modo Livro (regressão)
    await page.locator('#btn-focus-mode').click();
    await expect(page.locator('body')).toHaveClass(/focus-mode/);
    await expect(page.locator('#btn-exit-focus')).toBeVisible();
    await page.locator('#btn-exit-focus').click();
    await expect(page.locator('body')).not.toHaveClass(/focus-mode/);

    // Retorno ao catálogo
    await page.locator('#btn-mobile-back').click();
    await expect(page.locator('body')).not.toHaveClass(/mobile-reading/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vpWidth + tol);

    // Conferir aba Salvos com item salvo
    await page.locator('.nav-tab[data-tab="favoritos"]').click();
    await expect(page.locator('.poem-item').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(vpWidth + tol);

    await context.close();
  });
});
