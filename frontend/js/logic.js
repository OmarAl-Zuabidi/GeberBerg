// Propositional-logic core (pure, DOM-free). Mirrors backend/geberberg/logic.py and is
// checked against the same conformance vectors (shared/logic_vectors.json).
// With {sets:true} the parser also accepts set notation: ∪ ∩ \ Δ and postfix complement.

export class ParseError extends Error {}

const WORDS = { and: 'and', or: 'or', not: 'not', xor: 'xor', implies: 'imp', iff: 'iff', true: 'true', false: 'false' };
const BASE = [
  ['iff', /<->|<=>|↔|⇔/y], ['imp', /->|=>|→|⇒/y], ['and', /&&|&|∧/y], ['or', /\|\||\||∨/y],
  ['xor', /⊕/y], ['not', /¬|~|!/y], ['lp', /\(/y], ['rp', /\)/y], ['prime', /'/y],
  ['ident', /[A-Za-z_][A-Za-z0-9_]*/y], ['digit', /\d/y],
];
const SETS = [['and', /∩/y], ['or', /∪/y], ['xor', /Δ|△/y], ['diff', /\\/y], ['prime', /ᶜ/y]];

export function tokenize(text, { sets = false } = {}) {
  if (text.length > 500) throw new ParseError('formula too long');
  const table = sets ? [...SETS, ...BASE] : BASE;
  const out = [];
  let pos = 0;
  while (pos < text.length) {
    if (/\s/.test(text[pos])) { pos++; continue; }
    let hit = null;
    for (const [kind, re] of table) {
      re.lastIndex = pos;
      const m = re.exec(text);
      if (m) { hit = [kind, m[0]]; break; }
    }
    if (!hit) throw new ParseError(`unexpected character '${text[pos]}'`);
    let [kind, val] = hit;
    if (kind === 'ident' && WORDS[val.toLowerCase()]) kind = WORDS[val.toLowerCase()];
    if (kind === 'digit') {
      if (val !== '0' && val !== '1') throw new ParseError('only 0 and 1 are allowed as constants');
      kind = val === '1' ? 'true' : 'false';
    }
    out.push([kind, val]);
    pos += val.length;
  }
  return out;
}

export function parse(text, opts = {}) {
  const toks = tokenize(text, opts);
  let i = 0;
  const peek = () => (i < toks.length ? toks[i][0] : null);
  const eat = (kind) => {
    if (i >= toks.length) throw new ParseError('unexpected end of formula');
    if (kind && toks[i][0] !== kind) throw new ParseError(`expected ${kind}, found '${toks[i][1]}'`);
    return toks[i++];
  };
  const leftAssoc = (next, kinds) => () => {
    let n = next();
    while (kinds.includes(peek())) { const k = eat()[0]; n = [k, n, next()]; }
    return n;
  };
  const atom = () => {
    const k = peek();
    if (k === 'lp') { eat(); const n = iff(); eat('rp'); return n; }
    if (k === 'ident') return ['var', eat()[1]];
    if (k === 'true' || k === 'false') { eat(); return ['const', k === 'true']; }
    throw new ParseError("expected a variable, constant or '('");
  };
  const postfix = () => { let n = atom(); while (peek() === 'prime') { eat(); n = ['not', n]; } return n; };
  const not = () => (peek() === 'not' ? (eat(), ['not', not()]) : postfix());
  const and = leftAssoc(not, ['and', 'diff']);
  const xor = leftAssoc(and, ['xor']);
  const or = leftAssoc(xor, ['or']);
  const imp = () => { const n = or(); if (peek() === 'imp') { eat(); return ['imp', n, imp()]; } return n; };
  const iff = leftAssoc(imp, ['iff']);
  if (!toks.length) throw new ParseError('empty formula');
  const node = iff();
  if (i !== toks.length) throw new ParseError(`unexpected token '${toks[i][1]}'`);
  return node;
}

export function variables(node) {
  const seen = new Set();
  const walk = (n) => {
    if (n[0] === 'var') seen.add(n[1]);
    else if (n[0] !== 'const') n.slice(1).forEach(walk);
  };
  walk(node);
  return [...seen].sort();
}

export function evaluate(node, env) {
  switch (node[0]) {
    case 'var':
      if (!(node[1] in env)) throw new ParseError(`unknown variable '${node[1]}'`);
      return env[node[1]];
    case 'const': return node[1];
    case 'not': return !evaluate(node[1], env);
    default: {
      const a = evaluate(node[1], env), b = evaluate(node[2], env);
      switch (node[0]) {
        case 'and': return a && b;
        case 'or': return a || b;
        case 'xor': return a !== b;
        case 'imp': return !a || b;
        case 'iff': return a === b;
        case 'diff': return a && !b;
      }
    }
  }
  throw new Error('bad node');
}

const PREC = { iff: 1, imp: 2, or: 3, xor: 4, and: 5, diff: 5, not: 6, var: 7, const: 7 };
const TEX = { and: '\\land', or: '\\lor', xor: '\\oplus', imp: '\\to', iff: '\\leftrightarrow', diff: '\\setminus' };
const TEX_SETS = { and: '\\cap', or: '\\cup', xor: '\\triangle', diff: '\\setminus' };

export function toLatex(node, parent = 0, sets = false) {
  const op = node[0];
  if (op === 'var') return node[1].replace(/_/g, '\\_');
  if (op === 'const') return node[1] ? '\\top' : '\\bot';
  if (op === 'not') {
    if (sets && (node[1][0] === 'var')) return `${toLatex(node[1], 0, sets)}^{c}`;
    return (sets ? '' : '\\neg ') + toLatex(node[1], PREC.not, sets) + (sets ? '^{c}' : '');
  }
  const p = PREC[op];
  const sym = (sets && TEX_SETS[op]) || TEX[op];
  const s = `${toLatex(node[1], p + (op === 'imp' ? 1 : 0), sets)} ${sym} ${toLatex(node[2], p + (op === 'imp' ? 0 : 1), sets)}`;
  return p < parent ? `(${s})` : s;
}

export function toText(node) {
  return toLatex(node).replace(/\\neg /g, '¬').replace(/\\land/g, '∧').replace(/\\lor/g, '∨')
    .replace(/\\oplus/g, '⊕').replace(/\\to/g, '→').replace(/\\leftrightarrow/g, '↔')
    .replace(/\\top/g, '1').replace(/\\bot/g, '0').replace(/\\_/g, '_');
}

function subformulas(node) {
  const out = [], keys = new Set();
  const walk = (n) => {
    if (n[0] === 'var' || n[0] === 'const') return;
    n.slice(1).forEach(walk);
    const k = JSON.stringify(n);
    if (!keys.has(k)) { keys.add(k); out.push(n); }
  };
  walk(node);
  return out;
}

export function* assignments(vs) {
  const n = vs.length;
  for (let i = 0; i < 2 ** n; i++) {
    const env = {};
    vs.forEach((v, j) => { env[v] = !((i >> (n - 1 - j)) & 1); });
    yield env;
  }
}

export function truthTable(text) {
  const node = parse(text);
  const vs = variables(node);
  if (vs.length > 10) throw new ParseError('too many variables (max 10)');
  const subs = subformulas(node);
  const rows = [...assignments(vs)].map((env) => ({
    values: vs.map((v) => env[v]),
    steps: subs.map((s) => evaluate(s, env)),
    result: evaluate(node, env),
  }));
  const res = rows.map((r) => r.result);
  return {
    formula: toText(node), latex: toLatex(node), variables: vs, rows,
    columns: subs.map((s) => ({ latex: toLatex(s), text: toText(s) })),
    classification: res.every(Boolean) ? 'tautology' : res.some(Boolean) ? 'contingency' : 'contradiction',
  };
}

export function equivalent(a, b) {
  const na = parse(a), nb = parse(b);
  const vs = [...new Set([...variables(na), ...variables(nb)])].sort();
  if (vs.length > 16) throw new ParseError('too many variables (max 16)');
  for (const env of assignments(vs)) {
    if (evaluate(na, env) !== evaluate(nb, env)) return { equivalent: false, counterexample: env, variables: vs };
  }
  return { equivalent: true, counterexample: null, variables: vs };
}

export function usesOperator(node, op) {
  return node[0] === op || (node[0] !== 'var' && node[0] !== 'const' && node.slice(1).some((c) => usesOperator(c, op)));
}
