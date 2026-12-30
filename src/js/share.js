import { CARD_FONT_SPECS } from './config.js';
import { escapeHtml, getPoemLines, slugify } from './utils.js';
import { state } from './state.js';
import { getAuthorById, getPoemById } from './catalog.js';
import { els } from './dom.js';
import { closeModalDialog, openModalDialog, showToast } from './a11y.js';

export function buildCardOptions() {
  const poem = getPoemById(state.selectedPoemId);
  if (!poem) return [];
  const options = [];
  const hl = (state.highlights[poem.id] || []).slice().sort((a, b) => a - b);
  const allLines = getPoemLines(poem);
  if (hl.length > 0) {
    const text = hl.map((i) => allLines[i]).filter(Boolean).join('\n');
    if (text) options.push({ label: `Versos grifados (${hl.length})`, text });
  }
  const stanzas = poem.texto.trim().split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
  stanzas.slice(0, 6).forEach((s, idx) => {
    const preview = s.split('\n')[0].slice(0, 38);
    options.push({ label: `Estrofe ${idx + 1} — "${preview}..."`, text: s });
  });
  return options;
}

export function drawShareCard() {
  const poem = getPoemById(state.selectedPoemId);
  if (!poem) return;
  const author = getAuthorById(poem.autorId);
  const canvas = els.shareCanvas;
  const isStory = state.cardRatio === 'story';
  canvas.width = 1080;
  canvas.height = isStory ? 1920 : 1080;
  const ctx = canvas.getContext('2d');

  const palettes = {
    sepia: { bg: '#F6F1E5', frame: '#CBBBA0', text: '#2C241B', muted: '#685948', accent: '#8B3A2B' },
    claro: { bg: '#FAF9F6', frame: '#D5CFC3', text: '#1F1D1A', muted: '#5C574F', accent: '#7A2E22' },
    escuro: { bg: '#181614', frame: '#443C33', text: '#EAE2D0', muted: '#A59B8B', accent: '#D69B66' }
  };
  const pal = palettes[state.cardTheme] || palettes.sepia;

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Editorial double frame
  ctx.strokeStyle = pal.frame;
  ctx.lineWidth = 3;
  ctx.strokeRect(54, 54, canvas.width - 108, canvas.height - 108);
  ctx.lineWidth = 1;
  ctx.strokeRect(66, 66, canvas.width - 132, canvas.height - 132);

  // Word-wrap selected lines
  const rawText = els.cardExcerptSelect.value || getPoemLines(poem).slice(0, 4).join('\n');
  const maxWidth = canvas.width - 220;
  let fontSize = isStory ? 50 : 44;
  const rawLines = rawText.split('\n').slice(0, 12);
  if (rawLines.length > 6) fontSize = isStory ? 42 : 34;

  ctx.font = `italic ${fontSize}px "EB Garamond", Georgia, serif`;
  const wrapped = [];
  rawLines.forEach((line) => {
    const words = line.trim().split(/\s+/);
    let cur = '';
    words.forEach((w) => {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && cur) {
        wrapped.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    });
    if (cur) wrapped.push(cur);
  });

  const lineH = fontSize * 1.48;
  const blockH = wrapped.length * lineH;
  const centerY = canvas.height / 2;
  const startY = centerY - blockH / 2 - 20;

  // Top ornament
  ctx.fillStyle = pal.accent;
  ctx.font = '44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('❦', canvas.width / 2, startY - 58);

  // Verses
  ctx.fillStyle = pal.text;
  ctx.font = `400 ${fontSize}px "EB Garamond", Georgia, serif`;
  ctx.textAlign = 'center';
  wrapped.forEach((ln, i) => {
    ctx.fillText(ln, canvas.width / 2, startY + i * lineH);
  });

  // Attribution
  const attrY = startY + blockH + 54;
  ctx.fillStyle = pal.accent;
  ctx.font = '600 32px "EB Garamond", Georgia, serif';
  ctx.fillText(`— ${author.nome}`, canvas.width / 2, attrY);

  ctx.fillStyle = pal.muted;
  ctx.font = 'italic 26px "Lora", Georgia, serif';
  ctx.fillText(`${poem.titulo}`, canvas.width / 2, attrY + 42);

  // Subtle colophon
  ctx.fillStyle = pal.muted;
  ctx.font = '500 20px "Inter", sans-serif';
  ctx.fillText('PASÁRGADA • POESIA CLÁSSICA', canvas.width / 2, canvas.height - 96);
}

export function openShareModal() {
  const opts = buildCardOptions();
  els.cardExcerptSelect.innerHTML = opts.map((o) => `<option value="${escapeHtml(o.text)}">${escapeHtml(o.label)}</option>`).join('');
  state.cardTheme = state.theme;
  document.querySelectorAll('[data-card-theme]').forEach((b) => {
    const active = b.dataset.cardTheme === state.cardTheme;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  document.querySelectorAll('[data-card-ratio]').forEach((b) => {
    b.setAttribute('aria-pressed', b.classList.contains('active') ? 'true' : 'false');
  });
  openModalDialog(els.shareModal, '#btn-close-share', '#btn-share-card');
  drawShareCard();
  if (document.fonts && typeof document.fonts.load === 'function') {
    const needFontLoad = CARD_FONT_SPECS.some((spec) => !document.fonts.check(spec));
    if (needFontLoad) {
      Promise.allSettled(CARD_FONT_SPECS.map((spec) => document.fonts.load(spec)).concat([document.fonts.ready])).then(() => {
        if (els.shareModal.classList.contains('open')) drawShareCard();
      });
    }
  }
}

export function closeShareModal(restoreFocus = true) {
  closeModalDialog(els.shareModal, restoreFocus);
}

export function initShareModalEvents() {
  els.btnShareCard.addEventListener('click', openShareModal);
  els.btnCloseShare.addEventListener('click', () => closeShareModal(true));
  els.shareModal.addEventListener('click', (e) => { if (e.target === els.shareModal) closeShareModal(true); });
  els.cardExcerptSelect.addEventListener('change', drawShareCard);

  document.querySelectorAll('[data-card-ratio]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cardRatio = btn.dataset.cardRatio;
      document.querySelectorAll('[data-card-ratio]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      drawShareCard();
    });
  });

  document.querySelectorAll('[data-card-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cardTheme = btn.dataset.cardTheme;
      document.querySelectorAll('[data-card-theme]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      drawShareCard();
    });
  });

  els.btnDownloadCard.addEventListener('click', () => {
    const poem = getPoemById(state.selectedPoemId);
    const link = document.createElement('a');
    link.download = `pasargada-${slugify(poem.titulo)}.png`;
    link.href = els.shareCanvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Cartão baixado em PNG');
  });

  els.btnNativeShare.addEventListener('click', () => {
    const poem = getPoemById(state.selectedPoemId);
    const author = getAuthorById(poem.autorId);
    if (navigator.share && els.shareCanvas.toBlob) {
      els.shareCanvas.toBlob(async (blob) => {
        if (!blob) return;
        const file = new File([blob], `pasargada-${slugify(poem.titulo)}.png`, { type: 'image/png' });
        try {
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ title: poem.titulo, text: `${poem.titulo} — ${author.nome}`, files: [file] });
          } else {
            await navigator.share({ title: poem.titulo, text: `${els.cardExcerptSelect.value}\n\n— ${author.nome} (${poem.titulo})` });
          }
        } catch (e) {
          // User cancelled
        }
      }, 'image/png');
    } else {
      els.btnDownloadCard.click();
    }
  });

}
