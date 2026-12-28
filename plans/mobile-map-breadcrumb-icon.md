# Mobile map, dark-mode map icons, mobile breadcrumb, Southern Unionists phone icon

Four fixes found on Southern Unionists. Three live in govfresh-ui and go to every site that uses it. One is Southern Unionists only.

## 1. Map traps scrolling on phones

**Problem:** On a touch screen, a one-finger swipe over the map moves the map instead of the page. The map is 600px tall (420px compact), so on a phone it fills most of the screen and there is little room left to swipe past it.

**Cause:** [js/leaflet-map.js](../js/leaflet-map.js) turns off scroll-wheel zoom but leaves Leaflet's one-finger `dragging` on. [theme/gf-components.css](../theme/gf-components.css) sets a fixed height with no phone size.

**Fix (govfresh-ui):**
- In `leaflet-map.js`, turn off one-finger dragging on touch screens: `dragging: !L.Browser.mobile`. Pinch zoom and the + / − buttons still work, and pinching moves the map too.
- Add a short hint under the map on touch screens only: "Pinch to zoom or move the map." Plain text, not a live region.
- In `gf-components.css`, cap the map height on small screens, for example `height: min(600px, 60vh)` (compact: `min(420px, 50vh)`), so page above and below the map is always in reach.
- Keep the "List of places" table as the non-map way in.

## 2. Map icons missing in dark mode

**Problem:** In dark mode, the round marker badges show as plain light circles with no glyph.

**Cause:** The dark-mode rule in `gf-components.css` (around line 1457) forces every Font Awesome glyph to `--bs-body-color` with `!important`. The map badge background is also `--bs-body-color`, so the glyph is light on light.

**Fix (govfresh-ui):** Add `.gf-map-badge i` (and `.gf-map-badge .svg-inline--fa`) to the existing `color: inherit !important` exception that buttons use, so the glyph takes the badge's own `--bs-body-bg` color. Check badge contrast in both themes (glyph vs badge 3:1, badge edge vs map 3:1) and under forced colors.

## 3. Breadcrumb hidden on phones

**Problem:** The breadcrumb never shows below the `md` breakpoint.

**Cause:** [includes/breadcrumb.html](../includes/breadcrumb.html) has `d-none d-md-block` on its wrapper.

**Fix (govfresh-ui):** Remove `d-none d-md-block`. Check spacing under the nav on phones, the `.breadcrumb-bar + main .hero-*` padding rule, wrapping of long labels at 320px, and the 24px link target. This changes every site that uses the shared breadcrumb, so check each one.

## 4. Southern Unionists phone icon

**Problem:** The site needs a proper icon for phone home screens.

**Now:** `assets/img/favicon/` has `apple-icon-180x180.png` and `android-icon-192x192.png`, both a grayscale "SU" in a thin box, and `favicon.html` links them. They load, but they are plain and edge-to-edge, so phones crop or pad them poorly.

**Fix (southern-unionists only):** Replace the 180px (Apple) and 192px (Android) PNGs with the white "SU" mark on the site's dark color (#1a1a1a), padded so phones don't crop it. The manifest is shared by every site, so it stays as it is.

## Build order

1. Dark-mode map icons (one CSS rule, smallest change).
2. Breadcrumb on phones.
3. Map scrolling on phones.
4. Copy 1 to 3 into every site with `node scripts/check-sync.js` (check what `--write` replaces first).
5. Southern Unionists phone icon.

## Checks before done

- axe-core (`wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa`), light and dark, zero violations, on: the Southern Unionists map page, a unit page, a profile with a compact map, and a page with a breadcrumb.
- Touch test on an iPhone over the network address: swipe past the map, pinch, tap a marker, open the list of places.
- Keyboard: zoom buttons, markers and the list are reachable, focus visible.
- 320px and 200% zoom: no sideways scroll, breadcrumb wraps.
- High contrast mode: badges and breadcrumb still visible.
- Add the map checks to a browser test in `tests/leaflet-map/`.

## Status

Built 2026-12-28. Open item: map pins that overlap where places are close together fail axe's target-size check on the Southern Unionists map and unit pages. This was already the case before this work. The list of places under each map is the full-size equivalent.
