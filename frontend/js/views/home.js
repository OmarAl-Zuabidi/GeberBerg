import { h, L, pill } from '../dom.js';
import { progressSummary } from './challenges.js';

export function render({ go, status }) {
  const s = progressSummary();
  const mods = [
    ['logic', '∀ ∃', L('المنطق وطرق الإثبات', 'Logic & Proofs'), L('جداول الصدق، التكافؤ، وبناء البراهين خطوة بخطوة.', 'Truth tables, equivalence and step-by-step proof building.')],
    ['sets', '∪ ∩', L('المجموعات والعلاقات', 'Sets & Relations'), L('مخططات فين، علاقات التكافؤ، والاقترانات.', 'Venn diagrams, equivalence relations and functions.')],
    ['linalg', '⎡⎤', L('الجبر الخطي', 'Linear Algebra'), L('حذف غاوس، المحددات، التحويلات والقيم الذاتية.', 'Gaussian elimination, determinants, transformations, eigenvalues.')],
    ['algebra', 'G ≤', L('الجبر المجرد', 'Abstract Algebra'), L('الزمر، جداول كيلي، لاغرانج، الحلقات والحقول.', 'Groups, Cayley tables, Lagrange, rings and fields.')],
  ];
  return h('section', { class: 'home' },
    h('div', { class: 'hero' }, h('h1', {}, 'GeberBerg '),
      h('p', { class: 'lead big' }, L('أداة تفاعلية لتعلّم أساسيات الرياضيات : جرّب، لاحظ، ثم أثبت.', 'An interactive tool for learning foundational mathematics: experiment, observe, then prove.')),
      h('div', { class: 'row-gap' }, status ? pill(L('الخلفية متصلة ✓', 'Backend connected ✓'), 'good') : pill(L('الخلفية غير متصلة — بعض الأدوات تتطلب python -m geberberg', 'Backend offline — some tools need python -m geberberg'), 'bad'),
        status?.engines?.z3 ? pill('Z3', 'info') : null, status?.engines?.sympy ? pill('SymPy', 'info') : null,
        pill(L(`المستوى ${s.lvl} • ${s.xp} XP • ${s.done}/${s.total} تحدياً`, `Level ${s.lvl} • ${s.xp} XP • ${s.done}/${s.total} challenges`)))),
    h('div', { class: 'mod-grid' }, mods.map(([id, glyph, title, desc]) => h('button', { class: 'card mod', type: 'button', onclick: () => go(id) },
      h('div', { class: 'glyph', 'aria-hidden': 'true' }, glyph), h('strong', {}, title), h('div', { class: 'muted' }, desc)))),
    h('div', { class: 'row-gap' }, h('button', { class: 'btn primary', onclick: () => go('challenges') }, L('ابدأ التحديات ←', 'Start the challenges →'))));
}
