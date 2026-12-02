import { h, L, tex, tabs, pill, clear, renderMath, debounce } from '../dom.js';
import { api } from '../api.js';

const hue = (i, n) => `hsl(${Math.round((360 * i) / n)} 60% var(--cay-l))`;
const FAMILIES = [['Zn', 'ℤₙ (+)', 12, 1, 24], ['Un', 'U(n) (×)', 12, 2, 60], ['Dn', 'Dₙ', 4, 3, 12], ['Sn', 'Sₙ', 3, 1, 4], ['klein', 'V₄', 0, 0, 0], ['zxz', 'ℤₘ × ℤₙ', 2, 1, 12]];

function explorer() {
  let family = 'Zn', n = 12, m = 3, data = null, hl = null, subs = null, coset = null;
  const body = h('div', { class: 'out', 'aria-live': 'polite' });
  const famSel = h('select', { 'aria-label': L('عائلة الزمر', 'Group family'), onchange: (e) => { family = e.target.value; const f = FAMILIES.find((x) => x[0] === family); n = f[2]; nIn.value = n; nIn.disabled = family === 'klein'; mIn.style.display = family === 'zxz' ? '' : 'none'; load(); } },
    FAMILIES.map(([k, name]) => h('option', { value: k, selected: k === family }, name)));
  const nIn = h('input', { type: 'number', value: n, min: 1, max: 60, class: 'num', 'aria-label': 'n', oninput: debounce(() => { n = +nIn.value; load(); }, 250) });
  const mIn = h('input', { type: 'number', value: m, min: 1, max: 12, class: 'num', 'aria-label': 'm', style: { display: 'none' }, oninput: debounce(() => { m = +mIn.value; load(); }, 250) });

  const body_ = () => ({ family, n, m });
  const load = () => {
    hl = null; coset = null;
    Promise.all([api('/algebra/group', body_()), api('/algebra/subgroups', body_()).catch(() => null)]).then(([g, s]) => { data = g; subs = s; draw(); })
      .catch((e) => { data = null; clear(body).append(h('div', { class: 'error', role: 'alert' }, e.message)); });
  };
  const selectSub = (s) => {
    hl = new Set(s.elements); coset = null;
    api('/algebra/cosets', { ...body_(), subset: s.elements, side: 'left' }).then((c) => { coset = c; draw(); }).catch(() => draw());
  };
  const cosetColor = (idx) => {
    if (!coset?.cosets) return null;
    const k = coset.cosets.findIndex((c) => c.includes(idx));
    return k >= 0 ? hue(k, coset.cosets.length) : null;
  };
  function draw() {
    if (!data) return;
    const { labels, table, axioms: ax } = data, N = labels.length;
    const info = h('div', { class: 'info-line' });
    const tbl = h('table', { class: 'cayley', dir: 'ltr' },
      h('tr', {}, h('th', { class: 'op' }, '∘'), labels.map((l, j) => h('th', { style: { background: hue(j, N) } }, l))),
      labels.map((l, i) => h('tr', {}, h('th', { style: { background: hue(i, N) } }, l), table[i].map((v, j) => h('td', {
        style: { background: hl ? (hl.has(v) ? hue(v, N) : 'transparent') : hue(v, N), outline: coset && hl?.has(i) ? `2px solid ${cosetColor(i) || 'transparent'}` : 'none' },
        title: `${l} ∘ ${labels[j]} = ${labels[v]}`, tabindex: 0, role: 'button', 'aria-label': `${l} ∘ ${labels[j]} = ${labels[v]}`,
        onclick: () => clear(info).append(h('strong', { dir: 'ltr' }, `${l} ∘ ${labels[j]} = ${labels[v]}`)),
        onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } },
      }, labels[v])))));
    clear(body).append(
      h('div', { class: 'row-gap' }, h('strong', {}, data.name), pill(L(`الرتبة ${N}`, `order ${N}`), 'info'),
        pill(ax.abelian ? L('إبدالية', 'abelian') : L('غير إبدالية', 'non-abelian'), ax.abelian ? 'good' : 'bad'),
        data.cyclic ? pill(L('دائرية', 'cyclic'), 'good') : pill(L('غير دائرية', 'not cyclic')), ax.is_group ? pill(L('زمرة ✓', 'group ✓'), 'good') : pill(L('ليست زمرة', 'not a group'), 'bad')),
      h('div', { class: 'two-col top' }, h('div', { class: 'table-wrap' }, tbl),
        h('div', {}, h('div', { class: 'card small' }, h('strong', {}, L('رتب العناصر: ', 'Element orders: ')), h('span', { dir: 'ltr' }, labels.map((l, i) => `${l}:${data.element_orders[i]}`).join('  '))),
          data.cyclic ? h('div', { class: 'card small' }, L('المولدات: ', 'Generators: '), h('span', { dir: 'ltr' }, data.generators.map((i) => labels[i]).join(', '))) : null,
          subs ? h('div', {}, h('h4', {}, L(`الزمر الجزئية (${subs.subgroups.length}) — انقر لإظهار الصفوف المجاورة`, `Subgroups (${subs.subgroups.length}) — click to see cosets`)),
            h('div', { class: 'chips', dir: 'ltr' }, subs.subgroups.map((s) => h('button', { class: 'chip' + (hl && s.elements.length === hl.size && s.elements.every((x) => hl.has(x)) ? ' on' : ''), onclick: () => selectSub(s), title: L(`الرتبة ${s.order}، الدليل ${s.index}${s.normal ? '، ناظمية' : ''}`, `order ${s.order}, index ${s.index}${s.normal ? ', normal' : ''}`) },
              `{${s.elements.map((i) => labels[i]).join(',')}}${s.normal ? '' : '*'}`))),
            h('div', { class: 'small muted' }, L('* = غير ناظمية', '* = not normal')),
            h('div', { class: 'small' }, L('مبرهنة لاغرانج: رتبة كل زمرة جزئية تقسم ', "Lagrange: every subgroup's order divides "), N, subs.lagrange_holds ? ' ✓' : ' ✗')) : null,
          coset?.is_subgroup ? h('div', { class: 'card' }, h('strong', {}, L('الصفوف المجاورة اليسرى: ', 'Left cosets: ')), tex(`|G| = |H| \\cdot [G:H] \;\\Rightarrow\; ${coset.order_G} = ${coset.order_H} \\times ${coset.index}`),
            h('div', { dir: 'ltr', class: 'cosets' }, coset.cosets.map((c, k) => h('span', { class: 'coset', style: { background: hue(k, coset.cosets.length) } }, `{${c.map((i) => labels[i]).join(',')}}`)))) : null,
          info)));
    renderMath(body);
  }
  load();
  return h('div', {}, h('p', { class: 'lead' }, L('اختر زمرة وتفحّص جدول كيلي: الألوان تكشف النمط. اختر زمرة جزئية لترى الصفوف المجاورة ومبرهنة لاغرانج.', "Pick a group and inspect its Cayley table; colours reveal structure. Choose a subgroup to see its cosets and Lagrange's theorem.")),
    h('div', { class: 'row-gap' }, famSel, nIn, mIn), body);
}

// ---- Custom table checker ----------------------------------------------------------------
const customSets = () => ({
  'Z₃': [3, [[0, 1, 2], [1, 2, 0], [2, 0, 1]]],
  [L('الطرح مقياس 3', 'Subtraction mod 3')]: [3, [[0, 2, 1], [1, 0, 2], [2, 1, 0]]],
  [L('الضرب مقياس 4', 'Multiplication mod 4')]: [4, [[0, 0, 0, 0], [0, 1, 2, 3], [0, 2, 0, 2], [0, 3, 2, 1]]],
  'V₄': [4, [[0, 1, 2, 3], [1, 0, 3, 2], [2, 3, 0, 1], [3, 2, 1, 0]]],
});
function customTable() {
  const CUSTOM = customSets();
  let n = 3, T = CUSTOM['Z₃'][1].map((r) => r.slice());
  const labels = () => 'abcdef'.slice(0, n).split('');
  const box = h('div'), out = h('div', { class: 'out', 'aria-live': 'polite' });
  const nSel = h('select', { 'aria-label': 'n', onchange: (e) => { n = +e.target.value; T = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => T[i]?.[j] ?? 0).map((v) => Math.min(v, n - 1))); build(); } }, [2, 3, 4, 5, 6].map((k) => h('option', { value: k, selected: k === n }, `n = ${k}`)));
  function build() {
    const ls = labels();
    clear(box).append(h('table', { class: 'cayley edit', dir: 'ltr' }, h('tr', {}, h('th', { class: 'op' }, '∘'), ls.map((l) => h('th', {}, l))),
      ls.map((l, i) => h('tr', {}, h('th', {}, l), ls.map((_, j) => h('td', {}, h('select', { 'aria-label': `${l}∘${ls[j]}`, onchange: (e) => { T[i][j] = +e.target.value; } }, ls.map((x, k) => h('option', { value: k, selected: T[i][j] === k }, x)))))))));
  }
  const check = () => api('/algebra/check-table', { labels: labels(), table: T }).then((d) => {
    const a = d.axioms, ls = labels(), W = (w) => w.map((i) => ls[i]).join(',');
    const row = (ok, title, detail) => h('div', { class: 'prop ' + (ok ? 'yes' : 'no') }, h('strong', {}, (ok ? '✓ ' : '✗ ') + title), detail && !ok ? h('div', { class: 'small', dir: 'ltr' }, detail) : null);
    clear(out).append(h('div', { class: 'props' },
      row(a.associative, L('التجميع (ab)c = a(bc)', 'Associativity (ab)c = a(bc)'), a.associativity_witness && `a,b,c = ${W(a.associativity_witness)}`),
      row(a.has_identity, L('العنصر المحايد', 'Identity element'), L('لا يوجد عنصر محايد', 'no identity element')),
      row(a.inverses_exist, L('النظير لكل عنصر', 'Inverses'), a.has_identity ? L(`لا نظير للعنصر ${ls[a.missing_inverse]}`, `${ls[a.missing_inverse]} has no inverse`) : L('(يتطلب محايداً)', '(needs an identity)')),
      row(a.abelian, L('الإبدال ab = ba', 'Commutativity ab = ba'), a.commutativity_witness && `a,b = ${W(a.commutativity_witness)}`)),
    h('div', { class: 'row-gap' }, a.is_group ? pill(L(`زمرة رتبتها ${d.order}${a.abelian ? ' (إبدالية)' : ''}`, `A group of order ${d.order}${a.abelian ? ' (abelian)' : ''}`), 'good')
      : pill(a.associative && a.has_identity ? L('أحادية (monoid) وليست زمرة', 'A monoid, not a group') : a.associative ? L('شبه زمرة (semigroup) فقط', 'Only a semigroup') : L('ليست زمرة', 'Not a group'), 'bad')));
  }).catch((e) => clear(out).append(h('div', { class: 'error', role: 'alert' }, e.message)));
  build();
  return h('div', {}, h('p', { class: 'lead' }, L('عرّف عملية ثنائية بملء الجدول، ودع الأداة تفحص بديهيات الزمرة مع شاهد على كل فشل.', 'Define a binary operation by filling the table and let the tool test the group axioms with a witness for each failure.')),
    h('div', { class: 'chips' }, Object.entries(CUSTOM).map(([name, [k, t]]) => h('button', { class: 'chip', onclick: () => { n = k; T = t.map((r) => r.slice()); nSel.value = k; build(); } }, name))),
    h('div', { class: 'row-gap' }, nSel), box, h('div', { class: 'row-gap' }, h('button', { class: 'btn primary', onclick: check }, L('افحص', 'Check'))), out);
}

// ---- Rings and fields --------------------------------------------------------------------
function rings() {
  let n = 12;
  const out = h('div', { class: 'out', 'aria-live': 'polite' });
  const inp = h('input', { type: 'number', value: n, min: 2, max: 200, class: 'num', 'aria-label': 'n', oninput: debounce(() => { n = +inp.value; load(); }, 200) });
  const load = () => api('/algebra/ring', { n }).then((r) => {
    clear(out).append(h('div', { class: 'row-gap' }, pill(r.is_field ? L(`ℤ${n} حقل`, `ℤ${n} is a field`) : L(`ℤ${n} حلقة وليست حقلاً`, `ℤ${n} is a ring, not a field`), r.is_field ? 'good' : 'bad'),
      pill(r.is_integral_domain ? L('منطقة تكامل', 'integral domain') : L('فيها قواسم للصفر', 'has zero divisors'), r.is_integral_domain ? 'good' : 'bad')),
    h('div', { class: 'card' }, h('strong', {}, L('الوحدات (لها نظير ضربي): ', 'Units (multiplicative inverses): ')), h('span', { dir: 'ltr' }, r.units.join(', '))),
    h('div', { class: 'card' }, h('strong', {}, L('قواسم الصفر: ', 'Zero divisors: ')), h('span', { dir: 'ltr' }, r.zero_divisors.join(', ') || '—')),
    h('div', { class: 'muted small' }, L('ℤₙ حقل إذا وفقط إذا كان n أولياً.', 'ℤₙ is a field if and only if n is prime.')));
  }).catch((e) => clear(out).append(h('div', { class: 'error' }, e.message)));
  load();
  return h('div', {}, h('p', { class: 'lead' }, L('الحلقة ℤₙ: متى تصبح حقلاً؟ جرّب n أولياً وغير أولي.', 'The ring ℤₙ: when is it a field? Try prime and composite n.')), h('div', { class: 'row-gap' }, 'n =', inp), out);
}

export function render() {
  return h('section', {}, h('h2', {}, L('الجبر المجرد (مقدمة)', 'Abstract Algebra (introduction)')),
    tabs([
      { label: L('مستكشف الزمر', 'Group explorer'), render: explorer },
      { label: L('فاحص الجداول', 'Table checker'), render: customTable },
      { label: L('الحلقات والحقول', 'Rings & fields'), render: rings },
    ]));
}
