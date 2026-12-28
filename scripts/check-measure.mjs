#!/usr/bin/env node
// Reading layout check (WCAG AAA 1.4.8) for a built site. Run it from a
// site's folder while `npm run serve:a11y` is up: it reads the pages and
// port from that site's ramp-check.config.js.
//
//   node ../govfresh-ui/scripts/check-measure.mjs            (from the site)
//   node scripts/check-measure.mjs --site ../govfresh.github.io
//
// In each page's <main>, every block of text (an element with words of its
// own) is checked for:
// - Line length: no rendered line longer than 80 characters. Lines are
//   counted as the browser drew them, word by word, at a wide desktop
//   (1440px, Bootstrap's widest container), so the count is real characters,
//   not the `ch` unit the CSS uses.
// - Line spacing: at least 1.5 when the text wraps onto a second line.
//   Headings are titles, not paragraphs, so they keep their tighter spacing.
// - Centering: a centered block narrower than its parent sits in the middle
//   of it (the 80ch cap must not push centered text to the left).
// Tables, code and preformatted text keep their full width (1.4.8 covers
// blocks of text, not data). Exit 1 on any problem.

import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const siteArg = args.indexOf('--site');
const site = path.resolve(siteArg >= 0 ? args[siteArg + 1] : process.cwd());
const verbose = args.includes('--verbose');

const config = (await import(pathToFileURL(path.join(site, 'ramp-check.config.js')).href)).default;
const require = createRequire(path.join(site, 'package.json'));
const { chromium } = require('@playwright/test');

const MAX_CHARS = 80;
const MIN_LEADING = 1.5;

// Runs in the page. Returns the text blocks that break a rule.
function measure({ maxChars, minLeading }) {
  const main = document.querySelector('main');
  if (!main) return [];
  const skip = 'table, pre, code, kbd, samp, script, style, svg, canvas, .leaflet-container, .visually-hidden, [hidden], [aria-hidden="true"]';
  const isInline = (el) => /^inline/.test(getComputedStyle(el).display) || getComputedStyle(el).display === 'contents';
  const describe = (el) => {
    const cls = [...el.classList].slice(0, 2).map((c) => '.' + c).join('');
    let ctx = '';
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (p.id || p.classList.length) { ctx = p.id ? '#' + p.id : '.' + p.classList[0]; break; }
    }
    return `${el.tagName.toLowerCase()}${cls} in ${ctx || 'main'}`;
  };

  // Blocks: elements that are not inline and own at least one text node
  // with words (directly, or through inline children).
  const blocks = new Set();
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.nodeValue.trim()) continue;
    const parent = n.parentElement;
    if (!parent || parent.closest(skip)) continue;
    let block = parent;
    while (block !== main && isInline(block)) block = block.parentElement;
    const s = getComputedStyle(block);
    if (s.visibility === 'hidden' || s.display === 'none' || !block.getClientRects().length) continue;
    blocks.add(block);
  }

  const out = [];
  for (const block of blocks) {
    // Words of this block's own lines (not of nested blocks), by line.
    const lines = new Map();
    const tw = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      let owner = n.parentElement;
      while (owner !== block && isInline(owner)) owner = owner.parentElement;
      if (owner !== block || n.parentElement.closest(skip)) continue;
      const re = /\S+/g;
      let m;
      while ((m = re.exec(n.nodeValue))) {
        const r = document.createRange();
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        // A word broken across lines has two rects; give each line its part.
        const rects = [...r.getClientRects()].filter((x) => x.width > 0);
        rects.forEach((rect) => {
          const key = Math.round(rect.top + rect.height / 2);
          let line = [...lines.keys()].find((k) => Math.abs(k - key) < 4);
          if (line === undefined) { line = key; lines.set(line, []); }
          lines.get(line).push({ left: rect.left, len: Math.ceil(m[0].length / rects.length) });
        });
      }
    }
    if (!lines.size) continue;
    // A line's characters: its words plus one space between each.
    let longest = 0, sample = '';
    for (const words of lines.values()) {
      const chars = words.reduce((t, w) => t + w.len, 0) + words.length - 1;
      if (chars > longest) longest = chars;
    }
    const s = getComputedStyle(block);
    const fontSize = parseFloat(s.fontSize);
    const leading = s.lineHeight === 'normal' ? 1.2 : parseFloat(s.lineHeight) / fontSize;
    const text = block.textContent.trim().replace(/\s+/g, ' ');
    sample = text.slice(0, 50);
    if (longest > maxChars) out.push({ rule: 'line', kind: describe(block), value: longest, sample });
    const heading = block.matches('h1, h2, h3, h4, h5, h6, [role="heading"]');
    if (!heading && lines.size > 1 && leading < minLeading - 0.01) out.push({ rule: 'leading', kind: describe(block), value: Math.round(leading * 100) / 100, sample });
    // A centered block narrower than its parent should sit in its middle.
    // (A tooltip or badge placed over something is not in the flow.)
    if (s.textAlign === 'center' && block.parentElement && !/absolute|fixed/.test(s.position)) {
      const b = block.getBoundingClientRect();
      const ps = getComputedStyle(block.parentElement);
      const p = block.parentElement.getBoundingClientRect();
      const inner = { left: p.left + parseFloat(ps.paddingLeft), right: p.right - parseFloat(ps.paddingRight) };
      const gapL = b.left - inner.left, gapR = inner.right - b.right;
      if (ps.display !== 'flex' && ps.display !== 'grid' && Math.abs(gapL - gapR) > 8) {
        out.push({ rule: 'center', kind: describe(block), value: Math.round(gapR - gapL), sample });
      }
    }
  }
  return out;
}

const viewports = [
  { name: 'wide', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
];
const browser = await chromium.launch();
const found = new Map(); // rule+kind -> { worst, sample, count, pages:Set, views:Set }
for (const vp of viewports) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, colorScheme: 'light', reducedMotion: 'reduce' });
  const page = await context.newPage();
  if (config.setup) await config.setup(page);
  for (const p of config.pages) {
    await page.goto(config.baseURL + p, { waitUntil: 'networkidle' });
    for (const t of await page.evaluate(measure, { maxChars: MAX_CHARS, minLeading: MIN_LEADING })) {
      const key = `${t.rule} ${t.kind}`;
      const f = found.get(key) || { ...t, count: 0, pages: new Set(), views: new Set() };
      const worse = t.rule === 'leading' ? t.value < f.value : Math.abs(t.value) > Math.abs(f.value);
      if (worse) Object.assign(f, { value: t.value, sample: t.sample, page: p });
      f.page ||= p;
      f.count++; f.pages.add(p); f.views.add(vp.name);
      found.set(key, f);
    }
  }
  await context.close();
}
await browser.close();

const name = path.basename(site);
const what = {
  line: (v) => `line of ${v} characters (max ${MAX_CHARS})`,
  leading: (v) => `line spacing ${v} (min ${MIN_LEADING})`,
  center: (v) => `centered text ${v}px off center`,
};
for (const f of found.values()) {
  const pages = [...f.pages];
  console.log(`✘ ${f.kind}: ${what[f.rule](f.value)}, ${f.count}x, "${f.sample}" on ${f.page} (${[...f.views].join(', ')}; ${pages.length} page${pages.length === 1 ? '' : 's'})${verbose ? ': ' + pages.join(' ') : ''}`);
}
if (found.size) {
  console.log(`\ncheck-measure ${name}: ${found.size} kind${found.size === 1 ? '' : 's'} of text block break the reading layout`);
  process.exit(1);
}
console.log(`check-measure ${name} passed: ${config.pages.length} pages, wide and phone, lines at most ${MAX_CHARS} characters, line spacing ${MIN_LEADING} or more, centered text centered`);
