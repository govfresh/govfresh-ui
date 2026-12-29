# govfresh-ui

GovFresh's Bootstrap-based UI system, used by `govfresh.github.io`, `schemaGov`, `lukefretwell.github.io` and `southern-unionists`.

Policy this implements — accent color, typography, accessibility baseline — is canonical in [govfresh-standards](https://github.com/govfresh/govfresh-standards), not here.

## Unified theme, not just DRY code

This is a shared theme for a scaled ecosystem, not a grab-bag of "mostly the same" includes. When a shared include or CSS rule covers the same kind of UI element on both consumers (an image + caption, a card, a button), it should render **identically** — same classes, same markup — not merely be structurally consolidated into one file while quietly keeping each site's prior visual differences as parameterized branches. A per-content-type branch is legitimate when it reflects a real content-model difference (different fields, different collections, different schema.org needs — see the schema.org note under "Standing up a new consumer" below); it is not legitimate as a way to preserve incidental styling drift between the two sites. When resolving a divergence, default to whichever site's implementation is more complete/mature as the template, unless told otherwise.

Mechanically modeled on [`scangov/components`](https://github.com/ScanGov/components), which is a source only — no ScanGov site consumes `govfresh-ui` and no `govfresh-ui` consumer touches `scangov/components`.

## Project structure

```text
BOOTSTRAP_VERSION
vendor/
  bootstrap.min.css          # stock, unmodified, v5.3.2
  bootstrap.bundle.min.js    # stock, unmodified, v5.3.2 (includes Popper — trim later once actual usage is known)
  fonts/
    public-sans/
    roboto-mono/
theme/
  gf-theme.css                # accent color, border-color, shadow and font-family/motion tokens, light/dark via [data-bs-theme]
  gf-components.css           # shared component rules (.navbar/.navbar-brand/.navbar-nav, #logo sizing, .btn, .card, .drop-shadow(2), skip-link focus state, etc.) that consume gf-theme.css's tokens
includes/                     # Jekyll _includes-compatible partials — see includes/README.md
  nav.html, breadcrumb.html, footer.html, footer-nav.html, cta-banner.html, share.html,
  author.html, social.html, bio.html, bio-card.html, role.html, analytics.html, favicon.html
layouts/                      # Jekyll _layouts-compatible full-page templates — see layouts/README.md
  people.html, site-index.html
js/
  cta-banner.js                 # pairs with includes/cta-banner.html, vendors to assets/gf-ui/
  analytics.js                 # pairs with includes/analytics.html, vendors to plain js/ (see SYNCING.md)
templates/                    # static component reference pages (not yet populated — see below)
scripts/
  check-sync.js                # drift checker — every file in includes/ and layouts/ is tracked automatically, plus the explicitly-listed theme/vendor/js files
  check-contrast.js            # color token pairs in gf-theme.css: fails below AA, warns below AAA (--aaa fails)
  check-css.js                 # no justified text (WCAG AAA 1.4.8)
  test-components.sh           # runs every tests/*/test.py on port 8095
  gf-serve-site.mjs            # serves a site's built _site for ramp-check; vendored to each site's scripts/
  check-content.mjs            # content lint, vendored to each site's scripts/ (npm run lint:content): vague or empty link text, new tabs, slow redirects fail; bare URLs, one name for two places, more than 300 words with no heading, a page above grade 9, an abbreviation never spelled out and an unlinked glossary word warn (AAA 2.4.9, 2.4.10, 3.1.3, 3.1.4, 3.1.5, 3.2.5)
  test-content.mjs             # tests for check-content.mjs (npm run test:content)
  check-structure.mjs          # structure check on a built site, vendored to each site's scripts/ (npm run lint:structure): one main, header and footer, named navs, one breadcrumb, one h1, hidden or named icons, no new tabs, autocomplete on personal fields, an own video or audio player with no transcript of its own, and an iframe with no title fail; skipped heading levels, forms that send data, embedded forms and fields with no hint warn (1.2.1, 4.1.2, AAA 1.2.8, 1.3.6, 2.4.10, 3.3.5, 3.3.6)
  test-structure.mjs           # tests for check-structure.mjs (npm run test:structure)
  check-targets.mjs            # run from a site with serve:a11y up: every target 44px (AAA 2.5.5) but links in sentences; no sideways scroll at 320px
  check-measure.mjs            # run from a site with serve:a11y up: text lines 80 characters or fewer, line spacing 1.5, centered text centered (AAA 1.4.8)
  check-motion.mjs             # run from a site with serve:a11y up: no animated images, autoplay or endless animation, nothing changes on its own, nothing moves under reduced motion (2.2.2, AAA 2.2.3, 2.2.4, 2.3.3)
tests/
  a11y.py                      # shared axe check: A, AA and AAA findings all fail
  <component>/                 # a test page and test.py per component
plans/                        # work plans, e.g. wcag-aaa.md
SYNCING.md
```

## `includes/` and `layouts/`

See `includes/README.md` for what each partial does and the naming conventions (`site.logo`, `item.icon`/`item.icon-only`, the `author_data` ambient-variable pattern) that let markup stay identical across consumers instead of branching per site. `jumbotron.html`/`image.html`/`header.html` are deliberately still local to each consumer — see "What's still local, and why" below.

`layouts/` is newer and smaller than `includes/` — full-page templates (front matter + complete `<html>`-adjacent structure via `header.html`/`footer.html`) rather than partial fragments. Same vendoring rule applies: copy verbatim into each consumer's `_layouts/`, don't hand-edit the copy.

## `templates/` is still empty

Static component reference pages haven't been built yet. Lower priority than `includes/` — revisit once the includes layer is stable across both consumers.

## Bootstrap version

Pinned to 5.3.2 — the same version already deployed in `southern-unionists` and `emmettfretwell`, vendored from there rather than fetched fresh, so it's a known-working starting point. Recorded in `BOOTSTRAP_VERSION`. Upgrading is a deliberate future step, not something to do silently while scaffolding.

## Consumer updates

Consumers vendor `theme/gf-theme.css`, `theme/gf-components.css`, the `vendor/` files they use, and `BOOTSTRAP_VERSION` together, into their own `assets/gf-ui/` folder. See `SYNCING.md` — including the expected font-path substitution in `gf-theme.css`.

Rules that don't actually render identically across both consumers (currently just `.card` border-hover retargeting, tied to site-specific link classes) stay in each consumer's own `css/style.css` rather than being forced into `gf-components.css`. Only extract a rule once it's genuinely identical (or should be) on both sites.

The full navbar (`.navbar`/`.navbar-brand`/`.navbar-nav`/`.nav-link`/`.navbar-toggler`/`.navbar-collapse`/`#logo`) is fully shared — no per-site navbar CSS should exist in either consumer. `includes/nav.html` is the matching shared markup; both consumers vendor it verbatim.

## Analytics — shared include, per-site config

`includes/analytics.html`/`js/analytics.js` are identical on both consumers and included from every layout, but only render/fire anything when `jekyll.environment == "production"` *and* `site.data.site.analytics.google` (a real GA measurement ID, from that consumer's own `_data/site.json`) is set. govfresh sets it; luke.fretwell.github.io's `site.json` omits the `analytics` key entirely, so the include is a no-op there — not a missing feature, a configured-off one (omit the key, don't set it to an empty string — see the Footer section below for why that distinction matters). This used to live in `_config.yml` as a bare `google-analytics:` key — moved into `site.json` so every "part of the theme but genuinely site-specific data" value lives in the same one place, not split between `_config.yml` scalars and JSON data depending on when it was added.

## What's still local, and why

`header.html`, `jumbotron.html`, and `image.html` are not in `includes/` yet. Unlike `people.html`/`bio-card.html`/etc., these have real, currently-unreconciled differences between consumers (header.html: different OG/meta-tag and JSON-LD logic; jumbotron.html/image.html: govfresh branches on many more page types than luke.fretwell.github.io has). Don't copy one consumer's version over the other's to "finish" these — needs a deliberate decision, not a side effect of an unrelated change. `header.html` is the planned next unification pass.

## CSP — per-site data, shared construction pattern

Each consumer's real Content-Security-Policy is genuinely different (govfresh allows `googletagmanager.com`/`google-analytics.com`/YouTube embeds/Substack frames/GitHub-hosted media that luke.fretwell.github.io doesn't need; luke.fretwell.github.io allows `'unsafe-inline'` on `script-src` for its inline dark-mode-detection snippet and sets `upgrade-insecure-requests`, which govfresh doesn't). Rather than hardcode the full policy string in each consumer's `header.html`, the directives themselves live in that consumer's own `_data/csp.json` — `{ "directive-name": ["source", ...] }`, with an empty array for a bare directive like `upgrade-insecure-requests` — and `header.html` assembles the meta tag from it:

```liquid
{% capture csp_content %}{% for directive in site.data.csp %}{% assign csp_name = directive[0] %}{% assign csp_values = directive[1] %}{{ csp_name }}{% if csp_values.size > 0 %} {{ csp_values | join: ' ' }}{% endif %}; {% endfor %}{% endcapture %}
<meta http-equiv="Content-Security-Policy" content="{{ csp_content | strip }}">
```

This is the same shape as the analytics pattern above (identical *mechanism*, per-site *data*) — but since `header.html` itself isn't a shared include yet, each consumer currently carries its own copy of the capture/loop snippet too. When `header.html` is unified, this becomes literally shared code with no further change; until then, keep both copies of the snippet identical by hand and don't let the policy data itself drift into the template.

## `_data/site.json` — the one place per-site identity/config values live

`includes/footer.html` is fully shared — unlike CSP, it went straight to a real shared include rather than staying local with a duplicated snippet, because the footer's own markup carries no per-site branching at all once its content moves to data. `site.json` started as footer-only data but is now the general answer to "where does this per-site value go" — analytics and theme colors live here too, not scattered across `_config.yml`/hardcoded template values. Full shape:

```json
{
  "feedback": { "text": "...", "link": "/feedback", "link_text": "...", "icon": "fa-solid fa-..." },
  "scangov": { "link": "https://..." },
  "cta_banner": { "links": [{ "text": "...", "url": "...", "icon": "fa-..." }], "sponsor_text": "...", "sponsor_link": "..." },
  "services_cta": { "button_text": "...", "button_link": "..." },
  "analytics": { "google": "G-..." },
  "theme": { "light": "#ffffff", "dark": "#..." }
}
```

`analytics.google` (read by `includes/analytics.html`) and the whole `analytics` key are optional — omit it entirely on a consumer with no analytics configured. `theme.light`/`theme.dark` are read by each consumer's `header.html` (theme-color meta tags, not shared yet) and by the shared `favicon/site.webmanifest` template — see "Favicon" below. These must be real hex values matching that consumer's actual `--bs-body-bg` in `css/style.css` (light and dark) — nothing enforces that automatically, since CSS custom properties aren't readable from a `<meta>` tag or a JSON manifest, so `theme.dark` drifting out of sync with the CSS is a real failure mode to watch for when either changes.

Two things matter if you're adding a third consumer:

- **Each `cta_banner.links[].url` must equal that page's real `page.url` exactly**, trailing slash and all — `cta-banner.html` compares them directly to filter that link out while a reader is already on its target page, so a mismatch (e.g. configuring `/subscribe` when the page's actual permalink renders as `/subscribe/`) means that link never hides on its own page. With multiple links, only the matching one drops out — the others still show.
- **Omit `sponsor_text`/`sponsor_link` entirely when there's no sponsor — never set them to `""`.** Liquid treats an empty string as truthy, so `{% if include.sponsor_text %}` would still render a broken `Sponsor: <a href=""></a>` if the key is merely blank instead of absent (or JSON `null`, which Liquid does read as falsy).

`scangov.link` and `feedback.link` are each independently optional — omit either (or the site-index page itself) and that piece of the footer just doesn't render, no other config needed.

## CTA banner — one component, always the same shape

`includes/cta-banner.html` (paired with `js/cta-banner.js`) replaced an earlier `subscribe-button.html` that only wrapped itself in the fixed floating band when a `sponsor` param was passed — which is exactly how the two consumers ended up styling the same include two different ways in site-local CSS (one always passing a sponsor and relying on the band, one never passing one and inventing a bare-button fallback). The band (`#cta-banner`) now takes a `links` array (one or more `{text, url, icon}` buttons, `icon` optional) instead of a single fixed button — it only renders once at least one link survives the current-page filter (see above); the sponsor credit inside it is separately conditional on `sponsor_text`. `sponsor_text`/`sponsor_link` are passed as plain data params, not a pre-built HTML string — the include builds the `Sponsor: <a>...</a>` markup itself.

## Favicon — shared include, per-site artwork, shared manifest template

`includes/favicon.html` is fully shared and byte-identical — four `<link>` tags (SVG icon, `.ico` fallback, apple-touch-icon, web manifest), all pointing at fixed paths under each consumer's own `assets/img/favicon/`. The favicon artwork itself (`favicon.svg` — a separate, purpose-built square icon mark, not the same file as `brand-mark.html`'s wordmark SVG below — plus `.ico` and the PNGs) is real per-site content the include never needs to know the contents of, only that it exists at those fixed filenames.

`assets/img/favicon/site.webmanifest`, unlike the artwork, is *not* hand-authored per consumer — it's vendored from `favicon/site.webmanifest` (blank front matter, same Liquid-processing trick as `js/analytics.js`), reading `site.title`/`site.description`/`site.data.site.theme.dark` directly, so there's no per-site JSON to keep in sync by hand. `theme-color` meta tags (light/dark aware) live in each consumer's own `header.html`, reading the same `site.data.site.theme.*` values — `favicon.html` itself carries no theme-color content, which is what keeps it byte-identical.

**`favicon.svg` must be dark-mode aware itself** — a plain `<link rel="icon" type="image/svg+xml">` doesn't get any help from `theme-color`/CSS custom properties/`prefers-color-scheme` meta tags; the SVG file is the only thing that can respond to OS dark mode, and it has to do so itself via an embedded `<style>` block (well-supported in Chrome/Firefox/Edge; Safari support is inconsistent but degrades to just not adapting, not breaking). A solid-color mark with no embedded media query silently becomes low/no-contrast in whichever mode it wasn't designed for — both consumers' marks were solid black with no background and went invisible on dark browser chrome until this was added. Both now use the same transparent-background, glyph-color-only pattern:
```svg
<style>
  path { fill: #000; }
  @media (prefers-color-scheme: dark) { path { fill: #fff; } }
</style>
```
No background rect — an opaque background would itself need a second dark-mode swap (and, on a mark with no natural "canvas" edge like these, just look like a stray colored square in the browser tab rather than an icon). Keep new consumers' `favicon.svg` transparent and glyph-only for the same reason, rather than reintroducing a filled background per mark.

## `#logo` — inline SVG, not `<img>`

Each consumer's `_includes/brand-mark.html` inlines its own `<svg id="logo" class="logo" fill="currentColor">` directly (not `<img src="logo.svg">`), so the mark is genuinely CSS-modifiable: it inherits `color` from `.navbar-brand` like text would, tracks light/dark mode automatically through the site's existing `--bs-body-color` token (no separate dark-mode filter/invert rule needed), and repaints on `.navbar-brand:hover` for free. This requires the source SVG to be monochrome — `fill="currentColor"` on the root `<svg>`, no per-shape `fill` overrides, no gradients, no background rect (an opaque background would stay its baked-in color while the mark inverts, breaking contrast in one mode). `brand-mark.html` itself isn't shared (each site's mark is different artwork), but the convention (inline, `id="logo" class="logo"`, `aria-hidden="true"` since the parent `.navbar-brand` anchor already carries the accessible name via `aria-label`) is.

## govfresh's layout count — partially consolidated

govfresh's `_layouts/` had a real duplication problem: `research.html`, `thoughts.html`, `briefs.html`, `papers.html` were ~45-line near-copies of each other (same header/nav/breadcrumb → jumbotron → `.thoughts-layout` + TOC → aside/previews → footer skeleton, differing only in which optional includes appeared and one CSS class), and `events.html`/`orgs.html` were the same story (same skeleton, differing only in an action button's label and which page field it read).

Both groups are now consolidated via Jekyll layout-chaining rather than merged into one literal file: each original layout name (`research.html`, `thoughts.html`, `briefs.html`, `papers.html`, `events.html`, `orgs.html`) is a ~5-line stub whose own front matter sets `layout: article` (or `layout: event-org`) plus a few flags (`include_audio`, `post_class`, `include_bio`, `action_field`, etc.), and delegates to one real shared skeleton (`_layouts/article.html`, `_layouts/event-org.html`) that reads those flags via Jekyll's `layout.*` variable. This was deliberately **not** done by changing `page.layout` itself and collapsing the stub files away — `page.layout` is read as a content-type discriminator well outside these layout files (`jumbotron.html`, `image.html`, `audio.html`, `video.html`, `style.html` all branch on `page.layout == "research"` etc.), so keeping each stub's own name/layout value intact avoids a much larger, riskier audit of every one of those cross-cutting conditionals.

Net effect: file count went from 27 to 29 (two new shared skeletons, no stub deleted), but duplicated logic dropped from ~240 lines across 6 files to ~100 (single skeleton + tiny stubs) — future changes to the shared skeleton now happen in one place instead of needing to be replicated by hand across every content type.

The rest of the 27 (`dm.html`, `podcast.html`, `book.html`, `signal.html`, `quick-thoughts.html`, `labs.html`, `demos.html`, `icons.html`, `people.html`, `news.html`) were checked and found to have genuinely distinct structure — not code drift, real differences in what each content type needs (podcast's two-column audio-player layout, book's review/quote block, demos' related-demos aside, icons.html's completely different topic-grid shape). Forcing those into a shared template would mean parameterizing away real differences, not removing duplication — left as-is.

## Standing up a new consumer

What a brand-new consumer needs, now that the sections above cover most per-site config with one shape each. No custom edits to any shared `govfresh-ui` include should be required for a site that fits this — if one turns out to be needed, that's a signal something should have been data-driven here and wasn't.

- **`_config.yml`**: `title`/`description`/`url`/`author`/`logo` (identity Jekyll itself and its plugins read directly — these stay in `_config.yml`, not `site.json`, since `jekyll-feed`/`jekyll-sitemap`/etc. expect them there) plus a real `collections:`/`defaults:` block matching this site's own content model. This part is inherently custom — different sites have different content types — and isn't something to consolidate away.
- **`_data/site.json`**: feedback, scangov, cta_banner, analytics, theme — see above for the full shape. One file, one shape, every key independently optional except what `footer.html`/`analytics.html`/`header.html`/the webmanifest actually read.
- **`_data/csp.json`**: real CSP directives for this site — see the CSP section above.
- **`_data/nav.json`**, **`_data/connect.yml`** (icon-class block + a real `docs:` list for the connect page — see `social.html`'s default branch), **`_data/site-index.yml`** (which collections to index, and under what label).
- **`assets/img/favicon/`**: `favicon.svg` (this site's own square icon mark), `favicon.ico`, `apple-icon-180x180.png`, `android-icon-192x192.png` — `site.webmanifest` needs no authoring at all, it's vendored and self-populates from `_config.yml`/`site.json`.
- **`_includes/brand-mark.html`** (this site's own inline navbar SVG — see "`#logo`" below) and a real `_people/<you>.md` entry (required even for a single-author site — see `includes/README.md`).

## Accessibility: WCAG 2.2 AAA where it can be met

Every shared include, layout, style and script must meet [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA, and the AAA criteria the sites meet, in light and dark themes. Which AAA criteria are met, not met and not applicable, and why, is listed in [govfresh-standards `accessibility/`](https://github.com/govfresh/govfresh-standards/tree/main/accessibility). Check before merging:

- **Automated scan.** Run [axe-core](https://github.com/dequelabs/axe-core) with the tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` and `wcag2aaa` on every state the change touches (empty, filled, error, no results), in light and dark. Zero violations.
- **Keyboard.** Everything works with the keyboard alone, in a sensible order, with no trap (2.1.1, 2.1.2, 2.4.3). Focus is always visible, as the 3px ring from `theme/gf-theme.css` (2.4.7, AAA 2.4.13), and no part of a focused thing is hidden under a sticky header or banner (AAA 2.4.12): give focusable things `scroll-margin`. A focused link inside a scrolling box (a wide table, a code block) scrolls fully into the box, ring included (`js/theme.js`).
- **Targets.** Every link and control is at least 24 by 24 CSS pixels (2.5.8). Buttons, nav links, pagination, fields, close buttons, dropdown items, breadcrumbs, footer links, share buttons, map controls, the table of contents and a link alone in a table cell are 44 by 44 CSS pixels (AAA 2.5.5), set in the "Target size" section of `theme/gf-components.css`. A link inside a sentence is left alone. In a site's own markup, put `gf-target` on a link that is alone on its line, or `gf-targets` on a list whose links are all alone. Check a built site with `node ../govfresh-ui/scripts/check-targets.mjs` from its folder while `npm run serve:a11y` runs.
- **Reading layout.** Blocks of text in `main` stop at `--gf-measure` (32em, about 65 characters, none over 80; 76ch for the shared monospace classes) and wrapped text has line spacing of 1.5 or more (AAA 1.4.8), set in the "Reading layout" rule of `theme/gf-components.css`. Tables, code and row lists keep the full width. Use `em`, not `ch`, for a text measure: `ch` is a zero's width, so 80ch runs to about 110 characters. Check a built site with `node ../govfresh-ui/scripts/check-measure.mjs` from its folder while `npm run serve:a11y` runs.
- **Motion and timing.** Nothing moves, loops or changes on its own (no animated GIFs, autoplay, carousels or timed updates), and a message never goes away on a timer: it stays until the reader's next action (2.2.2, AAA 2.2.3, 2.2.4). Under `prefers-reduced-motion` every transition and animation is off (the rule in `theme/gf-components.css`); a script that animates by itself (Chart.js, Leaflet's panning) checks the setting too (AAA 2.3.3). Check a built site with `node ../govfresh-ui/scripts/check-motion.mjs` from its folder while `npm run serve:a11y` runs.
- **Links and context.** Every page but the home page and the 404 page has `includes/breadcrumb.html` after the nav: Home, then the parent section, then the current page, marked `aria-current="page"` (AAA 2.4.8). The nav marks the current page's link `aria-current="page"` and, on a page inside a section, the section's link `aria-current="true"`. Link text says where the link goes on its own (no "here", "more" or "learn more"; AAA 2.4.9), and links open in the same tab: no `target="_blank"` and no "opens in a new tab" (AAA 3.2.5). A redirect is instant (`meta refresh` delay 0). Check a site's content with `npm run lint:content` from its folder.
- **Headings and structure.** The nav is the page's one `<header>` banner, then one `main` and one `footer`; every `nav` has its own name. Each page has one h1, and headings go down one level at a time (AAA 1.3.6, 2.4.10). Long text gets a heading at least every 300 words. Decorative icons are hidden with `aria-hidden="true"`; an icon that stands alone in a link gets a name on the link. Fields for a name, email, phone or organization have `autocomplete`. Check a built site with `npm run lint:structure` from its folder.
- **Plain language.** A page reads at grade 9 or below, scored with the Automated Readability Index the way ramp-check scores it (AAA 3.1.5). The first time an abbreviation appears on a page, give its full form: "Full Form (ABBR)", "ABBR (full form)", `{% include abbr.html a="ABBR" %}` or link text to a page about it (AAA 3.1.4). The first use of a word in the glossary links to its entry: `[open data](/glossary/#open-data)` or `{% include term.html t="open-data" %}` (AAA 3.1.3). The words live in `data/abbreviations.json` and `data/glossary.json`, vendored to each site's `_data/`; each site has a `/glossary/` page built from `includes/glossary.html`, linked in the footer. Old posts and other archive content keep their original words, so they keep their warnings. Check a site's content with `npm run lint:content` from its folder.
- **Media.** Every one of the site's own video and audio players (the podcast, demos) has its own transcript: `_data/transcripts/<key>.yml` (the YouTube ID, or the file name without `.mp3`) and `includes/media-transcript.html` right under the player (1.2.1, AAA 1.2.8). In a feed, where the transcript is on the item's page, link to it next to the player and name that address on the player (`youtube.html transcript=`, or `data-transcript-href` on `<audio>`). Mark own players `data-own-media` (`youtube.html own=true`); other people's videos in posts aren't marked. Embed single videos, not playlists. Check a built site with `npm run lint:structure` from its folder.
- **Forms and help.** A field people might get wrong has a hint tied by `aria-describedby` (AAA 3.3.5). A form that sends data lets people review, undo or confirm before it does (AAA 3.3.6). Don't embed someone else's form (Google Forms, Substack signup): link to it. Every `<iframe>` has a `title` (4.1.2). Nothing needs a mouse, a drag or a hover (AAA 2.1.3): a chart has its Data table, a map its List of places. Check a built site with `npm run lint:structure` from its folder.
- **Contrast.** Text 7:1, large text 4.5:1 (AAA 1.4.6), UI parts 3:1 (1.4.11), including tints such as highlights. `npm run lint:contrast` checks every token pair.
- **Form fields.** Field borders use `--gf-field-border` (set in `theme/gf-theme.css`), not the faint `--bs-border-color`, so a field's edge has 3:1 contrast. A search or single-field form gets a visible submit button.
- **Reflow and spacing.** No sideways scroll at 320 CSS pixels or 200% zoom, and nothing clipped with WCAG text spacing applied (1.4.4, 1.4.10, 1.4.12).
- **High contrast.** Anything shown only by a background colour uses system colours under `@media (forced-colors: active)`.
- **Names and messages.** Every field has a visible label (3.3.2). Changes that don't move focus, like a result count, are announced in a `role="status"` region (4.1.3). Headings and landmarks describe the page (1.3.1, 2.4.6).
- **Browser tests.** Add the checks to the component's `tests/` page, as `tests/site-search/test.py` does. Use `tests/a11y.py` for axe: A, AA and AAA findings all fail.
- **Run them.** `npm install` once, then `npm run lint` (token contrast, no justified text) and `npm run test:components`. CI runs both.
- **Whole sites.** Each site runs [ramp-check](https://github.com/Mayor-s-Office-of-Innovation/ramp-check) on a page per layout, light and dark, phone and desktop: `npm run build`, `npm run serve:a11y`, then `npm run a11y`. Each config uses `policy: "wcag-aaa"`: A, AA and AAA all block, except reading level (3.1.5), which warns because archive posts keep their words. Exceptions go in the site's `a11y-allowlist.json` (rule, target, reason, expiry); a known false alarm on one page goes in `a11y-baseline.json` (`npx ramp-check baseline`), which is tied to that page and expires after 180 days.

How the sites got to AAA, step by step: `plans/wcag-aaa.md`.

## Content conventions

Accumulated authoring rules for anyone (human or agent) writing markup against this theme — not enforced by a linter, so they only hold if whoever's editing a consumer's templates knows to follow them:

- **No `text-uppercase` eyebrow/caption labels.** Full caps reads as shouting and turns an ordinary word ("sections", "schemas") into something a reader has to re-parse as "not really a word". Use the `.gf-eyebrow` class (`theme/gf-components.css`) instead, and keep the label text itself in sentence case.
- **Badges are regular weight, not bold** (`.badge` sets `font-weight: 400` in `theme/gf-components.css`). A status tag is a label, not emphasis — don't reintroduce bold with an inline style or a wrapping `<strong>`.
- **Don't use `<strong>` unless the content genuinely needs emphasis and that's actually been asked for.** It's not a default way to make a name or title stand out — links, headings, and table structure already carry that weight. Reach for it only when someone explicitly wants a word or phrase emphasized.
- **Don't make a heading (`h1`–`h6`) or a table header cell (`th`) a link, except a card title.** A clickable page or section heading, or column header, reads as ambiguous — is it a label or a control? Link the body text/data cell instead. A card title is the exception: it names the thing the card opens, so link it with `.card-link`, which stretches the link over the whole card (as `card-grid.html` and `photo-card.html` do). A card with no title link can use `.card .body-link::after` on one visible link elsewhere in it.
- **Button/link labels are noun phrases, not verb phrases.** "Specification", not "Read the specification"; "Core profile", not "or see the core profile". The control itself (a `<button>`/`<a class="btn">`, or its position as a link) already signals that clicking does something — restating the action in the label is redundant, and inconsistent verb choices ("Read"/"See"/"View"/"Go to") across a page read as sloppier than they are. Says what you'll get, not what to do to get it.

## Development notes

- No npm package, no build step — stays static-host-friendly, matching how both consumer sites deploy (GitHub Pages). `package.json` exists only for the lint and test tools (axe-core); nothing is published.
- Do not edit a consumer's vendored copy directly. Make the fix in `govfresh-ui`, then re-vendor into consumers.

## License

[MIT](LICENSE).

`govfresh-ui` is currently built on Bootstrap. The plan is to separate GovFresh's own styles and templates from it.

Third-party files in `vendor/` keep their own licenses, which the MIT license above does not replace:

| Material | License |
|---|---|
| Bootstrap (`vendor/bootstrap.*`) | [MIT](https://github.com/twbs/bootstrap/blob/main/LICENSE) |
| Public Sans (`vendor/fonts/public-sans/`) | [SIL Open Font License 1.1](vendor/fonts/public-sans/OFL.txt) |
| Leaflet 1.9.4 (`vendor/leaflet/`) | [BSD 2-Clause](vendor/leaflet/LICENSE) |
| Chart.js 4.5.1 (`vendor/chartjs/`) | [MIT](vendor/chartjs/LICENSE.md), including [@kurkle/color](vendor/chartjs/LICENSE-kurkle-color.md) |
| Roboto Mono (`vendor/fonts/roboto-mono/`) | [SIL Open Font License 1.1](vendor/fonts/roboto-mono/OFL.txt) |
| Font Awesome Free icons (`vendor/icons/`) | [CC BY 4.0](https://fontawesome.com/license/free) |
