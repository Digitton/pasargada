import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetServer, waitForCatalog, seedStorage, getAllStorage } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_V2 = path.resolve(__dirname, '../fixtures/backup-v2-completo.json');
const FIXTURE_LEGADO_SEM_PREFS = path.resolve(__dirname, '../fixtures/backup-legado-sem-prefs.json');

test.describe('12 — Restauração de Backup (Mesclar, Substituir, Conflitos, Legado e Órfãos)', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
  });

  test('@aceite-P01 mesclagem preserva dados locais, não sobrescreve preferências sem marcação e registra conflitos de nota e poema', async ({ page }) => {
    await seedStorage(page, {
      pasargada_theme_v2: 'claro',
      pasargada_fontsize_v2: 1,
      pasargada_favorites_v1: ['bocage-ja-bocage-nao-sou-a-cova-escura'],
      pasargada_highlights_v2: {
        'luis-de-camoes-a-chaga-que-senhora-me-fizestes': [1]
      },
      pasargada_notes_v1: {
        'luis-de-camoes-a-chaga-que-senhora-me-fizestes': 'Nota local divergente'
      },
      pasargada_custom_poems_v1: [
        {
          autor: 'Autor Fictício de Teste',
          titulo: 'Poema Fictício do Backup',
          texto: 'Texto local divergente do poema pessoal.'
        }
      ]
    }, '331');

    await page.locator('#btn-data-modal').click();
    await page.locator('#restore-file-input').setInputFiles(FIXTURE_V2);
    await expect(page.locator('#restore-preview')).toBeVisible();
    await expect(page.locator('#restore-apply-prefs')).not.toBeChecked();
    await page.locator('#btn-restore-apply').click();

    await expect(page.locator('#restore-message')).toContainText('Conflitos: 1 nota(s), 1 poema(s)');
    // Preferências mantidas
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'claro');
    await expect(page.locator('#font-size-label')).toHaveText('19px');

    const stored = await getAllStorage(page);
    expect(JSON.parse(stored.pasargada_favorites_v1)).toEqual([
      'bocage-ja-bocage-nao-sou-a-cova-escura',
      'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver',
      'autor-orfao-ficticio-poema-removido'
    ]);
    expect(JSON.parse(stored.pasargada_highlights_v2)['luis-de-camoes-a-chaga-que-senhora-me-fizestes']).toEqual([0, 1, 3]);
    expect(JSON.parse(stored.pasargada_notes_v1)['luis-de-camoes-a-chaga-que-senhora-me-fizestes']).toBe('Nota local divergente');

    // Resolver conflito de nota usando "Unir ambas" e conflito de poema usando "Usar backup"
    await page.locator('[data-resolve-conflict][data-kind="note"][data-action="join"]').click();
    await page.locator('[data-resolve-conflict][data-kind="poem"][data-action="use-backup"]').click();

    const after = await getAllStorage(page);
    expect(after.pasargada_notes_v1).toContain('Nota local divergente');
    expect(after.pasargada_notes_v1).toContain('Versão do backup');
    expect(after.pasargada_notes_v1).toContain('FICTÍCIO — anotação v2 do backup completo');
    expect(after.pasargada_custom_poems_v1).toContain('Verso um do backup.');
  });

  test('@aceite-P01 substituição exige checkbox de confirmação e não apaga seções ausentes em backup legado', async ({ page }) => {
    await seedStorage(page, {
      pasargada_theme_v2: 'escuro',
      pasargada_fontsize_v2: 4,
      pasargada_favorites_v1: ['bocage-ja-bocage-nao-sou-a-cova-escura'],
      pasargada_custom_poems_v1: [
        { autor: 'Autor Fictício', titulo: 'Poema Mantido', texto: 'Deve continuar existindo.' }
      ]
    }, '331');

    const legadoTxt = fs.readFileSync(FIXTURE_LEGADO_SEM_PREFS, 'utf8');
    await page.locator('#btn-data-modal').click();
    await page.locator('#restore-paste-input').fill(legadoTxt);
    await page.locator('#btn-restore-analyze').click();
    await page.locator('input[name="restore-mode"][value="replace"]').check();

    // Botão deve permanecer desabilitado até confirmar checkbox
    await expect(page.locator('#btn-restore-apply')).toBeDisabled();
    await expect(page.locator('#restore-replace-warning')).toContainText('Favoritos');
    await page.locator('#restore-confirm-replace').check();
    await expect(page.locator('#btn-restore-apply')).toBeEnabled();
    await page.locator('#btn-restore-apply').click();

    await expect(page.locator('#restore-message')).toContainText('substituição');
    // Seções presentes foram substituídas
    const stored = await getAllStorage(page);
    expect(JSON.parse(stored.pasargada_favorites_v1)).toEqual(['luis-de-camoes-a-chaga-que-senhora-me-fizestes']);
    // Seções ausentes no legado (preferências e poemas pessoais) ficaram intactas
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'escuro');
    await expect(page.locator('#font-size-label')).toHaveText('27px');
    expect(JSON.parse(stored.pasargada_custom_poems_v1)).toHaveLength(1);
    await waitForCatalog(page, '331');
  });
});
