"""Automated accessibility audit (names, roles, contrast) over every view and tab, light and dark.
Run with the server up:  python tests_e2e/a11y_audit.py [BASE_URL]
This is a complement to, not a replacement for, manual screen-reader testing."""
import sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000/"
ROUTES = {"home": 0, "logic": 5, "sets": 4, "linalg": 6, "algebra": 3, "challenges": 0, "feedback": 0}

JS = r"""
() => {
  const issues = [];
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const nameOf = (e) => (e.getAttribute('aria-label') || e.getAttribute('title') || (e.labels && e.labels.length && [...e.labels].map(l => l.textContent).join('')) ||
    (e.getAttribute('aria-labelledby') && document.getElementById(e.getAttribute('aria-labelledby'))?.textContent) || '').trim();
  document.querySelectorAll('input,select,textarea').forEach((e) => { if (vis(e) && !nameOf(e)) issues.push('unlabelled ' + e.tagName.toLowerCase() + ' ' + (e.className || e.type)); });
  document.querySelectorAll('button,[role=button]').forEach((e) => { if (vis(e) && !(e.textContent.trim() || e.getAttribute('aria-label'))) issues.push('button without name: ' + e.className); });
  document.querySelectorAll('canvas').forEach((e) => { if (!(e.getAttribute('role') === 'img' && e.getAttribute('aria-label'))) issues.push('canvas without role/label'); });
  const ids = {}; document.querySelectorAll('[id]').forEach((e) => { ids[e.id] = (ids[e.id] || 0) + 1; }); Object.entries(ids).forEach(([k, v]) => v > 1 && issues.push('duplicate id ' + k));
  if (!document.documentElement.lang) issues.push('missing lang');
  // contrast
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const blend = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const bgOf = (e) => { const stack = []; for (let n = e; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break; } }
    let base = { r: 255, g: 255, b: 255, a: 1 }; const bodyBg = parse(getComputedStyle(document.body).backgroundColor); if (bodyBg && bodyBg.a > 0) base = bodyBg; for (const c of stack.reverse()) base = blend(c, base); return base; };
  const seen = new Set();
  document.querySelectorAll('body *').forEach((e) => {
    if (!vis(e) || e.closest('canvas,svg,.tex,code') ) return;
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (!own || e.disabled) return;
    const st = getComputedStyle(e); let fg = parse(st.color); if (!fg) return;
    const bg = bgOf(e); fg = blend(fg, bg);
    const l1 = lum(fg), l2 = lum(bg); const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const px = parseFloat(st.fontSize), bold = parseInt(st.fontWeight) >= 700; const need = (px >= 24 || (px >= 18.66 && bold)) ? 3 : 4.5;
    if (ratio < need) { const key = e.tagName + '.' + e.className; if (!seen.has(key)) { seen.add(key); issues.push(`low contrast ${ratio.toFixed(2)} (<${need}) ${key} "${e.textContent.trim().slice(0, 30)}"`); } }
  });
  return issues;
}
"""

total = 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for scheme in ("light", "dark"):
        ctx = b.new_context(color_scheme=scheme, viewport={"width": 1100, "height": 900})
        pg = ctx.new_page()
        for route, ntabs in ROUTES.items():
            pg.goto(BASE + "#" + route); pg.wait_for_selector("#view > *")
            for t in range(max(ntabs, 1)):
                if ntabs:
                    pg.locator(".tab").nth(t).click(); pg.wait_for_timeout(250)
                for issue in pg.evaluate(JS):
                    total += 1; print(f"[{scheme}] {route}/{t}: {issue}")
        ctx.close()
    b.close()
print("TOTAL ISSUES:", total)
sys.exit(1 if total else 0)
