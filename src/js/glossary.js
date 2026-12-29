import { escapeHtml, normalizeStr } from './utils.js';

export const GLOSSARY_MAP = {"abrolhos": "Espinhos ou obstáculos difíceis; metaforicamente, sofrimentos e percalços da vida.", "afã": "Desejo ardente, ânsia intensa ou esforço cansativo.", "almo": "Que alimenta, vivifica ou consola; puro, benfazejo, sublime.", "amavios": "Feitiços de amor, filtros mágicos ou encantamentos sedutores.", "apojadura": "Abundância, plenitude de líquido que transborda.", "arcarias": "Conjunto de arcos arquitetônicos, comuns em claustros e conventos.", "aríete": "Antiga máquina de guerra usada para derrubar muralhas.", "arlequinal": "Relativo a arlequim; feito de retalhos, contrastes, cores e ambiguidades.", "asceta": "Pessoa dedicada à vida austera, espiritual e de renúncia material.", "aziago": "De mau agouro, infeliz, marcado por presságio funesto.", "bulcão": "Nuvem espessa e escura que anuncia tempestade; turbilhão.", "cálido": "Quente, ardente, inflamado.", "cândidas": "Brancas, puras, inocentes.", "cândido": "Branco, puro, ingênuo.", "carpir": "Lamentar com pranto, chorar dolorosamente.", "cicia": "Sussurra suavemente, como o vento passando entre as folhas.", "cismar": "Pensar profundamente, devanear em silêncio e recolhimento.", "clausura": "Recolhimento fechado em convento; isolamento.", "corola": "Conjunto de pétalas de uma flor.", "cresta": "Queima superficialmente, resseca pelo calor intenso.", "derradeiro": "Último, final.", "desatina": "Faz perder o tino ou a razão; enlouquece, perturba.", "dixe": "Pequeno enfeite, berloque ou joia singela.", "ebúrnea": "Da cor ou aparência do marfim; alvíssima.", "epigênesis": "Termo biológico usado por Augusto dos Anjos para designar o desenvolvimento progressivo da vida desde a origem.", "escarcéus": "Ondas grandes e revoltas no mar agitado.", "estertor": "Respiração ofegante e agônica, próxima da morte.", "estro": "Inspiração poética, entusiasmo criador.", "estuoso": "Fervilhante, impetuoso, agitado como mar revolto.", "etéreo": "Relativo ao céu; sutil, puro, quase imaterial.", "fagueiro": "Carinhoso, meigo, suave, acolhedor.", "falerno": "Famoso vinho da Antiguidade romana, muito celebrado por Horácio.", "ferina": "Feroz, cruel, própria de fera.", "gavroche": "Menino de rua travesso e corajoso (referência ao personagem de Victor Hugo).", "harpejo": "Som suave dedilhado em harpa ou instrumento de cordas.", "ignotos": "Desconhecidos, misteriosos, ocultos.", "inorgânica": "Sem vida orgânica; mineral, fria e inerte.", "lânguido": "Mole, frouxo, tomado de doce cansaço ou melancolia.", "lânguida": "Tomada de doce cansaço, abatimento suave ou melancolia.", "látego": "Chicote de couro; instrumento de açoite.", "ledo": "Alegre, contente, risonho.", "lida": "Trabalho árduo, esforço contínuo, labuta.", "lívidos": "Pálidos, arroxeados, sem cor de vida.", "louçã": "Viçosa, florida, graciosa e bela.", "macerado": "Amolecido pelo sofrimento, desgastado pela dor ou penitência.", "malferidos": "Gravemente feridos, magoados.", "merencório": "Melancólico, sombrio, tristonho.", "mortalha": "Pano branco em que se envolve um cadáver para sepultamento.", "nênias": "Cantos fúnebres de lamentação pelos mortos.", "óbolo": "Pequena moeda antiga; esmola modesta.", "pálio": "Dossel ou manto solene usado em procissões; imagem poética do céu estrelado.", "pélago": "Mar alto, oceano profundo e imenso.", "procela": "Tempestade violenta no mar.", "rutilância": "Brilho intenso, resplendor cintilante.", "sólio": "Trono elevado, assento real.", "soturno": "Sombrio, taciturno, escuro e melancólico.", "sudário": "Lençol fúnebre que cobre o corpo de um morto.", "tálamo": "Leito nupcial.", "tugúrio": "Cabana pobre, morada muito humilde.", "tresloucado": "Fora de si, exaltado, tomado de loucura amorosa.", "vórtice": "Redemoinho, turbilhão que arrasta para o centro."};

export const GLOSSARY_NORM = {};
Object.keys(GLOSSARY_MAP).forEach((k) => {
  GLOSSARY_NORM[normalizeStr(k)] = { term: k, def: GLOSSARY_MAP[k] };
});

export function formatVerseWithGlossary(lineText, verseIdx, options = {}) {
  const glossaryOn = Boolean(options.glossaryOn);
  const activeUid = options.activeGlossaryTriggerUid ?? null;
  const nextUid = options.nextUid;
  if (!glossaryOn) {
    return escapeHtml(lineText);
  }
  const tokens = lineText.split(/([A-Za-zÀ-ÖØ-öø-ÿ]+)/);
  return tokens.map((tok) => {
    if (/^[A-Za-zÀ-ÖØ-öø-ÿ]+$/.test(tok)) {
      const norm = normalizeStr(tok);
      if (GLOSSARY_NORM[norm]) {
        const count = typeof nextUid === 'function' ? nextUid() : 0;
        const uid = `g-${verseIdx}-${count}`;
        const expanded = activeUid === uid ? 'true' : 'false';
        return `<button type="button" class="gloss-word" data-gloss="${escapeHtml(norm)}" data-gloss-uid="${uid}" aria-expanded="${expanded}" aria-controls="gloss-popover">${escapeHtml(tok)}</button>`;
      }
    }
    return escapeHtml(tok);
  }).join('');
}
