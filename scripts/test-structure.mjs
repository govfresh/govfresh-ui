#!/usr/bin/env node
// Tests for scripts/check-structure.mjs: each sample page must give exactly
// the findings listed (severity and rule), and nothing else.
// Run: node scripts/test-structure.mjs   (npm run test:structure)

import { checkPage } from './check-structure.mjs';

const NAV = '<header class="site-header"><nav aria-label="Primary navigation"></nav></header>';
const CRUMB = '<nav aria-label="Breadcrumb"></nav>';
const page = ({ head = NAV, crumb = CRUMB, main = '<h1>Title</h1>', foot = '<footer></footer>' } = {}) =>
  `<!DOCTYPE html><html><body>${head}${crumb}<main>${main}</main>${foot}</body></html>`;

const cases = [
  ['a good page', 'a/index.html', page(), []],
  ['home needs no breadcrumb', 'index.html', page({ crumb: '' }), []],
  ['no breadcrumb', 'a/index.html', page({ crumb: '' }), ['error breadcrumb']],
  ['two breadcrumbs (and two navs with one name)', 'a/index.html', page({ crumb: CRUMB + CRUMB }), ['error breadcrumb', 'error landmarks']],
  ['nav not in a header', 'a/index.html', page({ head: '<nav aria-label="Primary navigation"></nav>' }), ['error landmarks']],
  ['no footer', 'a/index.html', page({ foot: '' }), ['error landmarks']],
  ['two mains', 'a/index.html', page({ main: '<h1>T</h1></main><main>' }), ['error landmarks']],
  ['nav with no name', 'a/index.html', page({ main: '<h1>T</h1><nav></nav>' }), ['error landmarks']],
  ['two navs, one name', 'a/index.html', page({ main: '<h1>T</h1><nav aria-label="Pages"></nav><nav aria-label="Pages"></nav>' }), ['error landmarks']],
  ['phone and desktop twins', 'a/index.html', page({ main: '<h1>T</h1><nav aria-label="Pages" class="d-md-none"></nav><nav aria-label="Pages"></nav>' }), []],
  ['no h1', 'a/index.html', page({ main: '<h2>T</h2>' }), ['error headings']],
  ['two h1s', 'a/index.html', page({ main: '<h1>T</h1><h1>U</h1>' }), ['error headings']],
  ['skipped level', 'a/index.html', page({ main: '<h1>T</h1><h3>U</h3>' }), ['warn headings']],
  ['back up a level is fine', 'a/index.html', page({ main: '<h1>T</h1><h2>U</h2><h3>V</h3><h2>W</h2>' }), []],
  ['visible icon', 'a/index.html', page({ main: '<h1>T</h1><i class="fa-solid fa-link"></i>' }), ['error icons']],
  ['hidden icon', 'a/index.html', page({ main: '<h1>T</h1><i class="fa-solid fa-link" aria-hidden="true"></i>' }), []],
  ['hidden icon with a label', 'a/index.html', page({ main: '<h1>T</h1><i class="fa-solid fa-link" aria-hidden="true" aria-label="Link"></i>' }), ['error icons']],
  ['new tab', 'a/index.html', page({ main: '<h1>T</h1><a href="/" target="_blank">Home page</a>' }), ['error new-tab']],
  ['email field without autocomplete', 'a/index.html', page({ main: '<h1>T</h1><input type="email" name="email">' }), ['error autocomplete']],
  ['name field with autocomplete', 'a/index.html', page({ main: '<h1>T</h1><input type="text" name="full-name" autocomplete="name">' }), []],
  ['search field is not personal', 'a/index.html', page({ main: '<h1>T</h1><input type="search" name="q">' }), []],
  ['script content is ignored', 'a/index.html', page({ main: '<h1>T</h1><script>x = "<h1>Not a heading</h1>"</script>' }), []],
  ['redirect stub is skipped', 'old.html', '<html><head><meta http-equiv="refresh" content="0; url=/new/"></head><body></body></html>', []],
];

let failed = 0;
for (const [name, rel, html, want] of cases) {
  const got = checkPage(rel, html).map(([severity, rule]) => `${severity} ${rule}`).sort();
  const ok = JSON.stringify(got) === JSON.stringify([...want].sort());
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `  [want ${JSON.stringify(want)}, got ${JSON.stringify(got)}]`}`);
  if (!ok) failed++;
}
console.log(failed ? `\n${failed} failed` : `\nAll ${cases.length} checks passed`);
process.exit(failed ? 1 : 0);
