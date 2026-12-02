// Gamified challenge levels. Each challenge is self-checking and works offline.
import { parse, variables, evaluate, assignments, usesOperator, ParseError, truthTable, equivalent } from './logic.js';
import { compileExpr, evalExpr, sameRegions } from './sets.js';
import { det2 } from './linear.js';

const T = (ar, en) => ({ ar, en });
const OPSYM = { and: '∧', or: '∨', imp: '→', iff: '↔', xor: '⊕' };
const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

function formulaChallenge({ id, module, xp, title, prompt, hint, vars, target, forbid }) {
  return {
    id, module, xp, type: 'formula', title, prompt, hint, vars, forbid,
    check(text) {
      let node;
      try { node = parse(text); } catch (e) { return { ok: false, msg: T(`صيغة غير صحيحة: ${e.message}`, `Syntax error: ${e.message}`) }; }
      const extra = variables(node).filter((v) => !vars.includes(v));
      if (extra.length) return { ok: false, msg: T(`متغير غير مسموح: ${extra[0]}`, `Unknown variable: ${extra[0]}`) };
      const banned = forbid.find((op) => usesOperator(node, op));
      if (banned) return { ok: false, msg: T(`ممنوع استخدام الرابط (${OPSYM[banned] || banned}).`, `The connective (${OPSYM[banned] || banned}) is not allowed here.`) };
      for (const env of assignments(vars)) {
        if (evaluate(node, env) !== target(env)) {
          const row = vars.map((v) => `${v}=${env[v] ? 1 : 0}`).join(', ');
          return { ok: false, msg: T(`صيغتك تخطئ عند: ${row}`, `Your formula is wrong at: ${row}`) };
        }
      }
      return { ok: true };
    },
  };
}

const TAUT_OPTIONS = ['p ∨ ¬p', '(p → q) → p', 'p → (q → p)', '¬(p ∧ ¬p)', '(p ∧ q) → p', 'p → (p ∧ q)', '((p → q) → p) → p'];

export const CHALLENGES = [
  formulaChallenge({
    id: 'logic-xnor', module: 'logic', xp: 10,
    title: T('ما بدون ↔', 'XNOR without ↔'),
    prompt: T('اكتب صيغة تكافئ p ↔ q باستخدام ∧ ∨ ¬ فقط.', 'Write a formula equivalent to p ↔ q using only ∧, ∨, ¬.'),
    hint: T('فكّر في «كلاهما صحيح» أو «كلاهما خاطئ».', 'Think: "both true" or "both false".'),
    vars: ['p', 'q'], target: (e) => e.p === e.q, forbid: ['iff', 'imp', 'xor'],
  }),
  formulaChallenge({
    id: 'logic-exactly-one', module: 'logic', xp: 20,
    title: T('واحد بالضبط', 'Exactly one'),
    prompt: T('صيغة بالمتغيرات p,q,r تكون صحيحة عندما يكون واحد فقط منها صحيحاً (دون ⊕).', 'A formula in p,q,r that is true exactly when one of them is true (no ⊕).'),
    hint: T('اجمع ثلاثة حدود، كل حد يُثبت متغيراً وينفي الآخرين.', 'Take three terms; each asserts one variable and negates the others.'),
    vars: ['p', 'q', 'r'], target: (e) => [e.p, e.q, e.r].filter(Boolean).length === 1, forbid: ['xor'],
  }),
  {
    id: 'logic-tautologies', module: 'logic', xp: 20, type: 'multi',
    title: T('اصطد الحشوات', 'Tautology hunt'),
    prompt: T('اختر كل الصيغ التي تكون صحيحة دائماً (حشو).', 'Select every formula that is always true (a tautology).'),
    hint: T('أنشئ جدول الصدق لكل صيغة مشكوك فيها في وحدة المنطق.', 'Build the truth table of any doubtful formula in the Logic module.'),
    options: TAUT_OPTIONS,
    check(sel) {
      const want = TAUT_OPTIONS.map((f, i) => (truthTable(f).classification === 'tautology' ? i : -1)).filter((i) => i >= 0);
      return same(sel, want) ? { ok: true } : { ok: false, msg: T('اختيارك غير مطابق: راجع الصيغ المرفوضة والمقبولة.', 'Not quite: re-check the ones you included or skipped.') };
    },
  },
  {
    id: 'sets-region', module: 'sets', xp: 15, type: 'venn',
    title: T('منطقة فين', 'Venn region'),
    prompt: T('اكتب تعبيراً بالمجموعات A,B,C يعطي بالضبط العناصر المطلوبة.', 'Write a set expression in A,B,C that yields exactly the target elements.'),
    hint: T('استخدم الفرق \\ والاتحاد ∪.', 'Use set difference \\ and union ∪.'),
    data: { sets: [[1, 2, 3, 4], [3, 4, 5, 6], [4, 6, 7, 8]].map((a) => a.map(String)), universe: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(String), target: ['5'] },
    check(text) {
      let node;
      try { node = compileExpr(text); } catch (e) { return { ok: false, msg: T(`صيغة غير صحيحة: ${e.message}`, `Syntax error: ${e.message}`) }; }
      const { sets, universe, target } = this.data;
      const got = evalExpr(node, sets, universe);
      return same(got, target) ? { ok: true } : { ok: false, msg: T(`نتيجتك: {${got.join(', ')}}`, `You got: {${got.join(', ')}}`) };
    },
  },
  {
    id: 'sets-demorgan', module: 'sets', xp: 20, type: 'venn',
    title: T('دي مورغان', "De Morgan"),
    prompt: T('اكتب (A ∪ B)ᶜ دون استخدام ∪ على الإطلاق.', 'Write (A ∪ B)ᶜ without using ∪ anywhere.'),
    hint: T("الاتحاد = متمم تقاطع المتممات.", 'The complement of a union is the intersection of the complements.'),
    data: { sets: [['1', '2', '3'], ['3', '4'], ['5']], universe: ['1', '2', '3', '4', '5', '6', '7'], target: ['5', '6', '7'], banned: '∪' },
    check(text) {
      if (/∪|\bor\b|\|/i.test(text)) return { ok: false, msg: T('ممنوع استخدام الاتحاد.', 'Union is not allowed.') };
      let node;
      try { node = compileExpr(text); } catch (e) { return { ok: false, msg: T(`صيغة غير صحيحة: ${e.message}`, `Syntax error: ${e.message}`) }; }
      const lhs = compileExpr("(A ∪ B)'");
      for (let code = 0; code < 8; code++) {
        const env = { A: !!(code & 4), B: !!(code & 2), C: !!(code & 1) };
        if (evaluate(node, env) !== evaluate(lhs, env)) return { ok: false, msg: T('ليست مكافئة لـ (A ∪ B)ᶜ على كل المناطق.', 'Not equal to (A ∪ B)ᶜ on every region.') };
      }
      return { ok: true };
    },
  },
  {
    id: 'rel-divides', module: 'sets', xp: 15, type: 'mcq',
    title: T('علاقة القسمة', 'Divisibility'),
    prompt: T('على الأعداد الصحيحة الموجبة، العلاقة «x تقسم y» هي:', 'On positive integers, the relation "x divides y" is:'),
    hint: T('هل 2|4 و 4|2 معاً؟', 'Do 2|4 and 4|2 both hold?'),
    options: [T('علاقة تكافؤ', 'an equivalence relation'), T('ترتيب جزئي', 'a partial order'), T('تناظرية', 'symmetric'), T('لا شيء مما سبق', 'none of these')],
    answer: 1,
    check(i) { return i === this.answer ? { ok: true } : { ok: false, msg: T('جرّب مختبر العلاقات.', 'Try the relations lab.') }; },
  },
  {
    id: 'la-nilpotent', module: 'linalg', xp: 20, type: 'matrix',
    title: T('مصفوفة معدومة القوة', 'Nilpotent matrix'),
    prompt: T('أوجد مصفوفة 2×2 غير صفرية A بحيث A² = 0.', 'Find a nonzero 2×2 matrix A with A² = 0.'),
    hint: T('جرّب مصفوفة بقطر صفري وعنصر واحد غير صفري.', 'Try a zero diagonal with a single nonzero entry.'),
    check(M) {
      const [[a, b], [c, d]] = M;
      const sq = [[a * a + b * c, a * b + b * d], [c * a + d * c, c * b + d * d]];
      const zero = (x) => Math.abs(x) < 1e-9;
      const nonzero = [a, b, c, d].some((x) => !zero(x));
      if (!nonzero) return { ok: false, msg: T('المصفوفة صفرية.', 'That is the zero matrix.') };
      return sq.flat().every(zero) ? { ok: true } : { ok: false, msg: T('A² ليست صفراً.', 'A² is not zero.') };
    },
  },
  {
    id: 'la-eigen', module: 'linalg', xp: 25, type: 'matrix',
    title: T('قيمتان ذاتيتان', 'Prescribed eigenvalues'),
    prompt: T('أوجد مصفوفة 2×2 قيمتاها الذاتيتان 2 و 3 بالضبط وهي غير قطرية.', 'Find a non-diagonal 2×2 matrix with eigenvalues exactly 2 and 3.'),
    hint: T('الأثر = 5 والمحدد = 6.', 'Trace = 5 and determinant = 6.'),
    check(M) {
      const [[a, b], [c, d]] = M;
      if (Math.abs(b) < 1e-9 && Math.abs(c) < 1e-9) return { ok: false, msg: T('يجب ألا تكون قطرية.', 'It must not be diagonal.') };
      return Math.abs(a + d - 5) < 1e-9 && Math.abs(det2(M) - 6) < 1e-9 ? { ok: true } : { ok: false, msg: T(`الأثر = ${a + d} والمحدد = ${det2(M)}`, `trace = ${a + d}, det = ${det2(M)}`) };
    },
  },
  {
    id: 'la-rotation', module: 'linalg', xp: 15, type: 'matrix',
    title: T('دوران 90°', 'Rotate 90°'),
    prompt: T('أوجد المصفوفة التي تدير المستوى 90° عكس عقارب الساعة.', 'Find the matrix rotating the plane 90° counter-clockwise.'),
    hint: T('أين يذهب (1,0)؟ وأين يذهب (0,1)؟', 'Where do (1,0) and (0,1) go?'),
    check(M) {
      const [[a, b], [c, d]] = M;
      const ok = [a, b, c, d].every((x, i) => Math.abs(x - [0, -1, 1, 0][i]) < 1e-9);
      return ok ? { ok: true } : { ok: false, msg: T('الأعمدة هي صور المتجهين الأساسيين.', 'The columns are the images of the basis vectors.') };
    },
  },
  {
    id: 'alg-subgroup', module: 'algebra', xp: 20, type: 'subgroup',
    title: T('زمرة جزئية', 'Find a subgroup'),
    prompt: T('اختر عناصر تشكل زمرة جزئية من Z₁₂ رتبتها 4.', 'Pick elements forming a subgroup of Z₁₂ of order 4.'),
    hint: T('وفق مبرهنة لاغرانج: المولّد 3 يعطي ... ', 'By Lagrange, think of the multiples of 3.'),
    n: 12, order: 4,
    check(sel) {
      const n = this.n, s = new Set(sel);
      if (sel.length !== this.order) return { ok: false, msg: T(`الرتبة المطلوبة ${this.order} وليس ${sel.length}.`, `Order must be ${this.order}, not ${sel.length}.`) };
      if (!s.has(0)) return { ok: false, msg: T('العنصر المحايد 0 مفقود.', 'The identity 0 is missing.') };
      for (const a of s) {
        if (!s.has((n - a) % n)) return { ok: false, msg: T(`نظير ${a} مفقود.`, `The inverse of ${a} is missing.`) };
        for (const b of s) if (!s.has((a + b) % n)) return { ok: false, msg: T(`${a}+${b} خارج المجموعة.`, `${a}+${b} is not in the set.`) };
      }
      return { ok: true };
    },
  },
];

const mcq = (id, module, xp, title, prompt, hint, options, answer) => ({
  id, module, xp, type: 'mcq', title, prompt, hint, options, answer,
  check(i) { return i === this.answer ? { ok: true } : { ok: false, msg: T('ليست الإجابة الصحيحة. راجع التلميح وجرّب الأداة المناسبة.', 'Not the right answer. Read the hint and try the matching tool.') }; },
});
const O = (...pairs) => pairs.map(([a, e]) => T(a, e));
const matrixChallenge = (id, xp, title, prompt, hint, test, failMsg) => ({
  id, module: 'linalg', xp, type: 'matrix', title, prompt, hint,
  check(M) { return test(M) ? { ok: true } : { ok: false, msg: failMsg }; },
});
const zero = (x) => Math.abs(x) < 1e-9;
const mm = ([[a, b], [c, d]], [[e, f], [g, h]]) => [[a * e + b * g, a * f + b * h], [c * e + d * g, c * f + d * h]];

const EQUIV_OPTS = ['p ∧ ¬q', '¬p ∨ q', '¬p → ¬q', 'p ∧ q', '¬(¬p ∨ q)', 'q → p'];
const MORE = [
  formulaChallenge({
    id: 'logic-imp-or', module: 'logic', xp: 10, title: T('الاستلزام بدون →', 'Implication without →'),
    prompt: T('اكتب صيغة تكافئ p → q باستخدام ∨ و ¬ فقط.', 'Write a formula equivalent to p → q using only ∨ and ¬.'),
    hint: T('«إذا p فإن q» تعني «ليس p أو q».', '"If p then q" means "not p, or q".'),
    vars: ['p', 'q'], target: (e) => !e.p || e.q, forbid: ['imp', 'iff', 'xor', 'and'],
  }),
  formulaChallenge({
    id: 'logic-majority', module: 'logic', xp: 25, title: T('الأغلبية', 'Majority vote'),
    prompt: T('صيغة في p,q,r تكون صحيحة عندما يكون اثنان على الأقل منها صحيحاً (دون ⊕ أو →).', 'A formula in p,q,r true when at least two of them are true (no ⊕ or →).'),
    hint: T('اجمع (p∧q) و (p∧r) و (q∧r) بالرابط ∨.', 'Join (p∧q), (p∧r) and (q∧r) with ∨.'),
    vars: ['p', 'q', 'r'], target: (e) => [e.p, e.q, e.r].filter(Boolean).length >= 2, forbid: ['xor', 'imp', 'iff'],
  }),
  {
    id: 'logic-negation', module: 'logic', xp: 20, type: 'multi', title: T('نفي الاستلزام', 'Negating an implication'),
    prompt: T('اختر كل الصيغ المكافئة منطقياً لـ ¬(p → q).', 'Select every formula logically equivalent to ¬(p → q).'),
    hint: T('النفي الوحيد لـ «إذا p فإن q» هو «p وليس q».', 'The negation of "if p then q" is "p and not q".'),
    options: EQUIV_OPTS,
    check(sel) {
      const want = EQUIV_OPTS.map((f, i) => (equivalent('¬(p → q)', f).equivalent ? i : -1)).filter((i) => i >= 0);
      return same(sel, want) ? { ok: true } : { ok: false, msg: T('اختيارك غير مطابق: اختبر كل صيغة في أداة التكافؤ.', 'Not quite: test each option in the equivalence tool.') };
    },
  },
  mcq('logic-quantifier', 'logic', 20, T('نفي المسوّرات', 'Negating quantifiers'),
    T('نفي العبارة ∀x ∃y P(x,y) هو:', 'The negation of ∀x ∃y P(x,y) is:'), T('كل مسوّر ينقلب، ثم يُنفى المسند.', 'Every quantifier flips, then the predicate is negated.'),
    O(['∃x ∀y ¬P(x,y)', '∃x ∀y ¬P(x,y)'], ['∀x ∃y ¬P(x,y)', '∀x ∃y ¬P(x,y)'], ['∃x ∃y ¬P(x,y)', '∃x ∃y ¬P(x,y)'], ['∀x ∀y ¬P(x,y)', '∀x ∀y ¬P(x,y)']), 0),
  mcq('logic-order', 'logic', 15, T('ترتيب المسوّرات', 'Quantifier order'),
    T('على الأعداد الصحيحة: أيّ العبارتين صحيحة؟', 'Over the integers, which statement is true?'), T('جرّب «مستكشف المسوّرات».', 'Try the quantifier explorer.'),
    O(['∃y ∀x (y > x)', '∃y ∀x (y > x)'], ['∀x ∃y (y > x)', '∀x ∃y (y > x)'], ['كلتاهما', 'both'], ['لا واحدة منهما', 'neither']), 1),
  {
    id: 'sets-symdiff', module: 'sets', xp: 20, type: 'venn', title: T('الفرق المتناظر', 'Symmetric difference'),
    prompt: T('عبّر عن A Δ B باستخدام ∪ ∩ و ′ فقط (دون Δ أو \\).', "Express A Δ B using only ∪, ∩ and ′ (no Δ or \\)."),
    hint: T('(A دون B) أو (B دون A).', '(A without B) or (B without A).'),
    check(text) {
      if (/Δ|△|\\/.test(text)) return { ok: false, msg: T('ممنوع Δ و \\.', 'Δ and \\ are not allowed.') };
      let n; try { n = compileExpr(text); } catch (e) { return { ok: false, msg: T(`صيغة غير صحيحة: ${e.message}`, `Syntax error: ${e.message}`) }; }
      return sameRegions(n, compileExpr('A Δ B')) ? { ok: true } : { ok: false, msg: T('ليست مساوية لـ A Δ B على كل المناطق.', 'Not equal to A Δ B on every region.') };
    },
  },
  {
    id: 'sets-distrib', module: 'sets', xp: 20, type: 'venn', title: T('توزيع الاتحاد', 'Distributing'),
    prompt: T('اكتب A ∩ (B ∪ C) على صورة اتحاد تقاطعين (دون أقواس حول ∪).', 'Write A ∩ (B ∪ C) as a union of two intersections (no parenthesised ∪ inside ∩).'),
    hint: T('خاصية التوزيع.', 'The distributive law.'),
    check(text) {
      let n; try { n = compileExpr(text); } catch (e) { return { ok: false, msg: T(`صيغة غير صحيحة: ${e.message}`, `Syntax error: ${e.message}`) }; }
      if (/∩\s*\([^)]*∪/.test(text) || /\([^)]*∪[^)]*\)\s*∩/.test(text)) return { ok: false, msg: T('لا تضع ∪ داخل أقواس تحت ∩.', 'Do not nest ∪ in parentheses under ∩.') };
      return sameRegions(n, compileExpr('A ∩ (B ∪ C)')) ? { ok: true } : { ok: false, msg: T('ليست مساوية.', 'Not equal.') };
    },
  },
  mcq('rel-mod3', 'sets', 15, T('التطابق مقياس 3', 'Congruence mod 3'), T('العلاقة x ≡ y (mod 3) على ℤ هي:', 'The relation x ≡ y (mod 3) on ℤ is:'), T('تحقق من الانعكاس والتناظر والتعدي.', 'Check reflexive, symmetric, transitive.'),
    O(['علاقة تكافؤ', 'an equivalence relation'], ['ترتيب جزئي', 'a partial order'], ['ضد تناظرية فقط', 'only antisymmetric'], ['لا شيء', 'nothing']), 0),
  mcq('rel-less', 'sets', 15, T('علاقة «أصغر من»', 'The "<" relation'), T('العلاقة x < y على ℝ هي:', 'The relation x < y on ℝ is:'), T('هل x < x؟', 'Is x < x?'),
    O(['انعكاسية ومتعدية', 'reflexive and transitive'], ['متعدية وليست انعكاسية ولا تناظرية', 'transitive, neither reflexive nor symmetric'], ['علاقة تكافؤ', 'an equivalence'], ['تناظرية', 'symmetric']), 1),
  mcq('fn-cube', 'sets', 15, T('x³ و x²', 'x³ versus x²'), T('أيّ الاقترانين تقابل من ℝ إلى ℝ؟', 'Which of these is a bijection ℝ → ℝ?'), T('هل x² متباين؟ هل يأخذ قيماً سالبة؟', 'Is x² injective? Does it take negative values?'),
    O(['x ↦ x²', 'x ↦ x²'], ['x ↦ x³', 'x ↦ x³'], ['كلاهما', 'both'], ['لا واحد', 'neither']), 1),
  mcq('card-q', 'sets', 20, T('عدّ الكسور', 'Counting fractions'), T('المجموعة ℚ للأعداد النسبية:', 'The set ℚ of rational numbers is:'), T('رتّب الكسور على شبكة ثنائية البعد.', 'List fractions along a 2-D grid.'),
    O(['غير قابلة للعد', 'uncountable'], ['قابلة للعد', 'countable'], ['منتهية', 'finite'], ['لها قوة ℝ', 'of the same size as ℝ']), 1),
  matrixChallenge('la-singular', 15, T('شاذة بلا أصفار', 'Singular, no zeros'), T('أوجد مصفوفة 2×2 كل عناصرها غير صفرية ومحددها 0.', 'Find a 2×2 matrix with all entries nonzero and determinant 0.'),
    T('الصف الثاني مضاعف للأول.', 'Make row 2 a multiple of row 1.'), (M) => M.flat().every((x) => !zero(x)) && zero(det2(M)), T('كل العناصر غير صفرية والمحدد صفر.', 'All entries nonzero and det = 0.')),
  matrixChallenge('la-reflect-diag', 15, T('انعكاس حول y=x', 'Reflect in y = x'), T('أوجد مصفوفة الانعكاس حول المستقيم y = x.', 'Find the matrix reflecting the plane in the line y = x.'),
    T('تبدّل الإحداثيين.', 'It swaps the coordinates.'), ([[a, b], [c, d]]) => zero(a) && zero(b - 1) && zero(c - 1) && zero(d), T('أين يذهب (1,0)؟', 'Where does (1,0) go?')),
  matrixChallenge('la-projection', 25, T('مصفوفة إسقاط', 'A projection'), T('أوجد مصفوفة 2×2 غير صفرية وغير الوحدة تحقق A² = A.', 'Find a 2×2 matrix, neither 0 nor I, with A² = A.'),
    T('أسقط على محور واحد.', 'Project onto an axis.'), (M) => { const sq = mm(M, M); const nz = M.flat().some((x) => !zero(x)); const id = zero(M[0][0] - 1) && zero(M[1][1] - 1) && zero(M[0][1]) && zero(M[1][0]); return nz && !id && sq.flat().every((x, i) => zero(x - M.flat()[i])); }, T('يجب أن تحقق A² = A وألا تكون A صفرية أو الوحدة.', 'It must satisfy A² = A and be neither 0 nor I.')),
  { id: 'alg-sub6', module: 'algebra', xp: 15, type: 'subgroup', title: T('زمرة جزئية رتبتها 6', 'Subgroup of order 6'), prompt: T('اختر زمرة جزئية من Z₁₂ رتبتها 6.', 'Pick a subgroup of Z₁₂ of order 6.'), hint: T('مضاعفات 2.', 'Multiples of 2.'), n: 12, order: 6, check(sel) { return CHALLENGES.find((c) => c.id === 'alg-subgroup').check.call(this, sel); } },
  { id: 'alg-sub5', module: 'algebra', xp: 15, type: 'subgroup', title: T('زمرة جزئية في Z₁₅', 'Subgroup of Z₁₅'), prompt: T('اختر زمرة جزئية من Z₁₅ رتبتها 5.', 'Pick a subgroup of Z₁₅ of order 5.'), hint: T('مضاعفات 3.', 'Multiples of 3.'), n: 15, order: 5, check(sel) { return CHALLENGES.find((c) => c.id === 'alg-subgroup').check.call(this, sel); } },
  mcq('alg-order', 'algebra', 15, T('رتبة عنصر', 'Order of an element'), T('ما رتبة العنصر 5 في الزمرة (Z₁₂, +)؟', 'What is the order of 5 in (Z₁₂, +)?'), T('أصغر k بحيث 5k ≡ 0 (mod 12).', 'The least k with 5k ≡ 0 (mod 12).'),
    O(['3', '3'], ['4', '4'], ['6', '6'], ['12', '12']), 3),
  mcq('alg-lagrange', 'algebra', 20, T('لاغرانج', 'Lagrange'), T('هل في زمرة رتبتها 12 زمرة جزئية رتبتها 8؟', 'Can a group of order 12 have a subgroup of order 8?'), T('هل 8 تقسم 12؟', 'Does 8 divide 12?'),
    O(['نعم دائماً', 'always'], ['أحياناً', 'sometimes'], ['لا أبداً', 'never'], ['فقط إن كانت إبدالية', 'only if abelian']), 2),
  mcq('alg-s3', 'algebra', 15, T('S₃ إبدالية؟', 'Is S₃ abelian?'), T('الزمرة S₃ (التباديل على 3 عناصر):', 'The group S₃ (permutations of 3 points) is:'), T('قارن (1 2)(2 3) و (2 3)(1 2).', 'Compare (1 2)(2 3) with (2 3)(1 2).'),
    O(['إبدالية', 'abelian'], ['غير إبدالية', 'non-abelian'], ['دائرية', 'cyclic'], ['رتبتها 3', 'of order 3']), 1),
];
CHALLENGES.push(...MORE);

export const TOTAL_XP = CHALLENGES.reduce((s, c) => s + c.xp, 0);

// ---- progress (localStorage with in-memory fallback) -------------------------------------
const KEY = 'geberberg.progress.v1';
let memory = {};
export function loadProgress() {
  try { const raw = globalThis.localStorage?.getItem(KEY); return raw ? JSON.parse(raw) : { ...memory }; } catch { return { ...memory }; }
}
export function saveProgress(p) {
  memory = { ...p };
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(p)); } catch { /* storage may be unavailable */ }
}
export const starsFor = (attempts, hinted) => (attempts <= 1 && !hinted ? 3 : attempts <= 3 ? 2 : 1);
export function earnedXp(progress) {
  return CHALLENGES.reduce((s, c) => s + (progress[c.id] ? Math.round((c.xp * (0.5 + progress[c.id].stars / 6))) : 0), 0);
}
export const LEVELS = [0, 60, 150, 270, 400, 520];
export const levelOf = (xp) => LEVELS.filter((t) => xp >= t).length;
