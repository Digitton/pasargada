import { state } from './state.js';
import { getAuthorById, getPoemById } from './catalog.js';
import { els } from './dom.js';
import { showToast } from './a11y.js';

export function stopSpeech() {
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }
  state.isSpeaking = false;
  els.btnSpeak.classList.remove('active-toggle');
  els.speakLabel.textContent = 'Ouvir';
}

export function toggleSpeech() {
  if (!('speechSynthesis' in window)) {
    showToast('Síntese de voz indisponível neste navegador');
    return;
  }
  if (state.isSpeaking) {
    stopSpeech();
    return;
  }
  const poem = getPoemById(state.selectedPoemId);
  if (!poem) return;
  const author = getAuthorById(poem.autorId);
  const utter = new SpeechSynthesisUtterance(`${poem.titulo}, de ${author.nome}.\n\n${poem.texto}`);
  utter.lang = 'pt-BR';
  utter.rate = 0.88;
  utter.onend = stopSpeech;
  utter.onerror = stopSpeech;
  state.isSpeaking = true;
  els.btnSpeak.classList.add('active-toggle');
  els.speakLabel.textContent = 'Parar';
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utter);
}
