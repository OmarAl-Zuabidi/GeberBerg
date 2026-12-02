import { h, L, pick, tex, mathText, tabs, pill, clear, renderMath, debounce } from '../dom.js';
import { truthTable, equivalent, ParseError } from '../logic.js';
import { api } from '../api.js';
import { PROOFS, makePool, checkChoice } from '../proofs.js';
import { evalQuantified, parseDomain, negatePrefix } from '../predicate.js';

const TF = (v) => (v ? 'T' : 'F');
const SYMBOLS = ['∧', '∨', '¬', '→', '↔', '⊕', '(', ')'];

function symbolBar(input, onChange) {
  return h('div', { class: 'symbols', dir: 'ltr' }, SYMBOLS.map((s) => h('button', {
    type: 'button', class: 'sym', 'aria-label': s,
    onclick: () => {
      const a = input.selectionStart ?? input.value.length, b = input.selectionEnd ?? a;
      input.value = input.value.slice(0, a) + s + input.value.slice(b);
      input.focus(); input.setSelectionRange(a + 1, a + 1); onChange();
    },
  }, s)));
}

function tableEl(t, { showSteps = true, answers = null, marks = null, onCell = null } = {}) {
  const head = h('tr', {}, t.variables.map((v) => h('th', { dir: 'ltr' }, v)),
    showSteps ? t.columns.slice(0, -1).map((c) => h('th', { class: 'step' }, tex(c.latex))) : null,
    h('th', { class: 'result' }, tex(t.latex)));
  const rows = t.rows.map((r, i) => {
    const cells = [r.values.map((v) => h('td', { class: v ? 't' : 'f' }, TF(v)))];
    if (showSteps) cells.push(r.steps.slice(0, -1).map((s) => h('td', { class: 'step ' + (s ? 't' : 'f') }, TF(s))));
    if (answers) {
      const a = answers[i];
      const cls = marks ? (marks[i] ? 'ok' : 'bad') : '';
      cells.push(h('td', { class: `result guess ${cls}`, tabindex: 0, role: 'button',
        onclick: () => onCell(i), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onCell(i); } } },
      a == null ? '?' : TF(a)));
    } else cells.push(h('td', { class: 'result ' + (r.result ? 't' : 'f') }, TF(r.result)));
    return h('tr', {}, cells);
  });
  return h('div', { class: 'table-wrap' }, h('table', { class: 'truth' }, h('thead', {}, head), h('tbody', {}, rows)));
}

function classBadge(c) {
  const map = { tautology: [L('حشو (صحيحة دائماً)', 'Tautology (always true)'), 'good'],
    contradiction: [L('تناقض (خاطئة دائماً)', 'Contradiction (always false)'), 'bad'],
    contingency: [L('ممكنة (تتوقف على القيم)', 'Contingency (depends on values)'), 'info'] };
  return pill(...map[c]);
}

// ---- Truth table builder -----------------------------------------------------------------
function builder() {
  const input = h('input', { type: 'text', class: 'formula', dir: 'ltr', value: '(p → q) ∧ (q → r) → (p → r)',
    'aria-label': L('الصيغة المنطقية', 'Logical formula'), spellcheck: 'false' });
  const steps = h('input', { type: 'checkbox', checked: true, id: 'steps' });
  const out = h('div', { class: 'out', 'aria-live': 'polite' });
  const run = () => {
    clear(out);
    try {
      const t = truthTable(input.value);
      out.append(h('div', { class: 'row-gap' }, classBadge(t.classification),
        pill(L(`${t.variables.length} متغير • ${t.rows.length} صف`, `${t.variables.length} variables • ${t.rows.length} rows`))),
      tableEl(t, { showSteps: steps.checked }));
      const extra = h('div', { class: 'muted small' });
      out.append(extra);
      api('/logic/table', { formula: input.value }).then((s) => {
        clear(extra).append(h('div', {}, 'DNF: ', h('code', { dir: 'ltr' }, s.dnf)), h('div', {}, 'CNF: ', h('code', { dir: 'ltr' }, s.cnf)));
      }).catch(() => { /* backend optional here */ });
    } catch (e) {
      out.append(h('div', { class: 'error', role: 'alert' }, e instanceof ParseError ? e.message : String(e)));
    }
    renderMath(out);
  };
  const go = debounce(run, 120);
  input.addEventListener('input', go); steps.addEventListener('change', run);
  setTimeout(run, 0);
  return h('div', {}, h('p', { class: 'lead' }, L('اكتب صيغة بالمتغيرات p, q, r … وبالروابط ∧ ∨ ¬ → ↔ ⊕ (أو and, or, not, ->, <->, xor).',
    'Type a formula in p, q, r … with ∧ ∨ ¬ → ↔ ⊕ (or and, or, not, ->, <->, xor).')),
  input, symbolBar(input, run),
  h('label', { class: 'check', for: 'steps' }, steps, L('إظهار الخطوات الوسيطة', 'Show intermediate steps')), out);
}

// ---- Practice ----------------------------------------------------------------------------
const PRACTICE = ['p ∧ ¬q', 'p → q', '(p ∨ q) ∧ ¬(p ∧ q)', '¬p ∨ q', 'p ↔ ¬q', '(p → q) ∧ (q → p)', '(p ∧ q) → r', 'p ∨ (q ∧ r)'];
function practice() {
  let idx = 0, answers, marks = null;
  const box = h('div');
  const fresh = () => { const t = truthTable(PRACTICE[idx]); answers = t.rows.map(() => null); marks = null; return t; };
  let t = fresh();
  const draw = () => {
    clear(box);
    box.append(
      h('p', { class: 'lead' }, L('أكمل عمود النتيجة بالنقر على كل خلية (؟ ← T ← F) ثم اضغط «تحقّق».', 'Fill the result column by clicking each cell (? → T → F), then press Check.')),
      h('div', { class: 'formula-big' }, tex(t.latex)),
      tableEl(t, { showSteps: false, answers, marks, onCell: (i) => { answers[i] = answers[i] == null ? true : answers[i] ? false : null; marks = null; draw(); } }),
      h('div', { class: 'row-gap' },
        h('button', { class: 'btn primary', onclick: () => {
          marks = t.rows.map((r, i) => answers[i] === r.result);
          draw();
          const wrong = marks.filter((m) => !m).length;
          box.append(h('div', { class: wrong ? 'error' : 'success', role: 'status' },
            wrong ? L(`${wrong} خطأ/غير مكتمل — راجع الصفوف الحمراء.`, `${wrong} wrong or empty — review the red rows.`) : L('ممتاز! جدول صحيح بالكامل.', 'Excellent! The table is fully correct.')));
          renderMath(box);
        } }, L('تحقّق', 'Check')),
        h('button', { class: 'btn', onclick: () => { idx = (idx + 1) % PRACTICE.length; t = fresh(); draw(); } }, L('صيغة أخرى', 'Another formula')),
        h('button', { class: 'btn', onclick: () => { answers = t.rows.map((r) => r.result); marks = null; draw(); } }, L('أظهر الحل', 'Reveal'))));
    renderMath(box);
  };
  draw();
  return box;
}

// ---- Equivalence -------------------------------------------------------------------------
const eqExamples = () => [
  [L('دي مورغان', 'De Morgan'), '¬(p ∧ q)', '¬p ∨ ¬q'],
  [L('العكس الإيجابي', 'Contrapositive'), 'p → q', '¬q → ¬p'],
  [L('العكس (ليس مكافئاً)', 'Converse (not equivalent)'), 'p → q', 'q → p'],
  [L('تعريف الاستلزام', 'Implication as OR'), 'p → q', '¬p ∨ q'],
];
function equivalence() {
  const EQ_EXAMPLES = eqExamples();
  const a = h('input', { type: 'text', class: 'formula', dir: 'ltr', value: EQ_EXAMPLES[0][1], 'aria-label': 'A' });
  const b = h('input', { type: 'text', class: 'formula', dir: 'ltr', value: EQ_EXAMPLES[0][2], 'aria-label': 'B' });
  const out = h('div', { class: 'out', 'aria-live': 'polite' });
  const show = (r, engineNote) => {
    clear(out);
    if (r.equivalent) out.append(h('div', { class: 'success' }, L('الصيغتان متكافئتان.', 'The formulas are equivalent.'), engineNote));
    else {
      const row = Object.entries(r.counterexample).map(([k, v]) => `${k}=${v ? 'T' : 'F'}`).join(', ');
      out.append(h('div', { class: 'error' }, L('غير متكافئتين. مثال مضاد: ', 'Not equivalent. Counterexample: '), h('code', { dir: 'ltr' }, row), engineNote));
    }
  };
  const run = () => {
    try { show(equivalent(a.value, b.value), pill(L('تعداد', 'enumeration'))); }
    catch (e) { clear(out).append(h('div', { class: 'error' }, e.message)); }
  };
  const z3 = () => api('/logic/equivalent', { a: a.value, b: b.value, engine: 'z3' })
    .then((r) => show(r, pill('Z3', 'info'))).catch((e) => clear(out).append(h('div', { class: 'error' }, e.message)));
  [a, b].forEach((i) => i.addEventListener('input', debounce(run, 120)));
  setTimeout(run, 0);
  return h('div', {}, h('p', { class: 'lead' }, L('أدخل صيغتين؛ تبحث الأداة عن مثال مضاد في كل الصفوف.', 'Enter two formulas; the tool searches every row for a counterexample.')),
    h('div', { class: 'chips' }, EQ_EXAMPLES.map(([n, x, y]) => h('button', { class: 'chip', onclick: () => { a.value = x; b.value = y; run(); } }, n))),
    h('div', { class: 'two-col' }, a, b), symbolBar(a, run),
    h('div', { class: 'row-gap' }, h('button', { class: 'btn', onclick: z3 }, L('تحقّق بمحرك Z3 (الخلفية)', 'Verify with Z3 (backend)'))), out);
}

// ---- Guided proof builder ----------------------------------------------------------------
function proofBuilder() {
  const root = h('div');
  let pi = 0, seed = 3, chosen, next, msg, pool;
  const reset = () => { const p = PROOFS[pi]; pool = makePool(p, seed); chosen = []; next = 0; msg = null; };
  const draw = () => {
    const p = PROOFS[pi];
    const done = next === p.steps.length;
    clear(root).append(
      h('p', { class: 'lead' }, L('اختر الخطوة المنطقية التالية الصحيحة. بعض البطاقات خادعة!', 'Pick the correct next logical step. Some cards are traps!')),
      h('div', { class: 'chips' }, PROOFS.map((q, i) => h('button', { class: 'chip' + (i === pi ? ' on' : ''), onclick: () => { pi = i; reset(); draw(); } }, pick(q.method)))),
      h('div', { class: 'card claim' }, h('strong', {}, L('المطلوب: ', 'Claim: ')), mathText(pick(p.claim))),
      h('ol', { class: 'proof-steps', 'aria-label': L('البرهان', 'Proof') }, chosen.map((c) => h('li', { class: 'ok' }, mathText(pick(c.text))))),
      msg ? h('div', { class: msg.ok ? 'success' : 'error', role: 'status' }, msg.text) : null,
      done ? h('div', { class: 'success' }, L('اكتمل البرهان 🎉', 'Proof complete 🎉')) : h('div', { class: 'pool' }, pool.filter((x) => !chosen.includes(x)).map((item) => h('button', {
        class: 'card pick', type: 'button', 'data-order': item.order,
        onclick: () => {
          const r = checkChoice(item, next);
          if (r.ok) { chosen.push(item); next++; msg = { ok: true, text: L('خطوة صحيحة ✓', 'Correct step ✓') }; }
          else if (r.kind === 'distractor') msg = { ok: false, text: pick(r.why) };
          else msg = { ok: false, text: L('هذه الخطوة صحيحة لكن ليس الآن: ما الذي يجب أن يسبقها؟', 'That is a real step, but not yet: what has to come first?') };
          draw();
        } }, mathText(pick(item.text))))),
      h('div', { class: 'row-gap' }, h('button', { class: 'btn', onclick: () => { seed++; reset(); draw(); } }, L('إعادة وخلط', 'Restart & shuffle'))));
    renderMath(root);
  };
  reset(); draw();
  return root;
}


// ---- Quantifier explorer -----------------------------------------------------------------
const QUANT_PRESETS = [
  ['∀x ∃y : y > x', 'all', 'ex', 'y > x', '1..10'], ['∃y ∀x : y ≥ x', 'ex', 'all', 'y >= x', '1..10'],
  ['∀x ∃y : x + y = 0', 'all', 'ex', 'x + y == 0', '-5..5'], ['∀x ∃y : x + y = 0 (ℕ)', 'all', 'ex', 'x + y == 0', '0..10'],
  ['∀x ∃y : y = 2x', 'all', 'ex', 'y == 2 * x', '1..10'], ['∀x ∀y : x divides y', 'all', 'all', 'x divides y', '1..6'],
];
function quantifiers() {
  const q1 = h('select', { 'aria-label': L('المسوّر الأول', 'First quantifier') }, [['all', '∀'], ['ex', '∃']].map(([v, s]) => h('option', { value: v }, s + ' x')));
  const q2 = h('select', { 'aria-label': L('المسوّر الثاني', 'Second quantifier') }, [['ex', '∃'], ['all', '∀'], ['none', L('— بدون —', '— none —')]].map(([v, s]) => h('option', { value: v }, v === 'none' ? s : s + ' y')));
  const pred = h('input', { type: 'text', class: 'formula', dir: 'ltr', value: 'y > x', 'aria-label': L('المسند P', 'Predicate P'), spellcheck: 'false' });
  const dom = h('input', { type: 'text', dir: 'ltr', value: '1..10', class: 'formula', 'aria-label': L('المجال', 'Domain') });
  const out = h('div', { class: 'out', 'aria-live': 'polite' });
  const prefixOf = () => [{ q: q1.value, v: 'x' }, ...(q2.value === 'none' ? [] : [{ q: q2.value, v: 'y' }])];
  const sym = (p) => p.map(({ q, v }) => (q === 'all' ? '∀' : '∃') + v).join(' ');
  const run = () => {
    clear(out);
    try {
      const D = parseDomain(dom.value), pre = prefixOf();
      const r = evalQuantified(pre, pred.value, D), n = evalQuantified(negatePrefix(pre), `not (${pred.value})`, D);
      const w = Object.entries(r.witness).map(([k, v]) => `${k} = ${v}`).join(', ');
      out.append(h('div', { class: r.value ? 'success' : 'error' }, h('strong', { dir: 'ltr' }, `${sym(pre)} : ${pred.value}`), ' → ', h('strong', {}, r.value ? L('صحيحة', 'TRUE') : L('خاطئة', 'FALSE'))),
        w ? h('div', { class: 'card small' }, pre[0].q === 'all' ? (r.value ? '' : L('مثال مضاد: ', 'Counterexample: ')) : (r.value ? L('شاهد: ', 'Witness: ') : ''), h('span', { dir: 'ltr' }, w)) : null,
        h('div', { class: 'card small' }, L('النفي بقلب المسوّرات: ', 'Negation by flipping quantifiers: '), h('span', { dir: 'ltr' }, `${sym(negatePrefix(pre))} : ¬(${pred.value})`), ' → ', h('strong', {}, n.value ? L('صحيحة', 'TRUE') : L('خاطئة', 'FALSE')),
          h('span', { class: 'muted' }, ' ', n.value === !r.value ? L('(✓ متمم القيمة الأصلية)', '(✓ complement of the original)') : '')));
    } catch (e) { out.append(h('div', { class: 'error', role: 'alert' }, e.message)); }
  };
  [q1, q2, pred, dom].forEach((e) => e.addEventListener('input', debounce(run, 120)));
  setTimeout(run, 0);
  return h('div', {}, h('p', { class: 'lead' }, L('اختبر عبارات مسوّرة على مجال منته. غيّر ترتيب المسوّرات لترى أن ∀∃ تختلف عن ∃∀، وتحقق من قاعدة النفي.', 'Test quantified statements over a finite domain. Swap the order to see ∀∃ differ from ∃∀, and check the negation rule.')),
    h('div', { class: 'chips', dir: 'ltr' }, QUANT_PRESETS.map(([n, a, b, p, d]) => h('button', { class: 'chip', onclick: () => { q1.value = a; q2.value = b; pred.value = p; dom.value = d; run(); } }, n))),
    h('div', { class: 'row-gap' }, q1, q2), h('label', { class: 'field' }, h('span', {}, L('المسند P(x,y) — الرموز: + - * / % ^ == != < <= > >= divides and or not implies', 'Predicate P(x,y) — operators: + - * / % ^ == != < <= > >= divides and or not implies')), pred),
    h('label', { class: 'field' }, h('span', {}, L('المجال (مثال: 1..10 أو 1, 3, 5)', 'Domain (e.g. 1..10 or 1, 3, 5)')), dom), out);
}

export function render() {
  return h('section', {},
    h('h2', {}, L('المنطق الرياضي وطرق الإثبات', 'Logic & Proofs')),
    tabs([
      { label: L('جدول الصدق', 'Truth table'), render: builder },
      { label: L('تدرّب', 'Practice'), render: practice },
      { label: L('التكافؤ', 'Equivalence'), render: equivalence },
      { label: L('المسوّرات', 'Quantifiers'), render: quantifiers },
      { label: L('بناء البرهان', 'Proof builder'), render: proofBuilder },
    ]));
}
