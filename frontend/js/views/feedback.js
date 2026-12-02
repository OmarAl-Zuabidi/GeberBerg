import { h, L, pill, clear } from '../dom.js';
import { susScore, susBand, summarize, toCsv, loadFeedback, addFeedback, clearFeedback, telemetryEnabled, setTelemetry, loadTelemetry, clearTelemetry } from '../sus.js';

// Standard SUS wording (Brooke, 1996) with "system" adapted to "tool". The Arabic text is a
// working translation that has NOT been psychometrically validated (see docs/EVALUATION.md).
const ITEMS = [
  ['I think that I would like to use this tool frequently.', 'أعتقد أنني سأرغب في استخدام هذه الأداة بشكل متكرر.'],
  ['I found the tool unnecessarily complex.', 'وجدتُ الأداة معقدة دون داعٍ.'],
  ['I thought the tool was easy to use.', 'رأيتُ أن الأداة سهلة الاستخدام.'],
  ['I think that I would need the support of a technical person to be able to use this tool.', 'أعتقد أنني سأحتاج إلى مساعدة شخص تقني لأتمكن من استخدام هذه الأداة.'],
  ['I found the various functions in this tool were well integrated.', 'وجدتُ أن وظائف الأداة المختلفة متكاملة جيداً.'],
  ['I thought there was too much inconsistency in this tool.', 'رأيتُ أن في الأداة تناقضاً كبيراً.'],
  ['I would imagine that most people would learn to use this tool very quickly.', 'أتخيل أن معظم الناس سيتعلمون استخدام هذه الأداة بسرعة كبيرة.'],
  ['I found the tool very cumbersome to use.', 'وجدتُ الأداة مرهقة جداً في الاستخدام.'],
  ['I felt very confident using the tool.', 'شعرتُ بثقة كبيرة أثناء استخدام الأداة.'],
  ['I needed to learn a lot of things before I could get going with this tool.', 'احتجتُ إلى تعلّم أشياء كثيرة قبل أن أتمكن من البدء باستخدام الأداة.'],
];
const TASKS = [
  ['truth', 'Built a truth table', 'أنشأتُ جدول صدق'], ['equiv', 'Found a counterexample to a non-equivalence', 'وجدتُ مثالاً مضاداً لعدم التكافؤ'],
  ['proof', 'Completed a guided proof', 'أكملتُ برهاناً موجَّهاً'], ['venn', 'Used the Venn diagram', 'استخدمتُ مخطط فين'],
  ['gauss', 'Solved a system with Gaussian elimination', 'حللتُ نظاماً بحذف غاوس'], ['transform', 'Explored a 2D transformation', 'استكشفتُ تحويلاً ثنائي البعد'],
  ['group', 'Explored a group / subgroups', 'استكشفتُ زمرة وزمرها الجزئية'], ['challenge', 'Solved a challenge', 'حللتُ تحدياً'],
];

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function render() {
  const root = h('section', {});
  let lastResult = null;
  const draw = () => {
    const entries = loadFeedback(), sum = summarize(entries);
    const radios = ITEMS.map(() => null);
    const form = h('form', { class: 'sus', onsubmit: (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const sus = ITEMS.map((_, i) => parseInt(fd.get('q' + i), 10));
      const score = susScore(sus);
      if (score == null) { clear(msg).append(h('div', { class: 'error', role: 'alert' }, L('أجب عن جميع البنود العشرة.', 'Please answer all ten items.'))); return; }
      addFeedback({ id: 'p' + Date.now().toString(36), ts: new Date().toISOString(), role: fd.get('role'), level: fd.get('level'), lang: document.documentElement.lang, sus,
        tasks: TASKS.filter(([k]) => fd.get('t_' + k)).map(([k]) => k), liked: String(fd.get('liked') || '').slice(0, 1000), improve: String(fd.get('improve') || '').slice(0, 1000) });
      lastResult = score; draw();
    } });
    const msg = h('div', { 'aria-live': 'polite' });
    const sel = (name, opts, label) => h('label', { class: 'field' }, h('span', {}, label), h('select', { name }, opts.map(([v, a, e]) => h('option', { value: v }, L(a, e)))));
    form.append(
      h('div', { class: 'two-col' }, sel('role', [['student', 'طالب', 'Student'], ['teacher', 'مدرّس', 'Teacher'], ['other', 'آخر', 'Other']], L('صفتك', 'Your role')),
        sel('level', [['y1', 'سنة أولى جامعية', 'University year 1'], ['y2+', 'سنة ثانية فأعلى', 'Year 2 or above'], ['school', 'مدرسة', 'School'], ['self', 'تعلّم ذاتي', 'Self-study']], L('المستوى', 'Level'))),
      h('fieldset', {}, h('legend', {}, L('المهام التي أنجزتها', 'Tasks you completed')), h('div', { class: 'opts' }, TASKS.map(([k, e, a]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 't_' + k }), L(a, e))))),
      h('h4', {}, L('مقياس سهولة الاستخدام (SUS): 1 = لا أوافق بشدة، 5 = أوافق بشدة', 'System Usability Scale: 1 = strongly disagree, 5 = strongly agree')),
      ...ITEMS.map(([en, ar], i) => h('div', { class: 'sus-row', role: 'group', 'aria-label': `${i + 1}` }, h('span', {}, `${i + 1}. `, L(ar, en)),
        h('div', { class: 'likert' }, [1, 2, 3, 4, 5].map((v) => h('label', {}, h('input', { type: 'radio', name: 'q' + i, value: v, 'aria-label': `${i + 1}: ${v}` }), v))))),
      h('label', { class: 'field' }, h('span', {}, L('ما الذي أعجبك؟', 'What did you like?')), h('textarea', { name: 'liked', maxlength: 1000 })),
      h('label', { class: 'field' }, h('span', {}, L('ما الذي يجب تحسينه؟', 'What should be improved?')), h('textarea', { name: 'improve', maxlength: 1000 })),
      h('div', { class: 'row-gap' }, h('button', { class: 'btn primary', type: 'submit' }, L('احفظ إجابتي', 'Save my response'))), msg);
    clear(root).append(
      h('h2', {}, L('تقييم الأداة', 'Evaluate the tool')),
      h('div', { class: 'card' }, h('p', {}, L('تُحفظ إجاباتك في متصفحك فقط ولا تُرسل إلى أي خادم. يمكنك تصدير النتائج (JSON/CSV) وتسليمها للباحث. استخدام الأداة لا يتطلب ملء الاستبيان.',
        'Your answers are stored in this browser only and never sent to a server. You can export them (JSON/CSV) and hand them to the researcher. Using the tool does not require filling this in.')),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: telemetryEnabled(), onchange: (e) => setTelemetry(e.target.checked) }), L('اسمح بعدّاد استخدام محلي مجهول (عدد مرات فتح التبويبات والتحديات، دون أي محتوى)', 'Allow an anonymous local usage counter (tab opens and challenge attempts; no content)'))),
      lastResult != null ? h('div', { class: 'success big', role: 'status' }, `SUS = ${lastResult} `, pill(susBand(lastResult), 'info')) : null,
      form,
      h('h3', {}, L('الإجابات المحفوظة على هذا الجهاز', 'Responses stored on this device')),
      h('div', { class: 'card' }, h('div', { class: 'row-gap' }, pill(`n = ${sum.n}`, 'info'), sum.n ? pill(`mean SUS = ${sum.mean.toFixed(1)}`) : null, sum.n > 1 ? pill(`SD = ${sum.sd.toFixed(1)}`) : null, sum.n ? pill(susBand(sum.mean)) : null),
        h('div', { class: 'row-gap' },
          h('button', { class: 'btn', type: 'button', disabled: !entries.length, onclick: () => download('geberberg-feedback.json', JSON.stringify({ feedback: entries, usage: loadTelemetry() }, null, 2), 'application/json') }, L('تصدير JSON', 'Export JSON')),
          h('button', { class: 'btn', type: 'button', disabled: !entries.length, onclick: () => download('geberberg-feedback.csv', toCsv(entries), 'text/csv') }, L('تصدير CSV', 'Export CSV')),
          h('button', { class: 'btn', type: 'button', onclick: () => { if (confirm(L('حذف كل الإجابات والعدّادات من هذا الجهاز؟', 'Delete all responses and counters from this device?'))) { clearFeedback(); clearTelemetry(); lastResult = null; draw(); } } }, L('حذف الكل', 'Delete all')))));
  };
  draw();
  return root;
}
