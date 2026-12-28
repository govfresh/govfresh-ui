#!/usr/bin/env node
// Checks color token pairs in theme/gf-theme.css against WCAG 2.2: text
// pairs at 4.5:1 (AA, 1.4.3) and 7:1 (AAA, 1.4.6), non-text marks and focus
// rings at 3:1 (1.4.11). Ported from scangov/components'
// scripts/check-contrast.js.
//
// Tokens come from Bootstrap's own light and dark blocks first
// (vendor/bootstrap.min.css), then gf-theme.css's `:root` and light block,
// then its dark block, so a Bootstrap default gf-ui never overrides is
// checked too. Dark mode inherits everything the dark block doesn't set,
// as it does in the browser (`:root` still matches under data-bs-theme=dark).
//
// Below AA always fails. Below AAA warns, unless --aaa is passed, then it
// fails too. `npm run lint` passes --aaa (plans/wcag-aaa.md, Step 2).
//
// Badge fills (.text-bg-*) are checked only against the text on them: the
// words carry the meaning, so the fill's edge against the page is not a
// 1.4.11 boundary, and a dark fill under white text cannot also stand out
// 3:1 from a dark page.
// Run: node scripts/check-contrast.js [--aaa]

import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const strict = process.argv.includes('--aaa');
const theme = readFileSync(path.join(root, 'theme/gf-theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const bootstrap = readFileSync(path.join(root, 'vendor/bootstrap.min.css'), 'utf8');

// Text pairs: [foreground, background].
const TEXT = [
  ['--bs-body-color', '--bs-body-bg'],
  ['--bs-body-color', '--bs-secondary-bg'],
  ['--bs-body-color', '--bs-tertiary-bg'],
  ['--bs-body-bg', '--bs-body-color'], // .btn: page color on a text-color fill
  ['--bs-link-color', '--bs-body-bg'],
  ['--bs-link-color', '--bs-secondary-bg'],
  ['--bs-link-color', '--bs-tertiary-bg'],
  ['--bs-link-hover-color', '--bs-body-bg'],
  ['--site-link-visited', '--bs-body-bg'],
  ['--bs-secondary-color', '--bs-body-bg'],
  ['--bs-secondary-color', '--bs-secondary-bg'],
  ['--bs-secondary-color', '--bs-tertiary-bg'],
  ['--bs-tertiary-color', '--bs-body-bg'], // .text-body-tertiary
  ['--site-link-visited', '--bs-tertiary-bg'],
  ['--bs-body-bg', '--bs-primary'], // page-colored text on a primary fill (active pills, the pager's current page)
  ['--bs-code-color', '--bs-body-bg'],
  ['#ffffff', '--bs-secondary'], // .text-bg-secondary badges (role.html, photo-card.html)
  ['#ffffff', '--bs-success'], // .text-bg-success badges (schemaGov, southern-unionists)
  ['#ffffff', '--bs-danger'], // .text-bg-danger
  ['#000000', '--bs-warning'], // .text-bg-warning (southern-unionists license-status.html)
  ['#000000', '--bs-light'], // .text-bg-light (govfresh latest.html)
  ['--bs-highlight-color', '--bs-highlight-bg'],
  ['--bs-form-valid-color', '--bs-body-bg'],
  ['--bs-form-invalid-color', '--bs-body-bg'],
  ...['primary', 'secondary', 'success', 'info', 'warning', 'danger', 'light', 'dark'].map((k) => [`--bs-${k}-text-emphasis`, `--bs-${k}-bg-subtle`]), // alerts
  ...['primary', 'secondary', 'success', 'info', 'warning', 'danger'].map((k) => [`--bs-${k}-text-emphasis`, '--bs-body-bg']), // .text-*-emphasis
  ...['comment', 'keyword', 'literal', 'name', 'operator', 'punctuation', 'generic-inserted', 'number', 'string', 'string-affix', 'class-function', 'builtin', 'type'].map((k) => [`--code-${k}`, '--code-bg']),
  ['--code-error', '--code-error-bg'],
];

// Non-text pairs: field borders, focus rings and button edges on the page.
const NON_TEXT = [
  ['--gf-field-border', '--bs-body-bg'],
  ['--bs-link-color', '--bs-body-bg'],
  ['--bs-primary', '--bs-body-bg'],
  ['--bs-body-color', '--bs-body-bg'],
];

function block(css, selector) {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`No "${selector}" block`);
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open);
  const vars = {};
  for (const m of css.slice(open + 1, close).matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) vars[m[1]] = m[2].trim();
  return vars;
}

// gf-theme.css has several `:root {` blocks; take every custom property in all of them.
function rootBlocks(css) {
  const vars = {};
  for (const m of css.matchAll(/(^|\})\s*:root\s*\{([^}]*)\}/g)) {
    for (const d of m[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[d[1]] = d[2].trim();
  }
  return vars;
}

const bsLight = block(bootstrap, ':root,[data-bs-theme=light]{');
const bsDark = block(bootstrap, '[data-bs-theme=dark]{');
const light = { ...bsLight, ...rootBlocks(theme), ...block(theme, ':root, [data-bs-theme=light] {') };
const dark = { ...light, ...bsDark, ...block(theme, '[data-bs-theme=dark] {') };

function resolve(vars, value, seen = new Set()) {
  if (value.startsWith('--')) value = `var(${value})`;
  const m = value.match(/^var\((--[\w-]+)\)$/);
  if (!m) return value;
  if (seen.has(m[1]) || !(m[1] in vars)) return null;
  seen.add(m[1]);
  return resolve(vars, vars[m[1]], seen);
}

// Returns [r, g, b, alpha] from #rgb, #rrggbb, rgb() or rgba().
function parse(value) {
  if (!value) return null;
  let h = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (h) {
    h = h[1].length === 3 ? [...h[1]].map((c) => c + c).join('') : h[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1);
  }
  const f = value.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i);
  if (!f) return null;
  const a = f[4] === undefined ? 1 : f[4].endsWith('%') ? parseFloat(f[4]) / 100 : parseFloat(f[4]);
  return [+f[1], +f[2], +f[3], a];
}

// A see-through foreground is drawn over its background.
const over = (fg, bg) => fg.slice(0, 3).map((c, i) => c * fg[3] + bg[i] * (1 - fg[3]));

function luminance([r, g, b]) {
  const lin = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

let failures = 0;
let warnings = 0;
let checked = 0;
let unread = 0;
for (const [name, vars] of [['light', light], ['dark', dark]]) {
  for (const [kind, pairs, aa, aaa] of [['text', TEXT, 4.5, 7], ['non-text', NON_TEXT, 3, 3]]) {
    for (const [fg, bg] of pairs) {
      const fv = resolve(vars, fg);
      const bv = resolve(vars, bg);
      const bc = parse(bv);
      const fc = parse(fv);
      if (!fc || !bc) {
        failures++;
        unread++;
        console.log(`✘ ${name} ${kind}: ${fg} on ${bg} is not a color this script reads (${fv} on ${bv})`);
        continue;
      }
      checked++;
      const r = ratio(over(fc, bc), bc);
      const line = `${name} ${kind}: ${fg} ${fv} on ${bg} ${bv} = ${r.toFixed(2)}:1`;
      if (r < aa) {
        failures++;
        console.log(`✘ ${line}, needs ${aa}:1 (AA)`);
      } else if (r < aaa) {
        if (strict) {
          failures++;
          console.log(`✘ ${line}, needs ${aaa}:1 (AAA)`);
        } else {
          warnings++;
          console.log(`! ${line}, AAA needs ${aaa}:1`);
        }
      }
    }
  }
}

const level = strict ? 'AAA' : 'AA';
if (failures) {
  console.log(`\ncheck-contrast: ${failures} failing of ${checked + unread} pairs at ${level}`);
  process.exit(1);
}
console.log(`\ncheck-contrast passed at ${level}: ${checked} pairs, light and dark${warnings ? `; ${warnings} below AAA (warnings)` : ''}`);
