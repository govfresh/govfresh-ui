# Browser tests for includes/leaflet-map.html, js/leaflet-map.js and
# includes/breadcrumb.html.
#
# Needs Python Playwright (pip install playwright), Google Chrome and a copy
# of axe-core's axe.min.js (npm install axe-core). Serve govfresh-ui's root,
# then run:
#
#   python3 -m http.server 8095 --bind 127.0.0.1
#   AXE=/path/to/axe.min.js python3 tests/leaflet-map/test.py http://127.0.0.1:8095/tests/leaflet-map/ /tmp
#
# Map tiles are blocked, so the test runs offline. The second argument is
# where screenshots go. Exits 1 if a check fails.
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

def load(pg):
    pg.route("https://tile.openstreetmap.org/**", lambda r: r.abort())
    pg.goto(B + "index.html"); pg.wait_for_selector(".leaflet-marker-icon"); pg.wait_for_timeout(300)

BADGE = """() => { const b = document.querySelector('.gf-map-badge:not(.gf-map-group)'), i = b.querySelector('i');
  return [getComputedStyle(b).backgroundColor, getComputedStyle(i).color]; }"""
GROUP = """() => { const b = document.querySelector('.gf-map-group');
  return [getComputedStyle(b).backgroundColor, getComputedStyle(b.querySelector('span')).color]; }"""
# Smallest distance between the centres of any two pins or groups on screen.
GAP = """() => { const c = [...document.querySelectorAll('.leaflet-marker-icon')].map(e => e.getBoundingClientRect()).map(r => [r.x + r.width / 2, r.y + r.height / 2]);
  let m = Infinity; c.forEach((a, i) => c.slice(i + 1).forEach(b => m = Math.min(m, Math.hypot(a[0] - b[0], a[1] - b[1])))); return m; }"""
GROUPS = "[...document.querySelectorAll('.gf-map-group')].map(g => g.getAttribute('aria-label'))"

with sync_playwright() as p:
    br = p.chromium.launch(channel="chrome")

    # Desktop, light and dark: badge glyph differs from its circle; no hint;
    # dragging stays on.
    for scheme in ["light", "dark"]:
        pg = br.new_page(viewport={"width": 1280, "height": 900}, color_scheme=scheme)
        load(pg)
        bg, fg = pg.evaluate(BADGE)
        check(f"badge glyph shows on its circle ({scheme})", bg != fg, f"{bg} / {fg}")
        check(f"no touch hint on desktop ({scheme})", pg.locator(".gf-map-hint").count() == 0)
        gap = pg.evaluate(GAP)
        check(f"no two pins overlap ({scheme})", gap >= 32, gap)
        groups = pg.evaluate(GROUPS)
        check(f"close pins grouped ({scheme})", "2 places: Spartanburg, Greenville" in groups and "2 places: Columbia courthouse, Columbia jail" in groups, groups)
        bg, fg = pg.evaluate(GROUP)
        check(f"group count shows on its circle ({scheme})", bg != fg, f"{bg} / {fg}")
        check(f"breadcrumb shows on desktop ({scheme})", pg.locator(".breadcrumb").is_visible())
        axe(pg, f"desktop {scheme}")
        pg.locator(".gf-map .accordion-button").click(); pg.wait_for_timeout(500)
        axe(pg, f"desktop {scheme}, list open")
        pg.locator(".leaflet-marker-icon").first.click(); pg.wait_for_timeout(300)
        axe(pg, f"desktop {scheme}, popup open")
        pg.screenshot(path=f"{OUT}/map-{scheme}.png")
        pg.close()

    # Phone, light and dark: swipe scrolls the page, hint shows, map leaves
    # room, breadcrumb shows, no sideways scroll at 320px.
    for scheme in ["light", "dark"]:
        ctx = br.new_context(viewport={"width": 320, "height": 640}, is_mobile=True, has_touch=True, color_scheme=scheme)
        pg = ctx.new_page(); load(pg)
        check(f"breadcrumb shows on a phone ({scheme})", pg.locator(".breadcrumb").is_visible())
        check(f"touch hint shows ({scheme})", pg.locator(".gf-map-hint").is_visible())
        h = pg.evaluate("document.querySelector('.gf-map-canvas').getBoundingClientRect().height")
        check(f"map at most 60% of the screen ({scheme})", h <= 640 * 0.6 + 1, h)
        check(f"one-finger dragging off ({scheme})", pg.evaluate("!document.querySelector('.gf-map-canvas').classList.contains('leaflet-grab')"))
        w = pg.evaluate("document.documentElement.scrollWidth")
        check(f"no sideways scroll at 320px ({scheme})", w <= 320, w)
        bg, fg = pg.evaluate(BADGE)
        check(f"badge glyph shows on a phone ({scheme})", bg != fg, f"{bg} / {fg}")
        crumb = pg.evaluate("document.querySelector('.breadcrumb-item a').getBoundingClientRect().height")
        check(f"breadcrumb link at least 24px tall ({scheme})", crumb >= 24, crumb)
        axe(pg, f"phone {scheme}")
        pg.screenshot(path=f"{OUT}/map-phone-{scheme}.png", full_page=True)
        # A one-finger swipe that starts on the map scrolls the page.
        box = pg.locator(".gf-map-canvas").bounding_box()
        x, y = box["x"] + box["width"] / 2, min(box["y"] + box["height"] - 20, 600)
        cdp = ctx.new_cdp_session(pg)
        cdp.send("Input.synthesizeScrollGesture", {"x": x, "y": y, "yDistance": -200, "gestureSourceType": "touch", "speed": 800})
        pg.wait_for_timeout(300)
        check(f"swipe over the map scrolls the page ({scheme})", pg.evaluate("window.scrollY") > 50, pg.evaluate("window.scrollY"))
        ctx.close()

    # Keyboard: breadcrumb, zoom buttons, markers and the list in order,
    # focus visible.
    pg = br.new_page(viewport={"width": 1280, "height": 900}); load(pg)
    seen = []
    for _ in range(12):
        pg.keyboard.press("Tab")
        seen.append(pg.evaluate("(e => e.className || e.tagName)(document.activeElement)"))
    joined = " | ".join(seen)
    check("Tab reaches the breadcrumb first", "breadcrumb" in pg.evaluate("document.querySelector('.breadcrumb-item a').closest('.breadcrumb').className") and seen[0] == "A", joined)
    check("Tab reaches zoom, markers and the list", "leaflet-control-zoom-in" in joined and "leaflet-marker-icon" in joined and "accordion-button" in joined, joined)

    # Enter on a group zooms in until its pins split, and focus lands on one
    # of them, not lost.
    pg.locator('.gf-map-group[aria-label^="2 places: Spartanburg"]').focus()
    pg.keyboard.press("Enter"); pg.wait_for_timeout(800)
    groups = pg.evaluate(GROUPS)
    check("Enter on a group splits it", not any(g.startswith("2 places: Spartanburg") for g in groups), groups)
    focused = pg.evaluate("document.activeElement.getAttribute('title')")
    check("focus moves to a pin from the group", focused in ("Spartanburg", "Greenville"), focused)
    gap = pg.evaluate(GAP)
    check("no two pins overlap after zooming in", gap >= 32, gap)

    # Pins at one spot can't be split by zooming: the group lists them.
    pg.goto(B + "index.html"); pg.wait_for_selector(".leaflet-marker-icon"); pg.wait_for_timeout(300)
    pg.locator('.gf-map-group[aria-label^="2 places: Columbia"]').click(); pg.wait_for_timeout(400)
    text = pg.locator(".leaflet-popup-content").inner_text() if pg.locator(".leaflet-popup-content").count() else ""
    check("same-spot group lists both places", "Columbia courthouse" in text and "Columbia jail" in text, text)
    axe(pg, "same-spot popup open")

    # High contrast: badge keeps a visible edge and glyph.
    pg.emulate_media(forced_colors="active"); pg.wait_for_timeout(200)
    bg, fg = pg.evaluate(BADGE)
    check("badge glyph shows in high contrast", bg != fg, f"{bg} / {fg}")
    br.close()

print(f"\n{len(fails)} failed" if fails else "\nall passed")
sys.exit(1 if fails else 0)
