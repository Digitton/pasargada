import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetServer, waitForCatalog, seedStorage, installFaultInjector, getAllStorage } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../output');
const FIXTURE_V2 = path.resolve(__dirname, '../fixtures/backup-v2-completo.json');

test.describe('14 — Falhas de Armazenamento, Quarentena, Journal, Recuperação e Abas', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
    fs.mkdirSync(OUT_DIR, { recursive: true });
  });

  test('@aceite-P05 dado corrompido não é sobrescrito na carga, vai para quarentena antes de gravar e falha na quarentena bloqueia escrita', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    await installFaultInjector(context);
    const page = await context.newPage();

    await seedStorage(page, {
      pasargada_favorites_v1: { __raw: 'nao-json{' }
    });

    // Após carga, chave corrompida permanece intacta e alerta está visível
    await expect(page.locator('#storage-alert')).toHaveClass(/visible/);
    expect(await page.evaluate(() => localStorage.getItem('pasargada_favorites_v1'))).toBe('nao-json{');

    // Se gravação da quarentena falhar, favoritar deve ser recusado e manter o bruto
    await page.evaluate(() => {
      window.__faultPlan = {
        shouldFail: (key) => (key === 'pasargada_quarantine_v1' ? new DOMException('Quota cheia', 'QuotaExceededError') : null)
      };
    });
    await page.locator('#btn-favorite').click();
    await expect(page.locator('#toast')).toHaveClass(/toast-error/);
    expect(await page.evaluate(() => localStorage.getItem('pasargada_favorites_v1'))).toBe('nao-json{');

    // Removendo a falha, favoritar primeiro quarentena o bruto e depois grava favoritos
    await page.evaluate(() => { window.__faultPlan = null; });
    await page.locator('#btn-favorite').click();
    await expect(page.locator('#toast')).toHaveText('Salvo nos favoritos');

    const stored = await getAllStorage(page);
    expect(stored.pasargada_quarantine_v1).toContain('nao-json{');
    expect(JSON.parse(stored.pasargada_favorites_v1)).toEqual(['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']);

    // Exportar backup deve conter dados_ilegiveis
    await page.locator('#btn-data-modal').click();
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-export-backup').click()
    ]);
    const p = path.join(OUT_DIR, '14-export-quarentena.json');
    await dl.saveAs(p);
    const exported = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(JSON.stringify(exported.dados.dados_ilegiveis)).toContain('nao-json{');

    await context.close();
  });

  test('@aceite-P05 preferência e nota sob falha exibem erro honesto e retry salva após normalização', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    await installFaultInjector(context);
    const page = await context.newPage();

    await page.goto('./');
    await waitForCatalog(page, '330');

    await page.evaluate(() => {
      window.__faultPlan = {
        shouldFail: (key) => (key === 'pasargada_theme_v2' || key === 'pasargada_notes_v1'
          ? new DOMException('Quota cheia', 'QuotaExceededError')
          : null)
      };
    });

    await page.locator('[data-theme-btn="escuro"]').click();
    await expect(page.locator('#toast')).toContainText('não foi salva');

    await page.locator('#poem-note-textarea').fill('Nota resiliente em memória');
    await expect(page.locator('#notes-status')).toHaveClass(/is-error/);
    await expect(page.locator('#btn-retry-note')).toBeVisible();
    await expect(page.locator('#btn-copy-note')).toBeVisible();

    // Remover falha e tentar novamente
    await page.evaluate(() => { window.__faultPlan = null; });
    await page.locator('#btn-retry-note').click();
    await expect(page.locator('#notes-status')).toHaveText('Salvo no dispositivo');
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('pasargada_notes_v1')))['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']).toBe('Nota resiliente em memória');

    await context.close();
  });

  test('@aceite-P01 QuotaExceededError em etapas da restauração (journal, alvo com rollback e falha dupla com recuperação no reload)', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    await installFaultInjector(context);
    const page = await context.newPage();

    const baseData = {
      pasargada_favorites_v1: ['bocage-ja-bocage-nao-sou-a-cova-escura'],
      pasargada_highlights_v2: { 'bocage-ja-bocage-nao-sou-a-cova-escura': [0] },
      pasargada_notes_v1: { 'bocage-ja-bocage-nao-sou-a-cova-escura': 'Original intacto' }
    };
    await seedStorage(page, baseData);
    const snapshotBefore = await getAllStorage(page);

    await page.locator('#btn-data-modal').click();
    await page.locator('#restore-file-input').setInputFiles(FIXTURE_V2);
    await expect(page.locator('#restore-preview')).toBeVisible();

    // (a) Falha ao gravar o journal -> aborta sem alterar nada
    await page.evaluate(() => {
      window.__faultPlan = {
        shouldFail: (key) => (key === 'pasargada_restore_journal_v1' ? new DOMException('Sem espaço', 'QuotaExceededError') : null)
      };
    });
    await page.locator('#btn-restore-apply').click();
    await expect(page.locator('#restore-message')).toContainText('nada foi alterado');
    expect(await getAllStorage(page)).toEqual(snapshotBefore);

    // (b) Falha única no 3º alvo (notas) -> rollback automático mantém original e remove journal
    await page.evaluate(() => {
      window.__notesFailedTarget = false;
      window.__faultPlan = {
        shouldFail: (key) => {
          if (key === 'pasargada_notes_v1' && !window.__notesFailedTarget) {
            window.__notesFailedTarget = true;
            return new DOMException('Sem espaço no meio', 'QuotaExceededError');
          }
          return null;
        }
      };
    });
    await page.locator('#btn-restore-apply').click();
    await expect(page.locator('#restore-message')).toContainText('dados anteriores foram mantidos');
    expect(await getAllStorage(page)).toEqual(snapshotBefore);

    // (c) Falha dupla: erro no alvo E no rollback -> mantém journal, oferece download; reload sem falha recupera original
    await page.evaluate(() => {
      window.__notesFailedOnce = false;
      window.__faultPlan = {
        shouldFail: (key) => {
          if (key === 'pasargada_notes_v1') {
            window.__notesFailedOnce = true;
            return new DOMException('Erro duplo', 'QuotaExceededError');
          }
          if (window.__notesFailedOnce && key === 'pasargada_favorites_v1') {
            return new DOMException('Rollback bloqueado', 'QuotaExceededError');
          }
          return null;
        }
      };
    });
    await page.locator('#btn-restore-apply').click();
    await expect(page.locator('#restore-message')).toContainText('Falha grave');
    await expect(page.locator('#btn-download-recovery')).toBeVisible();
    const midStorage = await getAllStorage(page);
    expect(midStorage.pasargada_restore_journal_v1).toBeTruthy();

    // Recarregar sem falhas: após TTL unificado de 15s da aba anterior, recuperação automática executa rollback e remove journal
    await page.reload();
    await waitForCatalog(page, '330');
    await expect(page.locator('#storage-alert')).toContainText('recuperados', { timeout: 20000 });
    const recovered = await getAllStorage(page);
    expect(recovered.pasargada_restore_journal_v1).toBeUndefined();
    expect(recovered.pasargada_favorites_v1).toBe(snapshotBefore.pasargada_favorites_v1);
    expect(recovered.pasargada_notes_v1).toBe(snapshotBefore.pasargada_notes_v1);

    await context.close();
  });

  test('@aceite-P01 recuperação de journal pendente antigo, proteção de journal versão 99 e lock entre abas', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page1 = await context.newPage();

    // 1. Journal pendente antigo com estado parcialmente modificado
    await seedStorage(page1, {
      pasargada_favorites_v1: ['alterado-parcialmente'],
      pasargada_restore_journal_v1: {
        versao: 1,
        id: 'j-antigo',
        aba: 'aba-fechada',
        iniciado_em: Date.now() - 60000,
        estado: 'pendente',
        app_versao: '0.3.0',
        snapshot: {
          pasargada_favorites_v1: JSON.stringify(['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver'])
        },
        alvo: {}
      }
    });
    await expect(page1.locator('#storage-alert')).toContainText('recuperados');
    expect(JSON.parse(await page1.evaluate(() => localStorage.getItem('pasargada_favorites_v1')))).toEqual([
      'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver'
    ]);
    expect(await page1.evaluate(() => localStorage.getItem('pasargada_restore_journal_v1'))).toBeNull();

    // 2. Journal de versão desconhecida (99) deve permanecer intocado com alerta
    const rawV99 = JSON.stringify({ versao: 99, estado: 'pendente', snapshot: {} });
    await seedStorage(page1, { pasargada_restore_journal_v1: { __raw: rawV99 } });
    await expect(page1.locator('#storage-alert')).toContainText('desconhecido');
    expect(await page1.evaluate(() => localStorage.getItem('pasargada_restore_journal_v1'))).toBe(rawV99);

    // 3. Concorrência entre duas abas no mesmo contexto + lock de restauração recente
    await seedStorage(page1, {});
    const page2 = await context.newPage();
    await page2.goto('./');
    await waitForCatalog(page2, '330');

    await page1.locator('#btn-favorite').click();
    await expect(page2.locator('#count-favoritos')).toHaveText('1');

    // Simular journal pendente recente gravado por outra aba -> gravação em page2 é recusada
    await page1.evaluate(() => {
      localStorage.setItem('pasargada_restore_journal_v1', JSON.stringify({
        versao: 1,
        id: 'j-outra-aba',
        aba: 'outra-aba-ativa',
        iniciado_em: Date.now(),
        estado: 'pendente',
        snapshot: {},
        alvo: {}
      }));
    });
    await page2.locator('#btn-favorite').click();
    await expect(page2.locator('#toast')).toContainText('outra aba');

    await context.close();
  });
});
