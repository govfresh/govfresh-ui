#!/usr/bin/env node
// Tests for scripts/check-content.mjs: each sample must give exactly the
// findings listed (rule and severity), and nothing else.
// Run: node scripts/test-content.mjs   (npm run test:content)

import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { lintFile } from './check-content.mjs';

const cases = [
  // Link text (2.4.9)
  ['vague HTML link', 'a.html', '<p>Read the report <a href="/r/">here</a>.</p>', ['error link-text']],
  ['vague markdown link', 'a.md', '---\n---\n[Learn more.](https://x.org/)', ['error link-text']],
  ['vague reference link', 'a.md', '---\n---\nSee [here][r].\n\n[r]: https://x.org/', ['error link-text']],
  ['vague text named by aria-label', 'a.html', '<a href="/r/" aria-label="Read more about the 2024 report">Read more</a>', []],
  ['named link', 'a.html', '<a href="/r/">Read the 2024 report</a>', []],
  ['template text is skipped', 'a.html', '<a href="{{ x }}">{{ label }}</a>', []],
  ['empty link', 'a.html', '<a href="/r/"></a>', ['error link-text']],
  ['image link named by alt', 'a.md', '---\n---\n[![Map of parks](/m.png)](/parks/)', []],
  ['image link with empty alt', 'a.html', '<a href="/r/"><img src="x.png" alt=""></a>', ['error link-text']],
  ['icon link named by aria-label', 'a.html', '<a href="/r/" aria-label="GitHub"><i class="fa-brands fa-github"></i></a>', []],
  ['inline code in link text', 'a.md', '---\n---\n[`conformanceLevel`](/v1/ConformanceLevel/)', []],
  ['bare URL warns', 'a.md', '---\n---\n<https://example.org/page>', ['warn link-text']],
  ['same text, two places', 'a.html', '<a href="/a/">Report</a> <a href="/b/">Report</a>', ['warn link-text']],
  ['same text, same place', 'a.html', '<a href="/a/">Report</a> <a href="/a/index.html">Report</a>', []],
  ['code is not checked', 'a.md', '---\n---\n```html\n<a href="/" target="_blank">here</a>\n```', []],
  ['comments are not checked', 'a.html', '<!-- <a href="/">here</a> -->', []],
  // New tabs (3.2.5)
  ['target blank in HTML', 'a.html', '<a href="https://x.org/" target="_blank" rel="noopener">X site</a>', ['error new-tab']],
  ['target blank in markdown', 'a.md', '---\n---\n[X site](https://x.org/){:target="_blank"}', ['error new-tab']],
  ['target blank in a script', 'a.js', "link.target = '_blank';", ['error new-tab']],
  ['window.open in a script', 'a.js', "window.open(url);", ['error new-tab']],
  ['label says new tab', 'a.html', '<a href="https://x.org/" aria-label="{{ t }} (opens in new tab)">{{ t }}</a>', ['error new-tab']],
  ['target blank in a script comment', 'a.js', "// never set target = '_blank'", []],
  ['target blank in an inline script', 'a.html', "<script>a.setAttribute('target', '_blank')</script>", ['error new-tab']],
  // Headings (2.4.10)
  ['301 words, no heading', 'a.md', '---\n---\n' + 'word '.repeat(301), ['warn section-headings']],
  ['300 words, then a heading, then 300', 'a.md', '---\n---\n' + 'word '.repeat(300) + '\n## Next\n' + 'word '.repeat(300), []],
  ['long include is not a page', 'includes/a.html', 'word '.repeat(400), []],
  ['front matter is not counted', 'a.md', '---\ndescription: ' + 'word '.repeat(400) + '\n---\nShort.', []],
  // Redirects (3.2.5)
  ['slow meta refresh', 'a.html', '<meta http-equiv="refresh" content="5; url=/new/">', ['error meta-refresh']],
  ['instant meta refresh', 'a.html', '<meta http-equiv="refresh" content="0; url=/new/">', []],
];

const dir = mkdtempSync(path.join(tmpdir(), 'check-content-'));
let failed = 0;
for (const [name, file, text, want] of cases) {
  const full = path.join(dir, file);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, text);
  const got = lintFile(full).map((v) => `${v.severity} ${v.rule}`).sort();
  const ok = JSON.stringify(got) === JSON.stringify([...want].sort());
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `  [want ${JSON.stringify(want)}, got ${JSON.stringify(got)}]`}`);
  if (!ok) failed++;
}
rmSync(dir, { recursive: true, force: true });
console.log(failed ? `\n${failed} failed` : `\nAll ${cases.length} checks passed`);
process.exit(failed ? 1 : 0);
