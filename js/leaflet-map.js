// Pairs with includes/leaflet-map.html. Popups are built as DOM nodes, so
// marker data is never parsed as HTML.
(function () {
  function el(tag, text, className) {
    var node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function link(href, text, className) {
    var a = el('a', text, className);
    a.href = href;
    return a;
  }

  function popup(marker) {
    var box = el('div');
    var title = el('p', '', 'fw-bold mb-1');
    title.appendChild(marker.url ? link(marker.url, marker.title) : document.createTextNode(marker.title));
    box.appendChild(title);
    if (marker.meta) box.appendChild(el('p', marker.meta));
    if (marker.text) box.appendChild(el('p', marker.text));
    if (marker.source) {
      var source = el('p', 'Source: ');
      source.appendChild(marker.sourceUrl ? link(marker.sourceUrl, marker.source) : document.createTextNode(marker.source));
      box.appendChild(source);
    }
    if (marker.directions) {
      var directions = link('https://www.google.com/maps/place/' + marker.lat + ',' + marker.lng, 'Directions', 'btn btn-sm');
      directions.setAttribute('aria-label', 'Directions to ' + marker.title);
      box.appendChild(directions);
    }
    return box;
  }

  function build(wrapper) {
    var data = JSON.parse(wrapper.querySelector('script[type="application/json"]').textContent);
    // On a touch screen a one-finger swipe scrolls the page, not the map;
    // pinching zooms and moves it.
    var touch = L.Browser.mobile || L.Browser.touch && window.matchMedia('(pointer: coarse)').matches;
    // Under reduced motion the map jumps instead of gliding (WCAG 2.3.3):
    // no zoom, fade or marker animation, no drift after a drag. Leaflet
    // pans with its own script, not CSS, so the reduced-motion rule in
    // gf-components.css can't stop it; every pan (arrow keys, a popup moving
    // into view, setView) goes through panBy, so panBy never animates.
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var map = L.map(wrapper.querySelector('.gf-map-canvas'), {
      scrollWheelZoom: false,
      dragging: !touch,
      zoomAnimation: !still,
      fadeAnimation: !still,
      markerZoomAnimation: !still,
      inertia: !still
    });
    if (still) {
      var panBy = map.panBy;
      map.panBy = function (offset, options) {
        return panBy.call(this, offset, L.extend({}, options, { animate: false }));
      };
    }
    map.setView(data.center, data.zoom || 7);
    if (touch) {
      var hint = el('p', 'Pinch to zoom or move the map.', 'gf-map-hint');
      wrapper.insertBefore(hint, wrapper.querySelector('.gf-map-canvas').nextSibling);
    }

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);

    // Page scrolling passes over the map until someone clicks into it.
    map.on('click', function () { map.scrollWheelZoom.enable(); });
    map.on('mouseout', function () { map.scrollWheelZoom.disable(); });

    var icons = {};
    Object.keys(data.icons || {}).forEach(function (name) {
      var icon = data.icons[name];
      if (icon.html) {
        // A Font Awesome icon in a round badge, for example "fa-solid fa-flag".
        // Leaflet copies an html string into every marker (one element would
        // move from marker to marker), so build it from the class names alone.
        var classes = String(icon.html).replace(/[^a-z0-9 -]/gi, '');
        var glyph = '<i class="' + classes + '" aria-hidden="true"></i>';
        icons[name] = L.divIcon({ html: glyph, className: 'gf-map-badge', iconSize: icon.size, iconAnchor: icon.anchor, popupAnchor: icon.popupAnchor });
        return;
      }
      icons[name] = L.icon({ iconUrl: icon.url, iconSize: icon.size, iconAnchor: icon.anchor, popupAnchor: icon.popupAnchor });
    });

    var path = [];
    var places = [];
    (data.markers || []).forEach(function (marker) {
      var options = { title: marker.title, alt: marker.title };
      if (icons[marker.icon]) options.icon = icons[marker.icon];
      places.push({ data: marker, marker: L.marker([marker.lat, marker.lng], options).bindPopup(popup(marker)) });
      if (marker.path) path.push([marker.lat, marker.lng]);
    });
    if (path.length > 1) L.polyline(path, { weight: 2, className: 'gf-map-path' }).addTo(map);
    group(map, places);
    list(wrapper, data.markers || []);
  }

  // Pins closer than GAP pixels would overlap (too small a target to tap or
  // click), so they show as one numbered badge until the map is zoomed in
  // far enough to split them. Regrouped on every zoom.
  var GAP = 40;
  function group(map, places) {
    var layer = L.layerGroup().addTo(map);
    var focusNext = null;

    function draw() {
      layer.clearLayers();
      var groups = places.map(function (place) {
        return { places: [place], point: map.latLngToLayerPoint(place.marker.getLatLng()) };
      });
      // Merge the closest pair until no two groups are within GAP.
      for (;;) {
        var best = null;
        for (var a = 0; a < groups.length; a++) {
          for (var b = a + 1; b < groups.length; b++) {
            var d = groups[a].point.distanceTo(groups[b].point);
            if (d < GAP && (!best || d < best.d)) best = { a: a, b: b, d: d };
          }
        }
        if (!best) break;
        var merged = groups[best.a].places.concat(groups[best.b].places);
        var sum = merged.reduce(function (s, p) { return s.add(map.latLngToLayerPoint(p.marker.getLatLng())); }, L.point(0, 0));
        groups.splice(best.b, 1);
        groups[best.a] = { places: merged, point: sum.divideBy(merged.length) };
      }
      groups.forEach(function (g) {
        var target = g.places.length === 1 ? g.places[0].marker : groupMarker(g);
        layer.addLayer(target);
        if (focusNext && g.places.indexOf(focusNext) !== -1 && target.getElement()) target.getElement().focus();
      });
      focusNext = null;
    }

    // Every pin stays in the tab order, even one outside the visible map.
    // When one takes focus there, the map moves to show it, so the focused
    // pin is always on screen (WCAG 2.1.1, 2.4.7). The map container must
    // not scroll itself to reach it either; Leaflet's panes are positioned,
    // not scrolled.
    map.getContainer().addEventListener('focusin', function (event) {
      var node = event.target;
      if (!node.classList || !node.classList.contains('leaflet-marker-icon')) return;
      var box = map.getContainer();
      box.scrollTop = 0; box.scrollLeft = 0;
      var found = null;
      layer.eachLayer(function (m) { if (m.getElement() === node) found = m; });
      if (found && !map.getBounds().pad(-0.05).contains(found.getLatLng())) {
        map.panTo(found.getLatLng(), { animate: false });
      }
    });

    function groupMarker(g) {
      var names = g.places.map(function (p) { return p.data.title; });
      var label = g.places.length + ' places: ' + names.join(', ');
      var icon = L.divIcon({ html: '<span aria-hidden="true">' + g.places.length + '</span>', className: 'gf-map-badge gf-map-group', iconSize: [32, 32], iconAnchor: [16, 16], popupAnchor: [0, -14] });
      var m = L.marker(map.layerPointToLatLng(g.point), { icon: icon, title: label });
      m.on('add', function () {
        var node = m.getElement();
        node.setAttribute('aria-label', label);
        // Leaflet sends no click for Enter on a pin; a button takes Enter and Space.
        node.addEventListener('keydown', function (event) {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          open();
        });
      });
      m.on('click', open);
      function open() {
        var bounds = L.latLngBounds(g.places.map(function (p) { return p.marker.getLatLng(); }));
        var zoom = Math.max(map.getBoundsZoom(bounds, false, L.point(GAP * 2, GAP * 2)), map.getZoom() + 1);
        var samePlace = bounds.getNorthEast().equals(bounds.getSouthWest());
        if (samePlace || zoom > map.getMaxZoom()) {
          // They can't be split by zooming: list them in one popup.
          var box = el('div', '', 'gf-map-group-popup');
          g.places.forEach(function (p) { box.appendChild(popup(p.data)); });
          m.bindPopup(box).openPopup();
          return;
        }
        focusNext = g.places[0];
        map.setView(bounds.getCenter(), zoom);
      }
      return m;
    }

    map.on('zoomend', draw);
    draw();
  }

  // The same places as a table, in a closed accordion under the map (the
  // data accordion bar-chart.html also uses), for anyone who can't use the
  // map or pick apart overlapping pins.
  var listCount = 0;

  // One level below the last heading before the map (h2 under the page's
  // h1, h3 under a section's h2), so heading levels never skip (WCAG 1.3.1).
  function headingLevel(node) {
    var level = 1;
    document.querySelectorAll('h1, h2, h3, h4, h5').forEach(function (h) {
      if (h.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) level = +h.tagName[1];
    });
    return Math.min(level + 1, 6);
  }
  function list(wrapper, markers) {
    if (!markers.length) return;
    listCount += 1;
    var id = 'gf-map-places-' + listCount;

    var accordion = el('div', '', 'accordion gf-data-accordion');
    var item = el('div', '', 'accordion-item');
    var header = el('h' + headingLevel(wrapper), '', 'accordion-header');
    var button = el('button', 'List of places', 'accordion-button collapsed');
    button.type = 'button';
    button.setAttribute('data-bs-toggle', 'collapse');
    button.setAttribute('data-bs-target', '#' + id);
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', id);
    header.appendChild(button);
    item.appendChild(header);

    var collapse = el('div', '', 'accordion-collapse collapse');
    collapse.id = id;
    var body = el('div', '', 'accordion-body');
    var table = el('table', '', 'table table-sm mb-0');
    var head = el('thead');
    var headRow = el('tr');
    ['Place', 'Details', ''].forEach(function (text) {
      var th = el('th', text);
      th.scope = 'col';
      headRow.appendChild(th);
    });
    head.appendChild(headRow);
    table.appendChild(head);

    var rows = el('tbody');
    markers.forEach(function (marker) {
      var row = el('tr');
      var place = el('th');
      place.scope = 'row';
      place.className = 'fw-normal';
      place.appendChild(marker.url ? link(marker.url, marker.title) : document.createTextNode(marker.title));
      row.appendChild(place);

      var details = el('td');
      [marker.meta, marker.text].forEach(function (line) {
        if (line) details.appendChild(el('div', line));
      });
      if (marker.source) {
        var source = el('div', 'Source: ');
        source.appendChild(marker.sourceUrl ? link(marker.sourceUrl, marker.source) : document.createTextNode(marker.source));
        details.appendChild(source);
      }
      row.appendChild(details);

      var directionsCell = el('td', '', 'text-nowrap');
      if (marker.directions) {
        var directions = link('https://www.google.com/maps/place/' + marker.lat + ',' + marker.lng, 'Directions');
        directions.setAttribute('aria-label', 'Directions to ' + marker.title);
        directionsCell.appendChild(directions);
      }
      row.appendChild(directionsCell);
      rows.appendChild(row);
    });
    table.appendChild(rows);
    body.appendChild(table);
    collapse.appendChild(body);
    item.appendChild(collapse);
    accordion.appendChild(item);
    wrapper.appendChild(accordion);
  }

  // Default marker images sit beside the vendored Leaflet.
  document.querySelectorAll('.gf-map:not([data-ready])').forEach(function (wrapper) {
    wrapper.setAttribute('data-ready', '');
    build(wrapper);
  });
})();
