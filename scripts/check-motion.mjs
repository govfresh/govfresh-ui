#!/usr/bin/env node
// Motion and timing check (WCAG 2.2.2, AAA 2.2.3, 2.2.4 and 2.3.3) for a
// built site. Run it from a site's folder while `npm run serve:a11y` is up:
// it reads the pages and port from that site's ramp-check.config.js.
//
//   node ../govfresh-ui/scripts/check-motion.mjs            (from the site)
//   node scripts/check-motion.mjs --site ../govfresh.github.io
//   node ../govfresh-ui/scripts/check-motion.mjs --page /some/post/   (more pages)
//
// On every page, with motion allowed, it fails:
// - an animated image (GIF with more than one frame, animated PNG or WebP):
//   it moves on its own with no way to pause it;
// - autoplaying video or audio, <marquee> or <blink>;
// - a CSS or script animation that loops forever or runs past 5 seconds;
// - anything on the page that changes on its own in the 6 seconds after it
//   loads, with no one touching it (a ticker, carousel or timed update).
// With reduced motion set, it also fails any animation or transition still
// running once the page has loaded.
// Desktop width (1280), light theme. Exit 1 on any problem.

import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const siteArg = args.indexOf('--site');
const site = path.resolve(siteArg >= 0 ? args[siteArg + 1] : process.cwd());

const config = (await import(pathToFileURL(path.join(site, 'ramp-check.config.js')).href)).default;
const pages = [...config.pages, ...args.flatMap((a, i) => (a === '--page' ? [args[i + 1]] : []))];
const require = createRequire(path.join(site, 'package.json'));
const { chromium } = require('@playwright/test');

const WATCH_MS = 6000;

// Frame count from the file's own bytes. GIF: count image descriptors
// (0x2C) after the blocks before them; APNG: an acTL chunk; WebP: ANIM.
function animated(buf) {
  if (buf.length < 16) return false;
  const ascii = (a, b) => buf.toString('latin1', a, b);
  if (ascii(0, 3) === 'GIF') {
    let i = 13;
    if (buf[10] & 0x80) i += 3 * (1 << ((buf[10] & 7) + 1));
    let frames = 0;
    while (i < buf.length) {
      const b = buf[i];
      if (b === 0x3B) break; // trailer
      if (b === 0x21) { // extension: label, then sub-blocks
        i += 2;
        while (i < buf.length && buf[i]) i += buf[i] + 1;
        i++;
      } else if (b === 0x2C) { // image
        if (++frames > 1) return true;
        const packed = buf[i + 9];
        i += 10;
        if (packed & 0x80) i += 3 * (1 << ((packed & 7) + 1));
        i++; // LZW minimum code size
        while (i < buf.length && buf[i]) i += buf[i] + 1;
        i++;
      } else break;
    }
    return false;
  }
  if (buf.readUInt32BE(0) === 0x89504e47) {
    for (let i = 8; i + 8 <= buf.length;) {
      const len = buf.readUInt32BE(i), type = ascii(i + 4, i + 8);
      if (type === 'acTL') return true;
      if (type === 'IDAT') return false;
      i += 12 + len;
    }
    return false;
  }
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return buf.includes('ANIM', 12, 'latin1');
  return false;
}

// Runs in the page: motion that starts on its own.
function scan() {
  const out = [];
  const name = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    else if (el.classList?.length) s += '.' + [...el.classList].slice(0, 2).join('.');
    return s;
  };
  for (const m of document.querySelectorAll('video[autoplay], audio[autoplay]')) out.push(`autoplay: ${name(m)}`);
  for (const m of document.querySelectorAll('marquee, blink')) out.push(`moving text: <${m.tagName.toLowerCase()}>`);
  for (const a of document.getAnimations()) {
    if (a.playState !== 'running') continue;
    const t = a.effect?.getComputedTiming?.() || {};
    if (t.iterations === Infinity || t.endTime > 5000) {
      out.push(`animation ${a.animationName || a.transitionProperty || a.id || ''} on ${name(a.effect.target)}: ${t.iterations === Infinity ? 'loops forever' : Math.round(t.endTime / 1000) + 's'}`);
    }
  }
  return out;
}

function running() {
  return document.getAnimations().filter((a) => a.playState === 'running').map((a) => {
    const el = a.effect?.target;
    return `${a.animationName || a.transitionProperty || 'animation'} on ${el ? el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '') : '?'}`;
  });
}

// Runs in the page: what changes on its own while no one touches it.
function watch(ms) {
  return new Promise((done) => {
    const seen = new Map();
    const o = new MutationObserver((list) => {
      for (const m of list) {
        const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (!el || !el.isConnected) continue;
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height && m.type !== 'childList') continue; // nothing seen
        const key = el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.classList.length ? '.' + el.classList[0] : '') + ` (${m.type}${m.attributeName ? ' ' + m.attributeName : ''})`;
        seen.set(key, (seen.get(key) || 0) + 1);
      }
    });
    o.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    setTimeout(() => { o.disconnect(); done([...seen].map(([k, n]) => `${k} x${n}`)); }, ms);
  });
}

const browser = await chromium.launch();
const problems = [];
const images = new Map(); // url -> animated?

for (const motion of ['no-preference', 'reduce']) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'light', reducedMotion: motion });
  const page = await context.newPage();
  if (config.setup) await config.setup(page);
  for (const p of pages) {
    await page.goto(config.baseURL + p, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    if (motion === 'reduce') {
      for (const r of await page.evaluate(running)) problems.push(`${p}: still moving under reduced motion: ${r}`);
      continue;
    }
    for (const r of await page.evaluate(scan)) problems.push(`${p}: ${r}`);
    const srcs = await page.evaluate(() => [...new Set([...document.images].map((i) => i.currentSrc || i.src).filter(Boolean))]);
    for (const src of srcs) {
      if (!src.startsWith(config.baseURL)) continue; // only the site's own files
      if (!images.has(src)) {
        const res = await page.request.get(src).catch(() => null);
        images.set(src, res && res.ok() ? animated(await res.body()) : false);
      }
      if (images.get(src)) problems.push(`${p}: animated image ${src.slice(config.baseURL.length)}`);
    }
    for (const c of await page.evaluate(watch, WATCH_MS)) problems.push(`${p}: changed on its own: ${c}`);
  }
  await context.close();
}
await browser.close();

const name = path.basename(site);
for (const pr of problems) console.log(`✘ ${pr}`);
if (problems.length) {
  console.log(`\ncheck-motion ${name}: ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
  process.exit(1);
}
console.log(`check-motion ${name} passed: ${pages.length} pages; no animated images, autoplay or endless animation, nothing changes on its own for ${WATCH_MS / 1000}s, nothing moving under reduced motion`);
