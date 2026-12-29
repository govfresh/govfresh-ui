# Browser tests for the reading layout rules in theme/gf-components.css
# (plans/wcag-aaa.md Step 5, AAA 1.4.8): every block of text in main stops
# at 80 characters or fewer, counted as drawn; line spacing is 1.5 or more;
# centered text stays centered; tables and row lists keep the full width;
# phones use the full width. The measure is set for real English; text made
# mostly of narrow letters (i, l, t) runs longer, so scripts/check-measure.mjs
# counts the real lines on every page of each site.
#
# Needs Python Playwright (pip install playwright), Google Chrome and a copy
# of axe-core (npm install, or AXE=/path/to/axe.min.js). Serve govfresh-ui's
# root, then run:
#
#   python3 -m http.server 8095 --bind 127.0.0.1
#   python3 tests/reading-layout/test.py http://127.0.0.1:8095/tests/reading-layout/ /tmp
#
# The second argument is where screenshots go. Exits 1 if a check fails.
import os, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from a11y import make_axe, summary
B = sys.argv[1]
OUT = sys.argv[2]
fails = []
def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail and not ok else ""))
    if not ok: fails.append(name)
axe = make_axe(check)

# Longest drawn line of an element's own text, in characters (words plus
# the spaces between them), the same count scripts/check-measure.mjs uses.
LONGEST = """id => { const el = document.getElementById(id), lines = new Map();
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const re = /\\S+/g; let m;
    while ((m = re.exec(n.nodeValue))) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      const rect = r.getClientRects()[0]; if (!rect) continue; const k = Math.round(rect.top / 4);
      const l = lines.get(k) || []; l.push(m[0].length); lines.set(k, l); } }
  return Math.max(...[...lines.values()].map(l => l.reduce((a, b) => a + b, 0) + l.length - 1)); }"""
WIDTH = "id => document.getElementById(id).getBoundingClientRect().width"
COLUMN = "() => { const c = document.querySelector('main .container'), s = getComputedStyle(c); return c.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); }"
OFF_CENTER = """id => { const e = document.getElementById(id), p = e.parentElement, s = getComputedStyle(p), b = e.getBoundingClientRect(), r = p.getBoundingClientRect();
  return Math.abs((b.left - r.left - parseFloat(s.paddingLeft)) - (r.right - parseFloat(s.paddingRight) - b.right)); }"""
LEADING = "id => { const s = getComputedStyle(document.getElementById(id)); return parseFloat(s.lineHeight) / parseFloat(s.fontSize); }"

BLOCKS = ["prose", "lead", "list", "quote", "dd", "caption", "mono", "meta", "centered", "centered-self"]

with sync_playwright() as p:
    br = p.chromium.launch(channel="chrome")
    for scheme in ["light", "dark"]:
        pg = br.new_page(viewport={"width": 1440, "height": 900}, color_scheme=scheme, reduced_motion="reduce")
        pg.goto(B + "index.html"); pg.wait_for_timeout(300)
        if scheme == "light":
            for el in BLOCKS:
                n = pg.evaluate(LONGEST, el)
                check(f"#{el}: longest line {n} characters, 80 or fewer (wide)", 40 < n <= 80, n)
                lh = pg.evaluate(LEADING, el)
                check(f"#{el}: line spacing 1.5 or more", lh >= 1.5 - 0.01, round(lh, 2))
            n = pg.evaluate(LONGEST, "meta")
            check(f"shared monospace text runs near 76 characters, not 53 ({n})", 70 <= n <= 76, n)
            for el in ["centered", "centered-self"]:
                off = pg.evaluate(OFF_CENTER, el)
                check(f"#{el}: centered text sits in the middle of its column", off <= 2, off)
            col = pg.evaluate(COLUMN)
            for el in ["cell", "group-item", "search-row"]:
                w = pg.evaluate(WIDTH, el)
                if el == "cell":
                    w = pg.evaluate("() => document.querySelector('#cell p').getBoundingClientRect().width")
                    check("text in a table cell is not capped", w > pg.evaluate(WIDTH, "prose") + 50, (w, col))
                else:
                    check(f"#{el}: row keeps the full width", abs(w - col) <= 1, (w, col))
            just = pg.evaluate("[...document.querySelectorAll('main *')].filter(e => getComputedStyle(e).textAlign === 'justify').length")
            check("no justified text", just == 0, just)
        theme = pg.evaluate("document.documentElement.dataset.bsTheme")
        check(f"colors follow the OS setting ({scheme})", theme == scheme, theme)
        axe(pg, f"wide {scheme}")
        pg.screenshot(path=f"{OUT}/reading-{scheme}.png", full_page=True)
        pg.close()

    # Phone: text uses the full column; nothing wider than the screen.
    for w in [390, 320]:
        pg = br.new_page(viewport={"width": w, "height": 800}, reduced_motion="reduce")
        pg.goto(B + "index.html"); pg.wait_for_timeout(300)
        col = pg.evaluate(COLUMN)
        full = all(abs(pg.evaluate(WIDTH, el) - col) <= 1 for el in ["prose", "lead", "dd", "centered"])
        check(f"text runs the full column on a {w}px phone", full, col)
        wide = pg.evaluate("document.documentElement.scrollWidth")
        check(f"no sideways scroll at {w}px", wide <= w, wide)
        if w == 390: axe(pg, "phone light")
        pg.close()

    # High contrast mode: text and page take the person's own colors.
    pg = br.new_page(viewport={"width": 1280, "height": 800}, forced_colors="active", color_scheme="dark")
    pg.goto(B + "index.html"); pg.wait_for_timeout(300)
    got = pg.evaluate("""() => { const s = document.createElement('span'); s.style.color = 'CanvasText'; s.style.backgroundColor = 'Canvas'; document.body.append(s);
      const sys = getComputedStyle(s), p = getComputedStyle(document.getElementById('prose')), b = getComputedStyle(document.body);
      const r = [p.color === sys.color, b.backgroundColor === sys.backgroundColor]; s.remove(); return r; }""")
    check("high contrast mode: text and page use system colors", all(got), got)
    pg.close()

    # 200% zoom on a 1280px screen (640 CSS px): no sideways scroll.
    pg = br.new_page(viewport={"width": 640, "height": 450}, device_scale_factor=2, reduced_motion="reduce")
    pg.goto(B + "index.html"); pg.wait_for_timeout(300)
    wide = pg.evaluate("document.documentElement.scrollWidth")
    check("no sideways scroll at 200% zoom", wide <= 640, wide)
    # WCAG text spacing (1.4.12): nothing clipped.
    pg.add_style_tag(content="* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }")
    clipped = pg.evaluate("[...document.querySelectorAll('main p, main li, main dd')].filter(e => e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).overflow !== 'visible').length")
    check("nothing clipped with WCAG text spacing", clipped == 0, clipped)
    pg.close()
    br.close()

summary()
print(f"{len(fails)} failed")
sys.exit(1 if fails else 0)
