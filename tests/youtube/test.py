# Browser tests for includes/youtube.html (lite-youtube-embed).
#
# Needs Python Playwright (pip install playwright), Google Chrome and a copy
# of axe-core (npm install, or AXE=/path/to/axe.min.js). Serve govfresh-ui's
# root, then run:
#
#   python3 -m http.server 8095 --bind 127.0.0.1
#   python3 tests/youtube/test.py http://127.0.0.1:8095/tests/youtube/ /tmp
#
# YouTube itself is blocked, so the test runs offline: it checks the page
# before play and that pressing play makes the frame. The second argument is
# where screenshots go. Exits 1 if a check fails.
import os, re, sys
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
    pg.route(re.compile(r"^https://[^/]*(youtube|ytimg|googlevideo|doubleclick)\."), lambda r: r.abort())
    pg.goto(B + "index.html"); pg.wait_for_selector("lite-youtube .lyt-playbtn"); pg.wait_for_timeout(200)

with sync_playwright() as p:
    br = p.chromium.launch(channel="chrome")
    for scheme in ["light", "dark"]:
        pg = br.new_page(viewport={"width": 1280, "height": 900}, color_scheme=scheme)
        load(pg)
        check(f"no YouTube frame before play ({scheme})", pg.locator("iframe").count() == 0)
        names = pg.evaluate("[...document.querySelectorAll('lite-youtube .lyt-playbtn')].map(b => b.tagName + ':' + (b.getAttribute('aria-label') || b.textContent.trim()))")
        check(f"each video is one named play button ({scheme})", names == ["BUTTON:Play: Grace Hopper at the National Security Agency, 1982", "BUTTON:Play: Mikey Dickerson at Creative Bureaucracy Festival"], names)
        axe(pg, f"before play, {scheme}")
        pg.close()

    # Fills its 16:9 box, and fits the column on its own.
    pg = br.new_page(viewport={"width": 1280, "height": 900}); load(pg)
    fit = pg.evaluate("""[...document.querySelectorAll('lite-youtube')].map(v => { const r = v.getBoundingClientRect(), p = v.parentElement; return [Math.round(r.width), p.clientWidth, Math.round(r.height), p.clientHeight]; })""")
    check("fills its 16:9 box", fit[0][0] == fit[0][1] and fit[0][2] == fit[0][3], fit)
    check("on its own, as wide as its column", fit[1][0] == fit[1][1], fit)

    # Keyboard: Tab reaches each button with a visible ring; Enter plays.
    pg.keyboard.press("Tab")
    first = pg.evaluate("document.activeElement.classList.contains('lyt-playbtn')")
    ring = pg.evaluate("getComputedStyle(document.activeElement).outlineStyle + ' ' + getComputedStyle(document.activeElement).outlineWidth")
    check("Tab reaches the first play button", first)
    check("play button shows a focus ring", ring.startswith("solid") and not ring.endswith(" 0px"), ring)
    pg.screenshot(path=f"{OUT}/youtube-focus.png")
    pg.keyboard.press("Tab"); pg.keyboard.press("Tab")
    check("no trap: Tab moves past both videos", pg.evaluate("document.activeElement.textContent") == "A link after the videos")
    pg.locator("lite-youtube .lyt-playbtn").first.focus(); pg.keyboard.press("Enter"); pg.wait_for_timeout(300)
    frame = pg.locator("lite-youtube iframe")
    check("Enter makes the player frame", frame.count() == 1)
    title = frame.first.get_attribute("title") if frame.count() else ""
    check("player frame is named after the video", title == "Play: Grace Hopper at the National Security Agency, 1982", title)

    # Reflow at 320px.
    ph = br.new_page(viewport={"width": 320, "height": 640}); load(ph)
    w = ph.evaluate("document.documentElement.scrollWidth")
    check("no sideways scroll at 320px", w <= 320, w)
    br.close()

summary()
print(f"{len(fails)} failed")
sys.exit(1 if fails else 0)
