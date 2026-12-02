import { h, L, state, setLang, clear, renderMath, loadKatex } from './dom.js';
import { health } from './api.js';
import * as home from './views/home.js';
import * as logic from './views/logic.js';
import * as sets from './views/sets.js';
import * as linalg from './views/linalg.js';
import * as algebra from './views/algebra.js';
import * as challenges from './views/challenges.js';
import * as feedback from './views/feedback.js';

const ROUTES = {
  home: [() => L('الرئيسية', 'Home'), home], logic: [() => L('المنطق', 'Logic'), logic], sets: [() => L('المجموعات', 'Sets'), sets],
  linalg: [() => L('الجبر الخطي', 'Linear Algebra'), linalg], algebra: [() => L('الجبر المجرد', 'Abstract Algebra'), algebra],
  challenges: [() => L('التحديات', 'Challenges'), challenges],
  feedback: [() => L('تقييم', 'Feedback'), feedback],
};
let status = null, current = 'home';

function go(id) { current = ROUTES[id] ? id : 'home'; if (location.hash !== '#' + current) history.replaceState(null, '', '#' + current); draw(); }

function draw() {
  const nav = document.getElementById('nav'), view = document.getElementById('view');
  clear(nav).append(...Object.entries(ROUTES).map(([id, [label]]) => h('button', { class: 'nav-btn' + (id === current ? ' active' : ''), 'aria-current': id === current ? 'page' : null, onclick: () => go(id) }, label())),
    h('button', { class: 'nav-btn lang', onclick: () => { setLang(state.lang === 'ar' ? 'en' : 'ar'); draw(); }, 'aria-label': 'language' }, state.lang === 'ar' ? 'EN' : 'عربي'));
  clear(view);
  try { view.append(ROUTES[current][1].render({ go, status })); } catch (e) { view.append(h('div', { class: 'error', role: 'alert' }, String(e))); console.error(e); }
  renderMath(view);
  const skip = document.getElementById('skip'); if (skip) skip.textContent = L('تخطّي إلى المحتوى', 'Skip to content');
  document.title = 'GeberBerg — ' + ROUTES[current][0]();
  view.focus({ preventScroll: true });
}

setLang(state.lang);
loadKatex();
window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id !== current && ROUTES[id]) go(id); });
current = ROUTES[location.hash.slice(1)] ? location.hash.slice(1) : 'home';
draw();
health().then((s) => { status = s; if (current === 'home') draw(); });
