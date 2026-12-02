import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, truthTable, equivalent, toLatex, ParseError, tokenize } from '../js/logic.js';
import { eigen2, det2, lerpMatrix, CUBE_EDGES, CUBE_VERTS } from '../js/linear.js';
import { compileExpr, regionsOf, evalExpr, sameRegions, parseElements, codeAtPoint, circles, natToInt } from '../js/sets.js';
import { PROOFS, makePool, checkChoice, shuffle } from '../js/proofs.js';
import { CHALLENGES, starsFor, levelOf, earnedXp } from '../js/challenges.js';

const vectors = JSON.parse(readFileSync(new URL('../../shared/logic_vectors.json', import.meta.url))).cases;

for (const c of vectors) {
  test(`conformance: ${c.formula}`, () => {
    const t = truthTable(c.formula);
    assert.deepEqual(t.variables, c.vars);
    assert.deepEqual(t.rows.map((r) => r.result), c.result);
    assert.equal(t.classification, c.class);
  });
}

test('parse errors', () => {
  for (const bad of ['', 'p and', '(p', 'p q', 'p $ q', '2', 'and p']) assert.throws(() => parse(bad), ParseError, bad);
});

test('precedence', () => {
  assert.deepEqual(parse('p or q and r'), ['or', ['var', 'p'], ['and', ['var', 'q'], ['var', 'r']]]);
  assert.deepEqual(parse('p -> q -> r'), ['imp', ['var', 'p'], ['imp', ['var', 'q'], ['var', 'r']]]);
});

test('latex parenthesisation matches the backend', () => {
  assert.equal(toLatex(parse('(p or q) and r')), '(p \\lor q) \\land r');
  assert.equal(toLatex(parse('p -> (q -> r)')), 'p \\to q \\to r');
  assert.equal(toLatex(parse('(p -> q) -> r')), '(p \\to q) \\to r');
});

test('equivalence with counterexample', () => {
  assert.ok(equivalent('not (p and q)', 'not p or not q').equivalent);
  const r = equivalent('p -> q', 'q -> p');
  assert.equal(r.equivalent, false);
  assert.deepEqual(r.counterexample, { p: true, q: false });
});

test('eigen2 symmetric, shear, rotation, scalar', () => {
  const e = eigen2([[2, 1], [1, 2]]);
  assert.deepEqual(e.values.map((x) => Math.round(x)), [3, 1]);
  assert.ok(Math.abs(Math.abs(e.vectors[0][0]) - Math.SQRT1_2) < 1e-9);
  const sh = eigen2([[1, 1], [0, 1]]);
  assert.equal(sh.vectors.length, 1);
  assert.deepEqual(sh.vectors[0].map((x) => Math.round(x)), [1, 0]);
  assert.equal(eigen2([[0, -1], [1, 0]]).real, false);
  assert.equal(eigen2([[3, 0], [0, 3]]).vectors.length, 2);
  const lower = eigen2([[1, 0], [1, 3]]);  // b = 0, c != 0
  for (const [i, v] of lower.vectors.entries()) {
    const Av = [1 * v[0], 1 * v[0] + 3 * v[1]];
    assert.ok(Math.abs(Av[0] - lower.values[i] * v[0]) < 1e-9 && Math.abs(Av[1] - lower.values[i] * v[1]) < 1e-9);
  }
});

test('lerp and det', () => {
  assert.deepEqual(lerpMatrix([[2, 0], [0, 2]], 0.5), [[1.5, 0], [0, 1.5]]);
  assert.equal(det2([[1, 2], [3, 4]]), -2);
  assert.equal(CUBE_VERTS.length, 8);
  assert.equal(CUBE_EDGES.length, 12);
});

test('set algebra via boolean algebra', () => {
  const sets = [['1', '2', '3'], ['3', '4'], ['5']];
  const U = ['1', '2', '3', '4', '5', '6'];
  assert.deepEqual(evalExpr(compileExpr('A ∩ B'), sets, U), ['3']);
  assert.deepEqual(evalExpr(compileExpr('A ∪ B'), sets, U), ['1', '2', '3', '4']);
  assert.deepEqual(evalExpr(compileExpr('A \\ B'), sets, U), ['1', '2']);
  assert.deepEqual(evalExpr(compileExpr("(A ∪ B)'"), sets, U), ['5', '6']);
  assert.deepEqual(evalExpr(compileExpr('AΔB'.replace('AΔB', 'A Δ B')), sets, U), ['1', '2', '4']);
  assert.ok(sameRegions(compileExpr("(A ∩ B)'"), compileExpr("A' ∪ B'")));  // De Morgan
  assert.ok(!sameRegions(compileExpr('A ∪ B'), compileExpr('A ∩ B')));
  assert.equal(regionsOf(compileExpr('A ∪ B ∪ C')).size, 7);
  assert.throws(() => compileExpr('A ∪ D'), ParseError);
  assert.deepEqual(parseElements('1, 2  3;4,,2'), ['1', '2', '3', '4']);
  const cs = circles(600, 400);
  assert.equal(codeAtPoint(0, 0, cs), 0);
  assert.equal(codeAtPoint(cs[0].x, cs[0].y - cs[0].r * 0.5, cs) & 4, 4);
  assert.deepEqual([0, 1, 2, 3, 4].map(natToInt), [0, 1, -1, 2, -2]);
});

test('proof pools: all steps present, order checking, deterministic shuffle', () => {
  for (const p of PROOFS) {
    const pool = makePool(p, 7);
    assert.equal(pool.length, p.steps.length + p.distractors.length);
    let next = 0;
    for (const s of p.steps) {
      const item = pool.find((x) => x.order === next);
      assert.ok(checkChoice(item, next).ok);
      next++;
    }
    const d = pool.find((x) => x.order === -1);
    assert.equal(checkChoice(d, 0).kind, 'distractor');
    assert.ok(d.why.en && d.why.ar);
    assert.equal(checkChoice(pool.find((x) => x.order === 2), 0).kind, 'too-early');
  }
  assert.deepEqual(shuffle([1, 2, 3, 4, 5], 3), shuffle([1, 2, 3, 4, 5], 3));
});

test('reference solutions pass their challenges', () => {
  const by = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));
  assert.ok(by['logic-xnor'].check('(p ∧ q) ∨ (¬p ∧ ¬q)').ok);
  assert.ok(!by['logic-xnor'].check('p <-> q').ok);
  assert.ok(!by['logic-xnor'].check('p or q').ok);
  assert.ok(by['logic-exactly-one'].check('(p ∧ ¬q ∧ ¬r) ∨ (¬p ∧ q ∧ ¬r) ∨ (¬p ∧ ¬q ∧ r)').ok);
  assert.ok(!by['logic-exactly-one'].check('p xor q xor r').ok);
  const taut = by['logic-tautologies'];
  assert.ok(taut.check([0, 2, 3, 4, 6]).ok);
  assert.ok(!taut.check([0, 1]).ok);
  assert.ok(by['sets-region'].check('B \\ (A ∪ C)').ok);
  assert.ok(!by['sets-region'].check('A').ok);
  assert.ok(by['sets-demorgan'].check("A' ∩ B'").ok);
  assert.ok(!by['sets-demorgan'].check("(A ∪ B)'").ok);
  assert.ok(!by['sets-demorgan'].check("A'").ok);
  assert.ok(by['rel-divides'].check(1).ok && !by['rel-divides'].check(0).ok);
  assert.ok(by['la-nilpotent'].check([[0, 1], [0, 0]]).ok && !by['la-nilpotent'].check([[0, 0], [0, 0]]).ok);
  assert.ok(by['la-eigen'].check([[2, 1], [0, 3]]).ok && !by['la-eigen'].check([[2, 0], [0, 3]]).ok);
  assert.ok(by['la-rotation'].check([[0, -1], [1, 0]]).ok);
  assert.ok(by['alg-subgroup'].check([0, 3, 6, 9]).ok);
  assert.ok(!by['alg-subgroup'].check([0, 1, 2, 3]).ok);
  assert.ok(!by['alg-subgroup'].check([3, 6, 9, 0, 1]).ok);
});

test('scoring', () => {
  assert.equal(starsFor(1, false), 3);
  assert.equal(starsFor(1, true), 2);
  assert.equal(starsFor(5, false), 1);
  assert.equal(levelOf(0), 1);
  assert.ok(earnedXp({ 'logic-xnor': { stars: 3 } }) > 0);
});

import { parsePredicate, evalQuantified, parseDomain, negatePrefix } from '../js/predicate.js';
import { plainTex } from '../js/plaintex.js';
import { susScore, susBand, summarize, toCsv } from '../js/sus.js';

test('predicate parser: arithmetic, comparison, divisibility, precedence', () => {
  const ev = (src, env = {}) => evalQuantified(Object.keys(env).map((v) => ({ q: 'ex', v })), src, [0]).value;
  assert.equal(evalQuantified([{ q: 'all', v: 'x' }], 'x^2 >= x', [1, 2, 3]).value, true);
  assert.equal(evalQuantified([{ q: 'all', v: 'x' }], '2 + 3 * x == 3 * x + 2', [0, 5]).value, true);
  assert.equal(evalQuantified([{ q: 'ex', v: 'x' }], '2 ^ 3 ^ 2 == 512 and x == 1', [1]).value, true); // right-assoc power
  assert.equal(evalQuantified([{ q: 'all', v: 'x' }], '-x < 1', [0, 1, 2]).value, true);
  assert.equal(evalQuantified([{ q: 'all', v: 'x' }], 'x mod 2 == 0 implies x divides 4', [2, 4]).value, true);
  assert.equal(evalQuantified([{ q: 'all', v: 'x' }], '(-3) % 5 == 2 and x >= 0', [1]).value, true);  // math modulo
  assert.equal(evalQuantified([{ q: 'all', v: 'x' }], 'not (x < 0) ∧ x ≤ 9', [0, 9]).value, true);
});

test('predicate: quantifier semantics, witnesses and nesting order', () => {
  const D = parseDomain('1..10');
  const r = evalQuantified([{ q: 'all', v: 'x' }, { q: 'ex', v: 'y' }], 'y > x', D);
  assert.equal(r.value, false); assert.deepEqual(r.witness, { x: 10 });       // counterexample x = 10
  const s = evalQuantified([{ q: 'ex', v: 'y' }, { q: 'all', v: 'x' }], 'y >= x', D);
  assert.equal(s.value, true); assert.equal(s.witness.y, 10);                   // ∃y∀x differs from ∀x∃y
  assert.equal(evalQuantified([{ q: 'all', v: 'x' }, { q: 'ex', v: 'y' }], 'x + y == 0', parseDomain('-5..5')).value, true);
  assert.equal(evalQuantified([{ q: 'ex', v: 'x' }], 'x * x == 2', parseDomain('-5..5')).value, false);
  // negation duality: ¬∀x∃y P  ≡  ∃x∀y ¬P
  const pre = [{ q: 'all', v: 'x' }, { q: 'ex', v: 'y' }];
  for (const p of ['y > x', 'x + y == 0', 'y == 2 * x', 'x divides y']) {
    const a = evalQuantified(pre, p, D).value, b = evalQuantified(negatePrefix(pre), `not (${p})`, D).value;
    assert.equal(a, !b, p);
  }
});

test('predicate: errors and limits', () => {
  for (const bad of ['', 'x +', 'x $ 1', '(x', 'x < < 2']) assert.throws(() => parsePredicate(bad), ParseError, bad);
  assert.throws(() => evalQuantified([{ q: 'all', v: 'x' }], 'x', [1]), ParseError);                   // number used as statement
  assert.throws(() => evalQuantified([{ q: 'all', v: 'x' }], 'x + (x < 1) == 2', [1]), ParseError);  // truth value used as number
  assert.throws(() => evalQuantified([{ q: 'all', v: 'x' }], 'x < z', [1]), ParseError);             // free variable
  assert.throws(() => evalQuantified([{ q: 'all', v: 'x' }, { q: 'ex', v: 'x' }], 'x > 0', [1]), ParseError);
  assert.throws(() => parseDomain('1..1000'), ParseError);
  assert.throws(() => parseDomain('a'), ParseError);
  assert.throws(() => parsePredicate('x'.repeat(300)), ParseError);
  assert.deepEqual(parseDomain('1..3, 7, 2'), [1, 2, 3, 7]);
  // no code execution path: identifiers that look dangerous are just unknown variables
  assert.throws(() => evalQuantified([{ q: 'all', v: 'x' }], 'constructor == 1', [1]), ParseError);
});

test('plainTex fallback is readable', () => {
  assert.equal(plainTex('(p \\lor q) \\land \\neg r'), '(p ∨ q) ∧ ¬ r');
  assert.equal(plainTex('p \\to q'), 'p → q');
  assert.equal(plainTex('\\frac{1}{2}'), '1/2');
  assert.equal(plainTex('\\frac{k(k+1)}{2}'), '(k(k+1))/2');
  assert.equal(plainTex('x^{2}+y^{10}'), 'x²+y¹⁰');
  assert.equal(plainTex('A^{c}'), 'Aᶜ');
  assert.equal(plainTex('\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}'), '[ 1 , 2 ; 3 , 4 ]');
  assert.equal(plainTex('\\lambda_1 = 3,\\ \\lambda_2 = 1'), 'λ_1 = 3, λ_2 = 1');
  const heavy = plainTex('\\left[\\begin{array}{cc|c} 1 & 0 & 2 \\\\ 0 & 1 & 3 \\end{array}\\right] \\lambda^{2} - 4\\lambda + 3');
  assert.ok(!/[\\\\{}]/.test(heavy), heavy);
  assert.ok(plainTex('\\sqrt{2}').startsWith('√'));
});

test('SUS scoring matches the published procedure', () => {
  assert.equal(susScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]), 100);
  assert.equal(susScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5]), 0);
  assert.equal(susScore([3, 3, 3, 3, 3, 3, 3, 3, 3, 3]), 50);
  assert.equal(susScore([4, 2, 4, 2, 4, 2, 4, 2, 4, 2]), 75);
  assert.equal(susScore([1, 2, 3]), null);
  assert.equal(susScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 6]), null);
  assert.equal(susBand(80), 'good'); assert.equal(susBand(90), 'excellent'); assert.equal(susBand(null), null);
  const s = summarize([{ sus: [5, 1, 5, 1, 5, 1, 5, 1, 5, 1] }, { sus: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3] }, { sus: [] }]);
  assert.equal(s.n, 2); assert.equal(s.mean, 75);
  const csv = toCsv([{ id: 'a', ts: 't', role: 'student', level: 'y1', lang: 'ar', sus: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3], tasks: ['x', 'y'], liked: 'say "hi"', improve: '' }]);
  assert.ok(csv.split('\n')[1].includes('""hi""') && csv.split('\n')[1].includes('"50"'));
});

test('all challenges are well-formed and the extended reference solutions pass', () => {
  const ids = new Set();
  for (const c of CHALLENGES) {
    assert.ok(!ids.has(c.id), 'duplicate id ' + c.id); ids.add(c.id);
    assert.ok(c.title.ar && c.title.en && c.prompt.ar && c.prompt.en && c.hint.ar && c.hint.en, c.id);
    assert.ok(['logic', 'sets', 'linalg', 'algebra'].includes(c.module) && c.xp > 0 && typeof c.check === 'function', c.id);
    if (c.type === 'mcq') { assert.ok(c.options.length >= 3 && c.answer >= 0 && c.answer < c.options.length, c.id); c.options.forEach((o) => assert.ok(o.ar && o.en)); for (let i = 0; i < c.options.length; i++) assert.equal(c.check(i).ok, i === c.answer, c.id + ':' + i); }
  }
  assert.ok(CHALLENGES.length >= 25);
  const by = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));
  assert.ok(by['logic-imp-or'].check('¬p ∨ q').ok && !by['logic-imp-or'].check('p → q').ok && !by['logic-imp-or'].check('¬p').ok);
  assert.ok(by['logic-majority'].check('(p∧q)∨(p∧r)∨(q∧r)').ok && !by['logic-majority'].check('p∧q').ok);
  assert.ok(by['logic-negation'].check([0, 4]).ok && !by['logic-negation'].check([0, 4, 3]).ok);
  assert.ok(by['sets-symdiff'].check("(A ∩ B') ∪ (A' ∩ B)").ok && !by['sets-symdiff'].check('A Δ B').ok && !by['sets-symdiff'].check('A ∪ B').ok);
  assert.ok(by['sets-distrib'].check('(A ∩ B) ∪ (A ∩ C)').ok && !by['sets-distrib'].check('A ∩ (B ∪ C)').ok && !by['sets-distrib'].check('A ∩ B').ok);
  assert.ok(by['la-singular'].check([[1, 2], [2, 4]]).ok && !by['la-singular'].check([[1, 0], [0, 0]]).ok);
  assert.ok(by['la-reflect-diag'].check([[0, 1], [1, 0]]).ok && !by['la-reflect-diag'].check([[1, 0], [0, -1]]).ok);
  assert.ok(by['la-projection'].check([[1, 0], [0, 0]]).ok && by['la-projection'].check([[0.5, 0.5], [0.5, 0.5]]).ok);
  assert.ok(!by['la-projection'].check([[1, 0], [0, 1]]).ok && !by['la-projection'].check([[0, 0], [0, 0]]).ok && !by['la-projection'].check([[2, 0], [0, 0]]).ok);
  assert.ok(by['alg-sub6'].check([0, 2, 4, 6, 8, 10]).ok && !by['alg-sub6'].check([0, 1, 2, 3, 4, 5]).ok);
  assert.ok(by['alg-sub5'].check([0, 3, 6, 9, 12]).ok && !by['alg-sub5'].check([0, 5, 10]).ok);
});

test('proof library: every proof is consistent', () => {
  assert.ok(PROOFS.length >= 14);
  const ids = new Set(PROOFS.map((p) => p.id)); assert.equal(ids.size, PROOFS.length);
  for (const p of PROOFS) {
    assert.ok(p.steps.length >= 3 && p.distractors.length >= 1, p.id);
    [p.claim, p.method, ...p.steps, ...p.distractors].forEach((x) => assert.ok(x.ar && x.en, p.id));
    p.distractors.forEach((d) => assert.ok(d.why.ar && d.why.en, p.id));
    const dollars = (str) => (str.match(/\$/g) || []).length % 2;
    [...p.steps, ...p.distractors, p.claim].forEach((x) => { assert.equal(dollars(x.ar), 0, p.id + x.ar); assert.equal(dollars(x.en), 0, p.id + x.en); });
  }
});
