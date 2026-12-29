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
  // Frames and forms (4.1.2, 3.3.5, 3.3.6)
  ['frame with no title', 'a/index.html', page({ main: '<h1>T</h1><iframe src="https://x.org/embed"></iframe>' }), ['error frames']],
  ['frame with a title', 'a/index.html', page({ main: '<h1>T</h1><iframe title="Newsletter signup" src="https://x.org/embed"></iframe>' }), []],
  ['form that sends data', 'a/index.html', page({ main: '<h1>T</h1><form method="post" action="/send"><label for="m">Message <textarea id="m" aria-describedby="mh"></textarea></label><p id="mh">Up to 500 words.</p></form>' }), ['warn forms']],
  ['search form', 'a/index.html', page({ main: '<h1>T</h1><form action="/search/" method="get"><label for="q">Search</label><input type="search" id="q" name="q"></form>' }), []],
  ['embedded Google form', 'a/index.html', page({ main: '<h1>T</h1><iframe title="Suggestions" src="https://docs.google.com/forms/d/e/abc/viewform"></iframe>' }), ['warn forms']],
  ['field with no hint', 'a/index.html', page({ main: '<h1>T</h1><label for="z">ZIP code</label><input id="z" name="zip" autocomplete="postal-code">' }), ['warn field-help']],
  ['field with a hint', 'a/index.html', page({ main: '<h1>T</h1><label for="z">ZIP code</label><input id="z" name="zip" aria-describedby="zh"><p id="zh">5 digits.</p>' }), []],
  ['read-only copy field', 'a/index.html', page({ main: '<h1>T</h1><input type="text" readonly aria-label="ID">' }), []],
  // Media (1.2.1, 1.2.8)
  ['video with its transcript', 'a/index.html', page({ main: '<h1>T</h1><lite-youtube data-own-media videoid="abc-123"></lite-youtube><div class="accordion gf-transcript" data-transcript-for="abc-123"></div>' }), []],
  ['video with no transcript', 'a/index.html', page({ main: '<h1>T</h1><lite-youtube data-own-media videoid="abc-123"></lite-youtube>' }), ['error media']],
  ['video with another video\'s transcript', 'a/index.html', page({ main: '<h1>T</h1><lite-youtube data-own-media videoid="abc"></lite-youtube><lite-youtube data-own-media videoid="xyz"></lite-youtube><div class="accordion gf-transcript" data-transcript-for="abc"></div>' }), ['error media']],
  ['YouTube frame with no transcript', 'a/index.html', page({ main: '<h1>T</h1><iframe data-own-media title="V" src="https://www.youtube-nocookie.com/embed/abc?rel=0"></iframe>' }), ['error media']],
  ['feed video links to its transcript', 'a/index.html', page({ main: '<h1>T</h1><lite-youtube data-own-media videoid="abc" data-transcript-href="/d/#gf-transcript-abc-button"></lite-youtube><a href="/d/#gf-transcript-abc-button">Transcript</a>' }), []],
  ['lite-youtube playlist', 'a/index.html', page({ main: '<h1>T</h1><lite-youtube data-own-media videoid="videoseries?list=PL1"></lite-youtube>' }), ['error media']],
  ['YouTube playlist', 'a/index.html', page({ main: '<h1>T</h1><iframe data-own-media title="V" src="https://www.youtube.com/embed/videoseries?list=PL1"></iframe>' }), ['error media']],
  ['Vimeo with its transcript', 'a/index.html', page({ main: '<h1>T</h1><iframe data-own-media title="V" src="https://player.vimeo.com/video/42"></iframe><div class="accordion gf-transcript" data-transcript-for="42"></div>' }), []],
  ['audio with its transcript', 'a/index.html', page({ main: '<h1>T</h1><audio data-own-media controls><source src="/assets/audio/fedramp.mp3" type="audio/mpeg"></audio><div class="accordion gf-transcript" data-transcript-for="fedramp"></div>' }), []],
  ['audio with no transcript', 'a/index.html', page({ main: '<h1>T</h1><audio data-own-media controls src="/assets/audio/fedramp.mp3"></audio>' }), ['error media']],
  ['feed audio links to its transcript', 'a/index.html', page({ main: '<h1>T</h1><audio data-own-media src="/a/x.mp3" data-transcript-href="/x/#gf-transcript-x"></audio><a href="/x/#gf-transcript-x">Transcript</a>' }), []],
  ['feed audio with a missing link', 'a/index.html', page({ main: '<h1>T</h1><audio data-own-media src="/a/x.mp3" data-transcript-href="/x/#gf-transcript-x"></audio>' }), ['error media']],
  ['someone else\'s video needs no transcript', 'a/index.html', page({ main: '<h1>T</h1><lite-youtube videoid="abc"></lite-youtube>' }), []],
  ['unmarked audio needs no transcript', 'a/index.html', page({ main: '<h1>T</h1><audio controls src="/a/overview.mp3"></audio>' }), []],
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
  ['email field without autocomplete', 'a/index.html', page({ main: '<h1>T</h1><input type="email" name="email" aria-describedby="h">' }), ['error autocomplete']],
  ['name field with autocomplete', 'a/index.html', page({ main: '<h1>T</h1><input type="text" name="full-name" autocomplete="name" aria-describedby="h">' }), []],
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
