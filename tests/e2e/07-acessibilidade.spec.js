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
const LEANDRO_GLOSS_POEM = 'bocage-a-morte-de-leandro-e-hero'; // 202 linhas, 7 ocorrências de glossário

function parseRgbCss(str) {
  const m = String(str || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
}

function relLuminanceRgb([r, g, b]) {
  const toLin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function contrastRatioRawRgb(rgb1, rgb2) {
  const l1 = relLuminanceRgb(rgb1);
  const l2 = relLuminanceRgb(rgb2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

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
    const incomplete = wcag.incomplete.map((inc) => {
      const groups = {};
      const samplesByGroup = {};
      const uniqueTargets = new Set();
      for (const n of inc.nodes) {
        const sel = n.target[0];
        uniqueTargets.add(sel);
        const el = typeof sel === 'string' ? document.querySelector(sel) : null;
        let component = 'other';
        if (el) {
          if (el.closest('.potd-card')) component = 'potd-card';
          else if (el.closest('.poem-item')) component = 'poem-item';
          else if (el.classList.contains('ornament-divider')) component = 'ornament-divider';
          else if (el.closest('#poem-sheet')) component = 'poem-sheet';
          else if (el.closest('.sidebar')) component = 'sidebar-other';
        }
        const messageKey = n.any && n.any[0] && n.any[0].data && n.any[0].data.messageKey ? n.any[0].data.messageKey : 'unknown';
        const reason = (n.any && n.any[0] && n.any[0].message) || '';
        const key = `${component} (${messageKey})`;
        groups[key] = (groups[key] || 0) + 1;
        if (!samplesByGroup[key]) samplesByGroup[key] = [];
        if (samplesByGroup[key].length < 3) {
          samplesByGroup[key].push({ target: n.target, reason });
        }
      }
      return {
        id: inc.id,
        nodesCount: inc.nodes.length,
        uniqueTargetsCount: uniqueTargets.size,
        groups,
        samplesByGroup
      };
    });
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
      await page.evaluate(() => {
        const t = document.getElementById('toast');
        if (t) {
          t.style.transition = 'none';
          if (parseFloat(getComputedStyle(t).opacity) < 1) t.classList.remove('show');
        }
      });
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
      await page.evaluate(() => {
        const t = document.getElementById('toast');
        if (t && !t.classList.contains('show')) t.style.transition = 'none';
        else if (t && parseFloat(getComputedStyle(t).opacity) < 1) t.style.opacity = '0';
      });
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

  test('@aceite-P06 @aceite-P08 atualização local da v0.5.0 para v0.5.2 preserva dados sintéticos e funciona offline', async ({ browser, request }) => {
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

    // Atualiza para candidata local v0.5.2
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
    expect(await page.locator('meta[name="pasargada-app-version"]').getAttribute('content')).toBe('0.5.2');
    await expect.poll(async () => page.evaluate(() => caches.keys())).toContain('pasargada-app-0.5.2-1');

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

  test('@aceite-P06 @aceite-P08 atualização histórica real da v0.5.0 para v0.5.1 preserva dados sintéticos, cache alheio e funciona offline', async ({ browser, request }) => {
    const ctx = await browser.newContext({ locale: 'pt-BR' });
    const page = await ctx.newPage();

    // Inicia na v0.5.0 publicada (51f96fb)
    await setServerState(request, { variants: ['v050-index', 'v050-sw'] });
    await page.goto('./');
    await waitForCatalog(page, '330');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await waitForCatalog(page, '330');
    expect(await page.locator('meta[name="pasargada-app-version"]').getAttribute('content')).toBe('0.5.0');
    await expect.poll(async () => page.evaluate(() => caches.keys())).toContain('pasargada-app-0.5.0-1');

    await page.evaluate(async () => {
      const foreign = await caches.open('outro-app-050-051');
      await foreign.put('/outro-app/estado.txt', new Response('preservar-050-051'));
      localStorage.setItem('pasargada_favorites_v1', JSON.stringify(['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']));
      localStorage.setItem('pasargada_notes_v1', JSON.stringify({ 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver': 'Nota histórica v0.5.0' }));
      localStorage.setItem('pasargada_highlights_v2', JSON.stringify({ 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver': [0] }));
      localStorage.setItem('pasargada_custom_poems_v1', JSON.stringify([{
        id: 'pessoal-hist-050-051',
        autor: 'Autor Histórico',
        titulo: 'Poema Histórico 050 para 051',
        texto: 'Verso histórico preservado'
      }]));
    });

    // Atualiza exatamente para a v0.5.1 histórica publicada (d9ed3db)
    await setServerState(request, { variants: ['v051-index', 'v051-sw'] });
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
    await expect.poll(async () => page.evaluate(() => caches.keys())).toContain('pasargada-app-0.5.1-2');
    const foreignText = await page.evaluate(async () => {
      const c = await caches.open('outro-app-050-051');
      const r = await c.match('/outro-app/estado.txt');
      return r ? await r.text() : null;
    });
    expect(foreignText).toBe('preservar-050-051');

    // Reabertura 100% offline com dados sintéticos intactos na v0.5.1
    await setServerState(request, { offline: true });
    await ctx.setOffline(true);
    await page.reload();
    await waitForCatalog(page, '331');
    const st = await getAllStorage(page);
    expect(JSON.parse(st.pasargada_favorites_v1)).toContain('luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver');
    expect(JSON.parse(st.pasargada_notes_v1)['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']).toBe('Nota histórica v0.5.0');
    expect(JSON.parse(st.pasargada_highlights_v2)['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']).toContain(0);
    expect(JSON.parse(st.pasargada_custom_poems_v1)[0].id).toBe('pessoal-hist-050-051');

    await ctx.close();
  });

  test('@aceite-P08 glossário em "À morte de Leandro e Hero" (7 ocorrências), salto às notas e Escape em camadas coexistentes', async ({ page }) => {
    await page.goto('./');
    await waitForCatalog(page, '330');
    await page.locator(`.poem-item[data-poem-id="${LEANDRO_GLOSS_POEM}"]`).click();

    // Com glossário ligado: 7 ocorrências reconhecidas (incluindo repetição de "pélago") e 15 focáveis em #poem-sheet
    const glossOn = await page.evaluate(() => {
      const sheet = document.getElementById('poem-sheet');
      const focusables = Array.from(sheet.querySelectorAll('a[href], button:not([disabled]), select, textarea, input, [tabindex]:not([tabindex="-1"])'));
      const gloss = Array.from(document.querySelectorAll('.poem-body button.gloss-word'));
      return {
        total: focusables.length,
        jumpIdx: focusables.findIndex((el) => el.id === 'link-jump-notes'),
        firstGlossIdx: focusables.findIndex((el) => el.classList.contains('gloss-word')),
        glossWords: gloss.map((g) => g.dataset.gloss)
      };
    });
    expect(glossOn.glossWords).toEqual(['pelago', 'procela', 'pelago', 'escarceus', 'ledo', 'almo', 'derradeiro']);
    expect(glossOn.total).toBe(15);
    expect(glossOn.jumpIdx).toBeGreaterThanOrEqual(0);
    expect(glossOn.jumpIdx).toBeLessThan(glossOn.firstGlossIdx);

    // Salto direto às notas sem percorrer as 7 palavras do glossário
    await page.locator('#link-jump-notes').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#poem-note-textarea')).toBeFocused();

    // Camada coexistente (a): #verse-highlight-panel aberto + #gloss-popover na 2ª ocorrência de "pélago"
    await page.locator('#btn-highlight-tool').click();
    await expect(page.locator('#verse-highlight-panel')).toBeVisible();
    await page.locator('#verse-select').selectOption('0');
    await page.locator('#btn-toggle-verse-highlight').click();
    await expect(page.locator('.verse-line[data-verse-idx="0"]')).toHaveClass(/highlighted/);

    const pelagoBtns = page.locator('.poem-body button.gloss-word[data-gloss="pelago"]');
    await expect(pelagoBtns).toHaveCount(2);
    const secondPelagoUid = await pelagoBtns.nth(1).getAttribute('data-gloss-uid');
    await pelagoBtns.nth(1).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#gloss-popover')).toHaveClass(/open/);
    await expect(pelagoBtns.nth(1)).toHaveAttribute('aria-expanded', 'true');
    await expect(pelagoBtns.nth(0)).toHaveAttribute('aria-expanded', 'false');

    // 1º Escape fecha apenas o glossário e devolve foco à 2ª ocorrência de "pélago", mantendo painel e grifo
    await page.keyboard.press('Escape');
    await expect(page.locator('#gloss-popover')).not.toHaveClass(/open/);
    await expect(page.locator('#verse-highlight-panel')).toBeVisible();
    await expect(page.locator(`.gloss-word[data-gloss-uid="${secondPelagoUid}"]`)).toBeFocused();
    await expect(page.locator('.verse-line[data-verse-idx="0"]')).toHaveClass(/highlighted/);

    // Foco dentro do painel de grifos -> Escape fecha o painel e devolve foco a #btn-highlight-tool
    await page.locator('#verse-select').focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('#verse-highlight-panel')).toBeHidden();
    await expect(page.locator('#btn-highlight-tool')).toBeFocused();

    // Camada coexistente (b): Modo Livro + #gloss-popover
    await page.locator('#btn-focus-mode').click();
    await expect(page.locator('body')).toHaveClass(/focus-mode/);
    await pelagoBtns.nth(1).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#gloss-popover')).toHaveClass(/open/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#gloss-popover')).not.toHaveClass(/open/);
    await expect(page.locator('body')).toHaveClass(/focus-mode/);
    await expect(page.locator(`.gloss-word[data-gloss-uid="${secondPelagoUid}"]`)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).not.toHaveClass(/focus-mode/);
    await expect(page.locator('#btn-focus-mode')).toBeFocused();

    // Desligar glossário: 0 botões em .poem-body e 8 focáveis em #poem-sheet
    await page.locator('#btn-glossary').click();
    const glossOff = await page.evaluate(() => {
      const sheet = document.getElementById('poem-sheet');
      return {
        total: sheet.querySelectorAll('a[href], button:not([disabled]), select, textarea, input, [tabindex]:not([tabindex="-1"])').length,
        glossCount: document.querySelectorAll('.poem-body button.gloss-word').length
      };
    });
    expect(glossOff.glossCount).toBe(0);
    expect(glossOff.total).toBe(8);
  });

  test('@aceite-N13 contraste real do contorno :focus-visible (>= 3:1 sem arredondamento) nos três temas e sem corte em desktop e 360px', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'pt-BR', serviceWorkers: 'block' });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await waitForCatalog(page, '330');
    await page.locator(`.poem-item[data-poem-id="${SHORT_GLOSS_POEM}"]`).click();
    await page.evaluate(() => document.getElementById('update-banner').classList.add('visible'));

    const targets = [
      { label: 'skip-link', sel: '#skip-to-list' },
      { label: 'trail-chip.active', sel: '.trail-chip.active' },
      { label: 'trail-chip (inactive)', sel: '.trail-chip:not(.active)' },
      { label: 'nav-tab.active', sel: '#tab-poemas' },
      { label: 'potd-card', sel: '.potd-card' },
      { label: 'poem-item.active', sel: '.poem-item.active' },
      { label: 'btn-highlight-tool', sel: '#btn-highlight-tool' },
      { label: 'update-btn', sel: '#btn-apply-update' }
    ];

    const measureFocus = async (p, sel) => {
      const loc = p.locator(sel).first();
      await p.keyboard.press('Shift');
      await loc.focus();
      await p.evaluate(() => new Promise((r) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 40)));
      const raw = await loc.evaluate((el) => {
        const cs = getComputedStyle(el);
        const findOpaqueBg = (node) => {
          let cur = node;
          while (cur && cur !== document.documentElement) {
            const bg = getComputedStyle(cur).backgroundColor;
            const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
            if (m && (m[4] === undefined || Number(m[4]) > 0.05)) return bg;
            cur = cur.parentElement;
          }
          return getComputedStyle(document.body).backgroundColor;
        };
        const r = el.getBoundingClientRect();
        const outOff = parseFloat(cs.outlineOffset) || 0;
        const outW = parseFloat(cs.outlineWidth) || 0;
        const expand = Math.max(0, outOff + outW);
        const clips = [];
        let anc = el.parentElement;
        while (anc && anc !== document.documentElement) {
          const acs = getComputedStyle(anc);
          if (acs.overflow !== 'visible' || acs.overflowX !== 'visible' || acs.overflowY !== 'visible') {
            const ar = anc.getBoundingClientRect();
            const clipped = {
              anc: anc.className || anc.tagName,
              top: r.top - expand < ar.top - 0.5,
              bottom: r.bottom + expand > ar.bottom + 0.5,
              left: r.left - expand < ar.left - 0.5,
              right: r.right + expand > ar.right + 0.5
            };
            if (clipped.top || clipped.bottom || clipped.left || clipped.right) clips.push(clipped);
          }
          anc = anc.parentElement;
        }
        return {
          fv: el.matches(':focus-visible'),
          outlineStyle: cs.outlineStyle,
          outlineWidth: cs.outlineWidth,
          outlineOffset: cs.outlineOffset,
          outlineColor: cs.outlineColor,
          selfBg: findOpaqueBg(el),
          parentBg: findOpaqueBg(el.parentElement),
          clips
        };
      });
      const outRgb = parseRgbCss(raw.outlineColor);
      const refBg = (parseFloat(raw.outlineOffset) || 0) < 0 ? raw.selfBg : raw.parentBg;
      const ratio = contrastRatioRawRgb(outRgb, parseRgbCss(refBg));
      return { ...raw, refBg, ratio };
    };

    for (const theme of ['sepia', 'claro', 'escuro']) {
      await page.locator(`[data-theme-btn="${theme}"]`).click();
      await page.waitForTimeout(60);
      for (const t of targets) {
        const res = await measureFocus(page, t.sel);
        expect(res.fv, `${theme} ${t.label} :focus-visible`).toBe(true);
        expect(res.ratio, `${theme} ${t.label} (${res.outlineColor} vs ${res.refBg})`).toBeGreaterThanOrEqual(3.0);
        expect(res.clips, `${theme} ${t.label} desktop clip`).toEqual([]);
      }
    }

    // Mobile 360x800: conferir ausência de recorte no contorno de foco
    await page.setViewportSize({ width: 360, height: 800 });
    await page.evaluate(() => document.body.classList.remove('mobile-reading'));
    for (const sel of ['.trail-chip.active', '.trail-chip:not(.active)', '#tab-poemas', '.potd-card', '.poem-item.active', '#btn-apply-update']) {
      const res = await measureFocus(page, sel);
      expect(res.ratio, `mobile-360 ${sel}`).toBeGreaterThanOrEqual(3.0);
      expect(res.clips, `mobile-360 ${sel} clip`).toEqual([]);
    }

    await context.close();
  });

  async function waitForScrollStable(page, timeoutMs = 3000) {
    return page.evaluate(async (maxMs) => {
      const start = performance.now();
      let lastY = window.scrollY;
      let stableFrames = 0;
      while (performance.now() - start < maxMs) {
        await new Promise((r) => requestAnimationFrame(r));
        const curY = window.scrollY;
        if (Math.abs(curY - lastY) < 0.5) {
          stableFrames += 1;
          if (stableFrames >= 12) break;
        } else {
          stableFrames = 0;
          lastY = curY;
        }
      }
      return Math.round(window.scrollY);
    }, timeoutMs);
  }

  async function measureHighlightPanelGeometry(page) {
    return page.evaluate(() => {
      const topbar = document.querySelector('.topbar')?.getBoundingClientRect();
      const toolbar = document.querySelector('.reader-toolbar')?.getBoundingClientRect();
      const panel = document.getElementById('verse-highlight-panel')?.getBoundingClientRect();
      const sel = document.getElementById('verse-select')?.getBoundingClientRect();
      const prev = document.getElementById('verse-highlight-preview')?.getBoundingClientRect();
      const btn = document.getElementById('btn-toggle-verse-highlight')?.getBoundingClientRect();
      const topbarBottom = topbar && topbar.height > 0 ? Math.max(0, topbar.bottom) : 0;
      const toolbarBottom = toolbar && toolbar.height > 0 ? Math.max(0, toolbar.bottom) : 0;
      const stickyBottom = Math.max(topbarBottom, toolbarBottom);
      const cx = btn ? btn.left + btn.width / 2 : -1;
      const cy = btn ? btn.top + btn.height / 2 : -1;
      const hitEl = btn && btn.width > 0 && btn.height > 0 ? document.elementFromPoint(cx, cy) : null;
      return {
        scrollY: Math.round(window.scrollY),
        innerHeight: window.innerHeight,
        stickyBottom: Math.round(stickyBottom),
        panelTop: panel ? panel.top : -99999,
        panelBottom: panel ? panel.bottom : -99999,
        selTop: sel ? sel.top : -99999,
        selBottom: sel ? sel.bottom : -99999,
        prevTop: prev ? prev.top : -99999,
        prevBottom: prev ? prev.bottom : -99999,
        prevText: document.getElementById('verse-highlight-preview')?.textContent || '',
        btnTop: btn ? btn.top : -99999,
        btnBottom: btn ? btn.bottom : -99999,
        cx,
        cy,
        hitId: hitEl?.id || null,
        activeId: document.activeElement?.id || null,
        highlightsRaw: localStorage.getItem('pasargada_highlights_v2')
      };
    });
  }

  function assertPanelAccessible(g, label) {
    expect(g.panelTop, `${label} panelTop >= stickyBottom`).toBeGreaterThanOrEqual(g.stickyBottom - 0.5);
    expect(g.selTop, `${label} selTop >= stickyBottom`).toBeGreaterThanOrEqual(g.stickyBottom - 0.5);
    expect(g.prevTop, `${label} prevTop >= stickyBottom`).toBeGreaterThanOrEqual(g.stickyBottom - 0.5);
    expect(g.prevBottom, `${label} prevBottom <= innerHeight`).toBeLessThanOrEqual(g.innerHeight + 0.5);
    expect(g.btnTop, `${label} btnTop >= stickyBottom`).toBeGreaterThanOrEqual(g.stickyBottom - 0.5);
    expect(g.btnBottom, `${label} btnBottom <= innerHeight`).toBeLessThanOrEqual(g.innerHeight + 0.5);
    expect(g.hitId, `${label} elementFromPoint hit`).toBe('btn-toggle-verse-highlight');
  }

  test('@aceite-P08 painel Grifar versos mantém posição, prévia e alvo de toque acessíveis no verso 211 em 360x800 e 320x640', async ({ browser }) => {
    for (const vp of [{ width: 360, height: 800 }, { width: 320, height: 640 }]) {
      for (const reduced of [true, false]) {
        const ctx = await browser.newContext({ viewport: vp, hasTouch: true, locale: 'pt-BR', serviceWorkers: 'block' });
        const page = await ctx.newPage();
        await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
        await page.goto('./');
        await waitForCatalog(page, '330');

        await page.locator(`.poem-item[data-poem-id="${LONG_POEM_211}"]`).click();
        await expect(page.locator('.verse-line')).toHaveCount(211);
        await waitForScrollStable(page);

        await page.locator('#btn-highlight-tool').click();
        await waitForScrollStable(page);
        const before = await measureHighlightPanelGeometry(page);
        assertPanelAccessible(before, `${vp.width}x${vp.height} reduced=${reduced} BEFORE`);

        // Seleciona verso 211 (índice 210) e mede ANTES de qualquer ação que possa reposicionar
        await page.locator('#verse-select').selectOption('210');
        await waitForScrollStable(page);
        if (!reduced) await page.waitForTimeout(400);
        const after = await measureHighlightPanelGeometry(page);

        expect(after.scrollY, `${vp.width}x${vp.height} reduced=${reduced} scrollY inalterado`).toBe(before.scrollY);
        expect(after.activeId, `${vp.width}x${vp.height} reduced=${reduced} foco permanece no select`).toBe('verse-select');
        expect(after.prevText).toContain('Verso 211:');
        expect(after.highlightsRaw, 'troca de opção não grava grifo').toBeNull();
        expect(await page.locator('.verse-line[data-verse-idx="210"]').evaluate((el) => el.classList.contains('verse-preview-active'))).toBe(true);
        assertPanelAccessible(after, `${vp.width}x${vp.height} reduced=${reduced} AFTER-v211`);

        if (reduced) {
          // Confirma por toque real na coordenada medida (sem locator.click)
          await page.touchscreen.tap(after.cx, after.cy);
          await expect(page.locator('#btn-toggle-verse-highlight')).toHaveAttribute('aria-pressed', 'true');
          await expect(page.locator('.verse-line[data-verse-idx="210"]')).toHaveClass(/highlighted/);
          const hl = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlights_v2') || '{}'));
          expect(hl[LONG_POEM_211]).toEqual([210]);

          // Recarrega e confirma persistência em Salvos
          await page.reload();
          await waitForCatalog(page, '330');
          await page.locator('.nav-tab[data-tab="favoritos"]').click();
          await page.locator('[data-saved-sub="grifos"]').click();
          await expect(page.locator('.quote-item')).toContainText('Epistola a Marilia');

          // Reabre poema e testa reabertura do painel com verso 211 ainda selecionado
          await page.locator('.quote-item').first().click();
          await page.locator('#btn-highlight-tool').click();
          await waitForScrollStable(page);
          await page.locator('#verse-select').selectOption('210');
          await page.locator('#btn-close-highlight-panel').click();
          await page.locator('#btn-highlight-tool').click();
          await waitForScrollStable(page);
          const reopen = await measureHighlightPanelGeometry(page);
          expect(reopen.prevText).toContain('Verso 211:');
          assertPanelAccessible(reopen, `${vp.width}x${vp.height} REOPEN-v211`);

          // Remove o grifo pelo painel
          await page.touchscreen.tap(reopen.cx, reopen.cy);
          await expect(page.locator('#btn-toggle-verse-highlight')).toHaveAttribute('aria-pressed', 'false');
          const hlAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlights_v2') || '{}'));
          expect(hlAfter[LONG_POEM_211]).toBeUndefined();
          await page.locator('#btn-close-highlight-panel').click();

          // Abertura a partir do meio da obra (scrollY = 3000)
          await page.evaluate(() => window.scrollTo(0, 3000));
          await waitForScrollStable(page);
          await page.locator('#btn-highlight-tool').click();
          await waitForScrollStable(page);
          const midOpen = await measureHighlightPanelGeometry(page);
          assertPanelAccessible(midOpen, `${vp.width}x${vp.height} MID-OPEN`);
          await page.locator('#btn-close-highlight-panel').click();

          // Poema curto mantém foco e geometria intactos
          await page.locator('#btn-mobile-back').click();
          await page.locator('#tab-poemas').click();
          await page.locator(`.poem-item[data-poem-id="${SHORT_GLOSS_POEM}"]`).click();
          await page.locator('#btn-highlight-tool').click();
          await waitForScrollStable(page);
          await page.locator('#verse-select').selectOption('2');
          await waitForScrollStable(page);
          const shortGeo = await measureHighlightPanelGeometry(page);
          expect(shortGeo.activeId).toBe('verse-select');
          expect(shortGeo.prevText).toContain('Verso 3:');
          assertPanelAccessible(shortGeo, `${vp.width}x${vp.height} SHORT-POEM`);
        }

        await ctx.close();
      }
    }
  });

  test('@aceite-P08 painel Grifar versos mantém posição em desktop 1280x800, confirma via Tab+Espaço/Enter e abre do meio da obra', async ({ browser }) => {
    for (const reduced of [true, false]) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'pt-BR', serviceWorkers: 'block' });
      const page = await ctx.newPage();
      await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
      await page.goto('./');
      await waitForCatalog(page, '330');

      await page.locator(`.poem-item[data-poem-id="${LONG_POEM_211}"]`).click();
      await expect(page.locator('.verse-line')).toHaveCount(211);
      await waitForScrollStable(page);

      await page.locator('#btn-highlight-tool').click();
      await waitForScrollStable(page);
      const before = await measureHighlightPanelGeometry(page);
      assertPanelAccessible(before, `1280x800 reduced=${reduced} BEFORE`);

      // Seleciona verso 211 e valida antes de qualquer ação reposicionadora
      await page.locator('#verse-select').selectOption('210');
      await waitForScrollStable(page);
      if (!reduced) await page.waitForTimeout(400);
      const after = await measureHighlightPanelGeometry(page);

      expect(after.scrollY, `1280x800 reduced=${reduced} scrollY inalterado`).toBe(before.scrollY);
      expect(after.activeId, `1280x800 reduced=${reduced} foco permanece no select`).toBe('verse-select');
      expect(after.prevText).toContain('Verso 211:');
      expect(after.highlightsRaw).toBeNull();
      assertPanelAccessible(after, `1280x800 reduced=${reduced} AFTER-v211`);

      if (reduced) {
        // Confirma via sequência nativa Tab + Space
        await page.keyboard.press('Tab');
        await expect(page.locator('#btn-toggle-verse-highlight')).toBeFocused();
        await page.keyboard.press('Space');
        await expect(page.locator('#btn-toggle-verse-highlight')).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('.verse-line[data-verse-idx="210"]')).toHaveClass(/highlighted/);

        await page.reload();
        await waitForCatalog(page, '330');
        await page.locator('.nav-tab[data-tab="favoritos"]').click();
        await page.locator('[data-saved-sub="grifos"]').click();
        await expect(page.locator('.quote-item')).toContainText('Epistola a Marilia');
        await page.locator('.quote-item').first().click();

        // Abertura do painel a partir do meio da obra
        await page.evaluate(() => window.scrollTo(0, 3000));
        await waitForScrollStable(page);
        await page.locator('#btn-highlight-tool').click();
        await waitForScrollStable(page);
        const midOpen = await measureHighlightPanelGeometry(page);
        assertPanelAccessible(midOpen, '1280x800 MID-OPEN');

        // Reabertura com verso 211 selecionado e remoção via Tab + Enter
        await page.locator('#verse-select').selectOption('210');
        await page.locator('#btn-close-highlight-panel').click();
        await page.locator('#btn-highlight-tool').click();
        await waitForScrollStable(page);
        const reopen = await measureHighlightPanelGeometry(page);
        expect(reopen.prevText).toContain('Verso 211:');
        assertPanelAccessible(reopen, '1280x800 REOPEN-v211');
        await page.keyboard.press('Tab');
        await expect(page.locator('#btn-toggle-verse-highlight')).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.locator('#btn-toggle-verse-highlight')).toHaveAttribute('aria-pressed', 'false');
        const hlAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('pasargada_highlights_v2') || '{}'));
        expect(hlAfter[LONG_POEM_211]).toBeUndefined();
      }

      await ctx.close();
    }
  });
});
