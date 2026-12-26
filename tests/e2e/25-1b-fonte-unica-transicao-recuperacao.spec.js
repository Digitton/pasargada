import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetServer, setServerState, waitForCatalog, ensureControlledSW, seedStorage, getAllStorage } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const REF_PATH = path.join(REPO_ROOT, 'docs/campanhas/ONDA-01B/referencia-v0.4.1.json');

test.describe('25 — Subcampanha 1B.3: Fonte Única, Transições, Compatibilidade e Recuperação', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@aceite-1B3 igualdade exata dos 330 IDs e 18 autores vs referencia-v0.4.1.json sem BUILTIN_POEMS', async ({ page }) => {
    const refData = JSON.parse(fs.readFileSync(REF_PATH, 'utf8'));
    const refIds = refData.obras.map((o) => o.id).sort();

    await page.goto('./');
    await waitForCatalog(page, '330');
    await expect(page.locator('#count-autores')).toHaveText('18');

    const loaded = await page.evaluate(async () => {
      const html = await fetch('./index.html').then((r) => r.text());
      const cat = await fetch('./poemas.json').then((r) => r.json());
      return {
        hasBuiltin: /^\s*const BUILTIN_POEMS\s*=/m.test(html),
        ids: cat.map((p) => p.id),
        authors: Array.from(new Set(cat.map((p) => p.autor))).sort(),
        multiEditionCount: cat.filter((p) => Array.isArray(p.edicoes) && p.edicoes.length === 2).length
      };
    });

    expect(loaded.hasBuiltin).toBe(false);
    expect(loaded.ids).toHaveLength(330);
    expect(loaded.ids.slice().sort()).toEqual(refIds);
    expect(loaded.authors).toHaveLength(18);
    expect(loaded.multiEditionCount).toBe(3);

    // E-06: ambas as variantes de Camões preservadas separadamente
    expect(loaded.ids).toContain('luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver');
    expect(loaded.ids).toContain('luis-de-camoes-amor-he-hum-fogo-que-arde-sem-se-ver');
    // Mário e Oswald preservados no catálogo oficial único
    expect(loaded.authors).toContain('Mário de Andrade');
    expect(loaded.authors).toContain('Oswald de Andrade');
  });

  test('@aceite-1B4 transição direta v0.4.0/v0.4.1 -> 0.5.0 recupera grifo legado via referência offline e marca hash não verificável como pendente_revisao', async ({ page }) => {
    const overlapId = 'goncalves-dias-cancao-do-exilio';
    const otherId = 'luis-de-camoes-a-chaga-que-senhora-me-fizestes';

    await seedStorage(page, {
      pasargada_favorites_v1: [overlapId],
      pasargada_highlights_v2: {
        [overlapId]: [2],
        [otherId]: [1]
      },
      pasargada_notes_v1: {
        [overlapId]: 'Anotação preservada de v0.4.1'
      },
      // Apenas otherId possui hash não verificável em migration_meta; overlapId está só por índice
      pasargada_migration_meta_v1: {
        versao: 1,
        esquema_ids: '0.4.1',
        poemas: {
          [otherId]: {
            titulo: 'A chaga que, Senhora, me fizestes',
            autor: 'Luís de Camões',
            versao_texto: 'fnv1a32:deadbeef'
          }
        },
        grifos: []
      }
    }, '330');

    const migrationInfo = await page.evaluate(() => ({
      records: JSON.parse(localStorage.getItem('pasargada_highlight_records_v1') || '[]'),
      migState: JSON.parse(localStorage.getItem('pasargada_migration_state_v1') || '{}'),
      notes: JSON.parse(localStorage.getItem('pasargada_notes_v1') || '{}')
    }));

    const overlapRec = migrationInfo.records.find((r) => r.obra_id === overlapId && r.indice_original === 2);
    expect(overlapRec).toBeTruthy();
    expect(overlapRec.texto_original).toBe('As aves, que aqui gorjeiam,');
    expect(overlapRec.edicao_id).toBe('primeiros-cantos-1846-atualizada');
    expect(['ancorado', 'reancorado']).toContain(overlapRec.estado);

    const otherRec = migrationInfo.records.find((r) => r.obra_id === otherId && r.indice_original === 1);
    expect(otherRec).toBeTruthy();
    expect(otherRec.texto_original).toBeNull();
    expect(otherRec.estado).toBe('pendente_revisao');

    expect(migrationInfo.migState.concluida_em).toBeTruthy();
    expect(migrationInfo.migState.pendentes).toBeGreaterThanOrEqual(1);
    expect(migrationInfo.notes[overlapId]).toBe('Anotação preservada de v0.4.1');

    // Alerta de grifos pendentes aparece na barra e na aba Salvos
    await expect(page.locator('#storage-alert')).toContainText('grifo(s) preservado(s) aguardando revisão');
    await page.locator('.nav-tab[data-tab="favoritos"]').click();
    await page.locator('[data-saved-sub="grifos"]').click();
    await expect(page.locator('#list-container')).toContainText('Pendente de revisão');
  });

  test('@aceite-1B4 compatibilidade com backups v1 e v2 (com/sem contexto_migracao) em Mesclar e Substituir', async ({ page }) => {
    const camoesId = 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver';
    await page.goto('./');
    await waitForCatalog(page, '330');

    // Estado local inicial com poema pessoal colidindo com oficial e favorito/nota pré-existentes
    await seedStorage(page, {
      pasargada_favorites_v1: ['poema-local-orfao'],
      pasargada_notes_v1: { 'poema-local-orfao': 'Nota local órfã' },
      pasargada_custom_poems_v1: [{
        autor: 'Luís de Camões',
        titulo: 'Amor é fogo que arde sem se ver',
        texto: 'Versão pessoal legada em colisão'
      }],
      pasargada_removed_poems_v1: [{
        removido_em: new Date().toISOString(),
        poema: { id: 'pessoal-lixeira-local', autor: 'Autor Lixeira', titulo: 'Da Lixeira', texto: 'Verso guardado' }
      }],
      pasargada_theme_v2: 'sepia'
    }, '331');

    // 1. Backup legado v1 em modo Mesclar: preserva órfão local, lixeira, colisão e prefs
    const backupV1 = {
      versao: 1,
      favoritos: [camoesId],
      grifos: { [camoesId]: [0] },
      anotacoes: { [camoesId]: 'Nota vinda do backup v1' }
    };
    await page.locator('#btn-data-modal').click();
    await page.locator('#restore-paste-input').fill(JSON.stringify(backupV1));
    await page.locator('#btn-restore-analyze').click();
    await expect(page.locator('#restore-preview')).toBeVisible();
    await page.locator('#btn-restore-apply').click();
    await expect(page.locator('#restore-message')).toContainText('Restauração concluída');

    const afterV1 = await getAllStorage(page);
    expect(JSON.parse(afterV1.pasargada_favorites_v1)).toEqual(expect.arrayContaining(['poema-local-orfao', camoesId]));
    expect(JSON.parse(afterV1.pasargada_notes_v1)['poema-local-orfao']).toBe('Nota local órfã');
    expect(JSON.parse(afterV1.pasargada_notes_v1)[camoesId]).toBe('Nota vinda do backup v1');
    expect(JSON.parse(afterV1.pasargada_removed_poems_v1)).toHaveLength(1);
    expect(JSON.parse(afterV1.pasargada_custom_poems_v1)).toHaveLength(1);

    // 2. Backup v2 sem contexto_migracao em modo Substituir com confirmação explícita
    const backupV2NoMeta = {
      formato: 'pasargada-backup',
      versao_esquema: 2,
      app: 'Pasárgada',
      app_versao: '0.4.1',
      exportado_em: new Date().toISOString(),
      dados: {
        preferencias: { tema: 'escuro', tamanho_fonte_idx: 2, entrelinha_idx: 1, glossario_ativo: true },
        favoritos: ['goncalves-dias-cancao-do-exilio', 'orfao-v2'],
        grifos: { 'goncalves-dias-cancao-do-exilio': [0] },
        anotacoes: { 'orfao-v2': 'Anotação órfã v2' },
        poemas_pessoais: [],
        poemas_removidos: []
      }
    };
    await page.locator('#restore-paste-input').fill(JSON.stringify(backupV2NoMeta));
    await page.locator('#btn-restore-analyze').click();
    await page.locator('input[name="restore-mode"][value="replace"]').check();
    await page.locator('#restore-confirm-replace').check();
    await page.locator('#btn-restore-apply').click();
    await expect(page.locator('#restore-message')).toContainText('Restauração concluída');

    const afterV2 = await getAllStorage(page);
    expect(JSON.parse(afterV2.pasargada_theme_v2)).toBe('escuro');
    expect(JSON.parse(afterV2.pasargada_favorites_v1)).toEqual(expect.arrayContaining(['goncalves-dias-cancao-do-exilio', 'orfao-v2']));
    expect(JSON.parse(afterV2.pasargada_notes_v1)['orfao-v2']).toBe('Anotação órfã v2');
  });

  test('@aceite-1B4 evento storage de aba antiga (pasargada_highlights_v2) não descarta registros estruturados de outra edição', async ({ page }) => {
    const poemId = 'goncalves-dias-cancao-do-exilio';
    await seedStorage(page, {
      pasargada_highlight_records_v1: [
        {
          chave: `${poemId}::primeiros-cantos-1846-historica#0`,
          obra_id: poemId,
          edicao_id: 'primeiros-cantos-1846-historica',
          versao_texto: 'fnv1a32:00000001',
          indice_original: 0,
          indice_atual: 0,
          texto_original: 'Minha terra tem palmeiras,',
          estado: 'outra_edicao',
          criado_em: '2026-12-26T00:00:00.000Z'
        }
      ],
      pasargada_highlights_v2: { [poemId]: [0] }
    }, '330');

    // Simula aba antiga (v0.4.1) escrevendo apenas pasargada_highlights_v2
    await page.evaluate((id) => {
      const nextVal = JSON.stringify({ [id]: [2] });
      localStorage.setItem('pasargada_highlights_v2', nextVal);
      window.dispatchEvent(new StorageEvent('storage', {
        key: 'pasargada_highlights_v2',
        newValue: nextVal
      }));
    }, poemId);

    // Verifica via UI (aba Salvos -> Versos Grifados) e exportação de backup que ambos foram preservados em memória
    await page.locator('.nav-tab[data-tab="favoritos"]').click();
    await page.locator('[data-saved-sub="grifos"]').click();
    await expect(page.locator('#list-container')).toContainText('Outra edição');
    await expect(page.locator('#list-container')).toContainText('As aves, que aqui gorjeiam,');
    await page.locator('#btn-data-modal').click();
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-export-backup').click()
    ]);
    const exported = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    expect(exported.dados.grifos_detalhados.some((r) => r.edicao_id === 'primeiros-cantos-1846-historica' && r.estado === 'outra_edicao')).toBe(true);
    expect(exported.dados.grifos_detalhados.some((r) => r.indice_original === 2)).toBe(true);
  });

  test('@aceite-1B3 indisponibilidade do catálogo (HTTP 503) preserva dados pessoais, exibe #btn-retry-catalog e recupera 330 poemas', async ({ browser, request }) => {
    const context = await browser.newContext({ locale: 'pt-BR', serviceWorkers: 'block' });
    const page = await context.newPage();
    await page.goto('./');
    await waitForCatalog(page, '330');
    await page.evaluate(() => {
      localStorage.setItem('pasargada_favorites_v1', JSON.stringify(['goncalves-dias-cancao-do-exilio']));
      localStorage.setItem('pasargada_notes_v1', JSON.stringify({ 'goncalves-dias-cancao-do-exilio': 'Nota segura durante 503' }));
    });

    await setServerState(request, { variants: ['catalog-unavailable'] });
    await page.reload();

    await expect(page.locator('#catalog-error-banner')).toBeVisible();
    await expect(page.locator('#btn-retry-catalog')).toBeVisible();
    await expect(page.locator('#storage-alert')).toContainText('Não foi possível carregar o catálogo');
    await expect(page.locator('#count-poemas')).toHaveText('0');
    await expect(page.locator('#count-favoritos')).toHaveText('1');

    // Dados pessoais intactos no localStorage
    const stDuring503 = await getAllStorage(page);
    expect(JSON.parse(stDuring503.pasargada_favorites_v1)).toContain('goncalves-dias-cancao-do-exilio');
    expect(JSON.parse(stDuring503.pasargada_notes_v1)['goncalves-dias-cancao-do-exilio']).toBe('Nota segura durante 503');

    // Restaura servidor e clica no botão de recarregamento explícito
    await resetServer(request);
    await page.locator('#btn-retry-catalog').click();
    await waitForCatalog(page, '330');
    await expect(page.locator('#count-autores')).toHaveText('18');
    await expect(page.locator('#catalog-error-banner')).toHaveCount(0);
    await expect(page.locator('#count-favoritos')).toHaveText('1');
    await context.close();
  });

  test('@aceite-1B3 @aceite-P04 recarga 100% offline com SW pasargada-app-0.5.0-1 carrega 330 poemas, 18 autores e fontes locais', async ({ browser, request }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();

    await ensureControlledSW(page);
    const cachesBefore = await page.evaluate(() => caches.keys());
    expect(cachesBefore).toContain('pasargada-app-0.5.0-1');

    await setServerState(request, { offline: true });
    await context.setOffline(true);

    await page.reload();
    await waitForCatalog(page, '330');
    await expect(page.locator('#count-autores')).toHaveText('18');

    const loadedFamilies = await page.evaluate(async () => {
      await Promise.allSettled([
        document.fonts.load('400 21px "EB Garamond"'),
        document.fonts.load('400 14px "Inter"'),
        document.fonts.load('400 16px "Lora"')
      ]);
      await document.fonts.ready;
      const set = new Set();
      document.fonts.forEach((f) => {
        if (f.status === 'loaded') set.add(f.family.replace(/['"]/g, ''));
      });
      return Array.from(set);
    });
    expect(loadedFamilies).toEqual(expect.arrayContaining(['EB Garamond', 'Inter', 'Lora']));
    await context.close();
  });
});
