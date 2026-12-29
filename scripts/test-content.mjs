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
  ['303 words, no heading', 'a.md', '---\n---\n' + 'The dog ran. '.repeat(101), ['warn section-headings']],
  ['300 words, then a heading, then 300', 'a.md', '---\n---\n' + 'The dog ran. '.repeat(100) + '\n## Next\n' + 'The dog ran. '.repeat(100), []],
  ['long include is not a page', 'includes/a.html', 'word '.repeat(400), []],
  ['front matter is not counted', 'a.md', '---\ndescription: ' + 'word '.repeat(400) + '\n---\nShort.', []],
  // Reading level (3.1.5)
  ['hard page warns', 'a.md', '---\n---\n' + 'Municipalities increasingly operationalize interdepartmental organizational considerations. '.repeat(20), ['warn reading-level']],
  ['easy page passes', 'a.md', '---\n---\n' + 'The cat sat on the mat. '.repeat(30), []],
  ['short hard page is too short to score', 'a.md', '---\n---\n' + 'Municipalities operationalize interdepartmental considerations. '.repeat(5), []],
  ['hard include is not a page', 'includes/a.html', '<p>' + 'Municipalities increasingly operationalize interdepartmental considerations. '.repeat(20) + '</p>', []],
  ['code is not scored', 'a.md', '---\n---\n' + 'The cat sat on the mat. '.repeat(30) + '\n\n```\n' + 'Municipalities increasingly operationalize considerations. '.repeat(40) + '\n```', []],
  // Abbreviations (3.1.4)
  ['abbreviation never spelled out', 'a.md', '---\n---\nThe GSA runs it.', ['warn abbreviation']],
  ['spelled out in parentheses', 'a.md', '---\n---\nThe General Services Administration (GSA) runs it. The GSA is big.', []],
  ['spelled out after it', 'a.md', '---\n---\nWe say HAFO (hack around, find out).', []],
  ['plural spelled out', 'a.md', '---\n---\nState Departments of Motor Vehicles (DMVs) and the DMV.', []],
  ['spelled out name of several', 'a.md', '---\n---\nCreative Commons Attribution 4.0 (CC BY 4.0). Use CC BY.', []],
  ['marked with abbr', 'a.html', '<p>The <abbr title="General Services Administration">GSA</abbr> runs it.</p>', []],
  ['marked with the include', 'a.md', '---\n---\nThe {% include abbr.html a="GSA" %} runs it. The GSA is big.', []],
  ['include with an unknown key', 'a.md', '---\n---\nThe {% include abbr.html a="ZZQ" %} runs it.', ['error abbreviation']],
  ['allowlisted abbreviation', 'a.md', '---\n---\nRead the HTML and the PDF.', []],
  ['domain name is not an abbreviation', 'a.md', '---\n---\nGo to CA.gov today.', []],
  ['abbreviation as link text to its page', 'a.md', '---\n---\nWe map to [OCDS](/standards/ocds/).', []],
  ['parts of longer names', 'a.md', '---\n---\nABC-LD, GOV.UK and the MIT License.', []],
  ['abbreviation in code is skipped', 'a.md', '---\n---\nRun `GSA` here.', []],
  ['abbreviation in a quote is skipped', 'a.html', '<p><q>The GSA said so.</q></p>', []],
  ['abbreviation in curly quotes is skipped', 'a.md', '---\n---\nShe said, “The GSA runs it.”', []],
  ['contentLint false skips plain language', 'a.md', '---\ncontentLint: false\n---\nThe GSA runs it.', []],
  // Glossary words (3.1.3)
  ['glossary word not linked', 'a.md', '---\n---\nWe publish open data.', ['warn glossary-term']],
  ['glossary word linked with the include', 'a.md', '---\n---\nWe publish {% include term.html t="open-data" %}. More open data.', []],
  ['glossary word as link text', 'a.md', '---\n---\nWe publish [open data](/open-data/).', []],
  ['glossary word in a heading only', 'a.md', '---\n---\n## Open data', []],
  ['glossary word as a label', 'a.html', '<p>Schemas: 3</p>', []],
  ['glossary word as a list label', 'a.md', '---\n---\n* Design system: Bootstrap', []],
  ['glossary word inside a name', 'a.md', '---\n---\nHe founded Agile Government Leadership.', []],
  ['glossary word starting a sentence', 'a.md', '---\n---\nAgile methods help.', ['warn glossary-term']],
  ['schema.org is not the word schema', 'a.md', '---\n---\nWe use schema.org types.', []],
  ['link to an unknown glossary entry', 'a.md', '---\n---\nWe use [zzq](/glossary/#zzq).', ['error glossary-term']],
  ['include with an unknown slug', 'a.md', '---\n---\nWe use {% include term.html t="zzq" %}.', ['error glossary-term']],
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
