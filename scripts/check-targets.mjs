#!/usr/bin/env node
// Target size check (WCAG AAA 2.5.5) and reflow at 320px (1.4.10) for a
// built site. ramp-check covers the 24px floor (2.5.8) but not 44px, so this
// fills that gap. Run it from a site's folder while `npm run serve:a11y` is
// up: it reads the pages and port from that site's ramp-check.config.js.
//
//   node ../govfresh-ui/scripts/check-targets.mjs            (from the site)
//   node scripts/check-targets.mjs --site ../govfresh.github.io
//
// Every visible link, button and field must be at
// least 44 by 44 CSS px, except where 2.5.5 allows less:
// - Inline: a link that sits in a run of text (other words in the same
//   block), such as a link inside a sentence.
// - Equivalent: map pins, whose places are also in the "List of places"
//   table under the map.
// A box focusable only to scroll it (a code block with tabindex) is not a
// pointer target, so it is not checked.
// A stretched link is measured as the box its ::after covers (the whole
// card), since that is what takes the click. Checked at phone (390) and desktop (1280) widths,
// light theme; the 320px pass reports any page wider than the screen.
// Exit 1 on any problem.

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

const MIN = 44;
const viewports = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1280, height: 900 },
];

// Runs in the page. Returns the targets under MIN that no exception covers.
function measure(min) {
  const sel = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"]';
  const isBlock = (el) => !/^inline/.test(getComputedStyle(el).display) && getComputedStyle(el).display !== 'contents';
  const hidden = (el) => {
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none') return true;
    if (el.closest('[hidden], [aria-hidden="true"], [inert]')) return true;
    const r = el.getBoundingClientRect();
    return r.width <= 1 || r.height <= 1; // visually-hidden (skip link until focused)
  };
  // The text of a node with this element's own text left out.
  const otherText = (block, el) => {
    let text = '';
    const walk = (n) => {
      if (n === el) return;
      if (n.nodeType === 3) text += n.nodeValue;
      // Other links and buttons are targets, not the words around one.
      // A block of its own (a card's description under its title) is not
      // the line the link sits in.
      else if (n.nodeType === 1 && !n.matches('a, button, .visually-hidden') && /^inline/.test(getComputedStyle(n).display)) n.childNodes.forEach(walk);
    };
    block.childNodes.forEach(walk);
    return text.replace(/[\s|·•,/–—-]+/g, '');
  };
  const describe = (el) => {
    const cls = [...el.classList].slice(0, 3).map((c) => '.' + c).join('');
    const label = (el.getAttribute('aria-label') || el.textContent || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    let ctx = '';
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (p.id || p.classList.length) { ctx = p.id ? '#' + p.id : '.' + p.classList[0]; break; }
    }
    return { kind: `${el.tagName.toLowerCase()}${cls} in ${ctx || 'body'}`, label };
  };

  const out = [];
  for (const el of document.querySelectorAll(sel)) {
    if (hidden(el)) continue;
    if (el.closest('.leaflet-marker-pane')) continue; // Equivalent: list of places
    // An inline link's own box is one line of text; an image inside it is
    // what people press, so measure the two together.
    let box = el.getBoundingClientRect();
    for (const child of el.querySelectorAll('img, svg, picture')) {
      const c = child.getBoundingClientRect();
      if (!c.width) continue;
      const left = Math.min(box.left, c.left), top = Math.min(box.top, c.top);
      box = { left, top, right: Math.max(box.right, c.right), bottom: Math.max(box.bottom, c.bottom) };
      box.width = box.right - left; box.height = box.bottom - top;
    }
    // A stretched link (.stretched-link, or .card-link in a card) lays an
    // ::after over its nearest positioned ancestor: that box takes the click.
    const after = getComputedStyle(el, '::after');
    if (after.content !== 'none' && after.position === 'absolute' && el.offsetParent) {
      const cover = el.offsetParent.getBoundingClientRect();
      if (cover.width * cover.height > box.width * box.height) box = cover;
    }
    // A checkbox or radio is pressed through its label too.
    if (el.matches('input[type="checkbox"], input[type="radio"]') && el.labels?.length) {
      const l = el.labels[0].getBoundingClientRect();
      const left = Math.min(box.left, l.left), right = Math.max(box.right, l.right);
      const top = Math.min(box.top, l.top), bottom = Math.max(box.bottom, l.bottom);
      box = { width: right - left, height: bottom - top };
    }
    if (box.width >= min - 0.5 && box.height >= min - 0.5) continue;
    // Inline exception: a link in a run of text (other words in its block).
    if (el.tagName === 'A' && /^inline/.test(getComputedStyle(el).display)) {
      let block = el.parentElement;
      while (block && !isBlock(block)) block = block.parentElement;
      if (block && otherText(block, el).length) continue;
    }
    out.push({ ...describe(el), w: Math.round(box.width), h: Math.round(box.height) });
  }
  return out;
}

const browser = await chromium.launch();
const found = new Map(); // kind -> { w, h, label, count, pages:Set, views:Set }
const reflow = [];
let checked = 0;

for (const vp of viewports) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, colorScheme: 'light', reducedMotion: 'reduce' });
  const page = await context.newPage();
  if (config.setup) await config.setup(page);
  for (const p of config.pages) {
    await page.goto(config.baseURL + p, { waitUntil: 'networkidle' });
    for (const t of await page.evaluate(measure, MIN)) {
      const f = found.get(t.kind) || { w: t.w, h: t.h, label: t.label, count: 0, pages: new Set(), views: new Set() };
      if (t.h < f.h || t.w < f.w) Object.assign(f, { w: t.w, h: t.h, label: t.label, page: p });
      f.page ||= p;
      f.count++; f.pages.add(p); f.views.add(vp.name);
      found.set(t.kind, f);
    }
    checked++;
  }
  await context.close();
}

// Reflow: no sideways scroll at 320px.
{
  const context = await browser.newContext({ viewport: { width: 320, height: 640 }, colorScheme: 'light', reducedMotion: 'reduce' });
  const page = await context.newPage();
  if (config.setup) await config.setup(page);
  for (const p of config.pages) {
    await page.goto(config.baseURL + p, { waitUntil: 'networkidle' });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    if (wide > 320) reflow.push(`${p}: ${wide}px wide`);
  }
  await context.close();
}
await browser.close();

const name = path.basename(site);
for (const [kind, f] of found) {
  const pages = [...f.pages];
  console.log(`✘ ${kind}: ${f.count}x, smallest ${f.w}x${f.h} "${f.label}" on ${f.page} (${[...f.views].join(', ')}; ${pages.length} page${pages.length === 1 ? '' : 's'})${verbose ? ': ' + pages.join(' ') : ''}`);
}
for (const r of reflow) console.log(`✘ reflow at 320px: ${r}`);

if (found.size || reflow.length) {
  const total = [...found.values()].reduce((n, f) => n + f.count, 0);
  console.log(`\ncheck-targets ${name}: ${total} target${total === 1 ? '' : 's'} (${found.size} kinds) under ${MIN}px, ${reflow.length} page${reflow.length === 1 ? '' : 's'} too wide at 320px`);
  process.exit(1);
}
console.log(`check-targets ${name} passed: ${config.pages.length} pages, phone and desktop, every target ${MIN}px or an allowed exception; no sideways scroll at 320px`);
