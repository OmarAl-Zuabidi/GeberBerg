import { h, L, pick, tex, pill, clear, renderMath } from '../dom.js';
import { track } from '../sus.js';
import { CHALLENGES, TOTAL_XP, loadProgress, saveProgress, starsFor, earnedXp, levelOf, LEVELS } from '../challenges.js';

const MODULE_NAME = { logic: ['المنطق', 'Logic'], sets: ['المجموعات', 'Sets'], linalg: ['الجبر الخطي', 'Linear algebra'], algebra: ['الجبر المجرد', 'Abstract algebra'] };
const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

export function progressSummary() {
  const p = loadProgress(), xp = earnedXp(p), lvl = levelOf(xp);
  const done = Object.keys(p).filter((k) => CHALLENGES.some((c) => c.id === k)).length;
  return { xp, lvl, done, total: CHALLENGES.length };
}

export function render() {
  const attempts = {}, hinted = {};
  let open = null;
  const root = h('section', {});
  const draw = () => {
    const p = loadProgress(), xp = earnedXp(p), lvl = levelOf(xp);
    const nextT = LEVELS[lvl] ?? TOTAL_XP;
    clear(root).append(
      h('h2', {}, L('التحديات', 'Challenges')),
      h('div', { class: 'card xpbar' }, h('div', { class: 'row-gap' }, h('strong', {}, L(`المستوى ${lvl}`, `Level ${lvl}`)), pill(`${xp} XP`, 'info'), pill(L(`${Object.keys(p).length}/${CHALLENGES.length} مكتملة`, `${Object.keys(p).length}/${CHALLENGES.length} done`))),
        h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': xp, 'aria-valuemin': 0, 'aria-valuemax': nextT }, h('div', { style: { width: Math.min(100, (xp / nextT) * 100) + '%' } }))),
      h('div', { class: 'ch-grid' }, CHALLENGES.map((c) => h('button', { class: 'card ch' + (p[c.id] ? ' done' : '') + (open === c.id ? ' open' : ''), type: 'button', onclick: () => { open = open === c.id ? null : c.id; draw(); } },
        h('div', { class: 'small muted' }, L(...MODULE_NAME[c.module]), ' • ', `${c.xp} XP`), h('strong', {}, pick(c.title)), h('div', { class: 'stars', 'aria-label': p[c.id] ? `${p[c.id].stars}/3` : '' }, p[c.id] ? stars(p[c.id].stars) : '☆☆☆')))),
      open ? panel(CHALLENGES.find((c) => c.id === open)) : null);
    renderMath(root);
  };

  function panel(c) {
    const fb = h('div', { class: 'out', 'aria-live': 'polite' });
    let getAnswer;
    const submit = () => {
      let res;
      try { res = c.check(getAnswer()); } catch (e) { res = { ok: false, msg: { ar: e.message, en: e.message } }; }
      attempts[c.id] = (attempts[c.id] || 0) + 1;
      track(`challenge:${c.id}:${res.ok ? 'ok' : 'fail'}`);
      if (res.ok) {
        const prev = loadProgress(), s = starsFor(attempts[c.id], !!hinted[c.id]);
        if (!prev[c.id] || prev[c.id].stars < s) { prev[c.id] = { stars: s }; saveProgress(prev); }
        draw();
        root.append(h('div', { class: 'success big', role: 'status' }, L(`أحسنت! ${stars(s)} +${c.xp} XP`, `Well done! ${stars(s)} +${c.xp} XP`)));
      } else clear(fb).append(h('div', { class: 'error', role: 'alert' }, res.msg ? pick(res.msg) : L('إجابة غير صحيحة.', 'Incorrect.')));
    };
    let input;
    if (c.type === 'formula' || c.type === 'venn') {
      input = h('input', { type: 'text', class: 'formula', dir: 'ltr', 'aria-label': L('إجابتك', 'Your answer'), placeholder: c.type === 'formula' ? 'p ∧ ¬q …' : "A ∩ B' …", onkeydown: (e) => { if (e.key === 'Enter') submit(); } });
      getAnswer = () => input.value;
    } else if (c.type === 'multi') {
      const boxes = c.options.map((o) => h('input', { type: 'checkbox' }));
      input = h('div', { class: 'opts', dir: 'ltr' }, c.options.map((o, i) => h('label', { class: 'check' }, boxes[i], o)));
      getAnswer = () => boxes.map((b, i) => (b.checked ? i : -1)).filter((i) => i >= 0);
    } else if (c.type === 'mcq') {
      let sel = -1;
      input = h('div', { class: 'opts' }, c.options.map((o, i) => h('label', { class: 'check' }, h('input', { type: 'radio', name: 'mcq', onchange: () => { sel = i; } }), pick(o))));
      getAnswer = () => sel;
    } else if (c.type === 'matrix') {
      const cells = [0, 1, 2, 3].map(() => h('input', { type: 'text', class: 'mcell', value: '0', dir: 'ltr', inputmode: 'decimal' }));
      input = h('div', { class: 'mgrid small', style: { '--cols': 2 }, dir: 'ltr' }, cells);
      getAnswer = () => { const v = cells.map((x) => parseFloat(x.value)); if (v.some(Number.isNaN)) throw new Error(L('أدخل أرقاماً فقط.', 'Numbers only.')); return [[v[0], v[1]], [v[2], v[3]]]; };
    } else if (c.type === 'subgroup') {
      const picked = new Set();
      input = h('div', { class: 'chips', dir: 'ltr' }, Array.from({ length: c.n }, (_, i) => h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onclick: (e) => { picked.has(i) ? picked.delete(i) : picked.add(i); e.currentTarget.classList.toggle('on'); e.currentTarget.setAttribute('aria-pressed', picked.has(i)); } }, i)));
      getAnswer = () => [...picked];
    }
    const extra = c.data && c.type === 'venn' ? h('div', { class: 'card small', dir: 'ltr' }, ['A', 'B', 'C'].map((n, i) => h('div', {}, `${n} = {${c.data.sets[i].join(', ')}}`)),
      h('div', {}, `U = {${c.data.universe.join(', ')}}`), h('div', {}, h('strong', {}, L('الهدف: ', 'Target: ')), `{${c.data.target.join(', ')}}`)) : null;
    return h('div', { class: 'card panel' }, h('h3', {}, pick(c.title)), h('p', {}, pick(c.prompt)), extra, input,
      h('div', { class: 'row-gap' }, h('button', { class: 'btn primary', onclick: submit }, L('تحقّق', 'Check')),
        h('button', { class: 'btn', onclick: () => { hinted[c.id] = true; clear(fb).append(h('div', { class: 'card hint' }, '💡 ', pick(c.hint))); } }, L('تلميح', 'Hint'))), fb);
  }
  draw();
  return root;
}
