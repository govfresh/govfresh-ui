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
      directions.target = '_blank';
      directions.rel = 'noopener';
      box.appendChild(directions);
    }
    return box;
  }

  function build(wrapper) {
    var data = JSON.parse(wrapper.querySelector('script[type="application/json"]').textContent);
    // On a touch screen a one-finger swipe scrolls the page, not the map;
    // pinching zooms and moves it.
    var touch = L.Browser.mobile || L.Browser.touch && window.matchMedia('(pointer: coarse)').matches;
    var map = L.map(wrapper.querySelector('.gf-map-canvas'), { scrollWheelZoom: false, dragging: !touch })
      .setView(data.center, data.zoom || 7);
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
    (data.markers || []).forEach(function (marker) {
      var options = { title: marker.title, alt: marker.title };
      if (icons[marker.icon]) options.icon = icons[marker.icon];
      L.marker([marker.lat, marker.lng], options).bindPopup(popup(marker)).addTo(map);
      if (marker.path) path.push([marker.lat, marker.lng]);
    });
    if (path.length > 1) L.polyline(path, { weight: 2, className: 'gf-map-path' }).addTo(map);
    list(wrapper, data.markers || []);
  }

  // The same places as a table, in a closed accordion under the map (the
  // data accordion bar-chart.html also uses), for anyone who can't use the
  // map or pick apart overlapping pins.
  var listCount = 0;
  function list(wrapper, markers) {
    if (!markers.length) return;
    listCount += 1;
    var id = 'gf-map-places-' + listCount;

    var accordion = el('div', '', 'accordion gf-data-accordion');
    var item = el('div', '', 'accordion-item');
    var header = el('h3', '', 'accordion-header');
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
