import { test, expect } from '@playwright/test';
import {
  resetServer,
  waitForCatalog,
  seedStorage,
  installFaultInjector,
  getAllStorage
} from './helpers.mjs';

test.describe('17 — Revisão 1A-R: Concorrência, Journal, Prévia e Notas Não Salvas', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@regressao-1AR restauração concorrente respeita TTL unificado de 15s (8s mantém trava; 16s recupera)', async ({ page }) => {
    const oldFavs = ['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver'];
    const newFavs = ['goncalves-dias-cancao-do-exilio'];
    const journal8s = {
      versao: 1,
      id: 'j-outra-aba-8s',
      aba: 'tab-outra-aba-ativa',
      iniciado_em: Date.now() - 8000,
      estado: 'pendente',
      app_versao: '0.3.0',
      snapshot: {
        pasargada_favorites_v1: JSON.stringify(oldFavs)
      },
      alvo: {
        pasargada_favorites_v1: JSON.stringify(newFavs)
      }
    };

    // Com 8s (entre o antigo 5s e 30s), NÃO pode reverter prematuramente
    await seedStorage(page, {
      pasargada_favorites_v1: newFavs,
      pasargada_restore_journal_v1: journal8s
    });

    await expect(page.locator('#storage-alert')).toContainText('outra aba');
    const storageWhileLocked = await getAllStorage(page);
    expect(JSON.parse(storageWhileLocked.pasargada_favorites_v1)).toEqual(newFavs);
    expect(storageWhileLocked.pasargada_restore_journal_v1).toBeTruthy();

    // Tentar restaurar enquanto travado deve falhar sem alterar dados
    await page.locator('#btn-data-modal').click();
    await page.locator('#restore-paste-input').fill(JSON.stringify({
      formato: 'pasargada-backup',
      versao_esquema: 2,
      app: 'Pasárgada',
      dados: { favoritos: ['machado-de-assis-a-carolina'] }
    }));
    await page.locator('#btn-restore-analyze').click();
    await page.locator('#btn-restore-apply').click();
    await expect(page.locator('#restore-message')).toContainText('outra aba');
    expect(JSON.parse((await getAllStorage(page)).pasargada_favorites_v1)).toEqual(newFavs);

    // Com 16s (> 15s), ao recarregar deve reverter para o snapshot e limpar journal
    await page.evaluate((oldList) => {
      const expired = {
        versao: 1,
        id: 'j-outra-aba-16s',
        aba: 'tab-outra-aba-morta',
        iniciado_em: Date.now() - 16000,
        estado: 'pendente',
        app_versao: '0.3.0',
        snapshot: {
          pasargada_favorites_v1: JSON.stringify(oldList)
        }
      };
      window.localStorage.setItem('pasargada_restore_journal_v1', JSON.stringify(expired));
    }, oldFavs);
    await page.reload();
    await waitForCatalog(page, '330');

    const afterRecovery = await getAllStorage(page);
    expect(JSON.parse(afterRecovery.pasargada_favorites_v1)).toEqual(oldFavs);
    expect(afterRecovery.pasargada_restore_journal_v1).toBeUndefined();
    await expect(page.locator('#storage-alert')).toContainText('recuperados');
  });

  test('@regressao-1AR detecta alteração local entre prévia e aplicação da restauração', async ({ page }) => {
    await seedStorage(page, {
      pasargada_favorites_v1: ['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']
    });

    await page.locator('#btn-data-modal').click();
    await page.locator('#restore-paste-input').fill(JSON.stringify({
      formato: 'pasargada-backup',
      versao_esquema: 2,
      app: 'Pasárgada',
      dados: { favoritos: ['machado-de-assis-a-carolina'] }
    }));
    await page.locator('#btn-restore-analyze').click();
    await page.locator('input[name="restore-mode"][value="replace"]').check();
    await page.locator('#restore-confirm-replace').check();
    await expect(page.locator('#btn-restore-apply')).toBeEnabled();

    // Outra aba altera favoritos depois da prévia
    await page.evaluate(() => {
      const next = JSON.stringify([
        'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver',
        'goncalves-dias-cancao-do-exilio'
      ]);
      window.localStorage.setItem('pasargada_favorites_v1', next);
      window.dispatchEvent(new StorageEvent('storage', {
        key: 'pasargada_favorites_v1',
        newValue: next
      }));
    });

    // Prévia sinaliza desatualização e primeiro clique em aplicar recusa e pede nova confirmação
    await expect(page.locator('#restore-preview-content')).toContainText('alterados desde esta prévia');
    await page.locator('#btn-restore-apply').click();
    await expect(page.locator('#restore-message')).toContainText('dados locais mudaram');
    await expect(page.locator('#restore-confirm-replace')).not.toBeChecked();
    await expect(page.locator('#btn-restore-apply')).toBeDisabled();

    // Dados locais ainda não foram substituídos
    expect(JSON.parse((await getAllStorage(page)).pasargada_favorites_v1)).toHaveLength(2);

    // Após nova confirmação, aplica normalmente
    await page.locator('#restore-confirm-replace').check();
    await page.locator('#btn-restore-apply').click();
    await expect(page.locator('#restore-message')).toContainText('Restauração concluída');
    expect(JSON.parse((await getAllStorage(page)).pasargada_favorites_v1)).toEqual(['machado-de-assis-a-carolina']);
  });

  test('@regressao-1AR trata falhas na finalização do journal (tombstone mínimo e alerta persistente com nova tentativa)', async ({ context, page }) => {
    await installFaultInjector(context);
    await seedStorage(page, {
      pasargada_favorites_v1: ['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']
    });

    // Caso (a): removeItem falha no journal -> grava marcador mínimo concluido com snapshot vazio
    await page.evaluate(() => {
      window.__faultPlan = {
        shouldFail: (key, n, op) => (op === 'remove' && key === 'pasargada_restore_journal_v1')
          ? new DOMException('Blocked remove', 'SecurityError')
          : null
      };
    });

    await page.locator('#btn-data-modal').click();
    await page.locator('#restore-paste-input').fill(JSON.stringify({
      formato: 'pasargada-backup',
      versao_esquema: 2,
      app: 'Pasárgada',
      dados: { favoritos: ['goncalves-dias-cancao-do-exilio'] }
    }));
    await page.locator('#btn-restore-analyze').click();
    await page.locator('#btn-restore-apply').click();
    await expect(page.locator('#restore-message')).toContainText('marcado como concluído');

    const jTombstone = JSON.parse((await getAllStorage(page)).pasargada_restore_journal_v1);
    expect(jTombstone.estado).toBe('concluido');
    expect(jTombstone.snapshot).toEqual({});

    // Caso (b): removeItem e setItem falham no journal após gravação -> alerta persistente + botão de retry
    await page.evaluate(() => {
      window.__faultPlan = {
        shouldFail: (key, n, op, value) => {
          if (op === 'remove' && key === 'pasargada_restore_journal_v1') {
            return new DOMException('Blocked remove', 'SecurityError');
          }
          if (op === 'set' && key === 'pasargada_restore_journal_v1' && String(value || '').includes('"concluido"')) {
            return new DOMException('Blocked tombstone', 'QuotaExceededError');
          }
          return null;
        }
      };
    });

    await page.locator('#restore-paste-input').fill(JSON.stringify({
      formato: 'pasargada-backup',
      versao_esquema: 2,
      app: 'Pasárgada',
      dados: { favoritos: ['machado-de-assis-a-carolina'] }
    }));
    await page.locator('#btn-restore-analyze').click();
    await page.locator('#btn-restore-apply').click();

    await expect(page.locator('#storage-alert')).toContainText('pendente de limpeza');
    await expect(page.locator('#btn-retry-journal-cleanup')).toBeVisible();

    // Libera falha e finaliza limpeza pelo botão dedicado
    await page.evaluate(() => { window.__faultPlan = null; });
    await page.locator('#btn-retry-journal-cleanup').click();
    await expect(page.locator('#btn-retry-journal-cleanup')).toBeHidden();
    expect((await getAllStorage(page)).pasargada_restore_journal_v1).toBeUndefined();
  });

  test('@regressao-1AR rejeita journal malformado, com chave não autorizada ou timestamp no futuro sem tocar em outros apps', async ({ page }) => {
    const evilJournal = {
      versao: 1,
      id: 'j-evil-key',
      aba: 'tab-evil',
      iniciado_em: Date.now() - 60000,
      estado: 'pendente',
      snapshot: {
        chave_outro_app: 'SOBRESCRITO',
        pasargada_favorites_v1: JSON.stringify(['machado-de-assis-a-carolina'])
      }
    };
    await seedStorage(page, {
      chave_outro_app: { __raw: 'dados-de-outro-app' },
      pasargada_favorites_v1: ['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver'],
      pasargada_restore_journal_v1: evilJournal
    });

    let st = await getAllStorage(page);
    expect(st.chave_outro_app).toBe('dados-de-outro-app');
    expect(JSON.parse(st.pasargada_favorites_v1)).toEqual(['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']);
    await expect(page.locator('#storage-alert')).toContainText('desconhecido ou ilegível');
    await page.locator('#btn-data-modal').click();
    await expect(page.locator('#btn-download-corrupt-journal')).toBeVisible();

    // Timestamp muito no futuro (> 5s) também não pode disparar rollback
    await page.evaluate(() => {
      window.localStorage.setItem('pasargada_restore_journal_v1', JSON.stringify({
        versao: 1,
        id: 'j-future',
        aba: 'tab-future',
        iniciado_em: Date.now() + 60000,
        estado: 'pendente',
        snapshot: { pasargada_favorites_v1: JSON.stringify(['goncalves-dias-cancao-do-exilio']) }
      }));
    });
    await page.reload();
    await waitForCatalog(page, '330');
    st = await getAllStorage(page);
    expect(JSON.parse(st.pasargada_favorites_v1)).toEqual(['luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver']);
    await expect(page.locator('#storage-alert')).toContainText('desconhecido ou ilegível');
  });

  test('@regressao-1AR preserva anotações não salvas e alerta divergência quando outra aba altera a mesma nota', async ({ context, page }) => {
    await installFaultInjector(context);
    await seedStorage(page, {
      pasargada_notes_v1: {
        'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver': 'Nota original salva'
      }
    });

    // Falha de gravação ao editar -> texto fica em memória (unsaved)
    await page.evaluate(() => {
      window.__faultPlan = {
        shouldFail: (key) => key === 'pasargada_notes_v1'
          ? new DOMException('QuotaExceededError', 'QuotaExceededError')
          : null
      };
    });

    const textarea = page.locator('#poem-note-textarea');
    await textarea.fill('Rascunho importante não salvo');
    await expect(page.locator('#notes-status')).toContainText('Não salvo');

    // Remove foco e simula outra aba alterando a mesma nota (sem falha na outra aba)
    await page.locator('.poem-title').click();
    await page.evaluate(() => {
      window.__faultPlan = null;
      const next = JSON.stringify({
        'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver': 'Texto salvo por outra aba'
      });
      window.localStorage.setItem('pasargada_notes_v1', next);
      window.dispatchEvent(new StorageEvent('storage', {
        key: 'pasargada_notes_v1',
        newValue: next
      }));
    });

    // Texto não salvo DEVE permanecer intacto no textarea e exibir alerta de divergência
    await expect(textarea).toHaveValue('Rascunho importante não salvo');
    await expect(page.locator('#storage-alert')).toContainText('Outra aba alterou');
    await expect(page.locator('#toast')).toContainText('Outra aba alterou');
  });

  test('@regressao-1AR reload após falha dupla de limpeza do journal não desfaz restauração concluída nem sobrescreve edições posteriores', async ({ context, page }) => {
    await installFaultInjector(context);
    const oldFav = 'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver';
    const restoredFav = 'goncalves-dias-cancao-do-exilio';

    // Cenário (a): restauração conclui, falha dupla na limpeza do journal, reload -> mantém restauração e limpa journal
    await seedStorage(page, { pasargada_favorites_v1: [oldFav] });
    await page.evaluate(() => {
      window.__faultPlan = {
        shouldFail: (key, n, op, value) => {
          if (op === 'remove' && key === 'pasargada_restore_journal_v1') {
            return new DOMException('Blocked remove', 'SecurityError');
          }
          if (op === 'set' && key === 'pasargada_restore_journal_v1' && String(value || '').includes('"concluido"')) {
            return new DOMException('Blocked tombstone', 'QuotaExceededError');
          }
          return null;
        }
      };
    });

    await page.locator('#btn-data-modal').click();
    await page.locator('#restore-paste-input').fill(JSON.stringify({
      formato: 'pasargada-backup',
      versao_esquema: 2,
      app: 'Pasárgada',
      dados: { favoritos: [restoredFav] }
    }));
    await page.locator('#btn-restore-analyze').click();
    await page.locator('input[name="restore-mode"][value="replace"]').check();
    await page.locator('#restore-confirm-replace').check();
    await page.locator('#btn-restore-apply').click();
    await expect(page.locator('#storage-alert')).toContainText('pendente de limpeza');

    // Envelhece journal para simular reload após TTL de 15s
    await page.evaluate(() => {
      window.__faultPlan = null;
      const j = JSON.parse(localStorage.getItem('pasargada_restore_journal_v1'));
      j.iniciado_em = Date.now() - 20000;
      localStorage.setItem('pasargada_restore_journal_v1', JSON.stringify(j));
    });
    await page.reload();
    await waitForCatalog(page, '330');

    const stA = await getAllStorage(page);
    expect(JSON.parse(stA.pasargada_favorites_v1)).toEqual([restoredFav]);
    expect(stA.pasargada_restore_journal_v1).toBeUndefined();

    // Cenário (b): restauração conclui com falha dupla, usuário faz edição posterior enquanto journal continua falhando,
    // depois recarrega -> edição posterior permanece intacta, alerta explícito sem rollback, e descarte limpa journal
    await seedStorage(page, { pasargada_favorites_v1: [oldFav] });
    await page.evaluate(() => {
      window.__faultPlan = {
        shouldFail: (key, n, op, value) => {
          if (op === 'remove' && key === 'pasargada_restore_journal_v1') {
            return new DOMException('Blocked remove', 'SecurityError');
          }
          if (op === 'set' && key === 'pasargada_restore_journal_v1' && String(value || '').includes('"concluido"')) {
            return new DOMException('Blocked tombstone', 'QuotaExceededError');
          }
          return null;
        }
      };
    });

    await page.locator('#btn-data-modal').click();
    await page.locator('#restore-paste-input').fill(JSON.stringify({
      formato: 'pasargada-backup',
      versao_esquema: 2,
      app: 'Pasárgada',
      dados: { favoritos: [restoredFav] }
    }));
    await page.locator('#btn-restore-analyze').click();
    await page.locator('input[name="restore-mode"][value="replace"]').check();
    await page.locator('#restore-confirm-replace').check();
    await page.locator('#btn-restore-apply').click();
    await expect(page.locator('#btn-retry-journal-cleanup')).toBeVisible();

    // Usuário fecha modal e favorita Camões (edição posterior enquanto journal continua falhando)
    await page.locator('#btn-close-modal').click();
    await page.locator('#btn-favorite').click();
    await expect(page.locator('#count-favoritos')).toHaveText('2');

    // Envelhece journal e recarrega sem falha -> estado diverge tanto de snapshot quanto de alvo
    await page.evaluate(() => {
      window.__faultPlan = null;
      const j = JSON.parse(localStorage.getItem('pasargada_restore_journal_v1'));
      j.iniciado_em = Date.now() - 20000;
      localStorage.setItem('pasargada_restore_journal_v1', JSON.stringify(j));
    });
    await page.reload();
    await waitForCatalog(page, '330');

    const stB = await getAllStorage(page);
    expect(JSON.parse(stB.pasargada_favorites_v1)).toEqual([restoredFav, oldFav]);
    expect(stB.pasargada_restore_journal_v1).toBeTruthy();
    await expect(page.locator('#storage-alert')).toContainText('nenhuma reversão automática foi feita');

    await page.locator('#btn-data-modal').click();
    await expect(page.locator('#btn-download-recovery')).toBeVisible();
    await expect(page.locator('#btn-dismiss-ambiguous-journal')).toBeVisible();
    await page.locator('#btn-dismiss-ambiguous-journal').click();
    await expect(page.locator('#btn-dismiss-ambiguous-journal')).toBeHidden();
    const stBAfter = await getAllStorage(page);
    expect(stBAfter.pasargada_restore_journal_v1).toBeUndefined();
    expect(JSON.parse(stBAfter.pasargada_favorites_v1)).toEqual([restoredFav, oldFav]);
  });
});
