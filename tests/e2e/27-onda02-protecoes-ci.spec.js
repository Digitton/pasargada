import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const CATALOG_AUDIT = path.join(REPO_ROOT, 'tests/audit/catalog-audit.mjs');
const RELEASE_INTEGRITY = path.join(REPO_ROOT, 'tests/audit/release-integrity.mjs');

function copyDirRecursive(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDirRecursive(from, to);
    else if (entry.isFile()) fs.copyFileSync(from, to);
  }
}

function makeTempRepoCopy(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const files = ['index.html', 'poemas.json', 'manifest.json', 'sw.js', 'README.md'];
  for (const f of files) {
    fs.copyFileSync(path.join(REPO_ROOT, f), path.join(dir, f));
  }
  copyDirRecursive(path.join(REPO_ROOT, 'icons'), path.join(dir, 'icons'));
  copyDirRecursive(path.join(REPO_ROOT, 'assets'), path.join(dir, 'assets'));
  if (fs.existsSync(path.join(REPO_ROOT, 'src'))) {
    copyDirRecursive(path.join(REPO_ROOT, 'src'), path.join(dir, 'src'));
  }
  const refDir = path.join(dir, 'docs/campanhas/ONDA-01B');
  fs.mkdirSync(refDir, { recursive: true });
  fs.copyFileSync(
    path.join(REPO_ROOT, 'docs/campanhas/ONDA-01B/referencia-v0.4.1.json'),
    path.join(refDir, 'referencia-v0.4.1.json')
  );
  return dir;
}

function runNode(script, args) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8'
  });
}

function readCombinedStylesForTest(rootDir) {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const styleTargets = [];
  const tokenRe = /<link\b[^>]*rel=["']stylesheet["'][^>]*>|<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  for (const m of html.matchAll(tokenRe)) {
    if (/^<style\b/i.test(m[0])) {
      styleTargets.push({ kind: 'inline', file: path.join(rootDir, 'index.html') });
    } else {
      const hrefMatch = m[0].match(/\bhref=["']([^"']+)["']/i);
      if (hrefMatch && !/^https?:\/\//i.test(hrefMatch[1])) {
        styleTargets.push({
          kind: 'external',
          file: path.join(rootDir, hrefMatch[1].replace(/^\.\//, ''))
        });
      }
    }
  }
  return styleTargets;
}

function replaceFirstInStyleFiles(rootDir, regex, replacer) {
  for (const t of readCombinedStylesForTest(rootDir)) {
    const txt = fs.readFileSync(t.file, 'utf8');
    if (regex.test(txt)) {
      fs.writeFileSync(t.file, txt.replace(regex, replacer), 'utf8');
      return t.file;
    }
  }
  throw new Error(`Padrão não encontrado nos estilos: ${regex}`);
}

test.describe('27 — Proteções da Onda 02 (B021): catalog-audit e release-integrity modulares', () => {
  const tempDirs = [];
  const newTemp = (p) => {
    const d = makeTempRepoCopy(p);
    tempDirs.push(d);
    return d;
  };

  test.afterEach(() => {
    while (tempDirs.length > 0) {
      fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
    }
  });

  test('@onda02-protecao catalog-audit aprova base válida com 60/60 pares distintos', () => {
    const dir = newTemp('pasargada-audit-ok-');
    const out = path.join(dir, '_out');
    const res = runNode(CATALOG_AUDIT, ['--root', dir, '--out-dir', out]);
    expect(res.status, res.stderr || res.stdout).toBe(0);
    const json = JSON.parse(fs.readFileSync(path.join(out, 'auditoria-catalogo.json'), 'utf8'));
    expect(json.counts.evaluatedContrastPairs).toBe(60);
    expect(json.counts.contrastFailures).toBe(0);
    expect(json.counts.contrastSchemaErrors).toBe(0);
  });

  test('@onda02-protecao catalog-audit reprova tema ausente, cor inválida, CSS faltante, contraste <4.5 e <60 pares', () => {
    // 1. Tema ausente
    {
      const dir = newTemp('pasargada-audit-notheme-');
      replaceFirstInStyleFiles(dir, /\[data-theme=["']escuro["']\]/, '[data-theme="removido"]');
      const res = runNode(CATALOG_AUDIT, ['--root', dir, '--out-dir', path.join(dir, '_out')]);
      expect(res.status).not.toBe(0);
      expect(res.stderr).toMatch(/Tema obrigatório ausente.*escuro/i);
    }

    // 2. Cor inválida
    {
      const dir = newTemp('pasargada-audit-badhex-');
      replaceFirstInStyleFiles(dir, /(--text-primary\s*:\s*)#[0-9a-f]{3,6}/i, '$1rgb(10, 20, 30)');
      const res = runNode(CATALOG_AUDIT, ['--root', dir, '--out-dir', path.join(dir, '_out')]);
      expect(res.status).not.toBe(0);
      expect(res.stderr).toMatch(/ausente ou inválida.*--text-primary/i);
    }

    // 3. Arquivo CSS referenciado ausente no disco
    {
      const dir = newTemp('pasargada-audit-misscss-');
      const idx = path.join(dir, 'index.html');
      const html = fs.readFileSync(idx, 'utf8');
      fs.writeFileSync(
        idx,
        html.replace('</head>', '  <link rel="stylesheet" href="./src/css/inexistente.css" />\n</head>'),
        'utf8'
      );
      const res = runNode(CATALOG_AUDIT, ['--root', dir, '--out-dir', path.join(dir, '_out')]);
      expect(res.status).not.toBe(0);
      expect(res.stderr).toMatch(/Arquivo CSS referenciado ausente.*inexistente\.css/i);
    }

    // 4. Contraste insuficiente sem arredondar (4.478:1 < 4.5:1)
    {
      const dir = newTemp('pasargada-audit-lowcontrast-');
      const claroRe = /(\[data-theme=["']claro["']\]\s*\{[\s\S]*?--bg-page\s*:\s*)#[0-9a-f]{3,6}([\s\S]*?--text-muted\s*:\s*)#[0-9a-f]{3,6}/i;
      replaceFirstInStyleFiles(dir, claroRe, '$1#FFFFFF$2#777777');
      const res = runNode(CATALOG_AUDIT, ['--root', dir, '--out-dir', path.join(dir, '_out')]);
      expect(res.status).not.toBe(0);
      expect(res.stderr).toMatch(/Falhas de contraste WCAG AA/i);
      expect(res.stderr).toMatch(/#777777/i);
    }

    // 5. Menos de 60 pares avaliados (remove token de fundo)
    {
      const dir = newTemp('pasargada-audit-lt60-');
      replaceFirstInStyleFiles(dir, /--bg-active\s*:\s*[^;]+;/i, '');
      const res = runNode(CATALOG_AUDIT, ['--root', dir, '--out-dir', path.join(dir, '_out')]);
      expect(res.status).not.toBe(0);
      expect(res.stderr).toMatch(/60 pares/i);
    }
  });

  test('@onda02-protecao release-integrity aprova base válida e reprova CSS/JS ausente do disco, CORE_ASSETS, allowlist ou com ciclo ES', () => {
    // 0. Base válida
    {
      const dir = newTemp('pasargada-rel-ok-');
      const res = runNode(RELEASE_INTEGRITY, ['--root', dir, '--skip-published-check']);
      expect(res.status, res.stderr || res.stdout).toBe(0);
    }

    // 1. CSS referenciado ausente no disco
    {
      const dir = newTemp('pasargada-rel-misscss-');
      const idx = path.join(dir, 'index.html');
      fs.writeFileSync(
        idx,
        fs.readFileSync(idx, 'utf8').replace('</head>', '  <link rel="stylesheet" href="./src/css/faltante.css" />\n</head>'),
        'utf8'
      );
      const res = runNode(RELEASE_INTEGRITY, ['--root', dir, '--skip-published-check']);
      expect(res.status).not.toBe(0);
      expect(res.stderr).toMatch(/ausente no disco.*src\/css\/faltante\.css/i);
    }

    // 2. CSS no disco mas fora de CORE_ASSETS e PUBLISH_ALLOWLIST
    {
      const dir = newTemp('pasargada-rel-unlistedcss-');
      fs.mkdirSync(path.join(dir, 'src/css'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/css/extra-nao-listado.css'), 'body { color: inherit; }\n', 'utf8');
      const idx = path.join(dir, 'index.html');
      fs.writeFileSync(
        idx,
        fs.readFileSync(idx, 'utf8').replace('</head>', '  <link rel="stylesheet" href="./src/css/extra-nao-listado.css" />\n</head>'),
        'utf8'
      );
      const res = runNode(RELEASE_INTEGRITY, ['--root', dir, '--skip-published-check']);
      expect(res.status).not.toBe(0);
      expect(res.stderr).toMatch(/ausente em CORE_ASSETS.*extra-nao-listado\.css/i);
      expect(res.stderr).toMatch(/ausente em PUBLISH_ALLOWLIST.*extra-nao-listado\.css/i);
    }

    // 3. Módulo ES com import ausente em CORE_ASSETS e PUBLISH_ALLOWLIST
    {
      const dir = newTemp('pasargada-rel-jsdep-');
      fs.mkdirSync(path.join(dir, 'src/js'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/js/probe-a.js'), "import './probe-b.js';\nexport const a = 1;\n", 'utf8');
      fs.writeFileSync(path.join(dir, 'src/js/probe-b.js'), 'export const b = 2;\n', 'utf8');
      const idx = path.join(dir, 'index.html');
      fs.writeFileSync(
        idx,
        fs.readFileSync(idx, 'utf8').replace('</body>', '  <script type="module" src="./src/js/probe-a.js"></script>\n</body>'),
        'utf8'
      );
      const res = runNode(RELEASE_INTEGRITY, ['--root', dir, '--skip-published-check']);
      expect(res.status).not.toBe(0);
      expect(res.stderr).toMatch(/CORE_ASSETS.*probe-b\.js/i);
      expect(res.stderr).toMatch(/PUBLISH_ALLOWLIST.*probe-b\.js/i);
    }

    // 4. Ciclo de importação em módulos ES
    {
      const dir = newTemp('pasargada-rel-cycle-');
      fs.mkdirSync(path.join(dir, 'src/js'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/js/cyc-a.js'), "import { b } from './cyc-b.js';\nexport const a = () => b;\n", 'utf8');
      fs.writeFileSync(path.join(dir, 'src/js/cyc-b.js'), "import { a } from './cyc-a.js';\nexport const b = () => a;\n", 'utf8');
      const idx = path.join(dir, 'index.html');
      fs.writeFileSync(
        idx,
        fs.readFileSync(idx, 'utf8').replace('</body>', '  <script type="module" src="./src/js/cyc-a.js"></script>\n</body>'),
        'utf8'
      );
      const res = runNode(RELEASE_INTEGRITY, ['--root', dir, '--skip-published-check']);
      expect(res.status).not.toBe(0);
      expect(res.stderr).toMatch(/Ciclo de importação.*cyc-a\.js.*cyc-b\.js/i);
    }
  });

  test('@onda02-protecao varredura independente do _site comprova todas as dependências presentes e reprova omissão simultânea em CORE_ASSETS e allowlist', () => {
    // 1. Gera _site temporário e percorre o grafo independentemente de CORE_ASSETS e PUBLISH_ALLOWLIST
    const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pasargada-indep-site-'));
    tempDirs.push(stageDir);
    const stageRes = runNode(RELEASE_INTEGRITY, ['--stage', stageDir, '--skip-published-check']);
    expect(stageRes.status, stageRes.stderr || stageRes.stdout).toBe(0);

    const resolveDep = (fromRel, rawRef) => {
      if (!rawRef) return null;
      const ref = rawRef.trim();
      if (!ref || /^(?:https?:|data:|blob:|mailto:|#|\/\/)/i.test(ref)) return null;
      const clean = ref.split('?')[0].split('#')[0];
      if (!clean) return null;
      const dir = path.posix.dirname(fromRel.replace(/\\/g, '/'));
      const res = path.posix.normalize(path.posix.join(dir === '.' ? '' : dir, clean));
      return res.startsWith('..') ? null : res;
    };

    const html = fs.readFileSync(path.join(stageDir, 'index.html'), 'utf8');
    const deps = new Set(['index.html']);
    const cssQueue = [];
    const jsQueue = [];
    for (const m of html.matchAll(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi)) {
      const rel = resolveDep('index.html', m[1]);
      if (!rel) continue;
      deps.add(rel);
      if (rel.endsWith('.css')) cssQueue.push(rel);
    }
    for (const m of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)) {
      const rel = resolveDep('index.html', m[1]);
      if (!rel) continue;
      deps.add(rel);
      if (/\.(?:js|mjs)$/i.test(rel)) jsQueue.push(rel);
    }
    const manifest = JSON.parse(fs.readFileSync(path.join(stageDir, 'manifest.json'), 'utf8'));
    for (const icon of (manifest.icons || [])) {
      const rel = resolveDep('manifest.json', icon.src);
      if (rel) deps.add(rel);
    }
    const visitedCss = new Set();
    while (cssQueue.length > 0) {
      const cssRel = cssQueue.shift();
      if (visitedCss.has(cssRel)) continue;
      visitedCss.add(cssRel);
      const css = fs.readFileSync(path.join(stageDir, cssRel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const um of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
        const rel = resolveDep(cssRel, um[1]);
        if (rel) deps.add(rel);
      }
      for (const im of css.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']/gi)) {
        const rel = resolveDep(cssRel, im[1]);
        if (rel) { deps.add(rel); cssQueue.push(rel); }
      }
    }
    const visitedJs = new Set();
    while (jsQueue.length > 0) {
      const jsRel = jsQueue.shift();
      if (visitedJs.has(jsRel)) continue;
      visitedJs.add(jsRel);
      const code = fs.readFileSync(path.join(stageDir, jsRel), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '');
      for (const m of code.matchAll(/(?:^|[\n;])\s*(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g)) {
        const rel = resolveDep(jsRel, m[1]);
        if (rel) { deps.add(rel); if (/\.(?:js|mjs)$/i.test(rel)) jsQueue.push(rel); }
      }
      for (const fm of code.matchAll(/fetch\(\s*["'](\.\/[^"']+)["']\s*\)/g)) {
        // fetch('./...') no navegador resolve relativo ao documento (index.html), não ao módulo JS
        const rel = resolveDep('index.html', fm[1]);
        if (rel) deps.add(rel);
      }
    }

    const missingInSite = [...deps].filter((d) => !fs.existsSync(path.join(stageDir, d)));
    expect(missingInSite).toEqual([]);
    expect([...deps]).toContain('poemas.json');
    expect([...visitedCss]).toHaveLength(5);
    expect([...visitedJs]).toHaveLength(18);
    expect(fs.existsSync(path.join(stageDir, 'assets/fonts/licenses/OFL-EB-Garamond.txt'))).toBe(true);
    expect(fs.existsSync(path.join(stageDir, 'assets/fonts/licenses/OFL-Inter.txt'))).toBe(true);
    expect(fs.existsSync(path.join(stageDir, 'assets/fonts/licenses/OFL-Lora.txt'))).toBe(true);

    const listAll = (d, b = d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
      const p = path.join(d, e.name);
      return e.isDirectory() ? listAll(p, b) : [path.relative(b, p).replace(/\\/g, '/')];
    });
    const siteFiles = listAll(stageDir);
    const leaked = siteFiles.filter((f) =>
      f.startsWith('tests/') || f.startsWith('docs/') || f.startsWith('.github/') ||
      f === 'README.md' || f.includes('bench-catalogo')
    );
    expect(leaked).toEqual([]);

    // 2. Dependência importada pela interface (main.js) e omitida simultaneamente de CORE_ASSETS e PUBLISH_ALLOWLIST deve reprovar
    const dir = newTemp('pasargada-rel-both-omit-');
    fs.writeFileSync(path.join(dir, 'src/js/omitted-helper.js'), 'export const HELPER_FLAG = true;\n', 'utf8');
    const mainPath = path.join(dir, 'src/js/main.js');
    fs.writeFileSync(mainPath, `import { HELPER_FLAG } from './omitted-helper.js';\nvoid HELPER_FLAG;\n${fs.readFileSync(mainPath, 'utf8')}`, 'utf8');
    const res = runNode(RELEASE_INTEGRITY, ['--root', dir, '--skip-published-check']);
    expect(res.status).not.toBe(0);
    expect(res.stderr).toMatch(/CORE_ASSETS.*omitted-helper\.js/i);
    expect(res.stderr).toMatch(/PUBLISH_ALLOWLIST.*omitted-helper\.js/i);
  });
});
