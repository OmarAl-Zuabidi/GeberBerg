// Readable plain-text fallback for the LaTeX we emit, used when KaTeX cannot be loaded.
const SYM = [
  ['\\leftrightarrow', '↔'], ['\\Rightarrow', '⇒'], ['\\to', '→'], ['\\land', '∧'], ['\\lor', '∨'], ['\\neg', '¬'], ['\\oplus', '⊕'],
  ['\\top', '1'], ['\\bot', '0'], ['\\cap', '∩'], ['\\cup', '∪'], ['\\setminus', '\\'], ['\\triangle', 'Δ'], ['\\lambda', 'λ'],
  ['\\cdots', '…'], ['\\ldots', '…'], ['\\cdot', '·'], ['\\times', '×'], ['\\geq', '≥'], ['\\ge', '≥'], ['\\leq', '≤'], ['\\le', '≤'],
  ['\\pm', '±'], ['\\det', 'det'], ['\\in', '∈'], ['\\notin', '∉'], ['\\;', ' '], ['\\,', ' '], ['\\ ', ' '], ['\\_', '_'], ['\\quad', '  '],
];
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻', '+': '⁺', n: 'ⁿ', c: 'ᶜ' };

export function plainTex(src) {
  let s = String(src);
  // environments: rows separated by ';' columns by ','
  s = s.replace(/\\begin\{cases\}([\s\S]*?)\\end\{cases\}/g, (_, b) => '{ ' + b.replace(/\\\\/g, '; ').replace(/&/g, ' if ') + ' }');
  s = s.replace(/\\left\[\\begin\{array\}\{[^}]*\}([\s\S]*?)\\end\{array\}\\right\]/g, (_, b) => '[' + b.replace(/\\\\/g, '; ').replace(/&/g, ', ') + ']');
  s = s.replace(/\\begin\{bmatrix\}([\s\S]*?)\\end\{bmatrix\}/g, (_, b) => '[' + b.replace(/\\\\/g, '; ').replace(/&/g, ', ') + ']');
  s = s.replace(/\\text\{([^}]*)\}/g, '$1');
  for (let k = 0; k < 6; k++) {
    s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, (_, a, b) => `${/^[\w.-]+$/.test(a) ? a : `(${a})`}/${/^[\w.]+$/.test(b) ? b : `(${b})`}`);
    s = s.replace(/\\sqrt\{([^{}]*)\}/g, '√$1');
  }
  s = s.replace(/\\(left|right)/g, '');
  s = s.replace(/\^\{([^{}]*)\}/g, (_, e) => (/^[-+]?\w$|^[-+]?\d+$/.test(e) && [...e].every((c) => SUP[c]) ? [...e].map((c) => SUP[c]).join('') : `^(${e})`));
  s = s.replace(/\^(\w)/g, (_, e) => SUP[e] || `^${e}`);
  s = s.replace(/_\{([^{}]*)\}/g, '_$1');
  for (const [k, v] of SYM) s = s.split(k).join(v);
  return s.replace(/\\\\/g, '; ').replace(/[{}]/g, '').replace(/\s{2,}/g, ' ').trim();
}
