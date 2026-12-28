# Shared axe-core check for the component browser tests.
#
#   sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
#   from a11y import make_axe
#   axe = make_axe(check)      # check(name, ok, detail) from the test
#   axe(pg, "desktop light")
#
# WCAG 2.2 A and AA findings fail the check. AAA findings (axe's wcag2aaa
# tag: enhanced contrast, link purpose, and so on) print as WARN lines, and
# fail too when AAA=1 is set (plans/wcag-aaa.md: each step turns its part on).
#
# axe.min.js comes from $AXE, or from node_modules/axe-core after `npm install`.
import os

AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
AAA = ["wcag2aaa"]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STRICT = os.environ.get("AAA") == "1"

RUN = """tags => axe.run(document, {runOnly: {type: 'tag', values: tags}})
  .then(r => r.violations.map(v => v.id + ': ' + v.nodes.length + ' (' + v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ') + ')'))"""

warnings = []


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
        if STRICT:
            check(f"axe AAA: no violations ({label})", not v, v)
        elif v:
            warnings.append(label)
            print(f"WARN axe AAA ({label})  {v}")

    return axe


def summary():
    if warnings and not STRICT:
        print(f"{len(warnings)} state(s) with AAA findings (warnings; AAA=1 makes them fail)")
