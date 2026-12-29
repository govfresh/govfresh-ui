# WCAG 2.2 AAA: as much as we can

Meet as many WCAG 2.2 AAA success criteria as we can across govfresh-ui and every site that uses it, using code and automated checks only. Hand testing (screen readers, phones) is out of scope here. AA stays the floor: no change may break it.

Modeled on ScanGov's plan (`scangov/components/docs/plans/wcag-aaa.md`), which has finished its color, focus, target, layout and motion steps and is now on links, structure and plain language. Same step order and numbering, so the two plans can be read side by side. Where ScanGov already built a tool or rule, copy its approach instead of inventing a new one.

Repos: govfresh-ui (source of shared CSS, includes, layouts, JS), govfresh.github.io, lukefretwell.github.io, schemaGov, southern-unionists, govfresh-standards (the policy).

Decisions (2026-12-28):

- Darken the light brand blue from `#0050d8` to about `#0049c6` to reach 7:1, even though every site looks a little darker.
- Links open in the same tab: remove `target="_blank"` rather than add a note.
- Use ramp-check on each site (the tool ScanGov uses), alongside the Python axe tests for components.

## Today

- Tests: each component in `tests/` has a Python Playwright test that runs axe with the AA tags. No site runs a whole-site check. No contrast script. No AAA tags.
- `gf-components.css` already has a reduced-motion rule (turns off transitions and animations), a forced-colors rule, 24px link rows, 44px nav links and toggler, and `scroll-margin-top` on headings.
- `bar-chart.js` already turns off Chart.js animation under reduced motion.
- `media-transcript.html` already gives video and audio a transcript (1.2.8 starts here).
- The leaflet map already has a "List of places" table as the non-map way in.
- lukefretwell.github.io runs PurgeCSS after build. ScanGov found PurgeCSS drops a bare `:focus-visible` rule; check for the same here.
- Focus rings are 2px (`0.125rem`) on the toggler, accordion, transcript and others. ScanGov moved to 3px.
- `target="_blank"` in `share.html`, `link-list.html`, `news.html` and `layouts/work.html`.
- Contrast against 7:1 (AAA text):
  - Light link and primary `#0050d8` on white: 6.69. Fails.
  - Light visited `#5942d2`: 6.70. Fails.
  - Light secondary `#565c65`: 6.74. Fails.
  - Dark link and primary `#4a90e2` on `#1a1a1a`: 5.29. Fails.
  - Dark visited `#a093f7`: 6.64. Fails.
  - White on the dark primary button `#4a90e2` would be 3.29, but no shared button uses it: `.btn` is body text on a body-colored fill (16:1).
  - Code `--code-generic-inserted` and `--code-class-function` `#678cb1` on black: 5.96. Fails.
  - Body text, dark secondary, the other code colors: pass.
  - Field borders (`#767676` light 4.54, `#8c8c8c` dark 5.18) are non-text and pass 3:1.
  - Bootstrap defaults gf-ui did not override, found by `check-contrast.js` (2026-12-28): dark link on Bootstrap's dark secondary and tertiary backgrounds (3.49, 4.05) failed AA (fixed in Step 1b). Below AAA: light code pink `#d63384` (4.50), form valid and invalid colors (4.53), gray badges `.text-bg-secondary` (4.69), dark highlight (6.14).

## Out of scope (needs people or production work)

- 1.2.6 Sign language, 1.2.7 Extended audio description: video production.
- 1.2.9 Live audio, 1.4.7 Background audio: no live or mixed audio on the sites.
- 3.1.6 Pronunciation: no words need it today.
- 2.2.5, 2.2.6, 3.3.9 (ScanGov's Step 12): no site has sign-in or sessions. Recorded as "not applicable" in Step 13.
- Screen reader, phone and zoom checks by hand.

## Step 1: Test bar first (govfresh-ui, all sites)

Built on the `wcag-aaa-tests` branches in govfresh-ui and all four sites (2026-12-28); not yet merged.

- [x] Shared axe helper `tests/a11y.py`: A and AA fail; `wcag2aaa` findings print as warnings, and fail with `AAA=1`. All component tests use it; site-search got axe runs for the first time (box, no results, results page, failed load, light, dark, phone).
- [x] Ran every component test with AAA on. Starting list: enhanced contrast only (link blue, secondary text, the map's attribution links), in 24 states across the 4 tests. Not committed as a baseline.
- [x] ramp-check in each site (`ramp-check.config.js`, `a11y-allowlist.json`, `npm run serve:a11y`, `npm run a11y`), a page per layout, light and dark, phone and desktop, reduced motion, `policy: "wcag22-aa"`, analytics blocked. Test ports: govfresh 8090, lukefretwell 8091, southern-unionists 8092, schemaGov 8093. The built site is served by `scripts/gf-serve-site.mjs`, a shared file vendored by `check-sync.js`. Jekyll sites exclude the test files, `package.json` and `node_modules` from the build (govfresh.github.io used to publish its `node_modules`).
- [x] `scripts/check-contrast.js`: reads Bootstrap's own tokens, then gf-theme.css, light and dark; text fails below 4.5:1 and warns below 7:1 (`--aaa` makes 7:1 fail); non-text 3:1.
- [x] `scripts/check-css.js` (no justified text).
- [x] `package.json` (axe-core only), `npm run lint`, `npm run test:components` (`scripts/test-components.sh`, port 8095), and `.github/workflows/check.yml` running both.
- [ ] Optional: run ramp-check in each site's CI (the sites deploy with GitHub Pages; ScanGov runs it in its deploy workflow).

## Step 1b: Fix the AA failures the new checks find (govfresh-ui, then sync)

Built on the `wcag-aaa-tests` branches (2026-12-28). Every fix in a shared file is in govfresh-ui and synced with `check-sync.js`.

- [x] Dark shaded backgrounds: Bootstrap's dark `--bs-secondary-bg` and `--bs-tertiary-bg` (`#343a40`, `#2b3035`) left the link blue at 3.49 and 4.05; gf-theme.css now sets `#212121` and `#1e1e1e` (4.9 and 5.1).
- [x] CTA banner: hidden with `visibility: hidden` (not only opacity and `tabindex="-1"`), so its links leave the tab order and the accessibility tree while hidden, and are reachable when shown (2.1.1). `html:has(#cta-banner)` gets `scroll-padding-bottom` so focused content scrolls clear of it (2.4.11).
- [x] Sticky table of contents: capped to the screen height (above the banner when there is one) and scrolls inside itself; long ones used to run off the bottom where focused links were hidden (2.4.11).
- [x] Card links: the ring stays on the whole card, and the link text now also underlines on focus, so the focused link itself changes (2.4.7).
- [x] Skip link: every `<main id="main-content">` has `tabindex="-1"`, so the skip link moves focus into it on every layout (2.4.1).
- [x] Map (leaflet-map.js): "List of places" heading is one level below the heading before the map (1.3.1); a focused pin outside the visible map pans into view (2.1.1, 2.4.7); zoom buttons' text in rem, not Leaflet's px (1.4.4).
- [x] Bar chart: canvas capped at its container's width while Chart.js catches up on resize (1.4.10).
- [x] Contact links (`icon-line`): 24px tall targets (2.5.8).
- [x] YouTube: new shared `includes/youtube.html` with lite-youtube-embed copied from ScanGov (`vendor/lite-yt-embed/`): a poster and one named play button, no YouTube frame until play. YouTube's own player failed ARIA and button-name checks inside its frame. govfresh.github.io uses it for page videos, the latest feed and three Signal posts (which had generic "YouTube video player" titles).
- [x] govfresh.github.io only: Plyr audio player focus ring in the link color (its fallback was the page color) and `:focus-visible` rings; Plyr text sizes in rem (1.4.4, 2.4.7). Dark DM answer bubbles `#262626` (link 4.6:1, was 4.36).
- [x] schemaGov only: markdown code blocks and table wrappers get `tabindex="0"` so keyboard users can scroll them (2.1.1).
- [x] Config: `/events/` on govfresh.github.io is a redirect to the live home page, so it left the scanned pages; schemaGov's `/examples/` page was a leftover file from an old build.
- [x] Browser tests for every fix: new `tests/cta-banner/` and `tests/youtube/`, more checks in `tests/leaflet-map/`.
- [x] CTA banner race: the banner script measures the footer on each update and on focus, instead of waiting for an IntersectionObserver callback, so a footer link focused by Tab is never under the banner (2.4.11).

Result of the last full run (2026-12-28): all 4 sites pass AA with zero failures, zero errors and an empty allowlist (govfresh.github.io 31 pages, lukefretwell.github.io 16, southern-unionists 24, schemaGov 11; light and dark, phone and desktop). AAA warnings left, for Steps 2 on: enhanced contrast (most of them), reading level, thin focus rings on schemaGov and southern-unionists, and focus partly covered.

## Step 2: Color and contrast, 1.4.6 (govfresh-ui, then sync)

Built on the `wcag-aaa-contrast` branches in govfresh-ui and all four sites (2026-12-28); not yet merged.

- [x] Light link and primary: `#0049c6` (7.59 on white). Bootstrap's light `--bs-secondary-bg` `#e9ecef` left it at 6.40, so that background is now `#f7f7f7` (7.08). `-rgb`, hover and focus tokens match.
- [x] Light visited: `#5135c4` (7.91).
- [x] Light secondary: `#4f555d` (7.53).
- [x] Dark link and primary: `#7ab0ee` (7.68 on `#1a1a1a`, 7.11 and 7.36 on the dark shaded backgrounds); page-colored text on the dark primary (7.68).
- [x] Dark visited: `#b0a6f8` (8.0).
- [x] Code `#678cb1`: `#85a6c7` (8.28 on black).
- [x] Bootstrap tokens set in gf-theme.css: muted (tertiary) text, inline code (light `#a3195b`, dark `#e98fbc`), form messages, dark highlight text, light `.alert-dark` text, dark danger emphasis text, and the secondary, success and danger fills that `.text-bg-*` badges put white text on (`#4f555d`, `#11613b`, `#9f2632`, 7.3 to 7.5). Badge fills are checked only against their own text: the words carry the meaning, so the fill edge is not a 1.4.11 boundary, and a dark fill under white text can't also stand 3:1 off a dark page.
- [x] Chart, map and badge colors used as text: the bar chart reads the body color; map controls, credit line and popups now use page colors in both themes (Leaflet's `#0078a8` credit link and `#757575` close button were below 7:1 in light); search match highlights draw the matched words in body text color (link blue on its own tint can't reach 7:1 while the tint still shows); Bootstrap's `.nav-pills` active fill (`#0d6efd`, 4.5:1) now uses the theme primary with page-colored text.
- [x] Every pair is in `check-contrast.js` (112 pairs, light and dark), and `npm run lint` runs it with `--aaa`. `gf-theme.css` and `gf-components.css` synced to every site.
- [x] govfresh.github.io only: DM answer bubbles `#f8f9fa` light and `#212121` dark (link 7.2 and 7.1).

Result (2026-12-28): component tests pass with `AAA=1`; ramp-check on all 4 sites has zero failures and no enhanced-contrast warnings (govfresh.github.io 31 pages, lukefretwell.github.io 16, southern-unionists 24, schemaGov 11; light and dark, phone and desktop). AAA warnings left are for later steps: thin focus rings (Step 3), focus partly covered (Step 3) and reading level (Step 9). Step 3 has since cleared the thin rings.

## Step 3: Focus, 2.4.12 and 2.4.13 (govfresh-ui)

Built on the `wcag-aaa-focus` branches in govfresh-ui and all four sites (2026-12-28); not yet merged.

- [x] One global `*:focus-visible` rule in gf-theme.css: 3px solid outline in the link color, 2px off the element (`--gf-focus-width`, `--gf-focus-offset`). It replaces the 2px rule that only covered links, buttons and fields, so scrolling boxes, map pins and anything else with a `tabindex` get it too.
- [x] Bootstrap's faint box-shadow focus on `.btn`, `.btn-close`, `.nav-link`, `.page-link`, fields, checkboxes and ranges is replaced by the same ring.
- [x] 2px rings raised to 3px: navbar toggler, accordion, transcript box, focused cards. southern-unionists' roster sort button too; govfresh.github.io's Plyr ring is now solid, not dotted.
- [x] schemaGov code blocks and tables, southern-unionists map pins: the thin browser ring (176 and 336 warnings) is gone; they get the global ring.
- [x] Check focus is not covered by the sticky table of contents or the fixed CTA banner: done in Step 1b (TOC height cap, `scroll-padding-bottom`).
- [x] CTA banner: a focused box taller than the screen (schemaGov's long tables on a phone) can't scroll clear of it, so the banner fades and lets clicks through while that box has focus. Its links stay in the tab order and it shows again when one takes focus.
- [x] lukefretwell.github.io rebuilt: the rule survives PurgeCSS (the minifier writes it as `:focus-visible` after purging, the same rule), and so do the two custom properties.
- [x] Browser tests: `tests/cta-banner/` checks the 3px solid ring on a link, button, nav link, field, scrolling box, skip link and card, and the banner stepping aside; `tests/leaflet-map/` checks the pin ring; `tests/media-transcript/` the transcript box ring.

Result (2026-12-28): component tests pass with `AAA=1`; ramp-check on all 4 sites passes with zero failures and no thin-ring warnings. 26 "focus partly covered" warnings remain (govfresh.github.io 8, lukefretwell.github.io 2, schemaGov 8, southern-unionists 8): every one is an inline link that wraps onto a second line, where ramp-check samples points inside the link's whole box and lands on the next word or link in the same sentence. Nothing covers them. ScanGov found the same false alarm. When Step 13 switches to AAA, allowlist them with that reason.

## Step 4: Targets, 2.5.5 (govfresh-ui)

Built on the `wcag-aaa-targets` branches (merged 2026-12-28), then finished on the `wcag-aaa-targets-2` branches in govfresh-ui and all four sites (2026-12-28); not yet merged.

- [x] 44px for buttons, nav links and the brand link, pagination, fields and selects, checkboxes (label row), close buttons, dropdown items, accordion buttons, breadcrumb links, footer links, share buttons, social icon links, map zoom and popup close buttons, the table of contents, link lists, search results, contact lines, timeline titles and dates, and a link alone in a table cell. All in the "Target size" section at the end of `gf-components.css`. The search box already was.
- [x] The 24px floor is `:where(a, button)`, with its exceptions (card children, stretched links, hidden text and the hidden skip link) in a second `:where()` rule, all at zero specificity so the 44px rules win. A `:not()` inside `:where()` would be simpler, but PurgeCSS on lukefretwell.github.io drops that rule.
- [x] Text links use `inline-block` with `padding-block: calc((44px - 1lh) / 2)`, not `inline-flex`: flex splits "a <mark>b</mark> c" into items and drops the spaces (search results, "ScanGov Scorecard ★").
- [x] New classes for a site's own markup: `gf-target` (a link alone on its line) and `gf-targets` (a list whose links are all alone). Used on every site index, schemaGov's term pages and type links, southern-unionists' year headings, date lists and gallery links, and the image caption and download links in `image.html` and `image-credit.html`.
- [x] Connect and podcast "Subscribe" icon cards: the link is a stretched link, so the whole card is the target.
- [x] Site-only: govfresh.github.io's audio player buttons and sliders (the volume slider hides below 480px, the mute button stays) and podcast listen links; southern-unionists' roster sort buttons.
- [x] Leave links inside sentences alone (allowed by the criterion).
- [x] `scripts/check-targets.mjs`: run from a site with `serve:a11y` up. Lists every target under 44px except a link in a run of text and map pins (the list of places is the equivalent), at phone and desktop width, and any page wider than 320px. ramp-check doesn't test 2.5.5.
- [x] Browser tests: `tests/cta-banner/` checks 44px on every kind of target, that a link in a sentence stays inline, that words in a 44px link keep their spaces, that the hidden skip link stays 1px, and no sideways scroll at 390 and 320px; `tests/leaflet-map/` the 44px breadcrumb and zoom buttons; `tests/media-transcript/` the 44px toggle.
- [x] Check reflow at 320px on every site: no page is wider than the screen.
- [x] Card titles: a `.card-link` inside a `.card` already lays an `::after` over the whole card, so the card is the target (check-targets now measures any such overlay, not only `.stretched-link`). A card title link in a heading outside a card (govfresh.github.io's feed items and home feature) gets the 44px box; inside a card it stays inline, so cards don't grow.
- [x] Post content on govfresh.github.io: `{: .gf-targets}` under the 101 markdown lists whose items are all only a link (51 files; 99 lists publish, 2 are in an unpublished draft), `{: .gf-target}` on the 48 link-only items inside lists that also have sentences, and on 12 links alone in a paragraph. Lists with words around a link are left alone.
- [x] The pager's current page uses the theme primary with page-colored text (light 7.6:1, dark 7.7:1); Bootstrap's `#0d6efd` with white was 4.5:1.
- [x] 44px text links line up on their first line (`baseline-source: first`), so a list bullet stays by the start of a link that wraps.
- [x] The bare URL alone in a paragraph on the accessibility statement is now a 44px target; Step 7's link lint still covers bare URLs as link text.

Result (2026-12-28): component tests pass with `AAA=1` (212 checks); check-targets passes on all 4 sites (was govfresh.github.io 1,105 targets under 44px, lukefretwell.github.io 431, southern-unionists 2,173, schemaGov 1,756); no page wider than 320px. ramp-check on all 4 sites passes with zero failures (govfresh.github.io 31 pages, lukefretwell.github.io 16, southern-unionists 24, schemaGov 11; light and dark, phone and desktop). AAA warnings left: reading level (Step 9) and 16 "focus partly covered" on wrapped inline links (was 26), the false alarm noted under Step 3.

## Step 5: Reading layout, 1.4.8 (govfresh-ui)

Built on the `wcag-aaa-reading` branches in govfresh-ui and all four sites (2026-12-28); not yet merged.

- [x] Cap prose: `p`, `li`, `dd`, `dt`, `blockquote` and `figcaption` in `main` stop at `--gf-measure`, not in tables, list groups or search result rows (whose rules would stop short). Centered text gets `margin-inline: auto` so it stays centered. The measure is 32em, not 80ch: `ch` is a zero's width, so 80ch ran to about 110 characters in Public Sans (the old `.article-body` cap let lines reach 113). 32em keeps the longest real line on any site at 75 characters, about 65 on average. Text the shared CSS sets in the monospace font (metadata lines, bylines, credits, `.text-body-secondary`, `.font-secondary`, blockquotes) uses 76ch, at most 76 characters there; 32em stopped it near 53, which broke schemaGov's licence line. Monospace set by a site's own CSS stays at 32em (about 53 characters). Text made almost only of narrow letters (i, l, t) can run longer; no real page does.
- [x] The `.article-body` list caps use the same measure.
- [x] Line height: body 1.6. Leaflet's popup text (1.3) and credit line (1.4) raised to 1.5. Chart labels are single lines drawn by Chart.js. Headings keep their tighter spacing: 1.4.8 asks it of paragraphs, and `.article h2` draws a full-width rule, so headings are not capped either (none runs past 80 characters).
- [x] Paragraph spacing: 1rem margins on 1.6 line spacing put paragraphs 2.6em apart, more than 1.5 times the line spacing; no change.
- [x] No justified text (`check-css.js`).
- [x] Colors follow the OS setting (`theme.js`) and high contrast mode uses system colors (already true; now tested).
- [x] `scripts/check-measure.mjs`: run from a site with `serve:a11y` up. Counts each drawn line of text in `main` at 1440px and 390px, and fails a line over 80 characters, wrapped non-heading text under 1.5 line spacing, or centered text pushed off center. Before the change: govfresh.github.io lines up to 134 characters, lukefretwell.github.io 121, southern-unionists 113, schemaGov 145.
- [x] Browser tests: new `tests/reading-layout/` (line length, spacing, centering, full-width tables and rows, phones, 320px, 200% zoom, text spacing, OS colors, high contrast, axe light and dark); `tests/leaflet-map/` checks popup and credit line spacing.

Result (2026-12-28): component tests pass with `AAA=1`; check-measure, check-targets and ramp-check pass on all 4 sites with zero failures (govfresh.github.io 31 pages, lukefretwell.github.io 16, southern-unionists 24, schemaGov 11; light and dark, phone and desktop). The cap survives PurgeCSS on lukefretwell.github.io. AAA warnings left: reading level (Step 9) and 18 "focus partly covered" on wrapped inline links (was 16; narrower text wraps more links). Each line of those links was checked and nothing covers it: the same false alarm noted under Step 3.

## Step 6: Motion and timing, 2.2.3, 2.2.4, 2.3.3 (govfresh-ui)

Built on the `wcag-aaa-motion` branches in govfresh-ui and all four sites (2026-12-28); not yet merged.

- [x] Leaflet map: under reduced motion no zoom, fade or marker animation and no drift after a drag. Leaflet pans with its own script, not CSS, so the reduced-motion rule couldn't stop it: `panBy` never animates under reduced motion, which covers arrow keys, popups moving into view and `setView`.
- [x] `copy-field.js` and `share.js`: "Copied!" and "Link copied" stay until the reader's next click or focus move elsewhere, not 1.5 and 3 seconds. `copy-field.js` adds a hidden status line, so the message is said aloud (a changed button name is not always read); both empty it first, so a second copy is announced again.
- [x] `cta-banner.js`: shows and hides only on scroll and focus, never on a timer; no fade under reduced motion (the global rule). Now tested.
- [x] Nothing changes on its own: the one thing that did was a looping animated GIF in govfresh.github.io's "Civic hacking .gov domains" post (52 frames, forever; that fails AA 2.2.2 too). It is now a still of its last frame, the search result, with alt text saying what it shows. No other animated image in any repo (479 image files scanned). Font Awesome spin classes, Plyr's buffering bar and Bootstrap's smooth scroll are unused or already off under reduced motion; the YouTube poster swaps once for a sharper copy of the same image.
- [x] `scripts/check-motion.mjs`: run from a site with `serve:a11y` up (`--page` adds pages). Fails animated GIF, PNG or WebP, autoplay, `<marquee>`, animation that loops or runs past 5 seconds, anything that changes on its own in the 6 seconds after load, and anything still moving under reduced motion.
- [x] Browser tests: new `tests/motion/` (copy and share messages stay and clear on the next action, are announced, banner has no fade and no timer, nothing changes for 6 seconds, axe light and dark); `tests/leaflet-map/` checks pans and zooms jump under reduced motion and still glide without it.
- [x] Found while testing the copy buttons: Bootstrap paints a keyboard-focused or pressed solid button variant (`.btn-secondary`, `.btn-primary`) in its own fill, white on `#5c636a` (6.0:1, under AAA 7:1). Those fills now use the shared colors: focus looks like hover, pressed like rest (16:1). Outline variants keep their own.
- [x] README and gf-ui skill: motion and timing rule and check.

Result (2026-12-28): component tests pass with `AAA=1`; check-motion, check-targets, check-measure and ramp-check pass on all 4 sites with zero failures, zero errors and an empty allowlist (govfresh.github.io 31 pages, plus the GIF post for check-motion, lukefretwell.github.io 16, southern-unionists 24, schemaGov 11; light and dark, phone and desktop). check-motion failed on the GIF post before the fix. On the built sites, schemaGov's copy button works by keyboard, is announced, stays and clears on Tab, with zero axe AA and AAA violations in light and dark; southern-unionists' map has no animation under reduced motion. The button rule survives PurgeCSS on lukefretwell.github.io. AAA warnings left: reading level (Step 9) and the same 18 "focus partly covered" false alarms on wrapped inline links (Step 3).

## Step 7: Links and context, 2.4.8, 2.4.9, 3.2.5 (govfresh-ui, all sites)

Built on the `wcag-aaa-links` branches in govfresh-ui and all four sites (2026-12-28); not yet merged.

- [x] Location: `breadcrumb.html` is Home, then the parent section, then the current page (plain text, `aria-current="page"`). Every layout includes it after `nav.html` with no params; it reads the parent from `crumb_href`/`crumb_label` or `parent`/`label`/`folder`, so no site renamed its front matter, and skips the home page, the 404 page and `hideBreadcrumb: true`. `breadcrumbParent: false` leaves the parent out (govfresh.github.io's `_pages` had a `/pages/` parent that doesn't exist), and a parent that is the page itself is left out. A `crumbs` list gives a deeper trail. schemaGov now uses the shared include from `base.liquid` instead of four hand-built ones, and its term pages show Home, Vocabulary, the set, the term (computed per page in `content/term-value.11tydata.js`: a list in front matter was shared by every page). Every built page but home and 404 has one (govfresh.github.io 917 pages, lukefretwell.github.io 36, southern-unionists 5,942, schemaGov 580, was 75, 20, 25 and all 580 missing), and every breadcrumb link resolves.
- [x] Nav: `aria-current="page"` only on the link to this page; a section's link on a page inside it gets `aria-current="true"` and looks the same. It used to mark the section `page` too, and `/about` matched `/about.html` only by `contains`.
- [x] Breadcrumb look: a long current-page name wraps as text under its separator, short crumbs are centered in their 44px boxes, "Home" stays flush left, and the separator has the same space on both sides.
- [x] Link purpose: `scripts/check-content.mjs`, ported from the link rules of ScanGov's `content-lint/check-content.js`, vendored to each site's `scripts/` by `check-sync.js`, run with `npm run lint:content` in every repo (and in govfresh-ui's CI). Fails vague link text ("here", "more", "learn more", "details", "website" alone and others), empty links (an image's alt text counts as a name), `target="_blank"` in markup, markdown or scripts, a link that says it opens a new tab, and a `meta refresh` delay above 0. Warns on a bare URL as link text and on two links with the same text going to different places. `scripts/test-content.mjs` (25 samples) tests it.
- [x] Fixed on govfresh.github.io: 158 vague links in old posts and pages, each renamed for where it goes, keeping the author's sentence ("If you can't see the video, click here" became "If you can't see the video, watch the Exodus video on YouTube", named by team so no two links share a name); 77 empty links left over from removed WordPress images; the "Website" icon links in `connect-with.html`, `jumbotron.html` and the shared `social.html` now name the person or page. lukefretwell.github.io and southern-unionists: one link name each that went to two places.
- [x] Links that open a new tab: `target="_blank"` removed everywhere (`share.html`, `link-list.html`, `news.html`, `layouts/work.html`, the map's Directions link, 714 links in 81 govfresh.github.io posts, `download.html`, lukefretwell.github.io's `press.html`, `writing.html` and calendar, southern-unionists' figure, image, reference, roster, book and photo includes and the acknowledgements page, schemaGov's standard pages), with the "(opens in new tab)" labels. The map popup's Directions link is now "Directions to <place>", like the list of places. govfresh.github.io's Plyr player has the only remaining `_blank`, in its download button, which is turned off.
- [x] Redirect pages: all 36 redirect stubs (govfresh.github.io 33, lukefretwell.github.io 3) are at a 0 delay; the lint fails one above 0.
- [x] Browser tests: new `tests/links/` (breadcrumb starts with Home, current page marked and not a link, 44px crumbs, long name wraps on screen, no sideways scroll at 320px and 200% zoom, section link looks like the current page, Tab goes nav then breadcrumb, no `target`, high contrast, axe AA and AAA light and dark, menu open on phones); `tests/leaflet-map/` checks every Directions link names its place and stays in the tab.

Result (2026-12-28): component tests pass with `AAA=1` (8 tests, 416 checks); `npm run lint` passes in govfresh-ui; `npm run lint:content` has zero errors in all 4 sites (govfresh.github.io keeps 144 warnings in archive posts: 76 bare URLs and 68 link names used for two places, written by guest authors); ramp-check passes on all 4 sites with zero failures, and check-targets, check-measure and check-motion pass (govfresh.github.io 31 pages, lukefretwell.github.io 16, southern-unionists 24, schemaGov 11; light and dark, phone and desktop). The nav and breadcrumb rules survive PurgeCSS on lukefretwell.github.io. AAA warnings left: reading level (Step 9) and 18 "focus partly covered" on wrapped inline links (govfresh.github.io 4, southern-unionists 6, schemaGov 8), the false alarm noted under Step 3.

## Step 8: Headings and structure, 2.4.10, 1.3.6 (all sites)

- [x] Lint: more than 300 words with no heading warns, in `scripts/check-content.mjs` (rule `section-headings`; page files only, not includes or layouts; front matter, code and styles don't count). `scripts/test-content.mjs` has 4 samples for it (29 in all).
- [x] A structure check on built pages: `scripts/check-structure.mjs`, ported from ScanGov's `scripts/check-structure.js`, vendored to each site's `scripts/` by `check-sync.js` and run with `npm run lint:structure` after a build. Fails: not exactly one `main`; no `header` banner before `main` or no `footer` after it; a `nav` with no name, or two with the same name (unless one is a `d-*-none` phone or desktop twin); no breadcrumb, or more than one, except on home and 404; not exactly one `h1`; an icon (`fa-` `<i>`, `<svg>`) that is neither hidden nor named, or is hidden and named; `target="_blank"`. Warns: a heading that skips a level going down. Skips redirect stubs. `scripts/test-structure.mjs` (23 samples) tests it, in `npm run lint` and CI.
- [x] Form fields for personal data have `autocomplete`: the structure check fails a text, email or tel field named for an email, phone, organization or name without it. No site has such a field today (search and read-only copy fields only).
- [x] `nav.html` now sits in a `<header class="site-header">`, so every page has a banner landmark.
- [x] Fixes the check found: 59 decorative Font Awesome icons got `aria-hidden="true"` (shared footer, social and post includes; govfresh.github.io layouts and includes; schemaGov templates); heading anchor links are named "Link to (heading)" and their icon hidden; a repeated `id="heading-hashtag"` is gone; southern-unionists' pagers are named for what they page ("Events pages", "People pages", "Also spelled pages") instead of two "Results pages" on one page; 62 govfresh.github.io posts and pages whose headings started at h3 or lower were moved up a level or two so they start at h2.

Result (2026-12-28): `npm run lint:structure` has zero errors and zero warnings on every built page of all 4 sites (govfresh.github.io 950 pages, lukefretwell.github.io 39, southern-unionists 5,942, schemaGov 580; before the fixes: 4,689, 78, 5,992 and 687 errors). `npm run lint:content` has zero errors in all 4 sites; the new heading rule adds warnings only (govfresh.github.io 431 in all, up from 144, in long archive posts; lukefretwell.github.io 2; the others 0). Component tests pass with `AAA=1` (8 tests, 417 checks; the links test now checks the banner and named navs); `npm run lint` passes in govfresh-ui; ramp-check passes on all 4 sites with zero failures, and check-targets, check-measure and check-motion pass (govfresh.github.io 31 pages, lukefretwell.github.io 16, southern-unionists 24, schemaGov 11; light and dark, phone and desktop). AAA warnings left: reading level (Step 9) and the same 18 "focus partly covered" false alarms on wrapped inline links (Step 3).

## Step 9: Plain language, 3.1.3, 3.1.4, 3.1.5 (content lint, all sites)

Built on the `wcag-aaa-plain-language` branches in govfresh-ui, govfresh.github.io, lukefretwell.github.io and schemaGov (2026-12-28); not yet merged. southern-unionists is being archived and was left out (taken off the `check-sync.js` list). Old posts, thoughts, briefs, papers, labs and other archive content keep their original words (user, 2026-12-28), so their warnings stay.

- [x] Reading level: `scripts/check-content.mjs` scores each page's body with the Automated Readability Index the way ramp-check does (ported from ScanGov's `content-lint`: headings and code left out, capitalized words mid-sentence dropped as names, 100 words minimum) and warns above grade 9 (rule `reading-level`; pages only, not includes, layouts or redirects).
- [x] Abbreviations: `data/abbreviations.json` (132 entries: ScanGov's general ones plus those the sites use), vendored to each site's `_data/`. The lint warns on an abbreviation never spelled out on a page (rule `abbreviation`) and names the full form when it knows it. Spelled out counts as "Full Form (ABBR)", "ABBR (full form)", a plural "(DMVs)", "(CC BY 4.0)", `<abbr title>`, the new `includes/abbr.html`, or link text to a page about it (technique G55). Skipped: code, quotes (`<q>`, `<cite>`, curly quotes), links to other sites' documents, parts of longer names ("JSON-LD", "GOV.UK", "MIT License"), lines in all capitals, and a short allowlist (HTML, PDF, RFC 2119 keywords, Roman numerals, product names). `contentLint: false` in front matter skips a word-for-word copy of someone else's document. An `abbr.html` key not in the list fails.
- [x] Unusual words: `data/glossary.json` (18 words: civic tech, open data, open source, schema, code list, JSON-LD and others, each defined at grade 7), vendored to `_data/`. `includes/glossary.html` builds a `/glossary/` page on each site (words, then abbreviations, each with an anchor), linked from the shared footer and listed in the site index. `includes/term.html` or a plain link to `/glossary/#slug` links a word. The lint warns when a glossary word's first use on a page isn't linked (rule `glossary-term`); headings, labels ("Schemas: 3"), card text and a capitalized word inside a name ("Agile Government Leadership") don't count. A link to an unknown slug fails. govfresh-standards `content-design/` has no terms yet, so there was nothing to align with.
- [x] Fixed: schemaGov's about page (grade 11 to under 9), spec, home, spec and standard pages, and the 20 standard descriptions (the standards page was grade 12 on the built site); lukefretwell.github.io's about page, bio, CV (grade 10 to 9), colophon and work pages; govfresh.github.io's accessibility statement (grade 10), colophon, community, office hours, security and contributor bios, and its copy of Luke's bio (grade 13, now the plain text from lukefretwell.github.io's about page). `jumbotron.html`'s ISBN label is an `<abbr>`.
- [x] Found while testing: schemaGov's `main` had no `tabindex="-1"`, so on a page with no links (the glossary) the skip link didn't move focus (2.4.1 A). Fixed in `base.liquid`; the Jekyll layouts already had it.
- [x] Browser tests: new `tests/plain-language/` (every entry has an anchor and a meaning, every abbreviation has its full form, a glossary link reaches its entry, the skip link lands in `main`, no sideways scroll at 390, 320px and 200% zoom, axe AA and AAA light and dark, high contrast). `scripts/test-content.mjs` has 33 new samples (61 in all).

Result (2026-12-28): `npm run lint:content` has zero errors in all 3 sites; schemaGov has zero warnings. Plain language warnings left are all in archive content kept as written: govfresh.github.io 2,093 (489 reading level, 890 abbreviation, 714 glossary word), lukefretwell.github.io 18 (one 2025 post). Component tests pass with `AAA=1` (9 tests, 471 checks); `npm run lint` passes in govfresh-ui; `npm run lint:structure` has zero errors and warnings on every built page (govfresh.github.io 951, lukefretwell.github.io 40, schemaGov 581). ramp-check passes on all 3 sites with zero failures, with `/glossary/` added to each config. Its reading-level warnings left: archive pages (govfresh.github.io's sampled book, DM, research, Signal and thought pages), each site index (a list of page names) and lukefretwell.github.io's testimonials page (other people's words). The 4 "focus partly covered" warnings on govfresh.github.io and 8 on schemaGov are the wrapped-link false alarm noted under Step 3.

## Step 10: Media, 1.2.1, 1.2.8 (govfresh-ui, govfresh.github.io, lukefretwell.github.io)

Built on the `wcag-aaa-media` branches in govfresh-ui and all three sites (2026-12-28); not yet merged. lukefretwell.github.io and schemaGov have no audio or video.

Decision (2026-12-28): only GovFresh's own videos and audio need transcripts: the podcast and the demo videos. Other people's videos embedded in posts and the NotebookLM research audio overviews don't get them, and old posts keep their words.

- [x] Check: `scripts/check-structure.mjs` fails a player marked `data-own-media` (YouTube or Vimeo video, `<video>`, `<audio>`) with no transcript of its own on the page (rule `media`; 1.2.1 for audio, AAA 1.2.8 for video), and an own playlist, which can't have one transcript. `media-transcript.html` marks itself `data-transcript-for="<key>"` so each player is matched to its own. In a feed, a player passes when it names its transcript's address (`youtube.html transcript=`, `data-transcript-href` on `<audio>`) and the page links there. `scripts/test-structure.mjs` has 14 new samples (37 in all).
- [x] The templates mark own media: `youtube.html own=true` (govfresh.github.io's demos through `video.html`, and the feed's demo videos), and `data-own-media` on podcast players in `audio.html` and the feed.
- [x] `youtube.html` shows a video's transcript under the player whenever `_data/transcripts/<id>.yml` exists (`transcript_level`, default 3; `hide_transcript` for demos, which show it under the title), so a post gets a transcript from a data file alone. `audio.html` does the same for every player. The 2025-03-14 Signal post now shows its existing transcript.
- [x] The `/latest/` feed links "Transcript" next to each podcast and demo player (44px, named for the item), to the transcript toggle on the item's page.
- [x] Playlists: `video.html` draws a named link to a YouTube playlist ("Watch Inside Code for America on YouTube") instead of embedding it. Code for America's org page was the only one.
- [x] All 14 podcast episodes and all 4 demo videos already had transcripts.

Result (2026-12-28): `npm run lint:structure` has zero errors and warnings on every built page (govfresh.github.io 951, lukefretwell.github.io 40, schemaGov 581). Component tests pass with `AAA=1` (9 tests, 471 checks); `npm run lint` passes in govfresh-ui; ramp-check passes on govfresh.github.io with zero failures (132 page states, a Signal post with a video added), and check-targets passes (33 pages).

## Step 11: Forms, help and keyboard, 3.3.5, 3.3.6, 2.1.3 (govfresh-ui, all sites)

Built on the `wcag-aaa-forms` branches in govfresh-ui and all three sites (2026-12-28); not yet merged.

- [x] What's there: each site has one form, site search (GET, on `/search/` and the 404 page), whose field already has a hint tied by `aria-describedby`. schemaGov's copy fields are read-only. No site has a chart or a map since southern-unionists was archived; the shared `bar-chart.html` (Data table) and `leaflet-map.html` (List of places) already give a keyboard way in.
- [x] Context help (3.3.5): `scripts/check-structure.mjs` warns on an editable field with no hint tied by `aria-describedby` (rule `field-help`; search, read-only, disabled, checkbox, radio, button and hidden fields left out). No site has one.
- [x] Error prevention (3.3.6): the check warns on a form that sends data (`method="post"`) and on an embedded form (Google Forms, Microsoft Forms, Typeform, Airtable, Jotform), which sends from a frame we can't make review, undo or confirm (rule `forms`). Search forms are left out: they change nothing. govfresh.github.io's `/suggest/` embedded a Google form; it's now a named link to the form, as `/feedback/` and `/sponsor/` already were. Its CSP never allowed Google frames, so the embed had never loaded. `/subscribe/` embedded Substack's signup, whose own markup failed AA contrast and had an unnamed frame inside; it's now a link to sign up on Substack, with a note that each email has an unsubscribe link. Substack is gone from `frame-src`, and the unused `.iframe-embed` style is removed.
- [x] Frames (4.1.2, found while checking forms): the check fails an `<iframe>` with no title (rule `frames`). No built page has one now.
- [x] Keyboard (2.1.3): no site script needs a mouse, a drag or a hover. Every click handler is on a button (copy, share, load more, the transcript and data table toggles); the copy and share messages also clear on focus (Step 6). Leaflet's drag and scroll-wheel zoom have keyboard equals (arrow keys, the zoom buttons, the list of places).
- [x] `scripts/test-structure.mjs` has 8 new samples (45 in all).

Result (2026-12-28): `npm run lint:structure` has zero errors and warnings on every built page (govfresh.github.io 951, lukefretwell.github.io 40, schemaGov 581). ramp-check passes on govfresh.github.io with zero failures (140 page states, `/suggest/` and `/subscribe/` added), and check-targets and check-measure pass (35 pages).

## Step 13: Say what we meet (govfresh-standards, all sites)

Built on `wcag-aaa-statement` branches in govfresh-ui, govfresh-standards and all three sites (2026-12-28); not yet merged.

- [x] `govfresh-standards/accessibility/README.md`: WCAG 2.2 AA baseline, conformance partial (no hand testing), how it's checked, and a table of all 31 AAA criteria by site with the reasons for "not yet" and "N/A". govfresh.github.io 17 met, 8 not yet, 6 N/A (1.4.7 met: the podcast has no background sound, user, 2026-12-28); lukefretwell.github.io 17, 4, 10; schemaGov 20, 1, 10.
- [x] Accessibility statements: govfresh.github.io's rewritten (it claimed full WCAG 2.1 AA); new ones on lukefretwell.github.io and schemaGov, at `/accessibility-statement/`. The shared `footer.html` links "Accessibility statement" on every page (govfresh.github.io's statement had no link to it). Each is in its site's ramp-check config.
- [x] Every ramp-check config uses `policy: "wcag-aaa"`. Reading level stays a warning (ramp-check's default).
- [x] The 2.4.12 findings at AAA: one real, the rest false alarms. Real: a link partly inside a sideways-scrolling table (schemaGov's spec) stayed cut off when focused, since browsers only scroll a fully hidden one; `js/theme.js` now scrolls the focused element and its ring fully into its scrolling box, on every site. Fixed in markup: schemaGov's vocabulary "Definition:" link is `gf-target`; govfresh.github.io's "(about PDFs)" note stays on one line. False alarms: a link that wraps inside a sentence (schemaGov's spec, a Signal post and a thought on govfresh.github.io), where ramp-check's sample points land on the next word or link; every drawn line of each link was checked visible. The allowlist can't be limited to a page (target `a` would mute the rule site-wide), so they're in `a11y-baseline.json` (page and screen setup each, expires 2027-06-27).
- [x] Component tests: `tests/a11y.py` fails on A, AA and AAA (the `AAA=1` switch and `test:components:aaa` are gone). New check in `tests/cta-banner/`: a focused link half outside a wide table scrolls fully in, ring included (fails without the `theme.js` fix).
- [x] gf-ui skill and govfresh-ui `README.md`: the AAA bar, the axe `wcag2aaa` tag, 7:1 contrast, 2.4.12 and 2.4.13, ramp-check at `wcag-aaa`, and when to use the baseline. The sites' `CLAUDE.md` files list no accessibility checks, so nothing to change there.

Result (2026-12-28): ramp-check passes at `wcag-aaa` on all 3 sites with zero failures (govfresh.github.io 140 page states, lukefretwell.github.io 72, schemaGov 52), 4 baselined false alarms each on govfresh.github.io and schemaGov. Component tests pass with AAA failing (9 tests, 476 checks); `npm run lint` passes; `lint:content` and `lint:structure` have zero errors on all 3 sites; check-targets, check-measure and check-motion pass.

## Build order

1. Step 1 (test bar) so every later step can prove itself. Built (2026-12-28).
2. Step 1b (AA failures the new checks find). Built (2026-12-28).
3. Step 2 (contrast). Built (2026-12-28). Step 3 (focus). Built (2026-12-28). Step 4 (targets). Built (2026-12-28). Step 5 (reading layout). Built (2026-12-28). Step 6 (motion and timing). Built (2026-12-28).
4. Step 7 (links and context). Built (2026-12-28). Step 8 (headings and structure). Built (2026-12-28).
5. Step 9 (plain language). Built (2026-12-28).
6. Step 10 (media). Built (2026-12-28). Step 11 (forms, help and keyboard). Built (2026-12-28).
7. Step 13. Built (2026-12-28).

## Done when

- [x] Every site's ramp-check runs at AAA with zero violations in light and dark, phone and desktop (4 false alarms each baselined on govfresh.github.io and schemaGov, Step 13).
- [x] Every component test runs axe with `wcag2aaa` and passes.
- [x] `check-contrast.js`, `check-css.js` and the content lint pass in every repo (zero errors; archive content keeps its warnings).
- [x] govfresh-standards and each site's accessibility statement list what is met and what is not.
