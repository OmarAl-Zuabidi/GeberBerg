import { h, L, tex, tabs, pill, clear, renderMath, debounce } from '../dom.js';
import { api } from '../api.js';
import { eigen2, det2, lerpMatrix, mul2, mul3, rotX, rotY, CUBE_VERTS, CUBE_EDGES, PRESETS_2D } from '../linear.js';

const numInput = (v, onInput, label) => h('input', { type: 'text', inputmode: 'decimal', class: 'mcell', value: v, dir: 'ltr', 'aria-label': label, oninput: onInput });

function matrixGrid(rows, cols, values, aug = 0) {
  const inputs = [];
  const grid = h('div', { class: 'mgrid', style: { '--cols': cols } });
  for (let i = 0; i < rows; i++) {
    inputs.push([]);
    for (let j = 0; j < cols; j++) {
      const inp = numInput(values[i]?.[j] ?? 0, null, `a${i + 1}${j + 1}`);
      if (aug && j === cols - aug) inp.classList.add('aug');
      inputs[i].push(inp); grid.append(inp);
    }
  }
  return { grid, read: () => inputs.map((r) => r.map((x) => x.value.trim() || '0')) };
}

// ---- Workbench (exact arithmetic through the backend) ------------------------------------
function workbench() {
  let rows = 3, cols = 4, aug = true;
  let values = [[2, 1, -1, 8], [-3, -1, 2, -11], [-2, 1, 2, -3]];
  const gridBox = h('div'), out = h('div', { class: 'out', 'aria-live': 'polite' });
  let reader = () => values;
  const dims = [
    h('select', { 'aria-label': L('الصفوف', 'Rows'), onchange: (e) => { keep(); rows = +e.target.value; build(); } }, [1, 2, 3, 4, 5].map((k) => h('option', { value: k, selected: k === rows }, `${k} ${L('صفوف', 'rows')}`))),
    h('select', { 'aria-label': L('الأعمدة', 'Columns'), onchange: (e) => { keep(); cols = +e.target.value; build(); } }, [1, 2, 3, 4, 5, 6].map((k) => h('option', { value: k, selected: k === cols }, `${k} ${L('أعمدة', 'cols')}`))),
  ];
  const augBox = h('input', { type: 'checkbox', checked: aug, id: 'aug', onchange: (e) => { aug = e.target.checked; build(); } });
  const keep = () => { values = reader(); };
  function build() {
    clear(gridBox).append((() => { const g = matrixGrid(rows, cols, values, aug && cols > 1 ? 1 : 0); reader = g.read; return g.grid; })());
  }
  const show = (title, ...kids) => { clear(out).append(h('h4', {}, title), ...kids); renderMath(out); };
  const fail = (e) => clear(out).append(h('div', { class: 'error', role: 'alert' }, e.message));
  const M = () => { const m = reader(); return aug && cols > 1 ? m.map((r) => r.slice(0, -1)) : m; }; // coefficient part
  const ops = [
    [L('اختزال غاوس-جوردان', 'Gauss–Jordan'), () => api('/linalg/rref', { matrix: reader(), augmented: aug && cols > 1 ? 1 : 0 }).then((r) => {
      const sys = r.system;
      show(L('حذف غاوس خطوة بخطوة', 'Step-by-step elimination'),
        h('div', { class: 'steps-list' }, r.steps.map((s, i) => h('div', { class: 'step-card' }, h('div', { class: 'step-n' }, i === 0 ? L('المصفوفة', 'Matrix') : i),
          s.latex ? h('div', {}, tex(s.latex)) : null, h('div', {}, tex(s.matrix, true))))),
        h('div', { class: 'row-gap' }, pill(`rank = ${r.rank}`, 'info'), sys ? pill(sys.type === 'unique' ? L('حل وحيد', 'Unique solution') : sys.type === 'infinite' ? L('عدد لانهائي من الحلول', 'Infinitely many solutions') : L('لا حل (نظام غير متسق)', 'No solution (inconsistent)'), sys.type === 'none' ? 'bad' : 'good') : null),
        sys?.solution ? h('div', { class: 'card' }, sys.solution.map((s) => h('div', {}, tex(s)))) : null);
    }).catch(fail)],
    [L('المحدد', 'Determinant'), () => api('/linalg/det', { matrix: M() }).then((r) => show(L('المحدد', 'Determinant'), h('div', { class: 'card' }, tex(`\\det A = ${r.det_latex}`, true), r.formula ? h('div', {}, tex(r.formula)) : null), pill(r.invertible ? L('قابلة للقلب', 'Invertible') : L('شاذة (غير قابلة للقلب)', 'Singular'), r.invertible ? 'good' : 'bad'))).catch(fail)],
    [L('المعكوس', 'Inverse'), () => api('/linalg/inverse', { matrix: M() }).then((r) => show(L('المصفوفة العكسية', 'Inverse matrix'), r.invertible ? h('div', { class: 'card' }, tex(`A^{-1} = ${r.latex}`, true)) : h('div', { class: 'error' }, L('غير قابلة للقلب (det = 0).', 'Not invertible (det = 0).')))).catch(fail)],
    [L('القيم الذاتية', 'Eigenvalues'), () => api('/linalg/eigen', { matrix: M() }).then((r) => show(L('القيم والمتجهات الذاتية', 'Eigenvalues & eigenvectors'),
      h('div', { class: 'card' }, tex(`p(\\lambda) = ${r.charpoly_latex}`, true), h('div', { class: 'small' }, `trace = ${r.trace}, det = ${r.det}`)),
      r.eigenvalues.map((e) => h('div', { class: 'card' }, tex(`\\lambda = ${e.latex}`), ' ', pill(e.exact ? L(`تعدّد جبري ${e.algebraic_multiplicity} / هندسي ${e.geometric_multiplicity}`, `alg. mult ${e.algebraic_multiplicity} / geo. mult ${e.geometric_multiplicity}`) : L('تقريبي (غير نسبي/عقدي)', 'numeric (irrational/complex)'), e.exact ? 'info' : ''),
        e.eigenvectors_latex.map((v) => h('span', { class: 'vec' }, tex(v))))),
      pill(r.diagonalizable_over_Q ? L('قابلة للتحويل إلى قطرية على ℚ', 'Diagonalizable over ℚ') : L('غير قابلة للتحويل إلى قطرية على ℚ', 'Not diagonalizable over ℚ'), r.diagonalizable_over_Q ? 'good' : 'bad'))).catch(fail)],
    [L('الفضاء الصفري', 'Null space'), () => api('/linalg/nullspace', { matrix: M() }).then((r) => show(L('الفضاء الصفري', 'Null space'),
      h('div', { class: 'row-gap' }, pill(`dim = ${r.dimension}`, 'info'), pill(`rank = ${r.rank}`, 'info'), pill(L('الرتبة + الصفرية = عدد الأعمدة', 'rank + nullity = #columns'))),
      r.basis_latex.length ? h('div', { class: 'card' }, r.basis_latex.map((v) => h('span', { class: 'vec' }, tex(v)))) : h('div', { class: 'muted' }, L('الفضاء الصفري هو {0}.', 'The null space is {0}.')))).catch(fail)],
  ];
  const presets = [
    [L('نظام 3×3 بحل وحيد', '3×3 unique'), 3, 4, true, [[2, 1, -1, 8], [-3, -1, 2, -11], [-2, 1, 2, -3]]],
    [L('عدد لانهائي من الحلول', 'Infinite solutions'), 2, 3, true, [[1, 2, 3], [2, 4, 6]]],
    [L('بلا حل', 'No solution'), 2, 3, true, [[1, 2, 3], [2, 4, 7]]],
    [L('مصفوفة متناظرة', 'Symmetric'), 2, 2, false, [[2, 1], [1, 2]]],
    [L('شاذة 3×3', 'Singular 3×3'), 3, 3, false, [[1, 2, 3], [4, 5, 6], [7, 8, 9]]],
  ];
  build();
  return h('div', {}, h('p', { class: 'lead' }, L('حساب دقيق بالكسور (بلا أخطاء تقريب) مع شرح كل خطوة.', 'Exact rational arithmetic (no rounding error) with every step explained.')),
    h('div', { class: 'chips' }, presets.map(([n, r, c, a, v]) => h('button', { class: 'chip', onclick: () => { rows = r; cols = c; aug = a; values = v; augBox.checked = a; dims[0].value = r; dims[1].value = c; build(); } }, n))),
    h('div', { class: 'row-gap' }, dims, h('label', { class: 'check', for: 'aug' }, augBox, L('العمود الأخير = الطرف الأيمن للنظام', 'Last column = right-hand side'))),
    gridBox, h('div', { class: 'row-gap' }, ops.map(([n, f]) => h('button', { class: 'btn', onclick: f }, n))), out);
}

// ---- Transform 2D ------------------------------------------------------------------------
function transform2d() {
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let A = PRESETS_2D.shear.map((r) => r.slice()), t = 1, raf = 0;
  const canvas = h('canvas', { width: 520, height: 520, class: 'lab', role: 'img', 'aria-label': L('شبكة إحداثية متحولة', 'Transformed coordinate grid') });
  const info = h('div', { class: 'out', 'aria-live': 'polite' });
  const eigBox = h('input', { type: 'checkbox', checked: true, id: 'eig' });
  const slider = h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: 1, 'aria-label': 't' });
  const cells = [[0, 0], [0, 1], [1, 0], [1, 1]].map(([i, j]) => numInput(A[i][j], () => { A[i][j] = parseFloat(cells[i * 2 + j].value) || 0; t = 1; slider.value = 1; draw(); }, `a${i + 1}${j + 1}`));
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  function draw() {
    const ctx = canvas.getContext('2d'), W = canvas.width, S = 52, cx = W / 2, cy = W / 2;
    const M = lerpMatrix(A, t);
    const P = ([x, y]) => [cx + x * S, cy - y * S];
    ctx.fillStyle = css('--card'); ctx.fillRect(0, 0, W, W);
    const line = (a, b, color, w = 1, alpha = 1) => { ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...P(a)); ctx.lineTo(...P(b)); ctx.stroke(); ctx.globalAlpha = 1; };
    for (let k = -5; k <= 5; k++) { line([k, -5], [k, 5], css('--ink'), 1, 0.12); line([-5, k], [5, k], css('--ink'), 1, 0.12); }
    for (let k = -5; k <= 5; k++) { line(mul2(M, [k, -5]), mul2(M, [k, 5]), css('--accent'), k === 0 ? 2.5 : 1.2, k === 0 ? 1 : 0.55); line(mul2(M, [-5, k]), mul2(M, [5, k]), css('--accent'), k === 0 ? 2.5 : 1.2, k === 0 ? 1 : 0.55); }
    // unit square
    const sq = [[0, 0], [1, 0], [1, 1], [0, 1]].map((p) => P(mul2(M, p)));
    ctx.fillStyle = 'rgba(180,83,9,.25)'; ctx.beginPath(); sq.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2; ctx.stroke();
    const arrow = (v, color) => { line([0, 0], v, color, 3); const [x, y] = P(v); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); };
    arrow(mul2(M, [1, 0]), '#dc2626'); arrow(mul2(M, [0, 1]), '#2563eb');
    const e = eigen2(A);
    if (eigBox.checked && e.real && t === 1) {
      e.vectors.forEach((v) => { line([-v[0] * 6, -v[1] * 6], [v[0] * 6, v[1] * 6], '#7c3aed', 2, 0.9); });
    }
    clear(info);
    const d = det2(A);
    info.append(h('div', { class: 'card' }, tex(`\\det A = ${+d.toFixed(4)}`), ' ', pill(Math.abs(d) < 1e-9 ? L('تنهار المساحة إلى خط/نقطة', 'Area collapses') : d < 0 ? L('تنعكس المساحة (انعكاس)', 'Orientation flips') : L(`تتضاعف المساحة ×${+d.toFixed(3)}`, `Area scales ×${+d.toFixed(3)}`), Math.abs(d) < 1e-9 ? 'bad' : 'info')),
      e.real ? h('div', { class: 'card' }, tex(`\\lambda_1 = ${+e.values[0].toFixed(4)},\\ \\lambda_2 = ${+e.values[1].toFixed(4)}`),
        h('div', { class: 'small muted' }, L('الخطوط البنفسجية = اتجاهات المتجهات الذاتية (تبقى في اتجاهها).', 'Purple lines = eigenvector directions (they keep their direction).')))
        : h('div', { class: 'card' }, tex(`\\lambda = ${+e.values[0].re.toFixed(3)} \\pm ${+e.values[0].im.toFixed(3)}i`), h('div', { class: 'small muted' }, L('قيم عقدية: لا متجهات ذاتية حقيقية (دوران).', 'Complex eigenvalues: no real eigenvectors (a rotation).'))));
    renderMath(info);
  }
  function animate() {
    cancelAnimationFrame(raf); if (calm) { t = 1; slider.value = 1; draw(); return; }
    t = 0; const t0 = performance.now();
    const step = (now) => { t = Math.min(1, (now - t0) / 1200); slider.value = t; draw(); if (t < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }
  slider.addEventListener('input', () => { cancelAnimationFrame(raf); t = +slider.value; draw(); });
  eigBox.addEventListener('change', draw);
  const names = { identity: L('الوحدة', 'Identity'), rotate90: L('دوران 90°', 'Rotate 90°'), rotate45: L('دوران 45°', 'Rotate 45°'), shear: L('قص', 'Shear'), scale: L('تكبير غير منتظم', 'Scale'), reflect: L('انعكاس', 'Reflect'), project: L('إسقاط', 'Project'), symmetric: L('متناظرة', 'Symmetric') };
  const setA = (M) => { A = M.map((r) => r.slice()); cells.forEach((c, k) => { c.value = +A[k >> 1][k & 1].toFixed(4); }); animate(); };
  draw();
  return h('div', {}, h('p', { class: 'lead' }, L('الأعمدة هي صورتا (1,0) باللون الأحمر و (0,1) بالأزرق. غيّر المصفوفة وشاهد الشبكة تتحول.', 'The columns are the images of (1,0) in red and (0,1) in blue. Change the matrix and watch the grid deform.')),
    h('div', { class: 'chips' }, Object.entries(names).map(([k, n]) => h('button', { class: 'chip', onclick: () => setA(PRESETS_2D[k]) }, n))),
    h('div', { class: 'two-col' }, h('div', {}, canvas),
      h('div', {}, h('div', { class: 'mgrid small', style: { '--cols': 2 }, dir: 'ltr' }, cells),
        h('label', { class: 'field' }, h('span', {}, L('التحويل التدريجي (I → A)', 'Interpolation (I → A)')), slider),
        h('div', { class: 'row-gap' }, h('button', { class: 'btn primary', onclick: animate }, L('▶ تشغيل', '▶ Animate')), h('label', { class: 'check', for: 'eig' }, eigBox, L('المتجهات الذاتية', 'Eigenvectors'))), info)));
}

// ---- Cube 3D -----------------------------------------------------------------------------
function cube3d() {
  let A = [[1, 0.5, 0], [0, 1, 0], [0, 0, 1]];
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let yaw = 0.7, spin = !calm, raf = 0;
  const canvas = h('canvas', { width: 520, height: 420, class: 'lab', role: 'img', 'aria-label': L('مكعب ثلاثي الأبعاد', '3D cube') });
  const cells = A.flatMap((r, i) => r.map((v, j) => numInput(v, () => { A[i][j] = parseFloat(cells[i * 3 + j].value) || 0; }, `a${i + 1}${j + 1}`)));
  const info = h('div', { class: 'out' });
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const det3 = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  function frame() {
    if (!canvas.isConnected) return; // stop when the tab/view is replaced
    if (spin) yaw += 0.012;
    const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, S = 80;
    ctx.fillStyle = css('--card'); ctx.fillRect(0, 0, W, H);
    const view = (p) => { const q = mul3(rotX(-0.45), mul3(rotY(yaw), p)); return [W / 2 + q[0] * S, H / 2 - q[1] * S]; };
    const draw = (verts, color, w, alpha) => { ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = w; CUBE_EDGES.forEach(([i, j]) => { ctx.beginPath(); ctx.moveTo(...view(verts[i])); ctx.lineTo(...view(verts[j])); ctx.stroke(); }); ctx.globalAlpha = 1; };
    draw(CUBE_VERTS, css('--ink'), 1, 0.25);
    draw(CUBE_VERTS.map((v) => mul3(A, v)), css('--accent'), 2.5, 1);
    ctx.lineWidth = 3;[['#dc2626', [1.8, 0, 0]], ['#16a34a', [0, 1.8, 0]], ['#2563eb', [0, 0, 1.8]]].forEach(([c, v]) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(...view([0, 0, 0])); ctx.lineTo(...view(mul3(A, v))); ctx.stroke(); });
    raf = requestAnimationFrame(frame);
  }
  const refreshInfo = () => { clear(info).append(h('div', { class: 'card' }, tex(`\\det A = ${+det3(A).toFixed(4)}`), ' ', pill(L('عامل تغيّر الحجم', 'volume scaling factor'), 'info'))); renderMath(info); };
  const P3 = { identity: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], shear: [[1, 0.5, 0], [0, 1, 0], [0, 0, 1]], scale: [[1.5, 0, 0], [0, 0.6, 0], [0, 0, 1]], rotZ: [[0, -1, 0], [1, 0, 0], [0, 0, 1]], flat: [[1, 0, 0], [0, 1, 0], [0, 0, 0]] };
  const names = { identity: L('الوحدة', 'Identity'), shear: L('قص', 'Shear'), scale: L('تكبير', 'Scale'), rotZ: L('دوران حول z', 'Rotate about z'), flat: L('إسقاط على xy', 'Project to xy') };
  const sync = debounce(refreshInfo, 100);
  cells.forEach((c) => c.addEventListener('input', sync));
  refreshInfo(); raf = requestAnimationFrame(frame);
  return h('div', {}, h('p', { class: 'lead' }, L('المكعب الباهت هو الأصل والملون هو صورته بالتحويل A. المحور الأحمر x والأخضر y والأزرق z.', 'The faint cube is the original; the coloured one is its image under A. Axes: red x, green y, blue z.')),
    h('div', { class: 'chips' }, Object.entries(names).map(([k, n]) => h('button', { class: 'chip', onclick: () => { A = P3[k].map((r) => r.slice()); A.forEach((r, i) => r.forEach((v, j) => { cells[i * 3 + j].value = v; })); refreshInfo(); } }, n))),
    h('div', { class: 'two-col' }, canvas, h('div', {}, h('div', { class: 'mgrid small', style: { '--cols': 3 }, dir: 'ltr' }, cells),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: spin, onchange: (e) => { spin = e.target.checked; } }), L('تدوير تلقائي', 'Auto-rotate')), info)));
}

// ---- Independence ------------------------------------------------------------------------
function independence() {
  let k = 3, d = 3;
  let vecs = [[1, 2, 3], [2, 4, 6], [0, 1, 0]];
  const box = h('div'), out = h('div', { class: 'out', 'aria-live': 'polite' });
  let read = () => vecs;
  const sel = (label, val, set) => h('select', { 'aria-label': label, onchange: (e) => { vecs = read(); set(+e.target.value); build(); } }, [2, 3, 4, 5].map((x) => h('option', { value: x, selected: x === val }, `${label} = ${x}`)));
  function build() {
    const inputs = [];
    const g = h('div', { class: 'vgrid', style: { '--d': d } });
    for (let i = 0; i < k; i++) {
      inputs.push([]);
      const row = h('div', { class: 'vrow' }, h('span', { class: 'vname', dir: 'ltr' }, `v${i + 1}`));
      for (let j = 0; j < d; j++) { const inp = numInput(vecs[i]?.[j] ?? 0, null, `v${i + 1}[${j + 1}]`); inputs[i].push(inp); row.append(inp); }
      g.append(row);
    }
    read = () => inputs.map((r) => r.map((x) => x.value.trim() || '0'));
    clear(box).append(g);
  }
  const run = () => api('/linalg/independence', { vectors: read() }).then((r) => {
    clear(out).append(h('div', { class: 'row-gap' }, pill(r.independent ? L('مستقلة خطياً', 'Linearly independent') : L('مرتبطة خطياً', 'Linearly dependent'), r.independent ? 'good' : 'bad'),
      pill(`dim span = ${r.rank}`, 'info'), r.is_basis_of_space ? pill(L('تشكل أساساً للفضاء', 'A basis of the whole space'), 'good') : r.spans_space ? pill(L('تولّد الفضاء', 'Spans the space')) : pill(L('لا تولّد الفضاء', 'Does not span the space'))),
    h('div', { class: 'card' }, L('أساس لمدى المتجهات: ', 'A basis for their span: '), h('span', { dir: 'ltr' }, r.basis_indices.map((i) => `v${i + 1}`).join(', '))),
    r.dependency_latex.length ? h('div', { class: 'card' }, L('علاقة ارتباط: ', 'A dependency relation: '), tex(`${r.dependency_latex[0]}`), h('div', { class: 'small muted' }, L('المعاملات (c₁,…,c_k) بحيث Σ cᵢ vᵢ = 0.', 'Coefficients (c₁,…,c_k) with Σ cᵢ vᵢ = 0.'))) : null);
    renderMath(out);
  }).catch((e) => clear(out).append(h('div', { class: 'error' }, e.message)));
  build();
  return h('div', {}, h('p', { class: 'lead' }, L('أدخل متجهات (كل صف متجه) لاختبار الاستقلال الخطي وإيجاد أساس.', 'Enter vectors (one per row) to test linear independence and find a basis.')),
    h('div', { class: 'row-gap' }, sel(L('عدد المتجهات', 'vectors'), k, (x) => { k = x; }), sel(L('البعد', 'dim'), d, (x) => { d = x; })),
    box, h('div', { class: 'row-gap' }, h('button', { class: 'btn primary', onclick: run }, L('تحليل', 'Analyse'))), out);
}


// ---- Matrix product & non-commutativity --------------------------------------------------
function product() {
  let n = 2;
  const A0 = [[1, 2, 0, 0], [3, 4, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]], B0 = [[0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  let va = A0, vb = B0, ra = () => va, rb = () => vb;
  const boxA = h('div'), boxB = h('div'), out = h('div', { class: 'out', 'aria-live': 'polite' });
  const sel = h('select', { 'aria-label': L('الحجم', 'Size'), onchange: (e) => { va = ra(); vb = rb(); n = +e.target.value; build(); } }, [2, 3, 4].map((k) => h('option', { value: k, selected: k === n }, `${k}×${k}`)));
  function build() {
    const ga = matrixGrid(n, n, va), gb = matrixGrid(n, n, vb); ra = ga.read; rb = gb.read;
    clear(boxA).append(h('strong', {}, 'A'), ga.grid); clear(boxB).append(h('strong', {}, 'B'), gb.grid);
  }
  const run = () => api('/linalg/matmul', { a: ra(), b: rb() }).then((r) => {
    clear(out).append(h('div', { class: 'card' }, tex(`AB = ${r.latex}`, true), r.reverse_latex ? tex(`BA = ${r.reverse_latex}`, true) : null),
      r.commutes != null ? h('div', { class: r.commutes ? 'success' : 'error' }, r.commutes ? L('هنا AB = BA (حالة خاصة).', 'Here AB = BA (a special case).') : L('AB ≠ BA: ضرب المصفوفات ليس إبدالياً.', 'AB ≠ BA: matrix multiplication is not commutative.')) : null);
    renderMath(out);
  }).catch((e) => clear(out).append(h('div', { class: 'error', role: 'alert' }, e.message)));
  build();
  return h('div', {}, h('p', { class: 'lead' }, L('احسب AB و BA وقارن بينهما.', 'Compute AB and BA and compare them.')), h('div', { class: 'row-gap' }, sel),
    h('div', { class: 'two-col' }, boxA, boxB), h('div', { class: 'row-gap' }, h('button', { class: 'btn primary', onclick: run }, L('احسب', 'Compute'))), out);
}

// ---- Span membership ---------------------------------------------------------------------
function spanTest() {
  let k = 2, d = 3, vecs = [[1, 0, 1], [0, 1, 1]], tgt = [2, 3, 5];
  const box = h('div'), out = h('div', { class: 'out', 'aria-live': 'polite' });
  let read = () => vecs, readT = () => tgt;
  const sel = (label, val, set) => h('select', { 'aria-label': label, onchange: (e) => { vecs = read(); tgt = readT(); set(+e.target.value); build(); } }, [2, 3, 4].map((x) => h('option', { value: x, selected: x === val }, `${label} = ${x}`)));
  function build() {
    const rows = [], g = h('div', { class: 'vgrid' });
    for (let i = 0; i < k; i++) { rows.push([]); const r = h('div', { class: 'vrow' }, h('span', { class: 'vname', dir: 'ltr' }, `v${i + 1}`)); for (let j = 0; j < d; j++) { const inp = numInput(vecs[i]?.[j] ?? 0, null, `v${i + 1}[${j + 1}]`); rows[i].push(inp); r.append(inp); } g.append(r); }
    const trow = [], tr = h('div', { class: 'vrow' }, h('span', { class: 'vname', dir: 'ltr' }, 'w')); for (let j = 0; j < d; j++) { const inp = numInput(tgt[j] ?? 0, null, `w[${j + 1}]`); trow.push(inp); tr.append(inp); }
    read = () => rows.map((r) => r.map((x) => x.value.trim() || '0')); readT = () => trow.map((x) => x.value.trim() || '0');
    clear(box).append(g, h('hr'), tr);
  }
  const run = () => api('/linalg/in-span', { vectors: read(), target: readT() }).then((r) => {
    clear(out).append(r.in_span ? h('div', {}, h('div', { class: 'success' }, L('المتجه w ينتمي إلى مدى المتجهات.', 'w lies in the span of the vectors.')),
      h('div', { class: 'card' }, tex(`w = ${r.combination_latex}`, true), h('div', { class: 'small muted' }, r.unique ? L('معاملات وحيدة (المتجهات مستقلة).', 'Unique coefficients (vectors independent).') : L('توجد معاملات أخرى (المتجهات مرتبطة).', 'Other coefficients exist (vectors dependent).'))))
      : h('div', { class: 'error' }, L('w لا ينتمي إلى مدى المتجهات.', 'w is NOT in the span of the vectors.')));
    renderMath(out);
  }).catch((e) => clear(out).append(h('div', { class: 'error', role: 'alert' }, e.message)));
  build();
  return h('div', {}, h('p', { class: 'lead' }, L('هل w تركيب خطي من v₁…v_k؟ تجد الأداة المعاملات.', 'Is w a linear combination of v₁…v_k? The tool finds the coefficients.')),
    h('div', { class: 'row-gap' }, sel(L('عدد المتجهات', 'vectors'), k, (x) => { k = x; }), sel(L('البعد', 'dim'), d, (x) => { d = x; vecs = vecs.map((v) => Array.from({ length: x }, (_, i) => v[i] ?? 0)); tgt = Array.from({ length: x }, (_, i) => tgt[i] ?? 0); })),
    box, h('div', { class: 'row-gap' }, h('button', { class: 'btn primary', onclick: run }, L('اختبر', 'Test'))), out);
}

export function render() {
  return h('section', {}, h('h2', {}, L('الجبر الخطي', 'Linear Algebra')),
    tabs([
      { label: L('مختبر المصفوفات', 'Matrix workbench'), render: workbench },
      { label: L('تحويلات 2D', '2D transformations'), render: transform2d },
      { label: L('مكعب 3D', '3D cube'), render: cube3d },
      { label: L('الاستقلال الخطي', 'Independence'), render: independence },
      { label: L('المدى', 'Span'), render: spanTest },
      { label: L('ضرب المصفوفات', 'Products'), render: product },
    ]));
}
