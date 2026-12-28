# Browser tests for includes/site-search.html and js/site-search.js.
#
# Needs Python Playwright (pip install playwright), Google Chrome and a copy
# of axe-core (npm install, or AXE=/path/to/axe.min.js).
# Serve govfresh-ui's root, then run:
#
#   python3 -m http.server 8095 --bind 127.0.0.1
#   python3 tests/site-search/test.py http://127.0.0.1:8095/tests/site-search/ /tmp
#
# The second argument is where screenshots go. Exits 1 if a check fails.
import os, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from a11y import make_axe, summary
B = sys.argv[1]  # base url, e.g. http://127.0.0.1:8095/tests/site-search/
OUT = sys.argv[2]
fails = []
def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail and not ok else ""))
    if not ok: fails.append(name)
axe = make_axe(check)

with sync_playwright() as p:
    br = p.chromium.launch(channel="chrome")
    pg = br.new_page(viewport={"width": 1280, "height": 900})
    dialogs = []
    pg.on("dialog", lambda d: (dialogs.append(d.message), d.dismiss()))
    pg.goto(B + "index.html")
    box = pg.locator("#site-search-input")
    def typed(text):
        box.fill(""); box.type(text, delay=20); pg.wait_for_timeout(400)
    def names(): return pg.locator(".gf-search-results .gf-search-name").all_inner_texts()

    typed("stem")
    n = names(); check("misspelling finds Sternberg", n[:1] == ["Phillip A. Sternberg"], n)
    typed("phil stern")
    n = names(); check("two words find Sternberg first", n[:1] == ["Phillip A. Sternberg"], n)
    check("matched words are marked", pg.locator(".gf-search-results mark.search-hit").count() >= 2)
    typed("jose")
    n = names(); check("accents ignored", "José Martí" in n, n)
    typed("buncom")
    n = names(); check("place by old spelling", n[:1] == ["Buncombe County, North Carolina"], n)
    typed("img")
    n = names()
    check("HTML in a name shows as text", any("<img" in x for x in n) and pg.locator(".gf-search-results img").count() == 0, n)
    box.fill(""); box.type("electoralsys", delay=20); pg.wait_for_timeout(400)
    n = names(); check("hidden text (t) matches but isn't shown", n[:1] == ["Elections profile"] and "How votes" not in pg.locator(".gf-search-results").inner_text(), n)
    typed("smith")
    n = names(); more = pg.locator(".gf-search-more a")
    check("box shows best 8", len(n) == 8, len(n))
    check("link to all results", more.count() == 1 and more.inner_text() == "All 16 results", more.all_inner_texts())
    check("count line", pg.locator(".gf-search-count").inner_text().startswith("Best 8 of 16 results"), pg.locator(".gf-search-count").inner_text())
    pg.wait_for_timeout(800)
    check("screen reader hears count", pg.locator("[data-gf-search-status]").inner_text() == "16 results", pg.locator("[data-gf-search-status]").inner_text())
    sizes = pg.evaluate("[...document.querySelectorAll('.gf-search-results a')].map(a => a.getBoundingClientRect().height)")
    check("every result link at least 24px tall (WCAG 2.5.8)", sizes and min(sizes) >= 24, sizes)
    hint = pg.evaluate("document.getElementById('site-search-input').getAttribute('aria-describedby').split(' ').every(id => document.getElementById(id))")
    check("box is described by its hint and count", hint)
    axe(pg, "box with results, light")
    pg.screenshot(path=OUT + "/box-light.png")
    # keyboard
    box.focus(); pg.keyboard.press("ArrowDown")
    first = pg.evaluate("document.activeElement.textContent")
    pg.keyboard.press("ArrowDown"); second = pg.evaluate("document.activeElement.textContent")
    pg.keyboard.press("ArrowUp"); pg.keyboard.press("ArrowUp")
    back = pg.evaluate("document.activeElement.id")
    check("Down and Up move through results and back", first != second and back == "site-search-input", (first, second, back))
    pg.keyboard.press("ArrowDown"); pg.keyboard.press("Escape")
    check("Escape clears and returns to box", box.input_value() == "" and pg.evaluate("document.activeElement.id") == "site-search-input" and len(names()) == 0)
    typed("xyz")
    check("no results", pg.locator(".gf-search-count").inner_text() == "0 results / matching “xyz”" and pg.locator("[data-gf-search-empty]").is_visible(), pg.locator(".gf-search-count").inner_text())
    axe(pg, "no results, light")
    typed("smith"); box.press("Enter"); pg.wait_for_load_state()
    check("Enter opens the results page", "results.html?q=smith" in pg.url, pg.url)

    # results page
    pg.wait_for_timeout(500)
    heads = pg.locator(".gf-search-group h2").all_inner_texts()
    check("groups with counts", heads == ["People (14)", "Places (1)", "Pages (1)"], heads)
    check("10 per group", pg.locator(".gf-search-group").first.locator("li").count() == 10)
    more = pg.locator(".gf-search-group .gf-search-more a")
    check("Show all is a link", more.count() == 1 and more.inner_text() == "Show all 14 in People" and more.get_attribute("href").endswith("?q=smith&kind=person"), more.all_inner_texts())
    check("no buttons in results", pg.locator(".gf-search-results button, .gf-search-count button").count() == 0)
    check("box filled from address and focused", box.input_value() == "smith" and pg.evaluate("document.activeElement.id") == "site-search-input")
    axe(pg, "results page, light")
    pg.screenshot(path=OUT + "/page-light.png", full_page=True)
    more.click(); pg.wait_for_load_state(); pg.wait_for_timeout(500)
    check("Show all opens that kind in full", pg.locator(".gf-search-group").count() == 1 and pg.locator(".gf-search-group li").count() == 14, pg.url)
    check("kind in the count line", pg.locator(".gf-search-count").inner_text() == "14 results / matching “smith” / People", pg.locator(".gf-search-count").inner_text())
    back = pg.locator(".gf-search-results > p a")
    check("link back to all results", back.count() == 1 and back.get_attribute("href").endswith("?q=smith"), back.all_inner_texts())
    pg.goto(B + "results.html?q=smith"); pg.wait_for_timeout(500)
    typed("sternberg")
    check("address follows the search", pg.url.endswith("?q=sternberg"), pg.url)
    typed("snippet")
    check("text line with marks", pg.locator(".search-snippet mark.search-hit").count() >= 1)
    pg.goto(B + "results.html?q=about"); pg.wait_for_timeout(500)
    check("snippet shows start of text when only the name matches", pg.locator(".search-snippet").count() == 1 and pg.locator(".search-snippet mark").count() == 0)

    # dark mode
    dk = br.new_page(viewport={"width": 1280, "height": 900}, color_scheme="dark")
    dk.goto(B + "results.html?q=smith"); dk.wait_for_timeout(500)
    axe(dk, "results page, dark")
    dk.screenshot(path=OUT + "/page-dark.png", full_page=True)
    dk.goto(B + "index.html"); dk.locator("#site-search-input").type("smith", delay=20); dk.wait_for_timeout(400)
    axe(dk, "box with results, dark")
    # phone
    ph = br.new_page(viewport={"width": 390, "height": 844})
    ph.goto(B + "index.html"); ph.locator("#site-search-input").type("smith", delay=20); ph.wait_for_timeout(400)
    axe(ph, "box with results, phone")
    ph.screenshot(path=OUT + "/box-phone.png")

    # failed load
    fl = br.new_page()
    fl.route("**/index.json", lambda r: r.fulfill(status=404, body="no"))
    fl.goto(B + "index.html"); fl.locator("#site-search-input").type("smith", delay=20); fl.wait_for_timeout(500)
    t = fl.locator(".gf-search-count").inner_text()
    retry = fl.locator(".gf-search-count a")
    axe(fl, "failed load")
    check("failed load says so, never 0 results", t.startswith("Search could not load.") and "0 results" not in t and retry.count() == 1, t)
    fl.unroute("**/index.json"); retry.click(); fl.wait_for_load_state(); fl.wait_for_timeout(600)
    check("Try again link loads it", len(fl.locator(".gf-search-name").all_inner_texts()) >= 8, fl.url)
    check("no script dialogs ran", not dialogs, dialogs)
    br.close()
summary()
print(f"{len(fails)} failed")
sys.exit(1 if fails else 0)
