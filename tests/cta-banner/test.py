# Browser tests for includes/cta-banner.html and js/cta-banner.js, and the
# focus fixes around them: the skip link's main target, the capped sticky
# table of contents and focused stretched-link cards.
#
# Needs Python Playwright (pip install playwright), Google Chrome and a copy
# of axe-core (npm install, or AXE=/path/to/axe.min.js). Serve govfresh-ui's
# root, then run:
#
#   python3 -m http.server 8095 --bind 127.0.0.1
#   python3 tests/cta-banner/test.py http://127.0.0.1:8095/tests/cta-banner/ /tmp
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

SHOWN = "getComputedStyle(document.getElementById('cta-banner')).visibility === 'visible'"
# Is the focused element covered at its centre by something other than itself?
COVERED = """() => { const e = document.activeElement, r = e.getBoundingClientRect();
  const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return !t || (t !== e && !e.contains(t) && !t.contains(e)); }"""

def tab_to(pg, selector, limit=60):
    for _ in range(limit):
        pg.keyboard.press("Tab")
        if pg.evaluate(f"document.activeElement.matches({selector!r})"): return True
    return False

with sync_playwright() as p:
    br = p.chromium.launch(channel="chrome")
    for scheme in ["light", "dark"]:
        pg = br.new_page(viewport={"width": 1280, "height": 720}, color_scheme=scheme, reduced_motion="reduce")
        pg.goto(B + "index.html"); pg.wait_for_timeout(300)

        # At the top: hidden, and its links are out of the tab order.
        check(f"hidden at the top ({scheme})", not pg.evaluate(SHOWN))
        # A hidden (visibility: hidden) link can't take focus at all, so Tab
        # skips it. (Tabbing the whole page would scroll it and show the banner.)
        took = pg.evaluate("[...document.querySelectorAll('#cta-banner a')].filter(a => { a.focus(); return document.activeElement === a; }).length")
        check(f"hidden banner links can't take focus ({scheme})", took == 0, took)
        pg.evaluate("document.activeElement.blur()")
        axe(pg, f"top, banner hidden, {scheme}")

        # Scrolled into the page: shown, and its button is reachable.
        pg.evaluate("window.scrollTo(0, window.innerHeight)"); pg.wait_for_timeout(300)
        check(f"shown after scrolling ({scheme})", pg.evaluate(SHOWN))
        pg.evaluate("document.body.focus()")
        check(f"Tab reaches the shown button ({scheme})", tab_to(pg, ".cta-banner-button"))
        axe(pg, f"scrolled, banner shown, {scheme}")
        pg.screenshot(path=f"{OUT}/cta-{scheme}.png")

        # At the footer: hidden again.
        pg.evaluate("window.scrollTo(0, document.body.scrollHeight)"); pg.wait_for_timeout(300)
        check(f"hidden at the footer ({scheme})", not pg.evaluate(SHOWN))
        pg.close()

    # Skip link moves focus into main, even with no link right after it.
    # Reduced motion turns off Bootstrap's smooth scrolling, so focus scrolls
    # at once, as in ramp-check.
    pg = br.new_page(viewport={"width": 1280, "height": 720}, reduced_motion="reduce")
    pg.goto(B + "index.html"); pg.wait_for_timeout(300)
    pg.keyboard.press("Tab"); pg.keyboard.press("Enter"); pg.wait_for_timeout(100)
    check("skip link moves focus to main", pg.evaluate("document.activeElement.id") == "main-content")
    pg.keyboard.press("Tab")
    check("next Tab stop is inside main", pg.evaluate("!!document.activeElement.closest('main')"))
    ring = pg.evaluate("getComputedStyle(document.getElementById('main-content')).outlineStyle")
    check("main shows no focus ring of its own", ring == "none", ring)

    # Focused card: the card gets the ring and the link text underlines.
    pg.evaluate("document.body.focus()")
    tab_to(pg, "a.card-link")
    deco = pg.evaluate("getComputedStyle(document.activeElement).textDecorationLine")
    check("focused card link underlines", deco == "underline", deco)
    card = pg.evaluate("getComputedStyle(document.activeElement.closest('.card')).outlineStyle")
    check("focused card shows a ring", card == "solid", card)

    # Sticky TOC: fits above the banner, and its last link is never covered.
    pg.evaluate("window.scrollTo(0, window.innerHeight)"); pg.wait_for_timeout(300)
    h = pg.evaluate("document.getElementById('toc').getBoundingClientRect().bottom")
    top = pg.evaluate("document.getElementById('cta-banner').getBoundingClientRect().top")
    check("TOC stops above the banner", h <= top, (h, top))
    pg.locator("#toc a").last.focus(); pg.wait_for_timeout(100)
    check("last TOC link not covered when focused", not pg.evaluate(COVERED))
    pg.screenshot(path=f"{OUT}/cta-toc.png")

    # A footer link focused from mid-page is never under the banner, not
    # even in the first frame (no wait before checking).
    pg.evaluate("window.scrollTo(0, window.innerHeight)"); pg.wait_for_timeout(300)
    covered = pg.evaluate("""() => { document.querySelector('footer a').focus(); const e = document.activeElement, r = e.getBoundingClientRect();
      const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !t || (t !== e && !e.contains(t)); }""")
    check("footer link focused from mid-page is not covered", not covered)
    pg.close()
    br.close()

summary()
print(f"{len(fails)} failed")
sys.exit(1 if fails else 0)
