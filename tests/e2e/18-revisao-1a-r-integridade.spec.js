import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import {
  resetServer,
  setServerState,
  waitForCatalog,
  seedStorage,
  installFaultInjector,
  getAllStorage
} from './helpers.mjs';

test.describe('18 — Revisão 1A-R: Integridade, Lixeira, Metadados, Colisões e Legado', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@regressao-1AR exporta e restaura backup grande (~1.5 MiB UTF-8) em contexto limpo', async ({ browser, page }) => {
    const chunk = 'Verso acentuado — coração, saudade, poesia. '.repeat(2000); // ~88 KB (< MAX_NOTE_LEN=100k)
    const notesMap = {};
    for (let i = 0; i < 16; i++) {
      notesMap[`poema-grande-${i}`] = `[${i}] ${chunk}`;
    }
    await seedStorage(page, {
      pasargada_favorites_v1: ['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver'],
      pasargada_notes_v1: notesMap
    });

    await page.locator('#btn-data-modal').click();
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-export-backup').click()
    ]);
    const dlPath = await dl.path();
    const raw = fs.readFileSync(dlPath, 'utf8');
    expect(Buffer.byteLength(raw, 'utf8')).toBeGreaterThan(1_200_000);

    const ctx2 = await browser.newContext();
    const p2 = await ctx2.newPage();
    await p2.goto('./');
    await waitForCatalog(p2, '330');
    await p2.locator('#btn-data-modal').click();
    await p2.locator('#restore-file-input').setInputFiles(dlPath);
    await expect(p2.locator('#restore-preview')).toBeVisible();
    await p2.locator('#btn-restore-apply').click();
    await expect(p2.locator('#restore-message')).toContainText('Restauração concluída');

    const st2 = await getAllStorage(p2);
    const restoredNotes = JSON.parse(st2.pasargada_notes_v1);
    expect(Object.keys(restoredNotes)).toHaveLength(16);
    expect(restoredNotes['poema-grande-0']).toBe(notesMap['poema-grande-0']);
    expect(restoredNotes['poema-grande-15']).toBe(notesMap['poema-grande-15']);
    await ctx2.close();
  });

  test('@regressao-1AR bloqueia restauração quando resultado pós-mesclagem excede limites de validação', async ({ page }) => {
    const existing = Array.from({ length: 1500 }, (_, i) => ({
      autor: `Autor Local ${i}`,
      titulo: `Poema Local ${i}`,
      texto: `Texto local ${i}`
    }));
    const incoming = Array.from({ length: 600 }, (_, i) => ({
      autor: `Autor Novo ${i}`,
      titulo: `Poema Novo ${i}`,
      texto: `Texto novo ${i}`
    }));

    await seedStorage(page, {
      pasargada_custom_poems_v1: existing
    }, '1830');

    const before = await getAllStorage(page);
    await page.locator('#btn-data-modal').click();
    await page.locator('#restore-paste-input').fill(JSON.stringify({
      formato: 'pasargada-backup',
      versao_esquema: 2,
      app: 'Pasárgada',
      dados: { poemas_pessoais: incoming }
    }));
    await page.locator('#btn-restore-analyze').click();

    await expect(page.locator('#restore-preview-content')).toContainText('excede os limites de validação');
    await expect(page.locator('#restore-preview-content')).toContainText('2000');
    await expect(page.locator('#btn-restore-apply')).toBeDisabled();
    expect(await getAllStorage(page)).toEqual(before);
  });

  test('@regressao-1AR preserva lixeira no backup v2, faz mesclagem FIFO 20 e avisa falha parcial ao restaurar', async ({ context, page }) => {
    const makeRemoved = (n, iso) => ({
      poema: { autor: `Autor ${n}`, titulo: `Removido ${n}`, texto: `Verso ${n}` },
      removido_em: iso
    });
    const localRemoved = Array.from({ length: 12 }, (_, i) =>
      makeRemoved(i, `2026-01-${String(i + 1).padStart(2, '0')}T12:00:00.000Z`)
    );
    const incomingRemoved = Array.from({ length: 12 }, (_, i) =>
      makeRemoved(i + 10, `2026-01-${String(i + 11).padStart(2, '0')}T12:00:00.000Z`)
    ); // 2 sobrepostos, total 22 únicos -> corta para 20 mais recentes

    await seedStorage(page, {
      pasargada_removed_poems_v1: localRemoved
    });

    // 1. Backup v1 / v2 sem poemas_removidos mantém lixeira local
    await page.locator('#btn-data-modal').click();
    await page.locator('#restore-paste-input').fill(JSON.stringify({
      formato: 'pasargada-backup',
      versao_esquema: 2,
      app: 'Pasárgada',
      dados: { favoritos: ['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver'] }
    }));
    await page.locator('#btn-restore-analyze').click();
    await expect(page.locator('#restore-preview-content')).toContainText('Removidos recentemente');
    await page.locator('#btn-restore-apply').click();
    await expect(page.locator('#restore-message')).toContainText('Restauração concluída');
    expect(JSON.parse((await getAllStorage(page)).pasargada_removed_poems_v1)).toHaveLength(12);

    // 2. Exportação v2 inclui poemas_removidos
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-export-backup').click()
    ]);
    const exported = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    expect(exported.dados.poemas_removidos).toHaveLength(12);

    // 3. Mesclagem FIFO 20 com aviso de descarte dos mais antigos
    await page.locator('#restore-paste-input').fill(JSON.stringify({
      formato: 'pasargada-backup',
      versao_esquema: 2,
      app: 'Pasárgada',
      dados: { poemas_removidos: incomingRemoved }
    }));
    await page.locator('#btn-restore-analyze').click();
    await expect(page.locator('#restore-preview-content')).toContainText('FIFO de 20');
    await page.locator('#btn-restore-apply').click();
    await expect(page.locator('#restore-message')).toContainText('Restauração concluída');

    const mergedTrash = JSON.parse((await getAllStorage(page)).pasargada_removed_poems_v1);
    expect(mergedTrash).toHaveLength(20);
    expect(mergedTrash[0].poema.titulo).toBe('Removido 21');
    expect(mergedTrash.some((x) => x.poema.titulo === 'Removido 0')).toBe(false);

    // 4. Falha parcial ao restaurar da lixeira (grava em customPoems, falha ao atualizar removedPoems)
    await installFaultInjector(context);
    await page.reload();
    await waitForCatalog(page, '330');
    await page.evaluate(() => {
      window.__faultPlan = {
        shouldFail: (key) => key === 'pasargada_removed_poems_v1'
          ? new DOMException('QuotaExceededError', 'QuotaExceededError')
          : null
      };
    });
    await page.locator('#btn-data-modal').click();
    await page.locator('#removed-poems-list [data-restore-removed="0"]').click();
    await expect(page.locator('#personal-message')).toHaveClass(/msg-warn/);
    await expect(page.locator('#personal-message')).toContainText('não foi possível removê-lo da lixeira');
    expect(JSON.parse((await getAllStorage(page)).pasargada_removed_poems_v1)).toHaveLength(20);
  });

  test('@regressao-1AR preserva contexto_migracao de órfãos e grifos em múltiplos ciclos export→restore→export', async ({ browser, page }) => {
    const personal = {
      autor: 'Poeta Fictício Ciclo',
      titulo: 'Canção Efêmera',
      texto: 'Linha zero do poema\nLinha um do poema'
    };
    const poemId = 'poeta-ficticio-ciclo-cancao-efemera';
    await seedStorage(page, {
      pasargada_custom_poems_v1: [personal],
      pasargada_favorites_v1: [poemId],
      pasargada_highlights_v2: { [poemId]: [1] },
      pasargada_notes_v1: { [poemId]: 'Nota sobre o poema que virará órfão' }
    }, '331');

    // Remove o poema pessoal sem apagar associações -> salva snapshot em pasargada_migration_meta_v1
    await page.locator('#btn-data-modal').click();
    await page.locator(`[data-remove-personal="${poemId}"]`).click();
    await page.locator('#btn-remove-confirm').click();
    await waitForCatalog(page, '330');

    // Ciclo 1: exporta backup
    const [dl1] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-export-backup').click()
    ]);
    const path1 = await dl1.path();
    const b1 = JSON.parse(fs.readFileSync(path1, 'utf8'));
    expect(b1.contexto_migracao.poemas[poemId].titulo).toBe('Canção Efêmera');
    expect(b1.contexto_migracao.poemas[poemId].autor).toBe('Poeta Fictício Ciclo');
    expect(b1.contexto_migracao.poemas[poemId].versao_texto).toMatch(/^fnv1a32:/);
    expect(b1.contexto_migracao.grifos.find((g) => g.poema_id === poemId && g.indice === 1).texto_verso).toBe('Linha um do poema');

    // Ciclo 2: restaura em contexto limpo e exporta novamente
    const ctx2 = await browser.newContext();
    const p2 = await ctx2.newPage();
    await p2.goto('./');
    await waitForCatalog(p2, '330');
    await p2.locator('#btn-data-modal').click();
    await p2.locator('#restore-file-input').setInputFiles(path1);
    await p2.locator('#btn-restore-apply').click();
    await expect(p2.locator('#restore-message')).toContainText('Restauração concluída');

    const [dl2] = await Promise.all([
      p2.waitForEvent('download'),
      p2.locator('#btn-export-backup').click()
    ]);
    const b2 = JSON.parse(fs.readFileSync(await dl2.path(), 'utf8'));
    expect(b2.contexto_migracao.poemas[poemId].titulo).toBe('Canção Efêmera');
    expect(b2.contexto_migracao.poemas[poemId].autor).toBe('Poeta Fictício Ciclo');
    expect(b2.contexto_migracao.poemas[poemId].versao_texto).toBe(b1.contexto_migracao.poemas[poemId].versao_texto);
    expect(b2.contexto_migracao.grifos.find((g) => g.poema_id === poemId && g.indice === 1).texto_verso).toBe('Linha um do poema');
    await ctx2.close();
  });

  test('@regressao-1AR impede exclusão de favoritos/grifos/notas oficiais quando poema pessoal colide em ID', async ({ page }) => {
    const camoesId = 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver';
    await seedStorage(page, {
      pasargada_custom_poems_v1: [{
        autor: 'Luís de Camões',
        titulo: 'Amor é fogo que arde sem se ver',
        texto: 'Cópia pessoal colidindo com embutido'
      }],
      pasargada_favorites_v1: [camoesId],
      pasargada_highlights_v2: { [camoesId]: [0] },
      pasargada_notes_v1: { [camoesId]: 'Nota do poema oficial' }
    }, '330');

    await page.locator('#btn-data-modal').click();
    await expect(page.locator(`[data-personal-poem-id="${camoesId}"]`)).toContainText('colide com poema embutido');
    await page.locator(`[data-remove-personal="${camoesId}"]`).click();
    await expect(page.locator('#remove-also-associated')).toBeDisabled();
    await expect(page.locator('#remove-also-associated')).not.toBeChecked();
    await expect(page.locator('#remove-confirm-text')).toContainText('colide com um poema oficial');

    await page.locator('#btn-remove-confirm').click();
    const st = await getAllStorage(page);
    expect(JSON.parse(st.pasargada_custom_poems_v1)).toEqual([]);
    expect(JSON.parse(st.pasargada_favorites_v1)).toEqual([camoesId]);
    expect(JSON.parse(st.pasargada_highlights_v2)[camoesId]).toEqual([0]);
    expect(JSON.parse(st.pasargada_notes_v1)[camoesId]).toBe('Nota do poema oficial');
  });

  test('@regressao-1AR preserva propriedades extras legadas em poemas pessoais e compatibilidade com v1, v2 antigo e legacy-index', async ({ browser, page, request }) => {
    const poemWithExtras = {
      autor: 'Autora Legada',
      titulo: 'Poema Com Extras',
      texto: 'Primeiro verso\nSegundo verso',
      tradutor: 'Tradutor Fictício',
      tags: ['lirismo', 'teste'],
      edicao_ano: 1924,
      verificado: true
    };

    await page.goto('./');
    await waitForCatalog(page, '330');
    await page.locator('#btn-data-modal').click();
    await page.locator('#json-paste-input').fill(JSON.stringify([poemWithExtras]));
    await page.locator('#btn-import-paste').click();
    await waitForCatalog(page, '331');

    // Exporta v2 e verifica se propriedades extras foram preservadas
    await page.locator('#btn-data-modal').click();
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-export-backup').click()
    ]);
    const pathV2 = await dl.path();
    const exported = JSON.parse(fs.readFileSync(pathV2, 'utf8'));
    expect(exported.dados.poemas_pessoais[0].tradutor).toBe('Tradutor Fictício');
    expect(exported.dados.poemas_pessoais[0].tags).toEqual(['lirismo', 'teste']);
    expect(exported.dados.poemas_pessoais[0].edicao_ano).toBe(1924);
    expect(exported.dados.poemas_pessoais[0].verificado).toBe(true);

    // Restaura em contexto limpo e confirma preservação das propriedades extras
    const ctx2 = await browser.newContext();
    const p2 = await ctx2.newPage();
    await p2.goto('./');
    await waitForCatalog(p2, '330');
    await p2.locator('#btn-data-modal').click();
    await p2.locator('#restore-file-input').setInputFiles(pathV2);
    await p2.locator('#btn-restore-apply').click();
    await waitForCatalog(p2, '331');

    const restoredExtras = JSON.parse((await getAllStorage(p2)).pasargada_custom_poems_v1)[0];
    expect(restoredExtras.tradutor).toBe('Tradutor Fictício');
    expect(restoredExtras.tags).toEqual(['lirismo', 'teste']);
    expect(restoredExtras.edicao_ano).toBe(1924);
    expect(restoredExtras.verificado).toBe(true);

    // Compatibilidade com backup legado v1 e v2 pré-1A-R (sem poemas_removidos/contexto_migracao)
    await p2.locator('#restore-paste-input').fill(JSON.stringify({
      favoritos: ['goncalves-dias-cancao-do-exilio']
    }));
    await p2.locator('#btn-restore-analyze').click();
    await expect(p2.locator('#restore-preview-content')).toContainText('legado (v1)');
    await p2.locator('#btn-restore-apply').click();
    await expect(p2.locator('#restore-message')).toContainText('Restauração concluída');

    // Simula downgrade de versão usando legacy-index (limpa SW/caches para ler o index legado real)
    await p2.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    });
    await setServerState(request, { variants: ['legacy-index'] });
    await p2.goto('./');
    await waitForCatalog(p2, '331');
    await expect(p2.locator('#count-favoritos')).toHaveText('1');
    await ctx2.close();
  });
});
