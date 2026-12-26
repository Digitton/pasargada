import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');

function normalizeStr(str) {
  return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function slugify(str) {
  return normalizeStr(str).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
}

function fnv1a32(str) {
  let h = 0x811c9dc5;
  const s = String(str || '').replace(/\r\n/g, '\n');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `fnv1a32:${(h >>> 0).toString(16).padStart(8, '0')}`;
}

const REVISED_BIOS = {
  'Luís de Camões': 'Poeta português do Classicismo, autor da epopeia Os Lusíadas (1572) e de extensa obra lírica reunida postumamente nas Rimas (1595).',
  'Bocage': 'Manuel Maria Barbosa du Bocage, nascido em Setúbal, destacou-se no soneto lírico e satírico, representando a transição do Arcadismo para a sensibilidade pré-romântica em Portugal.',
  'Gonçalves Dias': 'Poeta maranhense da primeira geração romântica brasileira, autor de Primeiros Cantos (1846) e referência da lírica indianista e nacionalista.',
  'Álvares de Azevedo': 'Poeta paulistano da segunda geração romântica brasileira, autor de Lira dos Vinte Anos (1853), marcado pela melancolia, ironia e imaginação noturna.',
  'Castro Alves': 'Poeta baiano da terceira geração romântica brasileira, autor de Espumas Flutuantes (1870), reconhecido pelo lirismo amoroso e pela poesia social e abolicionista.',
  'Machado de Assis': 'Romancista, contista e poeta carioca, fundador da Academia Brasileira de Letras, autor de Crisálidas (1864) e Ocidentais (1901), cuja poesia une contenção clássica e delicadeza afetiva.',
  'Olavo Bilac': 'Poeta carioca e um dos principais nomes do Parnasianismo brasileiro, autor de Poesias (1888), reconhecido pelo apuro métrico e sonoro.',
  'Cruz e Sousa': 'Poeta catarinense e referência central do Simbolismo brasileiro, autor de Broquéis (1893), destacado pela musicalidade e intensidade espiritual.',
  'Augusto dos Anjos': 'Poeta paraibano, autor de Eu (1912), conhecido por fundir vocabulário científico, angústia existencial e rigor formal.',
  'Florbela Espanca': 'Poeta portuguesa nascida em Vila Viçosa (Alentejo), autora de Livro de Sóror Saudade (1923), reconhecida pela força confessional e rigor formal de seus sonetos.',
  'Fernando Pessoa': 'Poeta lisboeta e figura central do Modernismo português, autor de extensa obra assinada em nome próprio (ortônimo) e por meio de heterônimos como Alberto Caeiro, Ricardo Reis e Álvaro de Campos.',
  'Mário de Andrade': 'Escritor, musicólogo e crítico paulistano, autor de Pauliceia Desvairada (1922) e um dos principais articuladores da Semana de Arte Moderna.',
  'Oswald de Andrade': 'Poeta e dramaturgo paulistano, autor de Pau-Brasil (1925), pioneiro na síntese poética, no humor crítico e na valorização da fala brasileira.'
};

// Edições históricas das 3 obras coincidentes (transcrições Wikisource consultadas pelo Antigravity
// em 26/12/2026 + conferência visual independente dos fac-símiles informada pelo ChatGPT na revisão
// de fechamento da 1B, com 5/4/4 estrofes restauradas)
const OVERLAP_EDITIONS = {
  'goncalves-dias-cancao-do-exilio': {
    edicao_padrao: 'primeiros-cantos-1846-atualizada',
    historica: {
      edicao_id: 'primeiros-cantos-1846-historica',
      tipo_edicao: 'historica',
      livro: 'Primeiros Cantos',
      ano: 1846,
      fonte_url: 'https://upload.wikimedia.org/wikipedia/commons/f/f5/Primeiros_cantos-_poesias.pdf',
      criterio_editorial: 'Transcrição histórica consultada na Wikisource pelo Antigravity (Primeiros cantos- poesias.pdf, p. 13-14, rev. 547074/547083, level=3); 5 estrofes, 24 versos e pronome "eu" antes de "desfructe" no v. 21 confirmados visualmente pela revisão independente (ChatGPT) no fac-símile de Primeiros Cantos (1846, pp. impressas 9-10).',
      texto: [
        'Minha terra tem palmeiras,\nOnde canta o Sabiá;\nAs aves, que aqui gorgeião,\nNão gorgeião como lá.',
        'Nosso céo tem mais estrellas,\nNossas varzeas tem mais flores,\nNossos bosques tem mais vida,\nNossa vida mais amores.',
        'Em scismar — sósinho — á noite —\nMais prazer encontro eu lá;\nMinha terra tem palmeiras,\nOnde canta o Sabiá.',
        'Minha terra tem primores,\nQue taes não encontro eu cá;\nEm scismar — sósinho — á noite —\nMais prazer encontro eu lá;\nMinha terra tem palmeiras,\nOnde canta o Sabiá.',
        'Não permitta Deos que eu morra,\nSem que eu volte para lá;\nSem que eu desfructe os primores\nQue não encontro por cá;\nSem qu’inda aviste as palmeiras,\nOnde canta o Sabiá.'
      ].join('\n\n')
    },
    criterio_atualizada: 'Edição atualizada preservada da v0.4.1 (5 estrofes, E-02), mantendo vocabulário, métrica e ritmo originais.'
  },
  'machado-de-assis-a-carolina': {
    edicao_padrao: 'reliquias-de-casa-velha-1906-atualizada',
    historica: {
      edicao_id: 'reliquias-de-casa-velha-1906-historica',
      tipo_edicao: 'historica',
      livro: 'Relíquias de Casa Velha',
      ano: 1906,
      fonte_url: 'https://pt.wikisource.org/wiki/P%C3%A1gina:Reliquias_de_Casa_Velha.djvu/10',
      criterio_editorial: 'Transcrição histórica consultada na Wikisource pelo Antigravity (Reliquias de Casa Velha.djvu/10, rev. 449799, level=3); corrigido metadado anacrônico 1901 -> 1906; leitura "toda a humana lida" no v. 6 e 4 estrofes confirmadas visualmente pela revisão independente (ChatGPT).',
      texto: [
        'Querida, ao pé do leito derradeiro\nEm que descanças dessa longa vida,\nAqui venho e virei, pobre querida,\nTrazer-te o coração do companheiro.',
        'Pulsa-lhe aquelle affecto verdadeiro\nQue, a despeito de toda a humana lida,\nFez a nossa existencia appetecida\nE n’um recanto poz um mundo inteiro.',
        'Trago-te flores, — restos arrancados\nDa terra que nos viu passar unidos\nE ora mortos nos deixa e separados.',
        'Que eu, se tenho nos olhos mal feridos\nPensamentos de vida formulados,\nSão pensamentos idos e vividos.'
      ].join('\n\n')
    },
    criterio_atualizada: 'Edição atualizada preservada da v0.4.1 (Relíquias de Casa Velha, 1906, 4 estrofes, E-03); variante editorial "toda humana lida" mantida separadamente da leitura histórica "toda a humana lida".'
  },
  'cruz-e-sousa-acrobata-da-dor': {
    edicao_padrao: 'broqueis-1893-atualizada',
    historica: {
      edicao_id: 'broqueis-1893-historica',
      tipo_edicao: 'historica',
      livro: 'Broquéis',
      ano: 1893,
      fonte_url: 'https://digital.bbm.usp.br/bitstream/bbm/3901/1/004478_COMPLETO.pdf',
      criterio_editorial: 'Transcrição histórica corrigida conforme fac-símile BBM USP de Broquéis (1893, pp. impressas 105-106, 004478_COMPLETO.pdf), inspecionado visualmente pela revisão independente (ChatGPT): "gavroche" no v. 7 (divergência OCR "gavrochc" na Wikisource), vírgula ao final do v. 13 ("estuoso e quente,"), ausência aparente de ponto final no v. 14 ("tristissimo palhaço") e 4 estrofes.',
      texto: [
        "Gargalha, ri, n'um riso de tormenta,\nComo um palhaço, que desengonçado,\nNervoso, ri, n'um riso absurdo, inflado\nDe uma ironia e de uma dôr violenta.",
        'Da gargalhada atroz, sanguinolenta,\nAgita os guizos, e convulsionado\nSalta, gavroche, salta clown, varado\nPelo estertor dessa agonia lenta...',
        "Pédem-te bis e um bis não se despréza!\nVamos! retéza os musculos, retéza\nNessas macabras piruêtas d'aço...",
        'E embóra cáias sobre o chão, fremente,\nAfogado em teu sangue estuoso e quente,\nRi! Coração, tristissimo palhaço'
      ].join('\n\n')
    },
    criterio_atualizada: 'Edição atualizada preservada separadamente da histórica (Broquéis, 1893, 4 estrofes, E-04), mantendo "gavroche", vírgula no v. 13 e ponto final no v. 14.'
  }
};

function main() {
  const baselineRefPath = path.join(REPO_ROOT, 'docs/campanhas/ONDA-01B/referencia-v0.4.1.json');
  const baselineRef = JSON.parse(fs.readFileSync(baselineRefPath, 'utf8'));

  // Lê sempre da base v0.4.1 (git show 5e1f798) para garantir reprodutibilidade total
  const html041 = execFileSync('git', ['show', '5e1f798:index.html'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024
  });
  const catalog041Raw = execFileSync('git', ['show', '5e1f798:poemas.json'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024
  });

  const start = html041.indexOf('const BUILTIN_POEMS = [');
  const end = html041.indexOf('];', start) + 2;
  const builtin = vm.runInNewContext(`${html041.slice(start, end)}; BUILTIN_POEMS;`);
  const catalog = JSON.parse(catalog041Raw);

  const makeId = (r) => `${slugify(r.autor)}-${slugify(r.titulo)}`;
  const catalogById = new Map(catalog.map((r) => [makeId(r), r]));
  const builtinById = new Map(builtin.map((r) => [makeId(r), r]));

  const out = [];
  const seen = new Set();

  const convert = (raw, origin) => {
    const id = makeId(raw);
    if (seen.has(id)) return;
    seen.add(id);
    const autor = String(raw.autor).trim();
    const titulo = String(raw.titulo).trim();
    const rawLivro = String(raw.livro || '').trim();
    const cleanLivro = (!rawLivro || rawLivro.toLowerCase().startsWith('por '))
      ? 'Obra em domínio público'
      : rawLivro;
    const texto = String(raw.texto || '').replace(/\r\n/g, '\n').trim();
    const versaoTexto = fnv1a32(texto);
    const biografia = REVISED_BIOS[autor] || String(raw.biografia || 'Poeta clássico de língua portuguesa.').trim();

    if (origin === 'ambos' && OVERLAP_EDITIONS[id]) {
      const ov = OVERLAP_EDITIONS[id];
      const edAtualizada = {
        edicao_id: ov.edicao_padrao,
        tipo_edicao: 'atualizada',
        livro: cleanLivro,
        ano: raw.ano || '',
        fonte_url: ov.historica.fonte_url,
        criterio_editorial: ov.criterio_atualizada,
        versao_texto: versaoTexto,
        texto
      };
      const edHistorica = Object.assign({}, ov.historica, {
        versao_texto: fnv1a32(ov.historica.texto)
      });
      out.push({
        id,
        aliases: [],
        autor,
        datas: String(raw.datas || '').trim(),
        pais: String(raw.pais || 'Língua Portuguesa').trim(),
        movimento_literario: String(raw.movimento_literario || 'Clássico').trim(),
        biografia,
        titulo,
        livro: cleanLivro,
        ano: raw.ano || '',
        fonte_url: ov.historica.fonte_url,
        edicao_padrao: ov.edicao_padrao,
        tipo_edicao: 'atualizada',
        criterio_editorial: ov.criterio_atualizada,
        versao_texto: versaoTexto,
        texto,
        edicoes: [edAtualizada, edHistorica]
      });
      return;
    }

    const edicaoId = `${slugify(cleanLivro || 'padrao')}-${slugify(String(raw.ano || 'sd'))}-padrao`;
    out.push({
      id,
      aliases: [],
      autor,
      datas: String(raw.datas || '').trim(),
      pais: String(raw.pais || 'Língua Portuguesa').trim(),
      movimento_literario: String(raw.movimento_literario || 'Clássico').trim(),
      biografia,
      titulo,
      livro: cleanLivro,
      ano: raw.ano !== undefined && raw.ano !== null ? raw.ano : '',
      fonte_url: raw.fonte_url || null,
      edicao_padrao: edicaoId,
      tipo_edicao: 'unica',
      criterio_editorial: origin === 'embutido'
        ? 'Migrado integralmente de BUILTIN_POEMS (v0.4.1) sem alteração textual (E-01/E-07).'
        : 'Preservado integralmente do catálogo v0.4.1 sem modernização automática (E-01/D023).',
      versao_texto: versaoTexto,
      texto
    });
  };

  for (const r of builtin) {
    const id = makeId(r);
    convert(r, catalogById.has(id) ? 'ambos' : 'embutido');
  }
  for (const r of catalog) {
    const id = makeId(r);
    if (!builtinById.has(id)) convert(r, 'json');
  }

  // Validação rígida de igualdade dos conjuntos de 330 IDs contra referencia-v0.4.1.json
  const refIds = new Set(baselineRef.obras.map((o) => o.id));
  const outIds = new Set(out.map((o) => o.id));
  const missing = [...refIds].filter((id) => !outIds.has(id));
  const extra = [...outIds].filter((id) => !refIds.has(id));
  if (missing.length > 0 || extra.length > 0 || out.length !== 330) {
    throw new Error(`Conjunto de IDs divergiu! total=${out.length}, missing=${missing}, extra=${extra}`);
  }
  const authors = new Set(out.map((o) => slugify(o.autor)));
  if (authors.size !== 18) {
    throw new Error(`Esperado 18 autores, obtido ${authors.size}`);
  }

  fs.writeFileSync(path.join(REPO_ROOT, 'poemas.json'), JSON.stringify(out, null, 2), 'utf8');
  console.log(`poemas.json consolidado: ${out.length} obras, ${authors.size} autores, ${out.filter((o) => Array.isArray(o.edicoes)).length} obras multi-edição.`);
}

main();
