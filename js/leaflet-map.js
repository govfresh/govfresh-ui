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
    var map = L.map(wrapper.querySelector('.gf-map-canvas'), { scrollWheelZoom: false })
      .setView(data.center, data.zoom || 7);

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

  // The same places as text, for anyone who can't use the map or pick apart
  // overlapping pins.
  function list(wrapper, markers) {
    if (!markers.length) return;
    var details = el('details', '', 'gf-map-list p-2');
    details.appendChild(el('summary', 'List of places'));
    var items = el('ul', '', 'mt-2 mb-0');
    markers.forEach(function (marker) {
      var item = el('li', '', 'mb-2');
      item.appendChild(marker.url ? link(marker.url, marker.title) : document.createTextNode(marker.title));
      [marker.meta, marker.text].forEach(function (line) {
        if (line) item.appendChild(el('div', line));
      });
      if (marker.source) {
        var source = el('div', 'Source: ');
        source.appendChild(marker.sourceUrl ? link(marker.sourceUrl, marker.source) : document.createTextNode(marker.source));
        item.appendChild(source);
      }
      if (marker.directions) {
        var directions = link('https://www.google.com/maps/place/' + marker.lat + ',' + marker.lng, 'Directions');
        directions.setAttribute('aria-label', 'Directions to ' + marker.title);
        item.appendChild(directions);
      }
      items.appendChild(item);
    });
    details.appendChild(items);
    wrapper.appendChild(details);
  }

  // Default marker images sit beside the vendored Leaflet.
  document.querySelectorAll('.gf-map:not([data-ready])').forEach(function (wrapper) {
    wrapper.setAttribute('data-ready', '');
    build(wrapper);
  });
})();
