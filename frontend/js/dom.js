// Tiny DOM helpers, language state and KaTeX integration (no framework, no build step).
import { plainTex } from './plaintex.js';
import { track } from './sus.js';

export const state = { lang: localStorageGet('geberberg.lang') || 'ar' };

function localStorageGet(k) { try { return globalThis.localStorage?.getItem(k); } catch { return null; } }
export function setLang(l) {
  state.lang = l;
  try { globalThis.localStorage?.setItem('geberberg.lang', l); } catch { /* ignore */ }
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
}
export const L = (ar, en) => (state.lang === 'ar' ? ar : en);
export const pick = (obj) => (obj ? obj[state.lang] ?? obj.en : '');

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style' && typeof v === 'object') Object.entries(v).forEach(([p, x]) => (p.startsWith('--') ? el.style.setProperty(p, x) : (el.style[p] = x)));
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

// ---- math rendering ----------------------------------------------------------------------
export function tex(latex, display = false) {
  const s = h('span', { class: 'tex' + (display ? ' tex-display' : ''), 'data-tex': latex, dir: 'ltr' }, plainTex(latex));
  renderOne(s);
  return s;
}
function renderOne(el) {
  if (!globalThis.katex || el.dataset.done) return;
  try {
    globalThis.katex.render(el.dataset.tex, el, { displayMode: el.classList.contains('tex-display'), throwOnError: false });
    el.dataset.done = '1';
  } catch { /* keep the raw text */ }
}
export function renderMath(root = document) { root.querySelectorAll('.tex:not([data-done])').forEach(renderOne); }

/** Text with inline $...$ math -> DocumentFragment. */
export function mathText(str) {
  const frag = document.createDocumentFragment();
  String(str).split(/(\$[^$]+\$)/g).forEach((part) => {
    if (part.startsWith('$') && part.endsWith('$') && part.length > 2) frag.append(tex(part.slice(1, -1)));
    else if (part) frag.append(document.createTextNode(part));
  });
  return frag;
}

export function loadKatex() {
  if (globalThis.katex) return;
  const add = (src) => new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.defer = true; s.onload = res; s.onerror = rej;
    document.head.append(s);
  });
  const css = (href) => document.head.append(h('link', { rel: 'stylesheet', href }));
  const CDN = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/';
  // Prefer a vendored copy (offline classrooms); fall back to the CDN.
  add('vendor/katex/katex.min.js').then(() => css('vendor/katex/katex.min.css'))
    .catch(() => add(CDN + 'katex.min.js').then(() => css(CDN + 'katex.min.css')))
    .then(() => renderMath(document), () => { /* math stays as plain LaTeX */ });
}

export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

export function tabs(defs, initial = 0) {
  const body = h('div', { class: 'tab-body' });
  const bar = h('div', { class: 'tabs', role: 'tablist' });
  const buttons = defs.map((d, i) => h('button', {
    class: 'tab', role: 'tab', type: 'button',
    onclick: () => select(i),
  }, d.label));
  buttons.forEach((b) => bar.append(b));
  function select(i) {
    buttons.forEach((b, j) => { b.classList.toggle('active', i === j); b.setAttribute('aria-selected', i === j); });
    track('tab:' + location.hash.slice(1) + '/' + i);
    clear(body).append(defs[i].render());
    renderMath(body);
  }
  select(initial);
  return h('div', {}, bar, body);
}

export const pill = (text, kind = '') => h('span', { class: `pill ${kind}` }, text);
export const debounce = (fn, ms = 150) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
