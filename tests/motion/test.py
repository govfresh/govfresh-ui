# Browser tests for motion and timing (plans/wcag-aaa.md Step 6):
# js/copy-field.js and js/share.js keep their "copied" message until the
# reader does something else, never on a timer (AAA 2.2.3), and say it in a
# status line; the CTA banner shows and hides with no fade under reduced
# motion and never on a timer (2.3.3); nothing on the page changes on its
# own (2.2.4).
#
# Needs Python Playwright (pip install playwright), Google Chrome and a copy
# of axe-core (npm install, or AXE=/path/to/axe.min.js). Serve govfresh-ui's
# root, then run:
#
#   python3 -m http.server 8095 --bind 127.0.0.1
#   python3 tests/motion/test.py http://127.0.0.1:8095/tests/motion/ /tmp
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

LABEL = "document.querySelector('[data-copy] .copy-label').textContent"
COPY_STATUS = "document.querySelector('[data-copy] + [role=status]')?.textContent"
SHARE_STATUS = "document.querySelector('.share [role=status]').textContent"
SHOWN = "getComputedStyle(document.getElementById('cta-banner')).visibility === 'visible'"

with sync_playwright() as p:
    br = p.chromium.launch(channel="chrome")
    for scheme in ["light", "dark"]:
        ctx = br.new_context(viewport={"width": 1280, "height": 720}, color_scheme=scheme, reduced_motion="reduce")
        ctx.grant_permissions(["clipboard-read", "clipboard-write"])
        pg = ctx.new_page()
        pg.goto(B + "index.html"); pg.wait_for_timeout(300)
        axe(pg, f"start {scheme}")

        # Nothing changes on its own: watch the page for 6 seconds.
        changes = pg.evaluate("""() => new Promise(done => {
          let n = 0; const o = new MutationObserver(m => n += m.length);
          o.observe(document.body, {subtree: true, childList: true, attributes: true, characterData: true});
          setTimeout(() => { o.disconnect(); done(n); }, 6000); })""")
        check(f"nothing changes on its own for 6s ({scheme})", changes == 0, changes)

        # A keyboard-focused solid variant keeps the shared 7:1 colors
        # (Bootstrap's own .btn-secondary focus fill is 6.0:1).
        pg.locator("#iri").focus(); pg.keyboard.press("Tab")
        check(f"Tab reaches the copy button ({scheme})", pg.evaluate("document.activeElement.matches('[data-copy]')"))
        axe(pg, f"copy button focused {scheme}")
        pg.keyboard.press("Enter"); pg.wait_for_timeout(100)
        check(f"copy: Enter copies ({scheme})", pg.evaluate(LABEL) == "Copied!")
        axe(pg, f"copied by keyboard, focused {scheme}")
        pg.locator("#other").focus()

        # Copy field: message stays past the old 1.5s timer, is announced,
        # then clears on the next action elsewhere.
        pg.locator("[data-copy]").first.click(); pg.wait_for_timeout(100)
        check(f"copy: value on the clipboard ({scheme})", pg.evaluate("navigator.clipboard.readText()") == "https://example.org/ns#")
        check(f"copy: status line says Copied ({scheme})", pg.evaluate(COPY_STATUS) == "Copied")
        axe(pg, f"copied {scheme}")
        pg.wait_for_timeout(4000)
        check(f"copy: 'Copied!' still there after 4s ({scheme})", pg.evaluate(LABEL) == "Copied!", pg.evaluate(LABEL))
        pg.locator("[data-copy]").first.click(); pg.wait_for_timeout(100)
        check(f"copy: a second click keeps the message ({scheme})", pg.evaluate(LABEL) == "Copied!" and pg.evaluate(COPY_STATUS) == "Copied")
        pg.locator("#other").focus()
        check(f"copy: clears when focus moves on ({scheme})", pg.evaluate(LABEL) == "Copy" and pg.evaluate(COPY_STATUS) == "", pg.evaluate(LABEL))
        pg.locator("[data-copy]").first.click(); pg.wait_for_timeout(100)
        pg.mouse.click(5, 300)
        check(f"copy: clears on a click elsewhere ({scheme})", pg.evaluate(LABEL) == "Copy")

        # Code block copy: reads the target, keeps the icon-free label shape.
        pg.locator("[data-copy-target]").click(); pg.wait_for_timeout(100)
        check(f"copy code: copies the target's text ({scheme})", pg.evaluate("navigator.clipboard.readText()") == '{"@type": "Thing"}')
        pg.wait_for_timeout(2000)
        check(f"copy code: message stays ({scheme})", pg.locator("[data-copy-target] .copy-label").text_content() == "Copied!")

        # Share: "Link copied" stays past the old 3s timer.
        pg.locator(".share-copy-btn").click(); pg.wait_for_timeout(100)
        check(f"share: status says Link copied ({scheme})", pg.evaluate(SHARE_STATUS) == "Link copied")
        pg.wait_for_timeout(4000)
        check(f"share: still there after 4s ({scheme})", pg.evaluate(SHARE_STATUS) == "Link copied")
        pg.keyboard.press("Tab")
        check(f"share: clears when focus moves on ({scheme})", pg.evaluate(SHARE_STATUS) == "" and pg.locator(".share-copy-btn").get_attribute("title") is None)

        # Banner: no fade under reduced motion, and it never shows or hides
        # on a timer, only on scroll.
        dur = pg.evaluate("getComputedStyle(document.getElementById('cta-banner')).transitionDuration")
        check(f"banner: no fade under reduced motion ({scheme})", all(float(d.strip().rstrip('s')) == 0 for d in dur.split(",")), dur)
        pg.evaluate("window.scrollTo(0, 0)"); pg.wait_for_timeout(200)
        check(f"banner: hidden at the top ({scheme})", not pg.evaluate(SHOWN))
        pg.wait_for_timeout(3000)
        check(f"banner: still hidden after 3s with no scroll ({scheme})", not pg.evaluate(SHOWN))
        pg.evaluate("window.scrollTo(0, window.innerHeight)"); pg.wait_for_timeout(200)
        check(f"banner: shows on scroll ({scheme})", pg.evaluate(SHOWN))
        pg.wait_for_timeout(3000)
        check(f"banner: stays until the reader scrolls ({scheme})", pg.evaluate(SHOWN))
        pg.screenshot(path=os.path.join(OUT, f"motion-{scheme}.png"))
        axe(pg, f"banner shown {scheme}")
        ctx.close()

    # Without reduced motion the banner fades (the test above can fail).
    pg = br.new_page(viewport={"width": 1280, "height": 720})
    pg.goto(B + "index.html"); pg.wait_for_timeout(300)
    dur = pg.evaluate("getComputedStyle(document.getElementById('cta-banner')).transitionDuration")
    check("banner fades when motion is allowed (test can fail)", any(float(d.strip().rstrip('s')) > 0 for d in dur.split(",")), dur)
    br.close()

summary()
print(f"\n{len(fails)} failed" if fails else "\nall passed")
sys.exit(1 if fails else 0)
