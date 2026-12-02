import { h, L, tex, tabs, pill, clear, renderMath, debounce } from '../dom.js';
import { api } from '../api.js';
import { toLatex } from '../logic.js';
import { parseElements, compileExpr, regionsOf, evalExpr, sameRegions, circles, codeAtPoint, codeOfElement, universeOf, natToInt, NAMES } from '../sets.js';

const COLORS = ['#0f766e', '#b45309', '#6d28d9'];

// ---- Venn --------------------------------------------------------------------------------
function venn() {
  const defaults = ['1, 2, 3, 4', '3, 4, 5, 6', '4, 6, 7, 8'];
  const inputs = NAMES.map((n, i) => h('input', { type: 'text', value: defaults[i], dir: 'ltr', 'aria-label': n }));
  const uni = h('input', { type: 'text', value: '9, 10', dir: 'ltr', 'aria-label': L('عناصر إضافية في المجموعة الشاملة', 'Extra universe elements') });
  const expr = h('input', { type: 'text', class: 'formula', value: "A ∩ (B ∪ C)'", dir: 'ltr', 'aria-label': L('تعبير', 'Expression') });
  const other = h('input', { type: 'text', class: 'formula', value: "A ∩ B' ∩ C'", dir: 'ltr', 'aria-label': L('تعبير للمقارنة', 'Compare expression') });
  const canvas = h('canvas', { width: 560, height: 420, class: 'venn', role: 'img', 'aria-label': L('مخطط فين', 'Venn diagram') });
  const info = h('div', { class: 'out', 'aria-live': 'polite' });
  const cmp = h('div', { class: 'out' });
  const regionBar = h('div', { class: 'chips', role: 'group', 'aria-label': L('مناطق المخطط (بديل لوحة المفاتيح)', 'Diagram regions (keyboard alternative)'), dir: 'ltr' });
  let selected = null;

  const data = () => {
    const sets = inputs.map((i) => parseElements(i.value));
    return { sets, universe: universeOf(sets, parseElements(uni.value)) };
  };
  const draw = () => {
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(document.documentElement);
    const ink = css.getPropertyValue('--ink').trim() || '#222', paper = css.getPropertyValue('--card').trim() || '#fff';
    const { sets, universe } = data();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = paper; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = ink; ctx.globalAlpha = 0.5; ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12); ctx.globalAlpha = 1;
    const cs = circles(canvas.width, canvas.height);
    let regions = new Set();
    let err = null, node = null;
    try { node = compileExpr(expr.value); regions = regionsOf(node); } catch (e) { err = e.message; }
    const step = 3;
    for (let y = 0; y < canvas.height; y += step) for (let x = 0; x < canvas.width; x += step) {
      const code = codeAtPoint(x + step / 2, y + step / 2, cs);
      if (code && (regions.has(code) || code === selected)) {
        ctx.fillStyle = code === selected ? 'rgba(220,38,38,.35)' : 'rgba(15,118,110,.38)';
        ctx.fillRect(x, y, step, step);
      }
    }
    cs.forEach((c, i) => {
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.lineWidth = 2.5; ctx.strokeStyle = COLORS[i]; ctx.stroke();
      ctx.fillStyle = COLORS[i]; ctx.font = 'bold 22px sans-serif';
      const lx = i === 0 ? c.x - c.r * 0.95 : i === 1 ? c.x + c.r * 0.7 : c.x; const ly = i === 2 ? c.y + c.r + 22 : c.y - c.r * 0.85;
      ctx.fillText(NAMES[i], lx, ly);
    });
    // place element labels in the regions
    ctx.fillStyle = ink; ctx.font = '15px sans-serif';
    const byCode = {};
    universe.forEach((x) => { (byCode[codeOfElement(x, sets)] ||= []).push(x); });
    const anchors = { 4: [cs[0].x - cs[0].r * 0.35, cs[0].y - cs[0].r * 0.2], 2: [cs[1].x + cs[1].r * 0.35, cs[1].y - cs[1].r * 0.2],
      1: [cs[2].x, cs[2].y + cs[2].r * 0.45], 6: [(cs[0].x + cs[1].x) / 2, cs[0].y - cs[0].r * 0.45], 5: [cs[0].x - cs[0].r * 0.05, (cs[0].y + cs[2].y) / 2 + 6],
      3: [cs[1].x + cs[1].r * 0.05, (cs[1].y + cs[2].y) / 2 + 6], 7: [(cs[0].x + cs[1].x) / 2, (cs[0].y + cs[2].y) / 2 - 4], 0: [24, canvas.height - 30] };
    Object.entries(byCode).forEach(([code, els]) => {
      const [ax, ay] = anchors[code]; const txt = els.join(' ');
      ctx.textAlign = 'center'; ctx.fillText(txt.length > 14 ? txt.slice(0, 13) + '…' : txt, ax, ay); ctx.textAlign = 'start';
    });
    clear(regionBar).append(...[7, 6, 5, 3, 4, 2, 1, 0].map((code) => { const els = universe.filter((x) => codeOfElement(x, sets) === code); const nm = NAMES.filter((_, i) => code & (4 >> i)).join('∩') || L('خارج الكل', 'outside'); return h('button', { type: 'button', class: 'chip' + (selected === code ? ' on' : '') + (regions.has(code) ? ' hit' : ''), 'aria-pressed': selected === code, onclick: () => { selected = selected === code ? null : code; draw(); } }, `${nm}: {${els.join(',')}}`); }));
    clear(info);
    if (err) info.append(h('div', { class: 'error' }, err));
    else {
      const res = evalExpr(node, sets, universe);
      info.append(h('div', { class: 'card' }, tex(toLatex(node, 0, true)), ' = ', h('strong', { dir: 'ltr' }, `{ ${res.join(', ')} }`),
        pill(L(`${res.length} عنصر`, `${res.length} elements`))));
    }
    if (selected != null) {
      const els = universe.filter((x) => codeOfElement(x, sets) === selected);
      const names = NAMES.filter((_, i) => selected & (4 >> i)); const out = NAMES.filter((_, i) => !(selected & (4 >> i)));
      info.append(h('div', { class: 'muted small' }, L('المنطقة المحددة: ', 'Selected region: '),
        h('span', { dir: 'ltr' }, `${names.join('∩') || '—'}${out.length && names.length ? ' \\ ' + out.join(',') : ''}`), ' → ', h('strong', { dir: 'ltr' }, `{ ${els.join(', ')} }`)));
    }
    clear(cmp);
    try {
      const o = compileExpr(other.value);
      const eq = sameRegions(node, o);
      cmp.append(h('div', { class: eq ? 'success' : 'error' }, eq
        ? L('التعبيران متساويان في جميع المناطق الثماني (مساواة مجموعات عامة).', 'The two expressions agree on all 8 regions (a general set identity).')
        : L('التعبيران مختلفان في منطقة واحدة على الأقل.', 'The expressions differ on at least one region.')));
    } catch (e) { cmp.append(h('div', { class: 'error' }, e.message)); }
    renderMath(info);
  };
  canvas.addEventListener('click', (ev) => {
    const r = canvas.getBoundingClientRect();
    const x = (ev.clientX - r.left) * (canvas.width / r.width), y = (ev.clientY - r.top) * (canvas.height / r.height);
    const code = codeAtPoint(x, y, circles(canvas.width, canvas.height));
    selected = selected === code ? null : code; draw();
  });
  const go = debounce(draw, 100);
  [...inputs, uni, expr, other].forEach((i) => i.addEventListener('input', go));
  const presets = [["A ∪ B", ''], ["A ∩ B", ''], ["A \\ B", ''], ["A Δ B", ''], ["(A ∪ B)'", ''], ["A ∩ (B ∪ C)", ''], ["(A ∩ B) ∪ (A ∩ C)", '']];
  setTimeout(draw, 0);
  return h('div', {}, h('p', { class: 'lead' }, L('عدّل عناصر المجموعات، واكتب تعبيراً (∪ ∩ \\ Δ و \' للمتمم)، وانقر أي منطقة لرؤية عناصرها.',
    "Edit the sets, type an expression (∪ ∩ \\ Δ and ' for complement) and click any region to inspect it.")),
  h('div', { class: 'grid3' }, NAMES.map((n, i) => h('label', { class: 'field' }, h('span', { style: { color: COLORS[i] } }, n), inputs[i]))),
  h('label', { class: 'field' }, h('span', {}, L('عناصر إضافية (خارج المجموعات)', 'Extra elements (outside all sets)')), uni),
  h('div', { class: 'chips', dir: 'ltr' }, presets.map(([p]) => h('button', { class: 'chip', onclick: () => { expr.value = p; draw(); } }, p))),
  h('label', { class: 'field' }, h('span', {}, L('التعبير', 'Expression')), expr),
  h('div', { class: 'two-col venn-wrap' }, h('div', {}, canvas, regionBar), h('div', {}, info,
    h('label', { class: 'field' }, h('span', {}, L('قارن مع تعبير آخر', 'Compare with another expression')), other), cmp)));
}

// ---- Relations ---------------------------------------------------------------------------
function relations() {
  let n = 4;
  let grid = Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => i === j));
  const out = h('div', { class: 'out', 'aria-live': 'polite' });
  const gridBox = h('div', { class: 'rel-grid' });
  const sel = h('select', { 'aria-label': L('حجم المجموعة', 'Set size'), onchange: () => { n = +sel.value; draw(); } },
    [2, 3, 4, 5, 6].map((k) => h('option', { value: k, selected: k === n }, `{1..${k}}`)));
  const pairs = () => { const p = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (grid[i][j]) p.push([i, j]); return p; };
  const setFrom = (f) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) grid[i][j] = f(i + 1, j + 1); draw(); };
  const PRE = [
    [L('المساواة =', 'Equality ='), (a, b) => a === b], [L('≤', '≤'), (a, b) => a <= b],
    [L('التطابق مقياس 2', 'Congruent mod 2'), (a, b) => (a - b) % 2 === 0], [L('القسمة |', 'Divides |'), (a, b) => b % a === 0],
    [L('<', '<'), (a, b) => a < b], [L('فارغة', 'Empty'), () => false]];
  const PROPS = { reflexive: L('انعكاسية', 'Reflexive'), symmetric: L('تناظرية', 'Symmetric'), antisymmetric: L('ضد تناظرية', 'Antisymmetric'), transitive: L('متعدّية', 'Transitive') };
  const fmt = (w, key) => !w ? '' : key === 'transitive' ? `(${w[0] + 1},${w[1] + 1}), (${w[1] + 1},${w[2] + 1}) ⇒ (${w[0] + 1},${w[2] + 1}) ∉ R` :
    key === 'reflexive' ? `(${w[0] + 1},${w[1] + 1}) ∉ R` : key === 'symmetric' ? `(${w[0] + 1},${w[1] + 1}) ∈ R, (${w[1] + 1},${w[0] + 1}) ∉ R` : `(${w[0] + 1},${w[1] + 1}), (${w[1] + 1},${w[0] + 1}) ∈ R`;
  const analyze = debounce(() => api('/relations/analyze', { n, pairs: pairs() }).then((r) => {
    clear(out).append(
      h('div', { class: 'props' }, Object.entries(PROPS).map(([k, name]) => h('div', { class: 'prop ' + (r.properties[k] ? 'yes' : 'no') },
        h('strong', {}, (r.properties[k] ? '✓ ' : '✗ ') + name), r.properties[k] ? null : h('div', { class: 'small', dir: 'ltr' }, fmt(r.witnesses[k], k))))),
      h('div', { class: 'row-gap' }, r.equivalence ? pill(L('علاقة تكافؤ', 'Equivalence relation'), 'good') : null,
        r.partial_order ? pill(L('ترتيب جزئي', 'Partial order'), 'info') : null),
      r.classes ? h('div', { class: 'card' }, h('strong', {}, L('فصول التكافؤ: ', 'Equivalence classes: ')),
        h('span', { dir: 'ltr' }, r.classes.map((c) => `[${c.map((x) => x + 1).join(',')}]`).join('  '))) : null,
      h('div', { class: 'row-gap' }, ['reflexive', 'symmetric', 'transitive'].map((k) => h('button', { class: 'btn small', onclick: () => {
        grid = grid.map((r_) => r_.slice()); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) grid[i][j] = false;
        r.closures[k].forEach(([a, b]) => { grid[a][b] = true; }); draw();
      } }, L(`طبّق الإغلاق ${PROPS[k]}`, `Apply ${k} closure`)))));
  }).catch((e) => clear(out).append(h('div', { class: 'error' }, e.message))), 80);
  function draw() {
    clear(gridBox);
    gridBox.style.setProperty('--n', n);
    gridBox.append(h('div', { class: 'corner' }), ...Array.from({ length: n }, (_, j) => h('div', { class: 'hd' }, j + 1)));
    for (let i = 0; i < n; i++) {
      gridBox.append(h('div', { class: 'hd' }, i + 1));
      for (let j = 0; j < n; j++) gridBox.append(h('button', { type: 'button', class: 'cell' + (grid[i][j] ? ' on' : ''), 'aria-pressed': grid[i][j], 'aria-label': `(${i + 1},${j + 1})`,
        onclick: () => { grid[i][j] = !grid[i][j]; draw(); } }, grid[i][j] ? '●' : ''));
    }
    analyze();
  }
  draw();
  return h('div', {}, h('p', { class: 'lead' }, L('انقر الخلايا لإضافة الزوج (صف ← عمود) إلى العلاقة R وراقب خواصها مع شاهد على كل فشل.', 'Click cells to add (row → column) pairs to R and watch its properties, with a witness for each failure.')),
    h('div', { class: 'row-gap' }, sel, h('div', { class: 'chips' }, PRE.map(([name, f]) => h('button', { class: 'chip', onclick: () => setFrom(f) }, name)))),
    h('div', { class: 'two-col' }, gridBox, out));
}

// ---- Functions ---------------------------------------------------------------------------
function functions() {
  let nd = 4, nc = 4, map = [0, 1, 2, 3];
  const out = h('div', { class: 'out', 'aria-live': 'polite' }), svg = h('div', { class: 'fn-svg' });
  const selD = h('select', { 'aria-label': L('حجم المجال', 'Domain size'), onchange: () => { nd = +selD.value; map = Array.from({ length: nd }, (_, i) => map[i] ?? 0).map((v) => Math.min(v, nc - 1)); draw(); } }, [2, 3, 4, 5, 6].map((k) => h('option', { value: k, selected: k === nd }, `|X|=${k}`)));
  const selC = h('select', { 'aria-label': L('حجم المدى المقابل', 'Codomain size'), onchange: () => { nc = +selC.value; map = map.map((v) => Math.min(v, nc - 1)); draw(); } }, [2, 3, 4, 5, 6].map((k) => h('option', { value: k, selected: k === nc }, `|Y|=${k}`)));
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a) => { const e = document.createElementNS(NS, t); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
  const analyze = () => api('/functions/analyze', { domain: nd, codomain: nc, mapping: map }).then((r) => {
    clear(out).append(h('div', { class: 'row-gap' },
      pill(r.injective ? L('متباينة ✓', 'Injective ✓') : L('ليست متباينة ✗', 'Not injective ✗'), r.injective ? 'good' : 'bad'),
      pill(r.surjective ? L('شاملة ✓', 'Surjective ✓') : L('ليست شاملة ✗', 'Not surjective ✗'), r.surjective ? 'good' : 'bad'),
      pill(r.bijective ? L('تقابل ✓', 'Bijective ✓') : L('ليست تقابلاً ✗', 'Not bijective ✗'), r.bijective ? 'info' : 'bad')),
    r.collision ? h('div', { class: 'small error' }, L(`f(${r.collision[0] + 1}) = f(${r.collision[1] + 1}) = ${r.collision[2] + 1}`, `f(${r.collision[0] + 1}) = f(${r.collision[1] + 1}) = ${r.collision[2] + 1}`)) : null,
    r.unmapped != null ? h('div', { class: 'small error' }, L(`العنصر ${r.unmapped + 1} في المدى المقابل بلا صورة عكسية.`, `Element ${r.unmapped + 1} of the codomain has no preimage.`)) : null,
    r.inverse ? h('div', { class: 'card' }, L('الدالة العكسية: ', 'Inverse: '), h('span', { dir: 'ltr' }, r.inverse.map((x, y) => `${y + 1}↦${x + 1}`).join('  '))) : null);
    drawSvg(r);
  }).catch((e) => clear(out).append(h('div', { class: 'error' }, e.message)));
  function drawSvg(r) {
    const H = Math.max(nd, nc) * 46 + 20, W = 320;
    const s = el('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img', 'aria-label': L('مخطط الدالة', 'Function diagram') });
    const y = (i, n) => 24 + i * ((H - 48) / Math.max(n - 1, 1)) * (n === 1 ? 0 : 1) + (n === 1 ? (H - 48) / 2 : 0);
    map.forEach((c, i) => s.append(el('line', { x1: 60, y1: y(i, nd), x2: W - 60, y2: y(c, nc), stroke: 'var(--accent)', 'stroke-width': 2, 'marker-end': '' })));
    for (let i = 0; i < nd; i++) { s.append(el('circle', { cx: 60, cy: y(i, nd), r: 14, fill: 'var(--card)', stroke: 'var(--ink)' })); const t = el('text', { x: 60, y: y(i, nd) + 5, 'text-anchor': 'middle', fill: 'var(--ink)', 'font-size': 14 }); t.textContent = i + 1; s.append(t); }
    for (let j = 0; j < nc; j++) { const hit = r.image.includes(j); s.append(el('circle', { cx: W - 60, cy: y(j, nc), r: 14, fill: hit ? 'var(--accent-soft)' : 'var(--card)', stroke: hit ? 'var(--accent)' : 'var(--bad)', 'stroke-dasharray': hit ? '' : '4 3' })); const t = el('text', { x: W - 60, y: y(j, nc) + 5, 'text-anchor': 'middle', fill: 'var(--ink)', 'font-size': 14 }); t.textContent = j + 1; s.append(t); }
    clear(svg).append(s);
  }
  const controls = h('div', { class: 'maps' });
  function draw() {
    clear(controls).append(...map.map((v, i) => h('label', { class: 'field inline' }, h('span', { dir: 'ltr' }, `f(${i + 1}) =`),
      h('select', { onchange: (e) => { map[i] = +e.target.value; draw(); }, 'aria-label': `f(${i + 1})` }, Array.from({ length: nc }, (_, j) => h('option', { value: j, selected: j === v }, j + 1))))));
    analyze();
  }
  const preset = (name) => {
    if (name === 'inj') { nd = 3; nc = 5; map = [0, 2, 4]; } else if (name === 'surj') { nd = 5; nc = 3; map = [0, 1, 2, 0, 1]; } else if (name === 'bij') { nd = 4; nc = 4; map = [1, 2, 3, 0]; } else { nd = 4; nc = 4; map = [0, 0, 1, 1]; }
    selD.value = nd; selC.value = nc; draw();
  };
  draw();
  return h('div', {}, h('p', { class: 'lead' }, L('حدّد صورة كل عنصر في المجال X ولاحظ كيف تتغير خواص الدالة f : X → Y.', 'Choose the image of every element of X and see how the properties of f : X → Y change.')),
    h('div', { class: 'row-gap' }, selD, selC, h('div', { class: 'chips' },
      [['inj', L('متباينة', 'Injective')], ['surj', L('شاملة', 'Surjective')], ['bij', L('تقابل', 'Bijection')], ['none', L('لا هذا ولا ذاك', 'Neither')]].map(([k, n]) => h('button', { class: 'chip', onclick: () => preset(k) }, n)))),
    h('div', { class: 'two-col' }, h('div', {}, controls, out), svg));
}

// ---- Cardinality -------------------------------------------------------------------------
function cardinality() {
  const N = 16;
  return h('div', {}, h('p', { class: 'lead' }, L('المجموعة قابلة للعد إذا وُجد تقابل بينها وبين ℕ. حتى ℤ، التي تبدو «أكبر»، قابلة للعد:', 'A set is countable if it is in bijection with ℕ. Even ℤ, which looks "bigger", is countable:')),
    h('div', { class: 'table-wrap' }, h('table', { class: 'truth', dir: 'ltr' },
      h('tr', {}, h('th', {}, 'n'), ...Array.from({ length: N }, (_, i) => h('td', {}, i))),
      h('tr', {}, h('th', {}, 'f(n)'), ...Array.from({ length: N }, (_, i) => h('td', { class: natToInt(i) < 0 ? 'f' : 't' }, natToInt(i)))))),
    h('div', { class: 'card' }, tex('f(n)=\\begin{cases} -n/2 & n \\text{ even}\\\\ (n+1)/2 & n \\text{ odd}\\end{cases}', true)),
    h('p', {}, L('أما ℝ فغير قابلة للعد (برهان كانتور القطري): لو أمكن ترقيم كل أعداد [0,1] بقائمة، لأمكن بناء عدد يخالف الرقم القطري من كل بند في القائمة، فلا يكون فيها.',
      "ℝ is uncountable (Cantor's diagonal argument): given any list of numbers in [0,1], build a number differing from the n-th entry in its n-th digit; it cannot be on the list.")));
}

export function render() {
  return h('section', {}, h('h2', {}, L('المجموعات والعلاقات والاقترانات', 'Sets, Relations & Functions')),
    tabs([
      { label: L('مخططات فين', 'Venn diagrams'), render: venn },
      { label: L('العلاقات', 'Relations'), render: relations },
      { label: L('الاقترانات', 'Functions'), render: functions },
      { label: L('القوة العددية', 'Cardinality'), render: cardinality },
    ]));
}
