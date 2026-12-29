import { DANGEROUS_KEYS, ID_RE, POEM_WHITELIST_KEYS } from './config.js';

export function getUtf8ByteLength(str) {
  const s = String(str || '');
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(s).byteLength;
  }
  if (typeof Blob !== 'undefined') {
    return new Blob([s]).size;
  }
  return s.length;
}

export function createNullMap() {
  return Object.create(null);
}

export function isPlainObject(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

export function hasDangerousKey(node) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      if (hasDangerousKey(node[i])) return true;
    }
    return false;
  }
  const names = Object.getOwnPropertyNames(node);
  for (let i = 0; i < names.length; i++) {
    const k = names[i];
    if (DANGEROUS_KEYS.has(k)) return true;
    if (hasDangerousKey(node[k])) return true;
  }
  return false;
}

export function isValidId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= 400 && !DANGEROUS_KEYS.has(id) && ID_RE.test(id);
}

export function isQuotaError(err) {
  if (!err) return false;
  return err.name === 'QuotaExceededError' ||
    err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22 ||
    err.code === 1014;
}

export function normalizeStr(str) {
  return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function slugify(str) {
  return normalizeStr(str).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
}


export function getPoemLines(poemOrText) {
  const raw = typeof poemOrText === 'string'
    ? poemOrText
    : (poemOrText && typeof poemOrText.texto === 'string' ? poemOrText.texto : '');
  return raw.trim().split('\n').map((l) => l.trim()).filter(Boolean);
}


export function fnv1a32(str) {
  let h = 0x811c9dc5;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `fnv1a32:${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export function setSectionMsg(el, text, kind) {
  if (!el) return;
  el.className = kind === 'error' ? 'msg-error' : (kind === 'warn' ? 'msg-warn' : 'msg-ok');
  if (text) {
    el.textContent = text;
    el.classList.add('visible');
  } else {
    el.textContent = '';
    el.classList.remove('visible');
  }
}

export function downloadJsonFile(filename, dataObj) {
  const text = typeof dataObj === 'string' ? dataObj : JSON.stringify(dataObj, null, 2);
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function getPoemIdFromRaw(raw) {
  if (raw && isValidId(raw.id)) return raw.id;
  return `${slugify(raw.autor)}-${slugify(raw.titulo)}`;
}

export function canonicalPoemExtras(raw) {
  if (!isPlainObject(raw)) return '';
  const baseSet = new Set(POEM_WHITELIST_KEYS);
  const extras = Object.keys(raw).filter((k) => !baseSet.has(k) && !DANGEROUS_KEYS.has(k) && raw[k] !== undefined).sort();
  const obj = {};
  for (let i = 0; i < extras.length; i++) {
    obj[extras[i]] = raw[extras[i]];
  }
  return JSON.stringify(obj);
}

export function poemsEqualCanonical(a, b) {
  for (let i = 0; i < POEM_WHITELIST_KEYS.length; i++) {
    const k = POEM_WHITELIST_KEYS[i];
    const av = a[k] === undefined || a[k] === null ? '' : String(a[k]);
    const bv = b[k] === undefined || b[k] === null ? '' : String(b[k]);
    if (av !== bv) return false;
  }
  return canonicalPoemExtras(a) === canonicalPoemExtras(b);
}
