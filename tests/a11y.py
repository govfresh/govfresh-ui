# Shared axe-core check for the component browser tests.
#
#   sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
#   from a11y import make_axe
#   axe = make_axe(check)      # check(name, ok, detail) from the test
#   axe(pg, "desktop light")
#
# WCAG 2.2 A, AA and AAA findings (axe's wcag2aaa tag: enhanced contrast,
# link purpose, and so on) all fail the check (plans/wcag-aaa.md, Step 13).
#
# axe.min.js comes from $AXE, or from node_modules/axe-core after `npm install`.
import os

AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
AAA = ["wcag2aaa"]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

RUN = """tags => axe.run(document, {runOnly: {type: 'tag', values: tags}})
  .then(r => r.violations.map(v => v.id + ': ' + v.nodes.length + ' (' + v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ') + ')'))"""


def _source():
    path = os.environ.get("AXE") or os.path.join(ROOT, "node_modules", "axe-core", "axe.min.js")
    with open(path) as f:
        return f.read()


def make_axe(check):
    src = _source()

    def axe(pg, label):
        if not pg.evaluate("typeof window.axe !== 'undefined'"):
            pg.add_script_tag(content=src)
        v = pg.evaluate(RUN, AA)
        check(f"axe AA: no violations ({label})", not v, v)
        v = pg.evaluate(RUN, AAA)
        check(f"axe AAA: no violations ({label})", not v, v)

    return axe
