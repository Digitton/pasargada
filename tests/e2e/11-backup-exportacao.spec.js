import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetServer, waitForCatalog, seedStorage } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../output');

test.describe('11 — Exportação de Backup v2 e Contexto de Migração', () => {
  test.beforeEach(async ({ request }) => {
    await resetServer(request);
    fs.mkdirSync(OUT_DIR, { recursive: true });
  });

  test('@aceite-P01 exporta todas as categorias, contexto_migracao com texto_verso e preserva órfãos', async ({ page }) => {
    await seedStorage(page, {
      pasargada_theme_v2: 'claro',
      pasargada_fontsize_v2: 3,
      pasargada_lineheight_v2: 2,
      pasargada_glossary_v2: false,
      pasargada_favorites_v1: [
        'luis-de-camoes-amor-e-fogo-que-arde-sem-se-ver',
        'poema-orfao-ficticio-inexistente'
      ],
      pasargada_highlights_v2: {
        'luis-de-camoes-a-chaga-que-senhora-me-fizestes': [0, 3],
        'poema-orfao-ficticio-inexistente': [2]
      },
      pasargada_notes_v1: {
        'luis-de-camoes-a-chaga-que-senhora-me-fizestes': 'FICTÍCIO — nota existente',
        'poema-orfao-ficticio-inexistente': 'FICTÍCIO — nota órfã'
      },
      pasargada_custom_poems_v1: [
        {
          autor: 'Autor Fictício',
          titulo: 'Poema Pessoal Export',
          texto: 'Primeira linha\nSegunda linha',
          livro: 'Livro Fictício',
          ano: 1933
        }
      ]
    }, '331');

    await page.locator('#btn-data-modal').click();
    const [dl] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#btn-export-backup').click()
    ]);
    expect(dl.suggestedFilename()).toMatch(/^pasargada-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const savePath = path.join(OUT_DIR, '11-export-v2.json');
    await dl.saveAs(savePath);
    const payload = JSON.parse(fs.readFileSync(savePath, 'utf8'));

    expect(payload.formato).toBe('pasargada-backup');
    expect(payload.versao_esquema).toBe(2);
    expect(payload.app).toBe('Pasárgada');
    expect(payload.app_versao).toBe('0.5.0');
    expect(payload.exportado_em).toBeTruthy();

    expect(payload.dados.preferencias).toEqual({
      tema: 'claro',
      tamanho_fonte_idx: 3,
      entrelinha_idx: 2,
      glossario_ativo: false
    });
    expect(payload.dados.favoritos).toContain('poema-orfao-ficticio-inexistente');
    expect(payload.dados.anotacoes['poema-orfao-ficticio-inexistente']).toBe('FICTÍCIO — nota órfã');
    expect(payload.dados.poemas_pessoais).toHaveLength(1);

    const orphanMeta = payload.contexto_migracao.poemas['poema-orfao-ficticio-inexistente'];
    expect(orphanMeta.orfao).toBe(true);
    expect(orphanMeta.titulo).toBeNull();

    const realMeta = payload.contexto_migracao.poemas['luis-de-camoes-a-chaga-que-senhora-me-fizestes'];
    expect(realMeta.orfao).toBe(false);
    expect(realMeta.versao_texto).toMatch(/^fnv1a32:[0-9a-f]{8}$/);
    expect(realMeta.total_versos).toBe(14);

    const grifoReal = payload.contexto_migracao.grifos.find(
      (g) => g.poema_id === 'luis-de-camoes-a-chaga-que-senhora-me-fizestes' && g.indice === 3
    );
    expect(grifoReal.texto_verso).toBe('Que bem descobre o intento que tivestes.');
    const grifoOrfao = payload.contexto_migracao.grifos.find(
      (g) => g.poema_id === 'poema-orfao-ficticio-inexistente'
    );
    expect(grifoOrfao.texto_verso).toBeNull();
  });
});
