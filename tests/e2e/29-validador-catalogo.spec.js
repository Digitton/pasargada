import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const VALIDATOR = path.join(REPO_ROOT, 'tests/audit/validate-catalog.mjs');

function fnv1a32(str) {
  let h = 0x811c9dc5;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `fnv1a32:${(h >>> 0).toString(16).padStart(8, '0')}`;
}

function makeSingleWork(overrides = {}) {
  const texto = overrides.texto ?? 'Primeiro verso de teste\nSegundo verso de teste';
  return {
    id: 'autor-teste-poema-unico',
    aliases: [],
    autor: 'Autor Teste',
    datas: '1900–1950',
    pais: 'Brasil',
    movimento_literario: 'Modernismo',
    biografia: 'Biografia fictícia.',
    titulo: 'Poema Único',
    livro: 'Livro Teste',
    ano: 1930,
    fonte_url: 'https://example.org/poema',
    edicao_padrao: 'livro-1930-unica',
    tipo_edicao: 'unica',
    criterio_editorial: 'Fixture válida de edição única.',
    versao_texto: fnv1a32(texto.trim()),
    texto,
    ...overrides
  };
}

function makeMultiWork(overrides = {}) {
  const textoAtual = 'Verso atualizado um\nVerso atualizado dois';
  const textoHist = 'Verso historico hum\nVerso historico dous';
  const base = {
    id: 'autor-teste-obra-multipla',
    aliases: ['autor-teste-alias-legado'],
    autor: 'Autor Teste',
    datas: '1900–1950',
    pais: 'Portugal',
    movimento_literario: 'Romantismo',
    biografia: 'Biografia fictícia.',
    titulo: 'Obra Múltipla',
    livro: 'Livro Múltiplo',
    ano: 1850,
    fonte_url: 'https://example.org/multipla',
    edicao_padrao: 'ed-atualizada-1850',
    tipo_edicao: 'atualizada',
    criterio_editorial: 'Edição atualizada padrão.',
    versao_texto: fnv1a32(textoAtual.trim()),
    texto: textoAtual,
    edicoes: [
      {
        edicao_id: 'ed-atualizada-1850',
        tipo_edicao: 'atualizada',
        livro: 'Livro Múltiplo',
        ano: 1850,
        fonte_url: 'https://example.org/multipla-atual',
        criterio_editorial: 'Edição atualizada padrão.',
        versao_texto: fnv1a32(textoAtual.trim()),
        texto: textoAtual
      },
      {
        edicao_id: 'ed-historica-1850',
        tipo_edicao: 'historica',
        livro: 'Livro Múltiplo',
        ano: 1850,
        fonte_url: 'https://example.org/multipla-hist',
        criterio_editorial: 'Transcrição histórica.',
        versao_texto: fnv1a32(textoHist.trim()),
        texto: textoHist
      }
    ]
  };
  return { ...base, ...overrides };
}

function runValidator(filePath, extraArgs = []) {
  return spawnSync(process.execPath, [VALIDATOR, '--file', filePath, ...extraArgs], {
    cwd: REPO_ROOT,
    encoding: 'utf8'
  });
}

test.describe('29 — Validador de Esquema v2 do Catálogo (B022)', () => {
  let tmpDir;

  test.beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pasargada-valcat-'));
  });

  test.afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  function writeJson(name, data) {
    const p = path.join(tmpDir, name);
    fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf8');
    return p;
  }

  test('@onda02-b022 poemas.json oficial passa com e sem --expect-baseline-counts', () => {
    const realFile = path.join(REPO_ROOT, 'poemas.json');

    const resGeneral = runValidator(realFile);
    expect(resGeneral.status, resGeneral.stderr || resGeneral.stdout).toBe(0);
    expect(resGeneral.stdout).toContain('Validação de esquema v2 OK');

    const resBase = runValidator(realFile, ['--expect-baseline-counts']);
    expect(resBase.status, resBase.stderr || resBase.stdout).toBe(0);
    expect(resBase.stdout).toContain('"totalObras":330');
    expect(resBase.stdout).toContain('"totalAutores":18');
    expect(resBase.stdout).toContain('"multiEdicao":3');
  });

  test('@onda02-b022 fixtures válidas de edição única e edição múltipla passam sem exigir contagens 330/18/3', () => {
    const file = writeJson('validas.json', [makeSingleWork(), makeMultiWork()]);
    const res = runValidator(file);
    expect(res.status, res.stderr || res.stdout).toBe(0);
    expect(res.stdout).toContain('"edicaoUnica":1');
    expect(res.stdout).toContain('"multiEdicao":1');

    // Com --expect-baseline-counts deve reprovar
    const resBase = runValidator(file, ['--expect-baseline-counts']);
    expect(resBase.status).not.toBe(0);
    expect(resBase.stderr).toMatch(/baseline v0\.5\.1/i);
  });

  test('@onda02-b022 reprova ID duplicado, aliases ambíguos, colisão alias/ID, edição padrão inexistente, campo ausente, divergência topo/edição, edicao_id duplicado e hash inválido', () => {
    // 1. ID duplicado
    {
      const f = writeJson('dup-id.json', [makeSingleWork(), makeSingleWork()]);
      const r = runValidator(f);
      expect(r.status).not.toBe(0);
      expect(r.stderr).toMatch(/id.*duplicado/i);
    }

    // 2. Alias ambíguo entre duas obras distintas
    {
      const f = writeJson('alias-amb.json', [
        makeSingleWork({ id: 'obra-um', aliases: ['alias-comum'] }),
        makeSingleWork({ id: 'obra-dois', aliases: ['alias-comum'] })
      ]);
      const r = runValidator(f);
      expect(r.status).not.toBe(0);
      expect(r.stderr).toMatch(/alias ambíguo/i);
    }

    // 3. Alias colidindo com ID oficial
    {
      const f = writeJson('alias-colide.json', [
        makeSingleWork({ id: 'obra-um', aliases: [] }),
        makeSingleWork({ id: 'obra-dois', aliases: ['obra-um'] })
      ]);
      const r = runValidator(f);
      expect(r.status).not.toBe(0);
      expect(r.stderr).toMatch(/colide com um 'id' oficial/i);
    }

    // 4. edicao_padrao inexistente
    {
      const f = writeJson('bad-default-ed.json', [makeMultiWork({ edicao_padrao: 'inexistente' })]);
      const r = runValidator(f);
      expect(r.status).not.toBe(0);
      expect(r.stderr).toMatch(/edicao_padrao.*não existe/i);
    }

    // 5. Campo obrigatório ausente
    {
      const w = makeSingleWork();
      delete w.criterio_editorial;
      const f = writeJson('missing-field.json', [w]);
      const r = runValidator(f);
      expect(r.status).not.toBe(0);
      expect(r.stderr).toMatch(/criterio_editorial.*ausente/i);
    }

    // 6. Divergência de texto e versao_texto entre topo e edição padrão
    {
      const w = makeMultiWork({ texto: 'Texto alterado no topo', versao_texto: fnv1a32('Texto alterado no topo') });
      const f = writeJson('mismatch-top-ed.json', [w]);
      const r = runValidator(f);
      expect(r.status).not.toBe(0);
      expect(r.stderr).toMatch(/divergência de 'texto'/i);
      expect(r.stderr).toMatch(/divergência de 'versao_texto'/i);
    }

    // 7. edicao_id duplicado dentro da mesma obra
    {
      const w = makeMultiWork();
      w.edicoes[1] = { ...w.edicoes[0] };
      const f = writeJson('dup-ed-id.json', [w]);
      const r = runValidator(f);
      expect(r.status).not.toBe(0);
      expect(r.stderr).toMatch(/edicao_id.*duplicado/i);
    }

    // 8. Hash versao_texto divergente do texto
    {
      const f = writeJson('bad-hash.json', [makeSingleWork({ versao_texto: 'fnv1a32:deadbeef' })]);
      const r = runValidator(f);
      expect(r.status).not.toBe(0);
      expect(r.stderr).toMatch(/versao_texto.*divergente/i);
    }
  });
});
