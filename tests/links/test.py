# Browser tests for links and context (plans/wcag-aaa.md Step 7):
# includes/breadcrumb.html says where the page is (Home, parent, current
# page marked aria-current="page", not a link; AAA 2.4.8), includes/nav.html
# marks the section of a page inside it with aria-current="true" and draws
# it like the current page, and no shared link opens a new tab (AAA 3.2.5).
#
# Needs Python Playwright (pip install playwright), Google Chrome and a copy
# of axe-core (npm install, or AXE=/path/to/axe.min.js). Serve govfresh-ui's
# root, then run:
#
#   python3 -m http.server 8095 --bind 127.0.0.1
#   python3 tests/links/test.py http://127.0.0.1:8095/tests/links/ /tmp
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

CRUMB = """() => {
  const nav = document.querySelector('nav[aria-label="Breadcrumb"]');
  const items = [...nav.querySelectorAll('li')];
  const last = items[items.length - 1];
  return {
    first: items[0].querySelector('a')?.textContent.trim(),
    current: last.getAttribute('aria-current'),
    currentIsLink: !!last.querySelector('a'),
    currentInside: last.getBoundingClientRect().right <= document.documentElement.clientWidth + 0.5,
    linkHeights: [...nav.querySelectorAll('a')].map(a => Math.round(a.getBoundingClientRect().height)),
  };
}"""
WIDE = "document.documentElement.scrollWidth > document.documentElement.clientWidth"
STYLE = "el => { const s = getComputedStyle(el); return [s.color, s.textDecorationLine]; }"

with sync_playwright() as p:
    br = p.chromium.launch(channel="chrome")
    for scheme in ["light", "dark"]:
        for name, w in [("desktop", 1280), ("200% zoom", 640), ("phone", 390), ("320px", 320)]:
            ctx = br.new_context(viewport={"width": w, "height": 800}, color_scheme=scheme)
            pg = ctx.new_page()
            pg.goto(B + "index.html"); pg.wait_for_timeout(200)
            label = f"{name} {scheme}"
            c = pg.evaluate(CRUMB)
            check(f"breadcrumb starts with Home ({label})", c["first"] == "Home", c["first"])
            check(f"current page is marked and not a link ({label})", c["current"] == "page" and not c["currentIsLink"], c)
            check(f"breadcrumb links are 44px tall ({label})", all(h >= 44 for h in c["linkHeights"]), c["linkHeights"])
            check(f"long current page wraps inside the screen ({label})", c["currentInside"])
            check(f"no sideways scroll ({label})", not pg.evaluate(WIDE))
            check(f"no link opens a new tab ({label})", pg.evaluate("document.querySelectorAll('a[target]').length") == 0)
            if w >= 992:
                work = pg.locator('#nav a[aria-current="true"]')
                about = pg.locator('#nav a[href="#about"]')
                section = work.evaluate(STYLE)
                # Wait out the nav link's color transition before reading.
                about.evaluate("el => el.setAttribute('aria-current', 'page')"); pg.wait_for_timeout(400)
                here = about.evaluate(STYLE)
                about.evaluate("el => el.removeAttribute('aria-current')"); pg.wait_for_timeout(400)
                plain = about.evaluate(STYLE)
                check(f"section link looks like the current page ({label})", section == here and section != plain, [section, here, plain])
                # Tab order: skip link, brand, nav, then the breadcrumb, then main.
                order = []
                for _ in range(7):
                    pg.keyboard.press("Tab")
                    order.append(pg.evaluate("document.activeElement.textContent.trim() || document.activeElement.getAttribute('aria-label')"))
                check(f"Tab goes nav, then breadcrumb ({label})", order[2:7] == ["About", "Work", "Notes", "Home", "Work"], order)
                axe(pg, f"focus in breadcrumb {label}")
            else:
                pg.locator(".navbar-toggler").click(); pg.wait_for_timeout(400)
                check(f"menu opens ({label})", pg.locator("#siteNavCollapse").is_visible())
                axe(pg, f"menu open {label}")
                pg.locator(".navbar-toggler").click(); pg.wait_for_timeout(400)
            axe(pg, label)
            pg.screenshot(path=os.path.join(OUT, f"links-{name.replace(' ', '-').replace('%', '')}-{scheme}.png"), full_page=True)
            ctx.close()

    # Landmarks (Step 8): the site nav sits in the one banner, and the page
    # has one main; every nav is named.
    ctx = br.new_context(viewport={"width": 1280, "height": 800})
    pg = ctx.new_page(); pg.goto(B + "index.html"); pg.wait_for_timeout(200)
    marks = pg.evaluate("""() => ({
      banners: document.querySelectorAll('body > header, [role=banner]').length,
      navInBanner: !!document.querySelector('body > header > nav#nav'),
      mains: document.querySelectorAll('main').length,
      unnamedNavs: [...document.querySelectorAll('nav')].filter(n => !n.getAttribute('aria-label')).length })""")
    check("one banner holding the site nav, one main, every nav named", marks == {"banners": 1, "navInBanner": True, "mains": 1, "unnamedNavs": 0}, marks)
    ctx.close()

    # High contrast: the current item and links keep system colors.
    ctx = br.new_context(viewport={"width": 1280, "height": 800}, forced_colors="active")
    pg = ctx.new_page(); pg.goto(B + "index.html"); pg.wait_for_timeout(200)
    check("breadcrumb visible in high contrast", pg.locator('nav[aria-label="Breadcrumb"] [aria-current="page"]').is_visible())
    axe(pg, "high contrast")
    ctx.close()
    br.close()

summary()
print(f"\n{len(fails)} failed" if fails else "\nAll checks passed")
sys.exit(1 if fails else 0)
