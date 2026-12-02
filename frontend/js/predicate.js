// Safe predicate/quantifier evaluator (no eval). Used by the quantifier explorer.
// Grammar (loosest first):  imp -> or -> and -> not -> cmp -> add -> mul -> pow -> unary -> atom
import { ParseError } from './logic.js';

const MAX_LEN = 200, MAX_DOMAIN = 200;
const TOK = /\s*(?:(\d+(?:\.\d+)?)|(<=|>=|!=|==|≤|≥|≠|=>|->|→|&&|\|\||∧|∨|¬|∣)|([A-Za-z_][A-Za-z0-9_]*)|([-+*/%^()<>=!]))/y;

function tokenize(text) {
  if (text.length > MAX_LEN) throw new ParseError('predicate too long');
  const out = [];
  TOK.lastIndex = 0;
  let pos = 0;
  while (pos < text.length) {
    if (/^\s*$/.test(text.slice(pos))) break;
    TOK.lastIndex = pos;
    const m = TOK.exec(text);
    if (!m) throw new ParseError(`unexpected character '${text.slice(pos).trim()[0]}'`);
    if (m[1] !== undefined) out.push(['num', parseFloat(m[1])]);
    else if (m[2] !== undefined) out.push(['op', m[2]]);
    else if (m[3] !== undefined) {
      const w = m[3].toLowerCase();
      if (['and', 'or', 'not', 'implies', 'divides', 'mod'].includes(w)) out.push(['op', w]);
      else out.push(['id', m[3]]);
    } else out.push(['op', m[4]]);
    pos = TOK.lastIndex;
  }
  return out;
}

export function parsePredicate(text) {
  const t = tokenize(text);
  let i = 0;
  const isOp = (...v) => i < t.length && t[i][0] === 'op' && v.includes(t[i][1]);
  const next = () => t[i++];
  const fail = (m) => { throw new ParseError(m); };
  const expr = () => imp();
  const imp = () => { const l = or(); if (isOp('implies', '->', '=>', '→')) { next(); return ['imp', l, imp()]; } return l; };
  const or = () => { let l = and(); while (isOp('or', '||', '∨')) { next(); l = ['or', l, and()]; } return l; };
  const and = () => { let l = not(); while (isOp('and', '&&', '∧')) { next(); l = ['and', l, not()]; } return l; };
  const not = () => { if (isOp('not', '¬', '!')) { next(); return ['not', not()]; } return cmp(); };
  const cmp = () => {
    const l = add();
    if (isOp('==', '=', '!=', '≠', '<=', '≤', '>=', '≥', '<', '>', 'divides', '∣')) { const op = next()[1]; return ['cmp', op, l, add()]; }
    return l;
  };
  const add = () => { let l = mul(); while (isOp('+', '-')) { const op = next()[1]; l = ['bin', op, l, mul()]; } return l; };
  const mul = () => { let l = pow(); while (isOp('*', '/', '%', 'mod')) { const op = next()[1]; l = ['bin', op === 'mod' ? '%' : op, l, pow()]; } return l; };
  const pow = () => { const b = unary(); if (isOp('^')) { next(); return ['bin', '^', b, pow()]; } return b; };
  const unary = () => { if (isOp('-')) { next(); return ['neg', unary()]; } return atom(); };
  const atom = () => {
    if (i >= t.length) fail('unexpected end of predicate');
    const [k, v] = next();
    if (k === 'num') return ['num', v];
    if (k === 'id') return ['var', v];
    if (k === 'op' && v === '(') { const e = expr(); if (!isOp(')')) fail("expected ')'"); next(); return e; }
    return fail(`unexpected '${v}'`);
  };
  if (!t.length) fail('empty predicate');
  const node = expr();
  if (i !== t.length) fail(`unexpected '${t[i][1]}'`);
  return node;
}

export function freeVars(node, acc = new Set()) {
  if (node[0] === 'var') acc.add(node[1]);
  else if (node[0] !== 'num') node.slice(node[0] === 'cmp' || node[0] === 'bin' ? 2 : 1).forEach((c) => freeVars(c, acc));
  return acc;
}

export function evalNode(n, env) {
  switch (n[0]) {
    case 'num': return n[1];
    case 'var': if (!(n[1] in env)) throw new ParseError(`unknown variable '${n[1]}'`); return env[n[1]];
    case 'neg': return -num(evalNode(n[1], env));
    case 'not': return !bool(evalNode(n[1], env));
    case 'and': return bool(evalNode(n[1], env)) && bool(evalNode(n[2], env));
    case 'or': return bool(evalNode(n[1], env)) || bool(evalNode(n[2], env));
    case 'imp': return !bool(evalNode(n[1], env)) || bool(evalNode(n[2], env));
    case 'bin': {
      const a = num(evalNode(n[2], env)), b = num(evalNode(n[3], env));
      switch (n[1]) {
        case '+': return a + b; case '-': return a - b; case '*': return a * b;
        case '/': return a / b; case '%': return ((a % b) + b) % b; case '^': return a ** b;
      }
      break;
    }
    case 'cmp': {
      const a = num(evalNode(n[2], env)), b = num(evalNode(n[3], env));
      switch (n[1]) {
        case '==': case '=': return a === b; case '!=': case '≠': return a !== b;
        case '<': return a < b; case '>': return a > b; case '<=': case '≤': return a <= b; case '>=': case '≥': return a >= b;
        case 'divides': case '∣': return a === 0 ? b === 0 : b % a === 0;
      }
    }
  }
  throw new ParseError('bad expression');
}
const num = (v) => { if (typeof v !== 'number') throw new ParseError('expected a number, got a truth value'); return v; };
const bool = (v) => { if (typeof v !== 'boolean') throw new ParseError('expected a statement (true/false), got a number'); return v; };

/** "1..10" or "1, 2, 5" or "-3..3" -> number[] */
export function parseDomain(text) {
  const out = [];
  for (const part of text.split(/[\s,;،]+/).filter(Boolean)) {
    const r = /^(-?\d+)\.\.(-?\d+)$/.exec(part);
    if (r) { for (let v = +r[1]; v <= +r[2]; v++) { out.push(v); if (out.length > MAX_DOMAIN) throw new ParseError(`domain too large (max ${MAX_DOMAIN})`); } }
    else if (/^-?\d+(\.\d+)?$/.test(part)) out.push(+part);
    else throw new ParseError(`bad domain item '${part}'`);
  }
  if (!out.length) throw new ParseError('empty domain');
  if (out.length > MAX_DOMAIN) throw new ParseError(`domain too large (max ${MAX_DOMAIN})`);
  return [...new Set(out)];
}

/**
 * Evaluate Q1 v1 Q2 v2 ... P over a finite domain.
 * prefix: [{q:'all'|'ex', v:'x'}, ...]. Returns {value, witness} where witness is the
 * counterexample (for a false ∀) or example (for a true ∃) assignment found along the way.
 */
export function evalQuantified(prefix, predicate, domain) {
  const node = typeof predicate === 'string' ? parsePredicate(predicate) : predicate;
  const names = new Set(prefix.map((p) => p.v));
  for (const v of freeVars(node)) if (!names.has(v)) throw new ParseError(`variable '${v}' is not quantified`);
  if (names.size !== prefix.length) throw new ParseError('each variable can be quantified only once');
  const go = (k, env) => {
    if (k === prefix.length) return { value: bool(evalNode(node, env)), witness: {} };
    const { q, v } = prefix[k];
    let last = null;
    for (const d of domain) {
      const r = go(k + 1, { ...env, [v]: d });
      last = r;
      if (q === 'all' && !r.value) return { value: false, witness: { [v]: d, ...r.witness } };
      if (q === 'ex' && r.value) return { value: true, witness: { [v]: d, ...r.witness } };
    }
    return { value: q === 'all', witness: {} };
  };
  return go(0, {});
}

/** Logical negation of a quantifier prefix: flips every quantifier (negation is applied to the predicate). */
export const negatePrefix = (prefix) => prefix.map((p) => ({ ...p, q: p.q === 'all' ? 'ex' : 'all' }));
