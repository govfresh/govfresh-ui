# Browser tests for includes/leaflet-map.html, js/leaflet-map.js and
# includes/breadcrumb.html.
#
# Needs Python Playwright (pip install playwright), Google Chrome and a copy
# of axe-core (npm install, or AXE=/path/to/axe.min.js). Serve govfresh-ui's root,
# then run:
#
#   python3 -m http.server 8095 --bind 127.0.0.1
#   python3 tests/leaflet-map/test.py http://127.0.0.1:8095/tests/leaflet-map/ /tmp
#
# Map tiles are blocked, so the test runs offline. The second argument is
# where screenshots go. Exits 1 if a check fails.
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
        lvl = pg.evaluate("(() => { const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]; const i = hs.findIndex(h => h.classList.contains('accordion-header')); return [i > 0 ? +hs[i - 1].tagName[1] : 0, +hs[i].tagName[1]]; })()")
        check(f"list heading one level below the one before it ({scheme})", lvl[1] == lvl[0] + 1, lvl)
        axe(pg, f"desktop {scheme}")
        pg.locator(".gf-map .accordion-button").click(); pg.wait_for_timeout(500)
        axe(pg, f"desktop {scheme}, list open")
        pg.locator(".leaflet-marker-icon").first.click(); pg.wait_for_timeout(300)
        lh = pg.evaluate("[...document.querySelectorAll('.leaflet-popup-content, .leaflet-control-attribution')].map(e => { const s = getComputedStyle(e); return Math.round(parseFloat(s.lineHeight) / parseFloat(s.fontSize) * 100) / 100; })")
        check(f"popup and credit line spacing 1.5 or more ({scheme})", len(lh) == 2 and min(lh) >= 1.49, lh)
        axe(pg, f"desktop {scheme}, popup open")
        pg.screenshot(path=f"{OUT}/map-{scheme}.png")
        # Each Directions link names its place and opens in the same tab
        # (AAA 2.4.9, 3.2.5).
        names = pg.evaluate("""async () => { const out = [];
          for (const m of document.querySelectorAll('.leaflet-marker-icon')) {
            m.click(); await new Promise(r => setTimeout(r, 150));
            for (const a of document.querySelectorAll('.leaflet-popup-content a, .gf-map table a'))
              if (a.textContent.trim() === 'Directions') out.push([a.getAttribute('aria-label'), a.target]);
          } return out; }""")
        check(f"Directions links name their place, same tab ({scheme})", names and all(n and n.startswith("Directions to ") and not t for n, t in names), names)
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
        check(f"breadcrumb link at least 44px tall ({scheme})", crumb >= 44, crumb)
        zoom = pg.evaluate("Math.min(...[...document.querySelectorAll('.leaflet-bar a')].flatMap(a => { const r = a.getBoundingClientRect(); return [r.width, r.height]; }))")
        check(f"zoom buttons at least 44px ({scheme})", zoom >= 44, zoom)
        # Every pin takes focus; one outside the map pans into view first.
        # Zoom in so some pins fall outside the map.
        for _ in range(3):
            pg.locator(".leaflet-control-zoom-in").click(); pg.wait_for_timeout(350)
        out = pg.evaluate("""() => { const box = document.querySelector('.gf-map-canvas').getBoundingClientRect();
          let off = 0, bad = [];
          [...document.querySelectorAll('.leaflet-marker-icon')].forEach((m, i) => {
            const before = m.getBoundingClientRect();
            if (before.right < box.left || before.left > box.right || before.bottom < box.top || before.top > box.bottom) off++;
            m.focus();
            const r = m.getBoundingClientRect();
            if (document.activeElement !== m || r.right < box.left || r.left > box.right || r.bottom < box.top || r.top > box.bottom) bad.push(i);
          }); return [off, bad]; }""")
        check(f"some pins start outside the map (test setup) ({scheme})", out[0] > 0, out)
        check(f"every pin takes focus and shows when focused ({scheme})", not out[1], out)
        # Pins get the shared 3px ring, not the browser's thin one (2.4.13).
        pg.keyboard.press("Shift"); pg.locator(".leaflet-marker-icon").first.focus()
        ring = pg.evaluate("(() => { const s = getComputedStyle(document.activeElement); return [s.outlineStyle, s.outlineWidth]; })()")
        check(f"focused pin has a 3px solid ring ({scheme})", ring == ["solid", "3px"], ring)
        axe(pg, f"phone {scheme}")
        pg.screenshot(path=f"{OUT}/map-phone-{scheme}.png", full_page=True)
        # A one-finger swipe that starts on the map scrolls the page.
        # The map lets the browser scroll the page on a one-finger swipe.
        ta = pg.evaluate("getComputedStyle(document.querySelector('.gf-map-canvas')).touchAction")
        check(f"map lets a swipe scroll the page ({scheme})", ta in ("auto", "manipulation") or "pan-y" in ta, ta)
        cdp = ctx.new_cdp_session(pg)
        def swipe(x, y):
            pg.evaluate("window.scrollTo(0, 0)"); pg.wait_for_timeout(200)
            cdp.send("Input.synthesizeScrollGesture", {"x": x, "y": y, "yDistance": -200, "gestureSourceType": "touch", "speed": 800})
            try:
                pg.wait_for_function("window.scrollY > 50", timeout=3000)
            except Exception:
                pass
            return pg.evaluate("window.scrollY")
        # Some headless browsers (Chrome on Linux CI) can't fake a touch
        # swipe at all. Swipe off the map first: if that doesn't scroll
        # either, skip the map swipe rather than blame the map.
        pg.evaluate("window.scrollTo(0, 0)")
        box = pg.locator(".gf-map-canvas").bounding_box()
        off_y = 60 if box["y"] > 80 else min(box["y"] + box["height"] + 40, 620)
        if swipe(160, off_y) <= 50:
            print(f"SKIP swipe over the map scrolls the page ({scheme})  [this browser can't fake a touch swipe]")
        else:
            pg.evaluate("window.scrollTo(0, 0)")
            box = pg.locator(".gf-map-canvas").bounding_box()
            x, y = box["x"] + box["width"] / 2, min(box["y"] + box["height"] - 20, 600)
            sy = swipe(x, y)
            check(f"swipe over the map scrolls the page ({scheme})", sy > 50, f"scrollY {sy}, swipe at {round(x)},{round(y)}")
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

    # Zoom buttons' text follows the reader's font size (rem, not px).
    size = lambda: pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.leaflet-control-zoom-in')).fontSize)")
    before = size(); pg.evaluate("document.documentElement.style.fontSize = '200%'"); after = size()
    pg.evaluate("document.documentElement.style.fontSize = ''")
    check("zoom button text grows with the font size", after > before * 1.5, (before, after))

    # Reduced motion (2.3.3): no zoom, fade or marker animation, and pans
    # jump at once (Leaflet pans by script, so CSS alone can't stop it).
    # Without the setting, the map still glides, to prove the test can fail.
    PANE = "getComputedStyle(document.querySelector('.leaflet-map-pane')).transform"
    # leaflet-fade-anim fades tiles and popups; leaflet-zoom-animated on a
    # pin glides it with the zoom. (Leaflet puts leaflet-zoom-animated on
    # tile and overlay panes either way; it does nothing without the
    # leaflet-zoom-anim class that an animated zoom adds to the map.)
    ANIM = "document.querySelectorAll('.leaflet-fade-anim, .leaflet-marker-icon.leaflet-zoom-animated, .leaflet-zoom-anim').length"
    # Watches the map for leaflet-zoom-anim (an animated zoom) while it zooms.
    WATCH = """() => { window.zoomAnim = 0; new MutationObserver(() => { if (document.querySelector('.leaflet-zoom-anim')) window.zoomAnim++; })
      .observe(document.querySelector('.leaflet-container'), {attributes: true, subtree: true, attributeFilter: ['class']}); }"""
    for motion in ["reduce", "no-preference"]:
        mp = br.new_page(viewport={"width": 1280, "height": 900}, reduced_motion=motion); load(mp)
        animated = mp.evaluate(ANIM)
        mp.locator(".gf-map-canvas").focus()
        start = mp.evaluate(PANE)
        mp.keyboard.press("ArrowRight")
        mp.wait_for_timeout(40)
        mid = mp.evaluate(PANE)
        mp.wait_for_timeout(600)
        end = mp.evaluate(PANE)
        if motion == "reduce":
            check("reduced motion: no zoom, fade or marker animation", animated == 0, animated)
            check("reduced motion: arrow key pans at once", start != end and mid == end, (start, mid, end))
            mp.evaluate(WATCH)
            z = mp.locator(".leaflet-marker-icon").first.bounding_box()
            mp.locator(".leaflet-control-zoom-in").click()
            mp.wait_for_timeout(600)
            check("reduced motion: zoom button zooms with no animation", mp.evaluate("window.zoomAnim") == 0 and mp.locator(".leaflet-marker-icon").first.bounding_box() != z)
            axe(mp, "reduced motion after zoom")
        else:
            check("with motion allowed the map animates (test can fail)", animated > 0 and mid != end, (animated, start, mid, end))
        mp.close()

    # High contrast: badge keeps a visible edge and glyph.
    pg.emulate_media(forced_colors="active"); pg.wait_for_timeout(200)
    bg, fg = pg.evaluate(BADGE)
    check("badge glyph shows in high contrast", bg != fg, f"{bg} / {fg}")
    br.close()

summary()
print(f"\n{len(fails)} failed" if fails else "\nall passed")
sys.exit(1 if fails else 0)
