# Browser tests for plain language (plans/wcag-aaa.md Step 9): an
# abbreviation from includes/abbr.html carries its full form (AAA 3.1.4), a
# word from includes/term.html links to its entry on the glossary page
# (AAA 3.1.3), and the glossary page from includes/glossary.html has an
# anchor for every entry and passes axe, light and dark, on a phone, at
# 320px and 200% zoom, and in high contrast mode.
#
# Needs Python Playwright (pip install playwright), Google Chrome and a copy
# of axe-core (npm install, or AXE=/path/to/axe.min.js). Serve govfresh-ui's
# root, then run:
#
#   python3 -m http.server 8095 --bind 127.0.0.1
#   python3 tests/plain-language/test.py http://127.0.0.1:8095/tests/plain-language/ /tmp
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

ENTRIES = """() => ({
  dts: [...document.querySelectorAll('.gf-glossary dt')].map(d => d.id),
  dds: document.querySelectorAll('.gf-glossary dd').length,
  abbrs: [...document.querySelectorAll('abbr')].map(a => !!a.getAttribute('title') && a.getAttribute('title') !== a.textContent),
  terms: [...document.querySelectorAll('#sentence a')].map(a => !!document.getElementById(a.hash.slice(1))),
})"""
WIDE = "document.documentElement.scrollWidth > document.documentElement.clientWidth"

with sync_playwright() as p:
    br = p.chromium.launch(channel="chrome")
    for scheme in ["light", "dark"]:
        for name, w in [("desktop", 1280), ("200% zoom", 640), ("phone", 390), ("320px", 320)]:
            ctx = br.new_context(viewport={"width": w, "height": 800}, color_scheme=scheme)
            pg = ctx.new_page()
            pg.goto(B + "index.html"); pg.wait_for_timeout(200)
            label = f"{name} {scheme}"
            e = pg.evaluate(ENTRIES)
            check(f"every entry has an anchor and a meaning ({label})", all(e["dts"]) and len(e["dts"]) == e["dds"] == 6, e)
            check(f"every abbreviation carries its full form ({label})", all(e["abbrs"]), e["abbrs"])
            check(f"glossary links go to an entry ({label})", e["terms"] == [True], e["terms"])
            check(f"no sideways scroll ({label})", not pg.evaluate(WIDE))
            if w >= 992:
                # The skip link lands in main even though the glossary has no links.
                pg.keyboard.press("Tab"); pg.keyboard.press("Enter")
                check(f"skip link moves focus into main ({label})", pg.evaluate("document.activeElement.id") == "main-content")
                pg.goto(B + "index.html#civic-tech"); pg.wait_for_timeout(200)
                top = pg.evaluate("document.getElementById('civic-tech').getBoundingClientRect().top")
                check(f"linked entry scrolls into view ({label})", 0 <= top < 800, top)
            axe(pg, label)
            pg.screenshot(path=os.path.join(OUT, f"plain-language-{name.replace(' ', '-').replace('%', '')}-{scheme}.png"), full_page=True)
            ctx.close()
    ctx = br.new_context(viewport={"width": 1280, "height": 800}, forced_colors="active")
    pg = ctx.new_page()
    pg.goto(B + "index.html"); pg.wait_for_timeout(200)
    axe(pg, "high contrast")
    ctx.close()
    br.close()

summary()
print(f"\n{len(fails)} failed" if fails else "\nAll checks passed")
sys.exit(1 if fails else 0)
