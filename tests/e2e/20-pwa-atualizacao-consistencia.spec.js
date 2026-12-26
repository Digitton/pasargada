import { test, expect } from '@playwright/test';
import {
  resetServer,
  setServerState,
  waitForCatalog,
  ensureControlledSW,
  seedStorage,
  installFaultInjector,
  getAllStorage
} from './helpers.mjs';

test.describe('20 — Subcampanha 1C: Atualização Segura, Consistência, Múltiplas Abas e Proteção de Dados', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@aceite-P06 transição da versão antiga (legacy-index + legacy-sw) para 0.5.0 preserva cache alheio e dados pessoais', async ({ page, request }) => {
    await setServerState(request, { variants: ['legacy-index', 'legacy-sw'] });
    await page.goto('./');
    await waitForCatalog(page, '330');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await waitForCatalog(page, '330');

    // Cria dados pessoais e cache de outro aplicativo sob a versão legada
    await page.evaluate(async () => {
      localStorage.setItem('pasargada_favorites_v1', JSON.stringify(['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']));
      localStorage.setItem('pasargada_notes_v1', JSON.stringify({ 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver': 'Nota antes da migração 1C' }));
      localStorage.setItem('pasargada_theme_v2', JSON.stringify('escuro'));
      const foreign = await caches.open('outro-app-legado');
      await foreign.put('/outro-app/info.json', new Response('{"ok":true}'));
    });

    // Servidor passa a servir a nova versão 0.5.0 (sem variants)
    await resetServer(request);
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });

    await expect.poll(async () => page.evaluate(() => caches.keys())).toContain('pasargada-app-0.5.0-1');
    await expect.poll(async () => page.evaluate(() => caches.keys())).not.toContain('pasargada-v4');

    const cachesAfter = await page.evaluate(() => caches.keys());
    expect(cachesAfter).toContain('outro-app-legado');

    await page.reload();
    await waitForCatalog(page, '330');
    expect(await page.locator('meta[name="pasargada-app-version"]').getAttribute('content')).toBe('0.5.0');
    const st = await getAllStorage(page);
    expect(JSON.parse(st.pasargada_favorites_v1)).toEqual(['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']);
    expect(JSON.parse(st.pasargada_notes_v1)['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']).toBe('Nota antes da migração 1C');
    expect(JSON.parse(st.pasargada_theme_v2)).toBe('escuro');
  });

  test('@aceite-P06 falha de rede/HTTP durante atualização preserva versão anterior funcional sem cache parcial', async ({ browser, request }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();

    await ensureControlledSW(page);

    // Simula falha HTTP 500 em uma fonte durante tentativa de atualização para 0.5.0-2
    await setServerState(request, { variants: ['sw-bump', 'fail-font'] });
    const updateFailed = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
      await new Promise((r) => setTimeout(r, 800));
      return {
        caches: await caches.keys(),
        hasWaiting: Boolean(reg.waiting)
      };
    });

    expect(updateFailed.caches).toContain('pasargada-app-0.5.0-1');
    expect(updateFailed.caches).not.toContain('pasargada-app-0.5.0-2');
    expect(updateFailed.hasWaiting).toBe(false);

    // App anterior continua funcionando 100% offline
    await setServerState(request, { offline: true });
    await context.setOffline(true);
    await page.reload();
    await waitForCatalog(page, '330');
    await expect(page.locator('.poem-title')).toHaveText('Amor é fogo que arde sem se ver');
    await context.close();
  });

  test('@aceite-P06 rejeita instalação com HTML/SW incompatíveis e alerta catálogo incompatível sem perder poemas', async ({ browser, request }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();

    await ensureControlledSW(page);

    // 1. HTML versão 9.9.9 incompatível com SW 0.5.0-2 -> aborta install e mantém 0.5.0-1
    await setServerState(request, { variants: ['sw-bump', 'html-version-mismatch'] });
    const mismatchRes = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
      await new Promise((r) => setTimeout(r, 800));
      return {
        caches: await caches.keys(),
        hasWaiting: Boolean(reg.waiting)
      };
    });
    expect(mismatchRes.caches).toContain('pasargada-app-0.5.0-1');
    expect(mismatchRes.caches).not.toContain('pasargada-app-0.5.0-2');
    expect(mismatchRes.hasWaiting).toBe(false);
    await context.close();

    // 2. Sem SW: servidor retorna catálogo incompatível -> alerta visível e recuperação explícita
    const ctx2 = await browser.newContext({ locale: 'pt-BR', serviceWorkers: 'block' });
    const p2 = await ctx2.newPage();
    await setServerState(request, { variants: ['catalog-incompatible'] });
    await p2.goto('./');
    await expect(p2.locator('#storage-alert')).toContainText('Catálogo incompatível');
    await expect(p2.locator('#count-poemas')).toHaveText('0');
    await expect(p2.locator('#btn-retry-catalog')).toBeVisible();
    await ctx2.close();
  });

  test('@aceite-P06 múltiplas abas abertas: aba que confirmou recarrega; segunda aba não recarrega sozinha e preserva dados', async ({ browser, request }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    const tab1 = await context.newPage();
    await ensureControlledSW(tab1);

    await seedStorage(tab1, {
      pasargada_favorites_v1: ['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver'],
      pasargada_highlights_v2: { 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver': [0, 1] },
      pasargada_notes_v1: { 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver': 'Nota preservada entre abas' },
      pasargada_custom_poems_v1: [{ autor: 'Autor Teste 1C', titulo: 'Poema Pessoal 1C', texto: 'Verso único' }],
      pasargada_theme_v2: 'sepia'
    }, '331');

    const tab2 = await context.newPage();
    await tab2.goto('./');
    await waitForCatalog(tab2, '331');
    await tab2.evaluate(() => { window.__tab2NoReload = 'alive'; });

    await setServerState(request, { variants: ['sw-bump', 'index-b', 'catalog-marker'] });
    await tab1.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });

    await expect(tab1.locator('#update-banner')).toHaveClass(/visible/);
    await tab1.locator('#btn-apply-update').click();

    await expect.poll(async () => tab1.locator('meta[name="pasargada-test-build"]').count()).toBe(1);
    await waitForCatalog(tab1, '332');

    // Aba 2 NÃO pode ter recarregado automaticamente e deve avisar usuário
    expect(await tab2.evaluate(() => window.__tab2NoReload)).toBe('alive');
    await expect(tab2.locator('#update-banner')).toHaveClass(/visible/);
    await expect(tab2.locator('#update-banner-text')).toContainText('Nova versão ativada');

    // Dados pessoais integralmente preservados
    const st = await getAllStorage(tab1);
    expect(JSON.parse(st.pasargada_favorites_v1)).toEqual(['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']);
    expect(JSON.parse(st.pasargada_highlights_v2)['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']).toEqual([0, 1]);
    expect(JSON.parse(st.pasargada_notes_v1)['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']).toBe('Nota preservada entre abas');
    expect(JSON.parse(st.pasargada_custom_poems_v1)).toHaveLength(1);
    await context.close();
  });

  test('@aceite-P06 bloqueia recarga via banner quando há anotação não salva ou restauração ativa em outra aba', async ({ browser, request }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    await installFaultInjector(context);
    const page = await context.newPage();
    await ensureControlledSW(page);

    await setServerState(request, { variants: ['sw-bump'] });
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });
    await expect(page.locator('#update-banner')).toHaveClass(/visible/);

    // 1. Anotação não salva em memória -> clicar Atualizar agora NÃO recarrega
    await page.evaluate(() => {
      window.__faultPlan = {
        shouldFail: (key) => key === 'pasargada_notes_v1'
          ? new DOMException('QuotaExceededError', 'QuotaExceededError')
          : null
      };
    });
    await page.locator('#poem-note-textarea').fill('Anotação protegida durante atualização');
    await expect(page.locator('#notes-status')).toContainText('Não salvo');

    await page.locator('#btn-apply-update').click();
    await expect(page.locator('#toast')).toContainText('anotações não salvas');
    await expect(page.locator('#poem-note-textarea')).toHaveValue('Anotação protegida durante atualização');

    // Salva a nota e simula lock de restauração ativa em outra aba -> também bloqueia
    await page.evaluate(() => { window.__faultPlan = null; });
    await page.locator('#btn-retry-note').click();
    await expect(page.locator('#notes-status')).toContainText('Salvo no dispositivo');

    await page.evaluate(() => {
      localStorage.setItem('pasargada_restore_journal_v1', JSON.stringify({
        versao: 1,
        id: 'j-ativa',
        aba: 'outra-aba-restaurando',
        iniciado_em: Date.now(),
        estado: 'pendente',
        snapshot: {},
        alvo: {}
      }));
    });
    await page.locator('#btn-apply-update').click();
    await expect(page.locator('#toast')).toContainText('restauração de dados');
    await context.close();
  });
});
