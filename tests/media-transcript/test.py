# Browser tests for includes/media-transcript.html and its styles.
#
# Needs Python Playwright (pip install playwright), Google Chrome and a copy
# of axe-core's axe.min.js (npm install axe-core). Serve govfresh-ui's root,
# then run:
#
#   python3 -m http.server 8095 --bind 127.0.0.1
#   AXE=/path/to/axe.min.js python3 tests/media-transcript/test.py http://127.0.0.1:8095/tests/media-transcript/ /tmp
#
# The second argument is where screenshots go. Exits 1 if a check fails.
import os, sys
from playwright.sync_api import sync_playwright
B = sys.argv[1]
OUT = sys.argv[2]
AXE = open(os.environ["AXE"]).read()
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
fails = []
def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail and not ok else ""))
    if not ok: fails.append(name)

def axe(pg, label):
    pg.add_script_tag(content=AXE)
    v = pg.evaluate("tags => axe.run(document, {runOnly: {type: 'tag', values: tags}}).then(r => r.violations.map(v => v.id + ': ' + v.nodes.length))", TAGS)
    check(f"axe: no violations ({label})", not v, v)

def open_all(pg):
    for b in pg.locator(".gf-transcript .accordion-button").all():
        if b.get_attribute("aria-expanded") == "false": b.click()
    pg.wait_for_timeout(500)

with sync_playwright() as p:
    br = p.chromium.launch(channel="chrome")
    for scheme in ["light", "dark"]:
        pg = br.new_page(viewport={"width": 1280, "height": 900}, color_scheme=scheme)
        pg.goto(B + "index.html"); pg.wait_for_timeout(300)
        if scheme == "light":
            heads = pg.evaluate("[...document.querySelectorAll('h1,h2,h3')].map(h => h.tagName)")
            check("headings in order", heads == ["H1", "H2", "H2", "H3"], heads)
            check("closed by default", pg.locator(".gf-transcript-body:visible").count() == 0)
            check("HTML in text shows as text", pg.locator(".gf-transcript-body img").count() == 0)
            h = pg.evaluate("Math.min(...[...document.querySelectorAll('.gf-transcript .accordion-button')].map(b => b.getBoundingClientRect().height))")
            check("toggle at least 24px tall (WCAG 2.5.8)", h >= 24, h)
            hh = pg.evaluate("Math.max(...[...document.querySelectorAll('.gf-transcript .accordion-header')].map(e => e.getBoundingClientRect().height - e.querySelector('button').getBoundingClientRect().height))")
            check("heading adds no padding around the toggle", hh == 0, hh)
        axe(pg, f"{scheme}, closed")
        pg.screenshot(path=f"{OUT}/transcript-{scheme}-closed.png", full_page=True)
        open_all(pg)
        axe(pg, f"{scheme}, open")
        pg.screenshot(path=f"{OUT}/transcript-{scheme}-open.png", full_page=True)
        pg.close()

    # keyboard
    pg = br.new_page(viewport={"width": 1280, "height": 900})
    pg.goto(B + "index.html"); pg.wait_for_timeout(300)
    pg.keyboard.press("Tab")
    check("Tab reaches the first toggle", pg.evaluate("document.activeElement.id") == "gf-transcript-video-button")
    pg.keyboard.press("Enter"); pg.wait_for_timeout(500)
    b1 = pg.locator("#gf-transcript-video-button")
    check("Enter opens it", b1.get_attribute("aria-expanded") == "true" and pg.locator("#gf-transcript-video").is_visible())
    pg.keyboard.press("Space"); pg.wait_for_timeout(500)
    check("Space closes it", b1.get_attribute("aria-expanded") == "false")
    # The audio player takes one or more Tab stops, depending on the browser.
    stops = []
    for _ in range(6):
        pg.keyboard.press("Tab")
        stops.append(pg.evaluate("document.activeElement.tagName + '#' + document.activeElement.id"))
        if stops[-1] == "BUTTON#gf-transcript-tgwn-9-button": break
    check("Tab skips a closed transcript", stops[-1] == "BUTTON#gf-transcript-tgwn-9-button" and all(s.startswith("AUDIO") for s in stops[:-1]), stops)
    pg.keyboard.press("Enter"); pg.wait_for_timeout(500)
    pg.keyboard.press("Tab")
    check("open transcript box takes focus", pg.evaluate("document.activeElement.classList.contains('gf-transcript-body')"))
    ring = pg.evaluate("getComputedStyle(document.activeElement).outlineStyle")
    check("focus ring shows on the box", ring == "solid", ring)
    tall = pg.evaluate("(() => { const b = document.querySelector('#gf-transcript-tgwn-9 .gf-transcript-body'); return [b.scrollHeight, b.clientHeight]; })()")
    check("long transcript scrolls inside its box", tall[0] > tall[1], tall)
    pg.keyboard.press("PageDown"); pg.wait_for_timeout(300)
    top = pg.evaluate("document.activeElement.scrollTop")
    check("keyboard scrolls the box", top > 0, top)
    pg.keyboard.press("Tab")
    check("no trap: Tab moves on", pg.evaluate("document.activeElement.textContent") == "A link after the transcripts")
    pg.keyboard.press("Shift+Tab")
    back = pg.evaluate("document.activeElement.classList.contains('gf-transcript-body')")
    pg.keyboard.press("Shift+Tab")
    btn = pg.evaluate("document.activeElement.id") if back else "missed the box"
    check("Shift+Tab goes back", btn == "gf-transcript-tgwn-9-button", btn)
    bring = pg.evaluate("getComputedStyle(document.activeElement).outlineStyle")
    check("focus ring shows on the toggle", bring == "solid", bring)
    pg.close()

    # reflow at 320px and 200% zoom (1280 / 2 = 640), with WCAG text spacing
    spacing = "* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-bottom: 2em !important; }"
    for w in [320, 640]:
        pg = br.new_page(viewport={"width": w, "height": 800})
        pg.goto(B + "index.html"); pg.wait_for_timeout(300)
        open_all(pg)
        pg.add_style_tag(content=spacing); pg.wait_for_timeout(200)
        sx = pg.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth")
        check(f"no sideways scroll at {w}px with text spacing", sx)
        clipped = pg.evaluate("[...document.querySelectorAll('.gf-transcript .accordion-button')].some(b => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1)")
        check(f"toggle text not clipped at {w}px", not clipped)
        pg.screenshot(path=f"{OUT}/transcript-{w}.png", full_page=True)
        pg.close()

    # high contrast
    pg = br.new_page(viewport={"width": 1280, "height": 900}, forced_colors="active")
    pg.goto(B + "index.html"); pg.wait_for_timeout(300)
    border = pg.evaluate("getComputedStyle(document.querySelector('.gf-transcript .accordion-item')).borderTopStyle")
    check("high contrast: box border shows", border == "solid", border)
    pg.keyboard.press("Tab")
    ring = pg.evaluate("getComputedStyle(document.activeElement).outlineStyle")
    check("high contrast: toggle focus ring shows", ring == "solid", ring)
    pg.screenshot(path=f"{OUT}/transcript-forced-colors.png")
    br.close()
print(f"{len(fails)} failed")
sys.exit(1 if fails else 0)
