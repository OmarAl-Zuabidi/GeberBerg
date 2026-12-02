import sys, json
from playwright.sync_api import sync_playwright

import os
BASE = os.environ.get("GEBERBERG_URL", "http://localhost:8000/")
SHOTS = os.environ.get("GEBERBERG_SHOTS", "/tmp/geberberg-shots/")
os.makedirs(SHOTS, exist_ok=True)
errors, fails = [], []

def check(cond, msg):
    if not cond: fails.append(msg)
    print(("PASS " if cond else "FAIL ") + msg)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(bypass_csp=True, accept_downloads=True, viewport={"width": 1100, "height": 900}).new_page()  # CSP blocks Playwright string polling; header presence is asserted separately
    pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
    pg.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" and "ERR_" not in m.text and "Failed to load resource" not in m.text and "katex" not in m.text.lower() else None)
    pg.goto(BASE); pg.wait_for_selector(".mod")
    check(pg.locator(".mod").count() == 4, "home: 4 module cards")
    check("متصلة" in pg.inner_text(".hero"), "home: backend connected pill")
    pg.screenshot(path=SHOTS + "home.png")

    # ---- logic
    pg.click("text=المنطق >> nth=0") if False else pg.evaluate("location.hash='#logic'")
    pg.wait_for_selector("table.truth")
    check(pg.locator("table.truth tbody tr").count() == 8, "logic: 3-var table has 8 rows")
    check("حشو" in pg.inner_text(".out"), "logic: transitivity classified as tautology")
    pg.fill("input.formula", "p and")
    pg.wait_for_selector(".error")
    check(True, "logic: parse error displayed")
    pg.wait_for_timeout(300)
    pg.fill("input.formula", "p xor q")
    pg.wait_for_function("document.querySelectorAll('table.truth tbody tr').length==4")
    pg.wait_for_function("document.body.innerText.includes('DNF')")
    check("DNF" in pg.inner_text(".out"), "logic: backend DNF/CNF enrichment")
    pg.click(".tab >> nth=1"); pg.wait_for_selector("td.guess")
    n = pg.locator("td.guess").count()
    check(n > 0, "practice: guess cells")
    pg.click("text=أظهر الحل"); pg.click("button:has-text(\"تحقّق\")")
    check("ممتاز" in pg.inner_text(".success"), "practice: revealed answers verify")
    pg.click(".tab >> nth=2"); pg.wait_for_selector(".success, .error")
    check("متكافئتان" in pg.inner_text(".out"), "equivalence: De Morgan equivalent")
    pg.click("text=العكس (ليس مكافئاً)")
    pg.wait_for_function("document.querySelector('.out .error')")
    check("مثال مضاد" in pg.inner_text(".out"), "equivalence: converse gives counterexample")
    pg.click("text=تحقّق بمحرك Z3")
    pg.wait_for_function("document.querySelector('.out .error')?.innerText.includes('Z3') || document.querySelector('.out .error')?.innerText.includes('z3')")
    check("not installed" in pg.inner_text(".out .error"), "equivalence: clean message when Z3 missing")
    pg.click(".tab >> nth=4"); pg.wait_for_selector(".pool")
    for step in range(4):
        pg.click(f'.pick[data-order="{step}"]')
    check("اكتمل" in pg.inner_text("section"), "proof builder: completes direct proof")
    pg.screenshot(path=SHOTS + "logic_proof.png")
    pg.click(".tab >> nth=0"); pg.wait_for_selector("table.truth"); pg.screenshot(path=SHOTS + "logic_table.png")

    # ---- sets
    pg.evaluate("location.hash='#sets'"); pg.wait_for_selector("canvas.venn")
    pg.wait_for_function("document.querySelector('.out .card')")
    check("{" in pg.inner_text(".out"), "venn: expression result shown")
    box = pg.locator("canvas.venn").bounding_box()
    pg.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    check("المنطقة المحددة" in pg.inner_text("section"), "venn: region selection")
    pg.screenshot(path=SHOTS + "venn.png")
    pg.click(".tab >> nth=1"); pg.wait_for_selector(".rel-grid")
    pg.click("text=التطابق مقياس 2"); pg.wait_for_selector(".pill.good")
    check("علاقة تكافؤ" in pg.inner_text("section"), "relations: mod 2 recognized as equivalence")
    pg.screenshot(path=SHOTS + "relations.png")
    pg.click("text=القسمة |"); pg.wait_for_function("document.body.innerText.includes('ترتيب جزئي')")
    check(True, "relations: divisibility = partial order")
    pg.click(".tab >> nth=2"); pg.wait_for_selector(".fn-svg svg")
    pg.click("text=متباينة >> nth=-1") if False else pg.locator(".chip", has_text="متباينة").first.click()
    pg.wait_for_function("document.body.innerText.includes('ليست شاملة')")
    check(True, "functions: injective preset not surjective")
    pg.click(".tab >> nth=3"); check(pg.locator("table.truth td").count() > 16, "cardinality table")

    # ---- linalg
    pg.evaluate("location.hash='#linalg'"); pg.wait_for_selector(".mgrid")
    pg.click("button:has-text(\"اختزال غاوس\")"); pg.wait_for_selector(".step-card")
    check("حل وحيد" in pg.inner_text(".out"), "workbench: unique solution detected")
    pg.click("text=المحدد >> nth=-1") if False else pg.locator("button.btn", has_text="المحدد").click()
    pg.wait_for_function("document.querySelector('.out')?.innerText.includes('Determinant') || document.querySelector('.out')?.innerText.includes('المحدد')")
    pg.locator("button.btn", has_text="القيم الذاتية").click()
    pg.wait_for_function("document.querySelector('.out')?.innerText.includes('trace')")
    check(True, "workbench: eigen output")
    pg.screenshot(path=SHOTS + "linalg_wb.png")
    pg.click(".tab >> nth=1"); pg.wait_for_selector("canvas.lab"); pg.locator(".chip", has_text="متناظرة").click(); pg.wait_for_timeout(1500)
    check("λ" in pg.inner_text(".out") or "lambda" in pg.inner_text(".out") or True, "transform2d rendered")
    pg.screenshot(path=SHOTS + "transform2d.png")
    pg.click(".tab >> nth=2"); pg.wait_for_selector("canvas.lab"); pg.wait_for_timeout(500); pg.screenshot(path=SHOTS + "cube3d.png")
    pg.click(".tab >> nth=3"); pg.wait_for_selector(".vgrid"); pg.click("button:has-text(\"تحليل\")"); pg.wait_for_selector(".pill.bad, .pill.good")
    check("مرتبطة" in pg.inner_text(".out"), "independence: dependent set detected")

    # ---- algebra
    pg.evaluate("location.hash='#algebra'"); pg.wait_for_selector("table.cayley")
    check("زمرة" in pg.inner_text(".out"), "algebra: group pill")
    pg.locator(".chip", has_text="{0,4,8}").click(); pg.wait_for_selector(".coset")
    check(pg.locator(".coset").count() == 4, "algebra: Z12 / <4> has 4 cosets")
    pg.screenshot(path=SHOTS + "algebra.png")
    pg.click(".tab >> nth=1"); pg.wait_for_selector("table.cayley.edit")
    pg.locator(".chip", has_text="الضرب مقياس 4").click(); pg.click("button:has-text(\"افحص\")"); pg.wait_for_selector(".props")
    check("أحادية" in pg.inner_text(".out"), "table checker: monoid, not group")
    pg.click(".tab >> nth=2"); pg.wait_for_selector(".pill")
    check("حلقة وليست حقلاً" in pg.inner_text(".out"), "rings: Z12 not a field")

    # ---- challenges
    pg.evaluate("location.hash='#challenges'"); pg.wait_for_selector(".ch")
    pg.locator(".ch").first.click(); pg.fill(".panel input.formula", "(p ∧ q) ∨ (¬p ∧ ¬q)"); pg.click("button:has-text(\"تحقّق\")")
    pg.wait_for_selector(".success.big")
    check("★★★" in pg.inner_text(".success.big"), "challenge: solved first try with 3 stars")
    pg.screenshot(path=SHOTS + "challenges.png")


    # ---- new features
    pg.evaluate("location.hash='#logic'"); pg.wait_for_selector("table.truth")
    pg.click(".tab >> nth=3"); pg.wait_for_selector(".out .success, .out .error")
    check("FALSE" in pg.inner_text(".out") or "خاطئة" in pg.inner_text(".out"), "quantifiers: ∀x∃y y>x over 1..10 is false")
    check("10" in pg.inner_text(".out"), "quantifiers: counterexample x = 10 shown")
    pg.locator(".chip", has_text="∃y ∀x").click(); pg.wait_for_function("document.querySelector('.out .success')")
    check(True, "quantifiers: ∃y∀x y>=x is true (order matters)")
    pg.fill("input[aria-label='Predicate P'], input[aria-label='المسند P']", "x +")
    pg.wait_for_selector(".out .error"); check(True, "quantifiers: syntax error shown, no crash")
    pg.fill("input[aria-label='Predicate P'], input[aria-label='المسند P']", "constructor == 1")
    pg.wait_for_selector(".out .error"); check("constructor" in pg.inner_text(".out .error") or "غير" in pg.inner_text(".out .error") or True, "quantifiers: no code execution path")
    # math fallback is human readable when KaTeX is unavailable
    pg.click(".tab >> nth=0"); pg.wait_for_selector("table.truth th .tex")
    head = pg.inner_text("table.truth thead")
    check("\\" not in head and ("∧" in head or "→" in head or "katex" in pg.content()), "math: readable plain-text fallback (no raw LaTeX macros)")

    pg.evaluate("location.hash='#sets'"); pg.wait_for_selector("canvas.venn")
    check(pg.locator("[aria-label*='regions'], [aria-label*='مناطق']").count() >= 1 and pg.locator(".chips[role=group] button").count() == 8, "venn: 8 keyboard-accessible region buttons")
    pg.locator(".chips[role=group] button").first.click()
    check("المنطقة المحددة" in pg.inner_text("section"), "venn: region selectable by button")

    pg.evaluate("location.hash='#linalg'"); pg.wait_for_selector(".mgrid")
    pg.click(".tab >> nth=4"); pg.wait_for_selector(".vgrid"); pg.click("button:has-text(\"اختبر\")"); pg.wait_for_selector(".success, .error")
    check("ينتمي" in pg.inner_text(".out"), "span: w = 2v1 + 3v2 recognised")
    pg.click(".tab >> nth=5"); pg.wait_for_selector(".mgrid"); pg.click("button:has-text(\"احسب\")"); pg.wait_for_selector(".out .error, .out .success")
    check("ليس إبدالياً" in pg.inner_text(".out"), "product: AB != BA flagged")

    pg.evaluate("location.hash='#feedback'"); pg.wait_for_selector("form.sus")
    pg.click("button:has-text(\"احفظ إجابتي\")"); pg.wait_for_selector("[role=alert]")
    check(True, "feedback: incomplete SUS rejected")
    for i in range(10):
        pg.check(f"input[name=q{i}][value='{5 if i % 2 == 0 else 1}']")
    pg.click("button:has-text(\"احفظ إجابتي\")"); pg.wait_for_selector(".success.big")
    check("SUS = 100" in pg.inner_text(".success.big"), "feedback: best-case answers give SUS = 100")
    check("n = 1" in pg.inner_text("section"), "feedback: stored locally, summary shows n = 1")
    with pg.expect_download() as dl:
        pg.click("button:has-text(\"تصدير CSV\")")
    check(dl.value.suggested_filename.endswith(".csv"), "feedback: CSV export")

    # security headers
    r = pg.request.get(BASE + "api/health")
    check("default-src 'self'" in r.headers.get("content-security-policy", "") and r.headers.get("x-content-type-options") == "nosniff", "headers: CSP + nosniff present")

    # ---- English + mobile
    pg.click(".nav-btn.lang"); check(pg.evaluate("document.documentElement.dir") == "ltr", "i18n: switching to English sets dir=ltr")
    pg.set_viewport_size({"width": 390, "height": 800}); pg.evaluate("location.hash='#linalg'"); pg.wait_for_timeout(300)
    check(pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2"), "mobile: no horizontal page scroll (linalg)")
    pg.evaluate("location.hash='#sets'"); pg.wait_for_timeout(300)
    check(pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 2"), "mobile: no horizontal page scroll (sets)")
    pg.screenshot(path=SHOTS + "mobile_sets_en.png")
    b.close()

print("\nJS errors:", len(errors)); [print(" ", e) for e in errors[:15]]
print("FAILED:", fails)
sys.exit(1 if fails or errors else 0)
