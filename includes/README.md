# govfresh-ui includes

Jekyll `_includes`-compatible partials, vendored (copied) into each consumer's own `_includes/` directory — same no-build-step model as `vendor/`. See `../SYNCING.md`.

## `nav.html`

Site navigation with Bootstrap's native `.navbar`/`.navbar-collapse` (mobile toggle is `data-bs-toggle="collapse"` — no custom JS). Logo and per-item icons are both conditional, driven by two naming conventions rather than being hardcoded per site:

It renders inside `<header class="site-header">`, the page's one banner landmark, so a layout never wraps it in its own `<header>`. The link to the current page gets `aria-current="page"`. On a page inside a section (`/work/openacr` under `/work`), the section's link gets `aria-current="true"` and looks the same (WCAG AAA 2.4.8). `/about`, `/about/` and `/about.html` count as the same page.

### Logo convention

Set `logo: <include-filename>` in `_config.yml` to point at a partial (found in the consumer's own `_includes/`) that renders the brand mark. If `site.logo` is unset, `nav.html` falls back to plain text: `{{ site.title }}`.

**Markup**: `brand-mark.html` inlines the actual `<svg id="logo" class="logo" fill="currentColor" aria-hidden="true">...</svg>` markup directly — not an `<img src>` reference. Inlining is what makes the mark CSS-modifiable: `fill="currentColor"` on the root `<svg>` lets it inherit `color` from `.navbar-brand`, the same way text would, so it tracks light/dark mode via the site's existing `--bs-body-color` token and repaints on `.navbar-brand:hover` — all handled by `govfresh-ui/theme/gf-components.css`, with no per-site dark-mode filter/invert rule needed. `aria-hidden="true"` on the `<svg>` avoids double-announcing the name, since the parent anchor already carries it via `aria-label`.

**Source SVG requirements**: this only works cleanly if the mark is monochrome — `fill="currentColor"` on the root `<svg>`, no per-shape `fill` overrides, no gradients or partial opacity, no background rect. A background rect is the one that bites: it would stay its own hardcoded color while the mark's `currentColor` fill flips for dark mode, breaking contrast in whichever mode the rect no longer matches. (Both sites' `assets/img/brand/logo.svg` — kept as the source-of-truth asset file even though the include inlines its content — went through exactly this cleanup: flat single-color paths, transparent background.)

Example: both `govfresh.github.io` and `luke.fretwell.github.io` set `logo: brand-mark.html`, each with its own inline-SVG `brand-mark.html` (different artwork, same convention) and a matching `assets/img/brand/logo.svg` source file. `assets/img/brand/` also holds `og.png`, the default Open Graph fallback image (referenced from `header.html`'s `og_image_path` logic, not from `nav.html`).

### Icon convention

Each entry in `site.data.nav.docs` (`_data/nav.json`) may set `icon: fa-some-icon` (a Font Awesome class suffix). If present, `nav.html` renders `<i class="fa-solid {{ item.icon }}">` before the label. If absent, no icon renders — no per-site branching needed here either. `icon-only: true` additionally hides the visible label text and moves it to `aria-label` instead, for icon-only nav items (e.g. a search link).

This is why the same `nav.html` already renders correctly for both current consumers without modification: `govfresh.github.io`'s `_data/nav.json` sets `icon` on every entry; `luke.fretwell.github.io`'s sets none.

## `breadcrumb.html`

Where the reader is (WCAG AAA 2.4.8): Home, then the parent section, then the current page as plain text marked `aria-current="page"`. Every layout includes it right after `nav.html`, with no params:

```liquid
{% include nav.html %}
{% include breadcrumb.html %}
```

It renders nothing on the home page, the 404 page, or a page with `hideBreadcrumb: true`. It reads the parent from page data, so the sites keep their own front matter names:

- `crumb_href` and `crumb_label` (southern-unionists' generated pages, `article.html`);
- otherwise `parent` and `label` (or `folder`), the way `post.html` names them; the link is `/<parent>/`;
- `breadcrumbParent: false` leaves the parent out, for pages with no section (govfresh.github.io's `_pages`). A parent that is the page itself is left out too;
- `crumbs`, a list of `{ label, href }`, for a deeper trail (schemaGov's term pages: Vocabulary, then the term's set). In Eleventy, compute it with a function in a `.11tydata.js` file: a list in front matter is shared by every paginated page.

The current page's name is `crumb_current`, else the title. A layout can still pass `href` and `label` (and `current`) to override. Under Jekyll it reads `page.*`; under Eleventy, the top-level data. After it runs, `gf_crumb_shown` says whether it drew anything (`article.html` uses it for its top spacing).

## `abbr.html`, `term.html` and `glossary.html`

Plain language (WCAG AAA 3.1.3, 3.1.4). The words live in `data/abbreviations.json` (abbreviation to full form) and `data/glossary.json` (`slug`, `term`, `match`, `definition`), vendored to each site's `_data/` by `check-sync.js`. schemaGov reads them into `site.data` in `_data/site.js`.

- `abbr.html` puts an abbreviation in a sentence with its full form: `{% include abbr.html a="WCAG" %}` renders `<abbr title="Web Content Accessibility Guidelines">WCAG</abbr>`. Use it the first time the abbreviation appears on a page, where writing "Full Form (ABBR)" would read badly, as in a heading.
- `term.html` links a word to its glossary entry: `{% include term.html t="open-data" %}`, or `text="open datasets"` for other words. A plain link to `/glossary/#open-data` works the same.
- `glossary.html` is the body of a site's `/glossary/` page: every word, then every abbreviation, each with an anchor. Use it in an `.html` page, not Markdown.

An unknown key or slug fails `npm run lint:content`. `footer.html` links to `/glossary/` when the site has a glossary.

## `footer-nav.html`

No params — reads `site.data.nav.docs` directly, same data source as `nav.html`. An optional `site.data.nav.footer` list (`title`, `url`) adds a second row of links that appear in the footer only, for pages that don't belong in the navbar.

## `link-list.html`

A headed list of links, for sources and related pages. Params: `items` (each with `title` or `name`, `url` or `link`, optional `source`), `heading`, optional `id`. Links open in the same tab, like every link (WCAG 3.2.5). Renders nothing when the list is empty.

```liquid
{% include link-list.html items=page.sources heading="Links" %}
```

## `timeline-item.html`

One timeline entry. Params: `title`, `url`, `date` (already formatted), `icon`. The site decides which entries to show and in what order:

```liquid
<ul class="timeline">
  {% for event in events %}{% include timeline-item.html title=event.title url=event.url date=event.date %}{% endfor %}
</ul>
```

## `infobox.html` and `infobox-row.html`

A Wikipedia-style facts box, floated right of the article text on wide screens and full width on phones. Params: `title`, `image` (site path or full https address), `alt`, `href` (where the image links), `caption`, `media` (HTML in place of the image, such as a map) and `rows`. Build `rows` by capturing `infobox-row.html` calls (`label`, `value`); a row with an empty value is left out:

```liquid
{% capture rows %}
  {% include infobox-row.html label="Born" value=born_html %}
  {% include infobox-row.html label="Unit" value=unit_link %}
{% endcapture %}
{% include infobox.html image=page.avatar alt=page.title rows=rows %}
```

Index pages list their links in a `<ul class="link-columns">` (as many 12rem columns as fit). A long list after an infobox, such as a table of people, starts below the box when its heading has `class="section-wide"`. A short table that should sit beside the box goes in a `<div class="table-responsive">`, which keeps to the space left of it.

## `photo-card.html`

A card column for a gallery. It takes explicit params, so a site maps its own field names to them: `image` (site path or full https address), `url`, `title`, `alt`, `width`, `height`, `caption`, `heading`, and an optional `badge`, `badge_class`, `badge_title`.

## `leaflet-map.html`

A map with markers and popups. Param: `data`, a JSON string built by the site (shape documented at the top of the file). On touch screens a one-finger swipe scrolls the page, not the map (pinch to zoom or move it), and a short hint says so. Pins too close together to tap apart show as one numbered badge, which zooms in to split them (or lists them in a popup if they share one spot). Below the map it adds a "List of places" toggle with the same content as the pins. No inline script: the data sits in an `application/json` block and `js/leaflet-map.js` reads it. A site with a map also copies `vendor/leaflet/` (see `SYNCING.md`) and allows `https:` images in its CSP for the OpenStreetMap tiles.

## `site-search.html`

A search box that shows results as you type, and a results page. `mode="box"` (the default, for a home page) lists the best 8 under the box and links to all of them; Enter or the Search button opens the results page. `mode="page"` (for the results page) shows every result for `?q=` in groups by kind, 10 to a group, then a "Show all" link to that kind in full (`?q=smith&kind=person`). Results have links only, no buttons; a failed load offers a "Try again" link. Other params: `index` (default `/search-index.json`), `results` (default `/search/`), `label`, `id`, and `empty` (HTML for no results and no JavaScript). The site builds the index, `{ kinds: [{ id, name }], entries: [{ k, n, h, a, w, d, t }] }` (`t` is optional text to match that isn't shown, such as a profile's field descriptions), and copies `js/site-search.js` to `assets/gf-ui/`. Matching, keyboard and text-only drawing are described at the top of `js/site-search.js`. A working example is `tests/site-search/`.

`search-box.html` puts a search box on pages that aren't about search, such as the 404 page (`layouts/not-found.html`). It shows only when the site's `_data/site.json` has `"search": "site-search"`.

## `bar-chart.html`

A horizontal bar chart plus the same figures in a table. Params: `data` (list of `label`, `value`), `label`, `heading_label`. A site with a chart also copies `vendor/chartjs/`.

```liquid
{% include bar-chart.html data=site.data.soldiers label="Union soldiers" heading_label="State" %}
```

## `fact-card.html`

One short fact as a card column. Params: `text`, optional `url`, `title` and `icon`. Wrap the cards in a row:

```liquid
<div class="row row-cols-1 row-cols-md-3 card-group">
  {% for fact in page.facts %}{% include fact-card.html text=fact %}{% endfor %}
</div>
```

## `footer.html`

No params — reads `site.data.site` (each consumer's own `_data/site.json`) for the CTA banner, feedback CTA, and ScanGov scorecard link, plus `site.data.site-index` (truthy check only, to decide whether to link `/site-index/` at all), always a link to `/accessibility-statement/` (every site has one; it lists the WCAG AAA criteria met, not met and not applicable) and `site.data.nav.docs` (via `footer-nav.html`). See the top-level `README.md`'s "Footer — shared include, per-site `site.json`" section for the exact data shape and the two footguns to avoid (`page.url` exact-match, and omitting rather than blanking optional sponsor fields). Ends with `{% include js.html %}</body></html>` — `js.html` itself stays local per consumer, but the closing tags live here now, not in `js.html`, on every consumer.

## `cta-banner.html`

Params: `links` (array of `{text, url, icon}` — `icon` optional, a bare Font Awesome solid icon name like `fa-envelope-open-text`, shown before the text when present) and optional `sponsor_text`/`sponsor_link` (plain data, not raw HTML — the include builds `Sponsor: <a href="{{ sponsor_link }}">{{ sponsor_text }}</a>` itself). Each link whose `url` matches the current `page.url` is filtered out before rendering (so the banner doesn't show a link to the page you're already on); the whole `#cta-banner` band only renders if at least one link survives that filter — only the sponsor `<span class="cta-banner-sponsor">` is separately conditional on `sponsor_text` being present. Pairs with `../js/cta-banner.js` (vendored to `assets/gf-ui/cta-banner.js`), which fades the whole band in after the reader scrolls past ~40% of the viewport and hides it again near the footer (`visibility: hidden`, so its links leave the tab order while hidden). While a focused element taller than the screen reaches under it, the band fades and lets clicks through but keeps its links in the tab order, so nothing covers the focused element (WCAG 2.4.12). The band's `id="cta-banner"` is still fixed, not parameterized.

## `favicon.html`

No params — four fixed-path `<link>` tags (SVG icon, `.ico` fallback, apple-touch-icon, web manifest) under each consumer's own `assets/img/favicon/`. Byte-identical because it only references filenames, never their content — each consumer supplies its own real `favicon.svg` (a separate square icon mark, not the navbar wordmark), `.ico`, PNGs, and `site.webmanifest` at those exact paths. Previously one consumer's `favicon.html` never got updated to reference its own already-present `favicon.svg` at all, and still ran an older `.ico` + 16×16/32×32 PNG chain instead — a good example of why per-consumer copies of a "should be identical" include drift: nobody notices a stale include until someone reads it side-by-side with the other consumer's version. `theme-color` meta tags are deliberately NOT here (they'd need to differ from a fixed shared value if a consumer's palette changed) — they live in each consumer's own `header.html`, light/dark aware.

## `share.html`

No params beyond `page.url`/`page.title`, already in scope. Fixed set of platforms (LinkedIn, Bluesky, Mastodon, X, Facebook, email, copy-link). The copy-link control is a real `<button>` handled by `js/share.js` (which the include loads, so a site needs no `copyLink()` of its own and no `'unsafe-inline'`), not an `<a href="javascript:void(0)">` — pick this version over either consumer's prior implementation if you find an older copy elsewhere.

## `author.html`

No params — reads `page.author` (falls back to `post.author` when looping a collection), loops it, looks each name up in `site.people`, links to the profile page, and only renders a byline at all if the matched profile has real content (`author_data.content.size > 1`). Renders the byline bare — no "By:" label — and every caller lists it before `date.html` (byline, then date, is the standard order).

## `date.html` / `updated.html`

No params — read `post.date`/`item.date`/`page.date` (and `.modified` for `updated.html`) already in scope, formatted with `site.date`. Both render bare (no "Posted:" label on `date.html`); `updated.html` keeps its "Updated:" label since it sits next to a bare date and needs to say which date it is.

## `read-time.html`

No params — reads `content` already in scope, estimates minutes at 175 words/minute. Renders bare (no "Estimated read time:" label), same convention as `date.html`. Byte-identical between consumers, so it's here rather than duplicated per-site. `read-time-bar.html` (the scroll-progress bar) is a separate, unrelated include and stays local to each consumer.

## `bio-card.html`

No params — reads an ambient `author_data` variable that the *caller* must assign before including it (same convention `social.html`'s `"small"` branch and `author.html` both use). Renders one bio card: avatar, name, social icons, short bio, "more about" link — all conditional on whether `author_data` actually has each field, nothing hardcoded.

## `bio.html`

```liquid
{% for author in page.author %}
  {% assign author_data = site.people | where: "title", author | first %}
  {% include bio-card.html %}
{% endfor %}
```

That's the whole file, byte-identical on every consumer. It's what makes `author_data` available to `bio-card.html` and `social.html`'s `"small"` branch.

## `_people` is required on every consumer, even single-author ones

Every consumer needs a real `_people` collection (`_config.yml`: `collections.people`, plus a `defaults` scope for `type: "people"` setting `folder`/`img-path`/`parent`/`layout`/`schematype`/`og-type` — copy govfresh's block verbatim) and a `people.html` layout. A single-author site's collection just has one entry. This isn't optional scaffolding for sites that "need" multiple authors — `author.html`/`bio-card.html`/`social.html` all assume `site.people` exists, so skipping it doesn't make those includes simpler, it makes them silently render nothing. (That was a real, previously-shipped bug here: luke.fretwell.github.io had no `_people` collection, so `author.html` and the bio box's social icons rendered empty. The fix was giving it a real `_people` entry, not adding a fallback branch to every include that touches author data — a second code path is more to keep in sync, not less.)

`_layouts/people.html` renders a real public `/people/<name>` profile page (sidebar: photo, name/position/org, social icons; body: full bio) — govfresh's version additionally includes `role.html` (team-role badge: "Maintainer"/"Contributor") and `analytics.html`, which are genuinely govfresh-specific (no team-role concept, no equivalent analytics setup, on a single-author site) and aren't part of the shared layout.

## `card-grid.html`

Icon cards. Params: `items`, `type` (`"service"` | `"theme"`), `size` (`"small"` | unset), `show_items` (print a service's list), `heading` (title element, default `h2`). A service links to its page when it has a `url`, and its list comes from `items` or `tags`, so both a `_services` collection and `data/services.json` work. Service cards sit two across; themes two, then four.

### Card sizes

`.card-feature` is the default and `.card-feature.card-sm` the compact size. Title (`.card-title`), icon (`.card-icon`) and spacing all derive from `--card-title-size`; description text is the same in both. A new size should only need to set that property. Don't add per-card utility classes for icon size or spacing.

## `toc.html`

The "On this page" list. Prints nothing when the page has no `h2`/`h3` with an id.

## `social.html`

Params: `size` (`"small"` | unset). `"small"` is the bio-box icon row; unset/default renders the full card-grid of connect-page links (used by the shared `connect.html` layout — see the top-level README's Connect section). The `"footer"` branch this used to also support was deleted — confirmed no caller anywhere passed `size="footer"`, on either site. Icon glyphs (and the `small` row's icon size) come from `site.data.connect.*`; connect-page cards are sized by `.card-sm` (each consumer needs its own `_data/connect.yml` — see below). The `"small"` branch's actual link *values* (email/website/linkedin/etc.) come from, in priority order: a matched `site.people` author profile → page-level front matter overrides. (Not a third `_config.yml`-scalar fallback tier — neither consumer's copy of this code ever actually read `site.email`/`site.linkedin` as a fallback, despite an earlier version of this doc claiming otherwise.) The email link normalizes with `| remove: 'mailto:'` before re-adding the prefix, since consumers aren't consistent about whether the source value already includes it.

### `_data/connect.yml` — icon-class mapping, not fully vendored yet

Both consumers need `_data/connect.yml`'s icon-size (`sm`/`md`/`lg`/`xl`) and icon-class (`email`/`linkedin`/`github`/etc.) keys — `social.html` reads them directly. Both consumers now also carry a real `docs:` list (their own connect-page links — real per-site content, not shareable). These aren't literally synced by `check-sync.js` (that only tracks the CSS/JS/font bundle) — if you add or change an icon-class key, update both files' shared portion by hand for now.

## Consumer CSS still required for anything not in `govfresh-ui/theme/gf-components.css`

`.navbar`/`.nav-link`/`.navbar-toggler`/`.navbar-collapse`/`#logo`/`.btn`/`.card`/`.badge`/`.breadcrumb`/`.icon-link`/`.bio-callout`/`.bio-avatar`/`.content-narrow`/`.thoughts-layout`/`.thoughts-toc`/`.cta-banner`/`.cta-banner-sponsor`/`footer`/`.footer-bar`/`.footer-nav`/`.icon-line`/`.img-caption`/`.img-credit`/`.card-feature`/`.card-sm`/`.card-icon`/`.card-description`/`.card-byline`/`.card-caption`/`.card-tags`/`.bio-text`/`.cta-text`/heading-anchor-link visibility are all in `govfresh-ui/theme/gf-components.css` now — vendoring the markup here does also get you the matching look for those. `.share`/anything else not listed there still needs each consumer's own styling. If you add markup here that needs shared styling, add the CSS to `gf-components.css` in the same change, not as a follow-up — that's the rule this exact pair of files broke twice already (once with the original theme split, once when `footer.html` was promoted to shared markup but its CSS was initially left per-consumer "because it genuinely differed" — it only differed because each site had separately hand-rolled it; once the markup was shared, the CSS should have moved with it in the same change, not a follow-up round after a user reported the visible mismatch).

## `media-transcript.html`

A closed "Transcript" accordion under a video or audio player, the same as ScanGov's. Params: `key` (a YouTube ID, or an audio file name without `.mp3`), `level` (heading level of the toggle, default 2; use one below the heading the player sits under) and an optional `id` for two players on one page. It reads `site.data.transcripts[key]`, so each transcript is its own `_data/transcripts/<key>.yml`: a list of paragraphs, each a string, or `speaker` and `text` for interviews. Text is escaped. Long transcripts scroll inside the box, which takes focus so keyboard users can scroll it. Draws nothing when there is no transcript. It marks itself `data-transcript-for="<key>"`, so `check-structure.mjs` can match each player to its own transcript (WCAG 1.2.1, AAA 1.2.8).

```liquid
{% include media-transcript.html key=page.video %}
{% include media-transcript.html key=episode_key level=3 %}
```

Clean up raw captions or speech-to-text with the `transcript-cleanup` skill. A working example and browser test is `tests/media-transcript/`.

## `youtube.html`

A YouTube video that loads only when someone presses play, the same as ScanGov's. The page shows YouTube's poster image and one button named "Play: title"; YouTube's frame, cookies and player script load after the press. Accessibility scans see that one button, not YouTube's player internals (which fail WCAG checks no site can fix). Params: `id` (the YouTube video id), `title`, an optional `class` for the wrapper, and an optional `transcript`: the address of the video's transcript when it's on another page, as in a feed. The page must also link to that address; `check-structure.mjs` looks for the link. A site that uses it also copies `vendor/lite-yt-embed/` (see `SYNCING.md`) and allows `https://www.youtube-nocookie.com` in `frame-src` and `https:` images in its CSP.

```liquid
{% include youtube.html id=page.video title=page.title class="ratio ratio-16x9 mb-4 border" %}
```

A working example and browser test is `tests/youtube/`.
