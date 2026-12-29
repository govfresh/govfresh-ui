# Browser tests for includes/cta-banner.html and js/cta-banner.js, and the
# focus fixes around them: the skip link's main target, the capped sticky
# table of contents, focused stretched-link cards, and the 3px focus ring
# (plans/wcag-aaa.md Step 3, AAA 2.4.12 and 2.4.13).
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
from a11y import make_axe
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

    # Target size (WCAG 2.5.5): every target is at least 44 by 44, except a
    # link inside a sentence, which keeps its line height.
    SMALL = """() => [...document.querySelectorAll('#targets a, #targets button, #targets select, .toc-link, #ring-btn, #ring-nav, #ring-field')]
      .filter(e => !e.classList.contains('in-sentence') && e.getClientRects().length)
      .map(e => [e.textContent.trim() || e.getAttribute('aria-label') || e.id, e.getBoundingClientRect()])
      .filter(([, r]) => r.width < 43.5 || r.height < 43.5).map(([n, r]) => `${n} ${Math.round(r.width)}x${Math.round(r.height)}`)"""
    for w in [1280, 390]:
        pg = br.new_page(viewport={"width": w, "height": 720}, reduced_motion="reduce")
        pg.goto(B + "index.html"); pg.wait_for_timeout(300)
        small = pg.evaluate(SMALL)
        check(f"targets at least 44px ({w}px wide)", not small, ", ".join(small))
        inline = pg.evaluate("(() => { const e = document.querySelector('.in-sentence'); return [getComputedStyle(e).display, e.getBoundingClientRect().height]; })()")
        check(f"link in a sentence left alone ({w}px wide)", inline[0] == "inline" and inline[1] < 44, inline)
        card = pg.evaluate("getComputedStyle(document.querySelector('.card h2 > a.card-link')).display")
        check(f"card title in a card stays inline; the card is the target ({w}px wide)", card == "inline", card)
        words = pg.evaluate("document.querySelector('#targets .gf-target').innerText")
        check(f"words in a 44px link keep their spaces ({w}px wide)", words == "A link alone on its line", repr(words))
        hidden = pg.evaluate("(() => { const r = document.querySelector('.visually-hidden-focusable').getBoundingClientRect(); return [r.width, r.height]; })()")
        check(f"hidden skip link stays 1px ({w}px wide)", max(hidden) <= 1, hidden)
        if w == 390:
            wide = pg.evaluate("document.documentElement.scrollWidth")
            check("no sideways scroll at 390px", wide <= 390, wide)
        pg.close()
    pg = br.new_page(viewport={"width": 320, "height": 640}, reduced_motion="reduce")
    pg.goto(B + "index.html"); pg.wait_for_timeout(300)
    wide = pg.evaluate("document.documentElement.scrollWidth")
    check("no sideways scroll at 320px", wide <= 320, wide)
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
    pg.evaluate("window.scrollTo(0, document.getElementById('s2').offsetTop)"); pg.wait_for_timeout(300)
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

    # Every kind of focusable gets the same 3px solid ring (2.4.13),
    # including those Bootstrap gives a faint box shadow instead.
    # A key press first, so focus() counts as keyboard focus (:focus-visible).
    for sel in ["#plain-link", "#ring-btn", "#ring-nav", "#ring-field", "#tall-box", ".visually-hidden-focusable", "a.card-link"]:
        pg.keyboard.press("Shift")
        pg.locator(sel).first.focus()
        if sel == "a.card-link":
            ring = pg.evaluate("(() => { const s = getComputedStyle(document.activeElement.closest('.card')); return [s.outlineStyle, s.outlineWidth, s.boxShadow]; })()")
            check(f"3px solid ring on the focused card", ring[0] == "solid" and ring[1] == "3px", ring)
            continue
        ring = pg.evaluate("(() => { const s = getComputedStyle(document.activeElement); return [s.outlineStyle, s.outlineWidth, s.boxShadow]; })()")
        check(f"3px solid ring on {sel}", ring[0] == "solid" and ring[1] == "3px" and ring[2] == "none", ring)
        axe(pg, f"focused {sel}") if sel in ("#ring-btn", "#ring-field") else None

    # A box taller than the screen can't scroll clear of the banner, so the
    # banner steps aside while it has focus (2.4.12): nothing covers the
    # box's bottom edge on screen. Tab from the box still reaches the
    # banner's button, which shows again, and it stays back once focus leaves.
    YIELDING = "document.getElementById('cta-banner').classList.contains('is-yielding')"
    BOTTOM_COVERED = """() => { const e = document.activeElement, r = e.getBoundingClientRect(), y = Math.min(r.bottom, innerHeight) - 4;
      const t = document.elementFromPoint(r.x + r.width / 2, y); return !t || (t !== e && !e.contains(t)); }"""
    pg.evaluate("window.scrollTo(0, window.innerHeight)"); pg.wait_for_timeout(300)
    check("banner shown before the tall box takes focus", pg.evaluate(SHOWN) and not pg.evaluate(YIELDING))
    pg.keyboard.press("Shift"); pg.locator("#tall-box").focus(); pg.wait_for_timeout(300)
    check("banner steps aside for a tall focused box", pg.evaluate(YIELDING))
    check("tall focused box not covered at the bottom", not pg.evaluate(BOTTOM_COVERED))
    pg.screenshot(path=f"{OUT}/cta-tall-box.png")
    took = pg.evaluate("(() => { const b = document.querySelector('.cta-banner-button'); b.focus(); return document.activeElement === b; })()")
    pg.wait_for_timeout(300)
    check("banner button can still take focus while stepping aside", took)
    check("banner shows again when its button has focus", pg.evaluate(SHOWN) and not pg.evaluate(YIELDING))
    pg.evaluate("document.activeElement.blur(); window.scrollTo(0, window.innerHeight)"); pg.wait_for_timeout(300)
    check("banner comes back once focus leaves", pg.evaluate(SHOWN) and not pg.evaluate(YIELDING))
    pg.close()

    # A link partly inside a sideways-scrolling box (js/theme.js): focus
    # scrolls the box until the link and its ring are fully inside (2.4.12).
    # Browsers leave a partly visible link where it is.
    INSIDE = """() => { const e = document.activeElement, r = e.getBoundingClientRect();
      const b = document.getElementById('wide-box').getBoundingClientRect();
      return [r.left - b.left, b.right - r.right]; }"""
    pg = br.new_page(viewport={"width": 375, "height": 812}, reduced_motion="reduce")
    pg.goto(B + "index.html"); pg.wait_for_timeout(300)
    pg.evaluate("(() => { const b = document.getElementById('wide-box'), a = document.getElementById('far-link'); b.scrollLeft += a.getBoundingClientRect().right - b.getBoundingClientRect().right - 30; })()")
    check("far link starts partly cut off", pg.evaluate(INSIDE)[1] < 0, pg.evaluate(INSIDE))
    pg.keyboard.press("Shift")
    check("Tab reaches the far link", tab_to(pg, "#far-link", 120))
    gap = pg.evaluate(INSIDE)
    check("focused far link and its ring are fully inside the box", gap[0] >= 5 and gap[1] >= 5, gap)
    pg.screenshot(path=f"{OUT}/cta-wide-box.png")
    axe(pg, "far link in a wide box focused")
    pg.close()
    br.close()

print(f"{len(fails)} failed")
sys.exit(1 if fails else 0)
