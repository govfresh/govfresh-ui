// Pairs with includes/bar-chart.html. Colors and font come from the theme and
// follow a light/dark change.
(function () {
  function token(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function paint(chart) {
    var ink = token('--bs-body-color');
    var grid = token('--bs-border-color');
    chart.data.datasets[0].backgroundColor = ink;
    Object.keys(chart.options.scales).forEach(function (axis) {
      chart.options.scales[axis].ticks.color = ink;
      chart.options.scales[axis].grid.color = grid;
    });
    chart.options.plugins.legend.labels.color = ink;
    chart.update();
  }

  function build(wrapper) {
    var data = JSON.parse(wrapper.querySelector('script[type="application/json"]').textContent);
    var chart = new Chart(wrapper.querySelector('canvas'), {
      type: 'bar',
      data: {
        labels: data.rows.map(function (row) { return row.label; }),
        datasets: [{ label: data.label, data: data.rows.map(function (row) { return row.value; }) }]
      },
      options: {
        indexAxis: 'y',
        maintainAspectRatio: false,
        animation: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        scales: { x: { ticks: {}, grid: {} }, y: { beginAtZero: true, ticks: { autoSkip: false }, grid: {} } },
        plugins: { legend: { labels: {} } }
      }
    });
    // Group thousands in the table to match the chart's axis labels.
    wrapper.querySelectorAll('tbody td:last-child').forEach(function (cell) {
      var value = Number(cell.textContent);
      if (!isNaN(value)) cell.textContent = value.toLocaleString('en-US');
    });
    paint(chart);
    new MutationObserver(function () { paint(chart); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] });
  }

  document.querySelectorAll('.gf-chart:not([data-ready])').forEach(function (wrapper) {
    wrapper.setAttribute('data-ready', '');
    build(wrapper);
  });
})();
