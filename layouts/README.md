# govfresh-ui layouts

Jekyll `_layouts`-compatible full-page templates, vendored (copied) into each consumer's own `_layouts/` directory — same no-build-step model as `includes/`. See `../SYNCING.md`.

Unlike `includes/`, these are complete pages: front matter, `header.html`/`nav.html` through `footer.html`, no fragment left for the consumer to assemble around them.

## `article.html`

The standard content page, in the style of a Wikipedia article: breadcrumb, `h1`, one plain lead sentence, then the content beside the "On this page" list. Inside it every `h2` has the same size and a rule under it, whatever the page type. Put `infobox.html` first in the content for a facts box.

Page data: `title`; `lead` (falls back to `description`); `crumb_label` + `crumb_href`, or `parent` + `label` as in `post.html`. A site layout can set `layout: article` in its own front matter and output only its sections, so data pages built by a plugin get the same page.

## `people.html`

Renders a real public `/people/<name>` profile page — sidebar (photo, position/org, social icons, optional role badge), body (full bio). See `../includes/README.md`'s "`_people` is required on every consumer" section for the collection/defaults setup every consumer needs before this layout will render anything.

## `site-index.html`

Renders a page listing every content collection a consumer wants indexed, grouped into labeled sections. Reads `site.data.site-index.sections` — each consumer's own `_data/site-index.yml`, **not** vendored (per-site data, like `_data/csp.json`/`_data/site.json`) — a list of `{label, collection}` pairs, one per Jekyll collection to include:

```yaml
sections:
  - label: Notes
    collection: posts
  - label: Work
    collection: work
```

For each section, it pulls `site[section.collection]`, filters out anything with `sitemap: false` set or no `title`, and only renders that section's heading + card grid at all if at least one item survives the filter — a section with zero qualifying items (an empty collection, or one whose only entry is an unpublished template file) renders nothing, not an empty heading. This is the standard for "how does a consumer get a site index that scales" — adding a new collection to the index is a two-line data-file edit, not a template change, and collections don't need to be pre-checked for emptiness before listing them. Not every collection needs to be listed: govfresh's own `_data/site-index.yml` deliberately excludes `events`/`orgs`/`people` (thin or single-purpose collections that aren't useful as a public index category) even though all three exist as real collections there.

Needs a real content page pointing at it, description following the standard "A complete index of `{domain}`." convention (no need to hand-list what's in it — the page itself does that):

```yaml
---
layout: site-index
title: Site index
description: "A complete index of example.com."
permalink: /site-index/
---
```

## `services.html` / `service.html`

`services.html` lists services and themes. It uses the `_services` collection (sorted by `order`) when a consumer has one, and `site.data.services.services` otherwise.

`service.html` is one service's page: "Services" breadcrumb, title, description, list, then any body text. It needs a `services` collection (`permalink: /services/:title`) and defaults setting `layout: "service"`, `folder: "Services"`, `parent: "services"`. Front matter: `title`, `description`, `icon`, `order`, `items`.

## `post.html`

The one layout for long-form posts — lukefretwell's notes and govfresh's thoughts both use it (set `layout: "post"` in the collection defaults; no per-collection copies). Hero (title, description, image, byline, date, updated, read time) sits in the content column so the "On this page" sidebar starts level with the h1. Breadcrumb comes from `page.parent` + `page.label` (falling back to `page.folder`). Requires a site-owned `post-after.html` include (more-notes on lukefretwell, previews on govfresh; may be empty). Extras like contributors, bio and topics render only when the page has the data. Posts have no share links; `share.html` stays available for a site that wants it.
