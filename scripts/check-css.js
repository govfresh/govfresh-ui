#!/usr/bin/env node
// Reading-layout lint (WCAG AAA 1.4.8): no justified text in the shared CSS,
// includes or layouts. Justified text leaves uneven gaps between words that
// make lines hard to read. Ported from scangov/components' scripts/check-css.js.
// Run: node scripts/check-css.js [file ...]

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const inDir = (dir, ext) => readdirSync(path.join(root, dir)).filter((f) => f.endsWith(ext)).map((f) => path.join(root, dir, f));
const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : [...inDir('theme', '.css'), ...inDir('includes', '.html'), ...inDir('layouts', '.html')];

let failures = 0;
for (const file of files) {
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    if (/text-align\s*:\s*justify|\btext-justify\b/i.test(line)) {
      failures++;
      console.log(`✘ ${path.relative(root, file)}:${i + 1}: justified text (AAA 1.4.8)`);
    }
  });
}

if (failures) {
  console.log(`\ncheck-css: ${failures} problem${failures === 1 ? '' : 's'}`);
  process.exit(1);
}
console.log(`check-css passed: ${files.length} files, no justified text`);
