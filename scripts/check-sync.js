#!/usr/bin/env node
// Reports drift between govfresh-ui's shared files and each consumer site's own
// vendored copy, and (with --write) re-vendors them. govfresh-ui has no build
// step, so nothing else catches a consumer falling behind after an govfresh-ui
// edit.
// Adapted from scangov/components/scripts/check-sync.js.
// Run: node scripts/check-sync.js          (report drift, exit 1 if any)
//      node scripts/check-sync.js --write  (overwrite drifted/missing consumer files from govfresh-ui)

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const write = process.argv.includes('--write');

// fontsPrefix: what gf-theme.css's `../vendor/fonts/` becomes in that
// consumer (SYNCING.md). partials: whether the consumer vendors all of
// includes/ + layouts/. schemaGov vendors only the includeOnly subset (its
// head/js/style includes are its own).
const consumers = [
  { name: 'lukefretwell', dir: path.join(root, '..', '..', 'lukefretwell', 'lukefretwell.github.io'), fontsPrefix: '/assets/fonts/', partials: true },
  { name: 'govfresh', dir: path.join(root, '..', '..', 'govfresh', 'govfresh.github.io'), fontsPrefix: '/assets/fonts/', partials: true },
  // schemaGov is Eleventy: static assets live in public/, templates in its
  // root. It renders these includes with Liquid (setLiquidOptions
  // jekyllInclude), so they are vendored byte-identical — never hand-ported.
  { name: 'schemaGov', dir: path.join(root, '..', '..', 'govfresh', 'schemaGov', 'public'), siteRoot: path.join(root, '..', '..', 'govfresh', 'schemaGov'), fontsPrefix: 'fonts/', partials: false,
    includeOnly: ['nav.html', 'breadcrumb.html', 'footer.html', 'footer-nav.html', 'cta-banner.html', 'favicon.html', 'site-search.html', 'abbr.html', 'term.html', 'glossary.html'] },
  // southern-unionists is being archived (2026-12-28): no longer re-vendored.
];

// sourcePath is relative to govfresh-ui; consumerPath is relative to the consumer
// root (its public/ dir for schemaGov). Everything vendored lives under
// assets/gf-ui/ except js/analytics.js, toc-active.js, theme.js and
// favicon/site.webmanifest, which sit beside each consumer's own scripts and
// favicons — see SYNCING.md.
const trackedFiles = [
  { sourcePath: 'theme/gf-theme.css', consumerPath: 'assets/gf-ui/gf-theme.css', fonts: true },
  { sourcePath: 'theme/gf-components.css', consumerPath: 'assets/gf-ui/gf-components.css' },
  { sourcePath: 'vendor/bootstrap.min.css', consumerPath: 'assets/gf-ui/bootstrap.min.css' },
  { sourcePath: 'vendor/bootstrap.bundle.min.js', consumerPath: 'assets/gf-ui/bootstrap.bundle.min.js' },
  { sourcePath: 'js/cta-banner.js', consumerPath: 'assets/gf-ui/cta-banner.js' },
  { sourcePath: 'js/share.js', consumerPath: 'assets/gf-ui/share.js' },
  { sourcePath: 'js/leaflet-map.js', consumerPath: 'assets/gf-ui/leaflet-map.js' },
  { sourcePath: 'js/bar-chart.js', consumerPath: 'assets/gf-ui/bar-chart.js' },
  { sourcePath: 'js/site-search.js', consumerPath: 'assets/gf-ui/site-search.js' },
  // Third-party libraries, tracked only in consumers that have copied them.
  ...['leaflet/leaflet.js', 'leaflet/leaflet.js.map', 'leaflet/leaflet.css', 'leaflet/LICENSE',
    'leaflet/images/layers.png', 'leaflet/images/layers-2x.png', 'leaflet/images/marker-icon.png',
    'leaflet/images/marker-icon-2x.png', 'leaflet/images/marker-shadow.png',
    'chartjs/chart.umd.min.js', 'chartjs/chart.umd.min.js.map', 'chartjs/LICENSE.md', 'chartjs/LICENSE-kurkle-color.md',
    'lite-yt-embed/lite-yt-embed.js', 'lite-yt-embed/lite-yt-embed.css']
    .filter((file) => existsSync(path.join(root, 'vendor', file)))
    .map((file) => ({ sourcePath: `vendor/${file}`, consumerPath: `assets/gf-ui/${file}` })),
  { sourcePath: 'js/analytics.js', consumerPath: 'js/analytics.js', partialsOnly: true },
  { sourcePath: 'js/toc-active.js', consumerPath: 'js/toc-active.js', partialsOnly: true },
  { sourcePath: 'js/toc-active.js', consumerPath: 'assets/gf-ui/toc-active.js', partialsOff: true },
  { sourcePath: 'js/copy-field.js', consumerPath: 'assets/gf-ui/copy-field.js', partialsOff: true },
  { sourcePath: 'js/theme.js', consumerPath: 'js/theme.js' },
  { sourcePath: 'favicon/site.webmanifest', consumerPath: 'assets/img/favicon/site.webmanifest', partialsOnly: true },
  { sourcePath: 'data/services.json', consumerPath: '_data/services.json', partialsOnly: true },
  { sourcePath: 'data/icon_presets.json', consumerPath: '_data/icon_presets.json' },
  // Plain language word lists (WCAG 3.1.3, 3.1.4): read by abbr.html,
  // term.html, glossary.html and the content lint.
  { sourcePath: 'data/abbreviations.json', consumerPath: '_data/abbreviations.json', addIfMissing: true },
  { sourcePath: 'data/glossary.json', consumerPath: '_data/glossary.json', addIfMissing: true },
  { sourcePath: 'robots.txt', consumerPath: 'robots.txt', partialsOnly: true },
  { sourcePath: 'vendor/icons/arrow-up-right-from-square.svg', consumerPath: 'assets/img/icons/arrow-up-right-from-square.svg' },
  // Build tooling, not a served asset: lives in the site's root (siteRoot),
  // never in schemaGov's public/. Every site runs ramp-check with it.
  { sourcePath: 'scripts/gf-serve-site.mjs', consumerPath: 'scripts/gf-serve-site.mjs', siteRoot: true, addIfMissing: true },
  // Every site lints its own content with it (npm run lint:content).
  { sourcePath: 'scripts/check-content.mjs', consumerPath: 'scripts/check-content.mjs', siteRoot: true, addIfMissing: true },
  // And checks its built pages with this one (npm run lint:structure).
  { sourcePath: 'scripts/check-structure.mjs', consumerPath: 'scripts/check-structure.mjs', siteRoot: true, addIfMissing: true },
];

// includes/ and layouts/ are Jekyll partials vendored 1:1 by filename —
// every file is tracked automatically.
const trackedDirs = [
  { sourceDir: 'includes', consumerDir: '_includes' },
  { sourceDir: 'layouts', consumerDir: '_layouts' },
];

// gf-theme.css's @font-face rules point at ../vendor/fonts/... (correct
// relative to govfresh-ui's own theme/ folder); each consumer serves fonts from
// its own location (SYNCING.md). Expected substitution, not drift.
function applyFonts(content, consumer) {
  return content.replaceAll('../vendor/fonts/', consumer.fontsPrefix);
}

let outOfSync = 0;
let checked = 0;

function compare(relSource, sourceBuf, consumer, consumerFullPath, addIfMissing = false) {
  const name = consumer.name;
  const exists = existsSync(consumerFullPath);
  // Not vendored yet isn't drift — unless re-vendoring, where we add it
  // only for files a consumer already opted into by existing.
  if (!exists) {
    // A new shared include/layout is meant for every partials consumer;
    // --write adds it. (Plain check never fails on a missing file.)
    if (write && addIfMissing) {
      mkdirSync(path.dirname(consumerFullPath), { recursive: true });
      writeFileSync(consumerFullPath, sourceBuf);
      console.log(`ADDED: ${relSource} in ${name}`);
    }
    return;
  }
  checked++;
  if (Buffer.compare(readFileSync(consumerFullPath), sourceBuf) === 0) return;
  outOfSync++;
  if (write) {
    mkdirSync(path.dirname(consumerFullPath), { recursive: true });
    writeFileSync(consumerFullPath, sourceBuf);
    console.log(`UPDATED: ${relSource} in ${name}`);
  } else {
    console.log(`OUT OF SYNC: ${relSource} in ${name}`);
  }
}

for (const consumer of consumers) {
  // A registered consumer that has not vendored the bundle yet is left alone:
  // its own same-named includes are not drift, and --write must not replace
  // them before the site is ready.
  if (!existsSync(path.join(consumer.dir, 'assets', 'gf-ui'))) {
    console.log(`SKIPPED: ${consumer.name} has no assets/gf-ui/ folder`);
    continue;
  }
  for (const f of trackedFiles) {
    if (f.partialsOnly && !consumer.partials) continue;
    if (f.partialsOff && consumer.partials) continue;
    let buf = readFileSync(path.join(root, f.sourcePath));
    if (f.fonts) buf = Buffer.from(applyFonts(buf.toString('utf8'), consumer));
    const base = f.siteRoot || f.consumerPath.startsWith('_') ? (consumer.siteRoot ?? consumer.dir) : consumer.dir;
    compare(f.sourcePath, buf, consumer, path.join(base, f.consumerPath), f.addIfMissing);
  }
  if (!consumer.partials && !consumer.includeOnly) continue;
  for (const { sourceDir, consumerDir } of trackedDirs) {
    if (!consumer.partials && sourceDir !== 'includes') continue;
    for (const file of readdirSync(path.join(root, sourceDir)).filter((n) => n.endsWith('.html') && (!consumer.includeOnly || consumer.includeOnly.includes(n)))) {
      compare(`${sourceDir}/${file}`, readFileSync(path.join(root, sourceDir, file)), consumer, path.join(consumer.siteRoot ?? consumer.dir, consumerDir, file), true);
    }
  }
}

// Palette lint: body colors, dark palette and the shared content rules
// live only in govfresh-ui. A site stylesheet redefining them is how the three
// sites drifted apart before.
const forbidden = [/--bs-body-bg\s*:/, /--bs-body-color\s*:/, /--site-link-visited\s*:/, /^\s*(main )?a:visited\s*\{/m, /^blockquote\s*\{/m, /\.author-link\s*[,{]/, /\.toc-link/];
let lintFails = 0;
for (const consumer of consumers) {
  for (const css of ['css/style.css']) {
    const full = path.join(consumer.dir, css);
    if (!existsSync(full)) continue;
    const text = readFileSync(full, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const re of forbidden) {
      if (re.test(text)) { lintFails++; console.log(`LINT: ${consumer.name}/${css} redefines a shared govfresh-ui rule: ${re}`); }
    }
  }
}
if (lintFails) outOfSync += lintFails;

if (checked === 0) {
  console.log('check-sync: no consumer has vendored govfresh-ui yet — nothing to check.');
} else if (outOfSync === 0) {
  console.log(`check-sync: all ${checked} file/repo pairs in sync.`);
} else if (write) {
  console.log(`check-sync: re-vendored ${outOfSync} of ${checked} file/repo pairs.`);
} else {
  console.log(`check-sync: ${outOfSync} of ${checked} file/repo pairs out of sync. Run with --write to re-vendor.`);
  process.exit(1);
}
