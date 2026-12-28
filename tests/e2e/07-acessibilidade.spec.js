import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  resetServer,
  setServerState,
  waitForCatalog,
  ensureControlledSW,
  seedStorage,
  getAllStorage
} from './helpers.mjs';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../output');
const axePath = require.resolve('axe-core');

const SHORT_GLOSS_POEM = 'goncalves-dias-cancao-do-exilio'; // contém "cismar" 2x
const LONG_POEM_211 = 'bocage-epistola-a-marilia'; // 211 linhas não vazias

async function runAxe(page, theme, stateLabel) {
  const res = await page.evaluate(async () => {
    const wcag = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] }
    });
    const explicit = await window.axe.run(document, {
      runOnly: { type: 'rule', values: ['color-contrast', 'nested-interactive'] }
    });
    const byId = new Map();
    for (const v of wcag.violations.concat(explicit.violations)) {
      byId.set(v.id, v);
    }
    const violations = Array.from(byId.values()).map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodesCount: v.nodes.length,
      sampleTargets: v.nodes.slice(0, 6).map((n) => n.target)
    }));
    const incomplete = wcag.incomplete.map((inc) => ({
      id: inc.id,
      nodesCount: inc.nodes.length,
      sampleTargets: inc.nodes.slice(0, 4).map((n) => n.target)
    }));
    return {
      rulesViolated: violations.length,
      occurrencesTotal: violations.reduce((acc, v) => acc + v.nodesCount, 0),
      violations,
      incompleteCount: incomplete.length,
      incomplete
    };
  });
  return { theme, state: stateLabel, ...res };
}

test.describe('07 — Acessibilidade e Contraste (1D / B016 — P08 e N13)', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@aceite-P08 percurso 100% teclado desde o carregamento até grifar e fechar sem percorrer 330 obras', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');

    // Estado inicial: foco em #skip-to-list; Tab vai a #skip-to-reader; Enter foca #poem-heading
    await page.keyboard.press('Tab');
    await expect(page.locator('#skip-to-list')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#skip-to-reader')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#poem-heading')).toBeFocused();

    // Shift+Tab a partir de #poem-heading alcança #btn-highlight-tool sem percorrer as 330 obras
    let foundTool = false;
    for (let i = 0; i < 15; i += 1) {
      const id = await page.evaluate(() => document.activeElement?.id || '');
      if (id === 'btn-highlight-tool') {
        foundTool = true;
        break;
      }
      await page.keyboard.press('Shift+Tab');
    }
    expect(foundTool).toBe(true);

    // Abrir painel com Enter -> foco cai no <select id="verse-select">
    await page.keyboard.press('Enter');
    await expect(page.locator('#verse-highlight-panel')).toBeVisible();
    await expect(page.locator('#verse-select')).toBeFocused();

    // Navegar no select nativo (não altera grifo)
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('#verse-select')).toHaveValue('1');
    const hlBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlights_v2') || '{}'));
    expect(Object.keys(hlBefore)).toHaveLength(0);

    // Ir ao botão "Grifar verso" e acionar uma única vez com Espaço
    await page.keyboard.press('Tab');
    await expect(page.locator('#btn-toggle-verse-highlight')).toBeFocused();
    await expect(page.locator('#btn-toggle-verse-highlight')).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Space');
    await expect(page.locator('#btn-toggle-verse-highlight')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.verse-line[data-verse-idx="1"]')).toHaveClass(/highlighted/);

    // Acionar com Enter desfaz uma única vez
    await page.keyboard.press('Enter');
    await expect(page.locator('#btn-toggle-verse-highlight')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.verse-line[data-verse-idx="1"]')).not.toHaveClass(/highlighted/);

    // Escape fecha o painel e restaura o foco ao acionador
    await page.keyboard.press('Escape');
    await expect(page.locator('#verse-highlight-panel')).toBeHidden();
    await expect(page.locator('#btn-highlight-tool')).toBeFocused();
  });

  test('@aceite-P08 poema de 211 linhas (Epistola a Marilia) mantém paradas de Tab constantes, grifa verso 211, persiste e salta às notas', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, locale: 'pt-BR', serviceWorkers: 'block' });
    const page = await ctx.newPage();
    await page.goto('./');
    await waitForCatalog(page, '330');

    // Medir paradas de Tab em poema curto (Canção do Exílio) vs. longo (211 versos) com glossário desligado
    await page.locator(`.poem-item[data-poem-id="${SHORT_GLOSS_POEM}"]`).click();
    await page.locator('#btn-glossary').click();
    const countBodyTabStops = () => page.evaluate(() => {
      return document.querySelectorAll('.poem-body a[href], .poem-body button, .poem-body [tabindex]:not([tabindex="-1"])').length;
    });
    expect(await countBodyTabStops()).toBe(0);

    // No mobile (360px), é preciso voltar ao catálogo antes de abrir outro poema
    await page.locator('#btn-mobile-back').click();
    await page.locator(`.poem-item[data-poem-id="${LONG_POEM_211}"]`).click();
    await expect(page.locator('.verse-line')).toHaveCount(211);
    expect(await countBodyTabStops()).toBe(0);

    // Abrir painel "Grifar versos", selecionar último verso (índice 210 -> Verso 211) e verificar prévia integral em 360px
    await page.locator('#btn-highlight-tool').click();
    await page.locator('#verse-select').selectOption('210');
    const previewText = await page.locator('#verse-highlight-preview').textContent();
    expect(previewText).toContain('Verso 211:');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);

    // Grifar via botão e conferir sincronia após recarregar
    await page.locator('#btn-toggle-verse-highlight').click();
    await expect(page.locator('#btn-toggle-verse-highlight')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.verse-line[data-verse-idx="210"]')).toHaveClass(/highlighted/);
    await page.locator('#btn-close-highlight-panel').click();
    await expect(page.locator('#btn-highlight-tool')).toBeFocused();

    await page.reload();
    await waitForCatalog(page, '330');
    await page.locator('.nav-tab[data-tab="favoritos"]').click();
    await page.locator('[data-saved-sub="grifos"]').click();
    await expect(page.locator('.quote-item')).toContainText('Epistola a Marilia');

    // Abrir poema, acessar notas diretamente pelo link e confirmar ausência de grifo duplo
    await page.locator('.quote-item').first().click();
    await expect(page.locator('.verse-line[data-verse-idx="210"]')).toHaveClass(/highlighted/);
    await page.locator('#link-jump-notes').click();
    await expect(page.locator('#poem-note-textarea')).toBeFocused();

    // Desfazer o grifo no painel e confirmar limpeza em Salvos
    await page.locator('#btn-highlight-tool').click();
    await page.locator('#verse-select').selectOption('210');
    await expect(page.locator('#btn-toggle-verse-highlight')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#btn-toggle-verse-highlight').click();
    await expect(page.locator('#btn-toggle-verse-highlight')).toHaveAttribute('aria-pressed', 'false');
    await page.locator('#btn-close-highlight-panel').click();

    const hlStored = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlights_v2') || '{}'));
    expect(hlStored[LONG_POEM_211]).toBeUndefined();
    await ctx.close();
  });

  test('@aceite-P08 glossário ligado/desligado, palavra repetida com retorno exato de foco, seleção de texto e clique no verso', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');
    await page.locator(`.poem-item[data-poem-id="${SHORT_GLOSS_POEM}"]`).click();

    // Canção do Exílio contém "cismar" duas vezes
    const cismarBtns = page.locator('.poem-body button.gloss-word[data-gloss="cismar"]');
    await expect(cismarBtns).toHaveCount(2);
    const secondUid = await cismarBtns.nth(1).getAttribute('data-gloss-uid');

    // Acionar segunda ocorrência via Enter -> abre popover sem grifar e sincroniza aria-expanded
    await cismarBtns.nth(1).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#gloss-popover')).toHaveClass(/open/);
    await expect(cismarBtns.nth(1)).toHaveAttribute('aria-expanded', 'true');
    await expect(cismarBtns.nth(0)).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.verse-line.highlighted')).toHaveCount(0);

    // Escape fecha o popover e devolve foco exatamente à segunda ocorrência
    await page.keyboard.press('Escape');
    await expect(page.locator('#gloss-popover')).not.toHaveClass(/open/);
    await expect(cismarBtns.nth(1)).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator(`.gloss-word[data-gloss-uid="${secondUid}"]`)).toBeFocused();

    // Seleção de texto no verso NÃO deve disparar grifo
    const verse0 = page.locator('.verse-line[data-verse-idx="0"]');
    await page.evaluate(() => {
      const el = document.querySelector('.verse-line[data-verse-idx="0"]');
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    });
    await verse0.click();
    await expect(verse0).not.toHaveClass(/highlighted/);

    // Limpar seleção -> clique normal grifa uma única vez e sincroniza com o painel
    await page.evaluate(() => window.getSelection().removeAllRanges());
    await verse0.click();
    await expect(verse0).toHaveClass(/highlighted/);
    await page.locator('#btn-highlight-tool').click();
    await page.locator('#verse-select').selectOption('0');
    await expect(page.locator('#btn-toggle-verse-highlight')).toHaveAttribute('aria-pressed', 'true');

    // Desligar glossário transforma termos em texto comum (zero botões na tabulação)
    await page.locator('#btn-glossary').click();
    await expect(page.locator('#btn-glossary')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.poem-body button.gloss-word')).toHaveCount(0);
    await expect(page.locator('.poem-body')).toContainText('cismar');
  });

  test('@aceite-P08 abas, subabas, modais com focus trap/inert/Escape em camadas, recuperação de foco, digitação, mobile e reduced-motion', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'pt-BR', serviceWorkers: 'block' });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });

    const camoesId = 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver';
    await seedStorage(page, {
      pasargada_favorites_v1: [camoesId],
      pasargada_notes_v1: { [camoesId]: 'Nota local' },
      pasargada_conflicts_v1: { anotacoes: { [camoesId]: ['Nota conflitante'] }, poemas_pessoais: {} }
    }, '330');

    // 1. Abas principais: roving tabindex + setas + Home/End + aria-controls/aria-labelledby
    const tabPoemas = page.locator('#tab-poemas');
    const tabAutores = page.locator('#tab-autores');
    const tabSalvos = page.locator('#tab-favoritos');
    await expect(tabPoemas).toHaveAttribute('tabindex', '0');
    await expect(tabAutores).toHaveAttribute('tabindex', '-1');
    await tabPoemas.focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabAutores).toBeFocused();
    await expect(tabAutores).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#list-container')).toHaveAttribute('aria-labelledby', 'tab-autores');
    await page.keyboard.press('End');
    await expect(tabSalvos).toBeFocused();
    await expect(tabSalvos).toHaveAttribute('aria-selected', 'true');

    // Subabas de Salvos: setas + roving tabindex
    const subPoemas = page.locator('#subtab-saved-poemas');
    const subGrifos = page.locator('#subtab-saved-grifos');
    await subPoemas.focus();
    await page.keyboard.press('ArrowRight');
    await expect(subGrifos).toBeFocused();
    await expect(subGrifos).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#saved-subpanel')).toHaveAttribute('aria-labelledby', 'subtab-saved-grifos');
    await page.keyboard.press('Home');
    await expect(subPoemas).toBeFocused();

    // 2. Modal de dados: nome acessível, foco interno, focus trap, fundo inert (sem ocultar ancestral) e fallback ao remover acionador
    await page.locator('#btn-open-note-conflict').click();
    await expect(page.locator('#data-modal')).toHaveClass(/open/);
    await expect(page.locator('#data-modal')).toHaveAttribute('aria-labelledby', 'modal-heading');
    await expect(page.locator('#btn-close-modal')).toBeFocused();
    const inertCheck = await page.evaluate(() => ({
      bodyInert: document.body.inert,
      workspaceInert: document.querySelector('.workspace').inert,
      modalInert: document.getElementById('data-modal').inert
    }));
    expect(inertCheck.bodyInert).toBe(false);
    expect(inertCheck.workspaceInert).toBe(true);
    expect(inertCheck.modalInert).toBe(false);

    // Shift+Tab do primeiro botão do modal deve permanecer preso dentro do modal
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => document.getElementById('data-modal').contains(document.activeElement))).toBe(true);

    // Resolver conflito remove #btn-open-note-conflict -> Escape fecha e foca fallback (#poem-note-textarea)
    await page.locator('[data-resolve-conflict][data-action="keep"]').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('#data-modal')).not.toHaveClass(/open/);
    await expect(page.locator('#poem-note-textarea')).toBeFocused();
    expect(await page.evaluate(() => document.querySelector('.workspace').inert)).toBe(false);

    // 3. Modal de compartilhamento (Share): foco trap + Escape restaura #btn-share-card
    await page.locator('#btn-share-card').click();
    await expect(page.locator('#share-modal')).toHaveClass(/open/);
    await expect(page.locator('#btn-close-share')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => document.getElementById('share-modal').contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('#share-modal')).not.toHaveClass(/open/);
    await expect(page.locator('#btn-share-card')).toBeFocused();

    // 4. Digitação livre na busca e notas (setas/espaço/acentos)
    await page.locator('#search-input').fill('Canção do Exílio');
    await page.locator('#search-input').press('ArrowLeft');
    await expect(page.locator('#search-input')).toHaveValue('Canção do Exílio');
    await page.locator('#poem-note-textarea').fill('Ação poética');
    await page.locator('#poem-note-textarea').press('Space');
    await page.locator('#poem-note-textarea').type('— teste');
    await expect(page.locator('#poem-note-textarea')).toHaveValue('Ação poética — teste');
    await page.locator('#search-clear').click();

    // 5. Prefers-reduced-motion: transição CSS zerada e scrollTo sem behavior smooth
    const reducedInfo = await page.evaluate(() => {
      let seenBehavior = null;
      const orig = window.scrollTo;
      window.scrollTo = (arg) => {
        if (arg && typeof arg === 'object') seenBehavior = arg.behavior;
      };
      document.querySelector('.poem-item')?.click();
      window.scrollTo = orig;
      return {
        seenBehavior,
        transitionDuration: getComputedStyle(document.body).transitionDuration
      };
    });
    expect(reducedInfo.seenBehavior).not.toBe('smooth');
    expect(parseFloat(reducedInfo.transitionDuration)).toBeLessThan(0.001);

    // 6. Remoção do último item salvo (via foco no próprio item -> desfavoritar) e recuperação lógica
    await page.locator('#tab-favoritos').click();
    await page.locator('#btn-favorite').click();
    await page.locator('#poem-note-textarea').fill('');
    await expect(page.locator('#count-favoritos')).toHaveText('0');

    // 7. Mobile (360x800): voltar ao catálogo primeiro, abrir poema foca #poem-heading, voltar restaura foco no item
    await page.setViewportSize({ width: 360, height: 800 });
    await page.evaluate(() => document.body.classList.remove('mobile-reading'));
    await page.locator('#tab-poemas').click();
    const targetItem = page.locator(`.poem-item[data-poem-id="${SHORT_GLOSS_POEM}"]`);
    await targetItem.click();
    await expect(page.locator('body')).toHaveClass(/mobile-reading/);
    await expect(page.locator('#poem-heading')).toBeFocused();
    await page.locator('#btn-mobile-back').click();
    await expect(page.locator('body')).not.toHaveClass(/mobile-reading/);
    await expect(targetItem).toBeFocused();

    await context.close();
  });

  test('@aceite-N13 axe-core nos três temas e estados (zero violações de color-contrast e nested-interactive)', async ({ page }) => {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    await page.goto('./');
    await waitForCatalog(page, '330');
    await page.locator(`.poem-item[data-poem-id="${SHORT_GLOSS_POEM}"]`).click();
    await page.addScriptTag({ path: axePath });

    const report = [];
    for (const theme of ['sepia', 'claro', 'escuro']) {
      await page.locator(`[data-theme-btn="${theme}"]`).click();
      // Aguarda transição de tema (0.22s) e fade-out do toast transitório
      await page.waitForTimeout(350);
      await page.evaluate(() => {
        const t = document.getElementById('toast');
        if (t && !t.classList.contains('show')) t.style.transition = 'none';
      });

      // Estado 1: catálogo + leitor com glossário
      report.push(await runAxe(page, theme, 'catalogo-e-leitor-glossario'));

      // Estado 2: painel "Grifar versos" aberto
      await page.locator('#btn-highlight-tool').click();
      await page.locator('#verse-select').selectOption('2');
      await page.waitForTimeout(100);
      report.push(await runAxe(page, theme, 'painel-grifar-versos'));
      await page.locator('#btn-close-highlight-panel').click();

      // Estado 3: aba Salvos
      await page.locator('#tab-favoritos').click();
      await page.waitForTimeout(100);
      report.push(await runAxe(page, theme, 'salvos'));
      await page.locator('#tab-poemas').click();

      // Estado 4: #data-modal aberto
      await page.locator('#btn-data-modal').click();
      await page.waitForTimeout(100);
      report.push(await runAxe(page, theme, 'modal-dados'));
      await page.keyboard.press('Escape');

      // Estado 5: #share-modal aberto
      await page.locator('#btn-share-card').click();
      await page.waitForTimeout(100);
      report.push(await runAxe(page, theme, 'modal-compartilhar'));
      await page.keyboard.press('Escape');
    }

    const output = {
      timestamp: new Date().toISOString(),
      totalScans: report.length,
      colorContrastViolations: report.filter((r) => r.violations.some((v) => v.id === 'color-contrast')),
      nestedInteractiveViolations: report.filter((r) => r.violations.some((v) => v.id === 'nested-interactive')),
      otherViolations: report.filter((r) => r.violations.some((v) => v.id !== 'color-contrast' && v.id !== 'nested-interactive')),
      scans: report
    };
    fs.writeFileSync(path.join(OUT_DIR, 'axe-1d-3-temas.json'), JSON.stringify(output, null, 2), 'utf8');
    // Mantém compatibilidade com axe.json informativo da baseline
    fs.writeFileSync(path.join(OUT_DIR, 'axe.json'), JSON.stringify(report[0], null, 2), 'utf8');

    expect(output.colorContrastViolations, `color-contrast violations: ${JSON.stringify(output.colorContrastViolations)}`).toHaveLength(0);
    expect(output.nestedInteractiveViolations, `nested-interactive violations: ${JSON.stringify(output.nestedInteractiveViolations)}`).toHaveLength(0);
  });

  test('@aceite-P06 @aceite-P08 atualização local da v0.5.0 para v0.5.1 preserva dados sintéticos e funciona offline', async ({ browser, request }) => {
    const ctx = await browser.newContext({ locale: 'pt-BR' });
    const page = await ctx.newPage();

    // Inicia na v0.5.0 publicada (51f96fb)
    await setServerState(request, { variants: ['v050-index', 'v050-sw'] });
    await page.goto('./');
    await waitForCatalog(page, '330');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await waitForCatalog(page, '330');

    await page.evaluate(() => {
      localStorage.setItem('pasargada_favorites_v1', JSON.stringify(['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']));
      localStorage.setItem('pasargada_notes_v1', JSON.stringify({ 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver': 'Nota da v0.5.0' }));
      localStorage.setItem('pasargada_highlights_v2', JSON.stringify({ 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver': [0] }));
      localStorage.setItem('pasargada_custom_poems_v1', JSON.stringify([{
        id: 'pessoal-teste-050-051',
        autor: 'Autor Sintético 1D',
        titulo: 'Poema 050 para 051',
        texto: 'Verso único preservado'
      }]));
    });

    // Atualiza para candidata local v0.5.1
    await resetServer(request);
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });
    await expect(page.locator('#update-banner')).toHaveClass(/visible/);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'load' }),
      page.locator('#btn-apply-update').click()
    ]);
    await waitForCatalog(page, '331');
    expect(await page.locator('meta[name="pasargada-app-version"]').getAttribute('content')).toBe('0.5.1');
    await expect.poll(async () => page.evaluate(() => caches.keys())).toContain('pasargada-app-0.5.1-1');

    // Reabertura 100% offline com dados sintéticos intactos
    await setServerState(request, { offline: true });
    await ctx.setOffline(true);
    await page.reload();
    await waitForCatalog(page, '331');
    const st = await getAllStorage(page);
    expect(JSON.parse(st.pasargada_favorites_v1)).toContain('luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver');
    expect(JSON.parse(st.pasargada_notes_v1)['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']).toBe('Nota da v0.5.0');
    expect(JSON.parse(st.pasargada_custom_poems_v1)[0].id).toBe('pessoal-teste-050-051');

    await ctx.close();
  });
});
