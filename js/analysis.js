(() => {
  'use strict';

  const I = window.ISPU;

  function renderWeekday(rows) {
    if (!rows.length) {
      I.empty('#weekday-chart');
      return;
    }
    const data = ['Weekday', 'Weekend'].map(k => ({
      label: k === 'Weekday' ? 'Hari kerja' : 'Akhir pekan',
      value: I.avg(rows.filter(d => d.jenis_hari === k), 'max'),
      n: rows.filter(d => d.jenis_hari === k).length,
      color: k === 'Weekend' ? '#80afd3' : I.COLORS.blue
    })).sort((a, b) => b.value - a.value);
    I.drawBars('#weekday-chart', data, { format: v => I.fmt2.format(v), unit: ' poin ISPU' });
  }

  function renderSeason(rows) {
    if (!rows.length) {
      I.empty('#season-chart');
      return;
    }
    const data = ['Musim Hujan', 'Musim Kemarau'].map(k => ({
      label: k,
      value: I.avg(rows.filter(d => d.musim === k), 'max'),
      n: rows.filter(d => d.musim === k).length,
      color: k === 'Musim Hujan' ? '#79afd1' : '#4d8fc4'
    })).sort((a, b) => b.value - a.value);
    I.drawBars('#season-chart', data, { format: v => I.fmt2.format(v), unit: ' poin ISPU' });
  }

  function renderStations(rows) {
    const compactLabels = document.querySelector('#station-chart').clientWidth < 360;
    const data = d3.rollups(rows, values => {
      const row = values[0];
      const name = row.nama_stasiun || row.kode_stasiun;
      const city = row.kota_administrasi || 'wilayah tidak diketahui';
      return {
        label: compactLabels ? row.kode_stasiun : `${row.kode_stasiun} — ${name}`,
        station: row.kode_stasiun,
        value: d3.mean(values, d => d.max),
        n: values.length,
        detail: `${row.kode_stasiun} — ${name} (${city}); ${I.fmt0.format(values.length)} hari saat menjadi lokasi puncak ISPU regional.`
      };
    }, d => d.kode_stasiun)
      .map(([, values]) => values)
      .sort((a, b) => b.value - a.value);

    I.drawBars('#station-chart', data, {
      format: v => I.fmt2.format(v),
      unit: ' poin ISPU',
      detail: d => d.detail,
      onClick: d => {
        I.state.station = d.station;
        document.getElementById('filter-station').value = d.station;
        I.state.month = 'all';
        I.render();
        I.showToast(`Data disaring menurut stasiun ${d.label}`);
      }
    });
  }

  function renderPollutants(rows) {
    const data = d3.rollups(rows.filter(d => I.normPol(d.critical) !== 'N/A'), v => v.length, d => I.normPol(d.critical))
      .map(([p, n]) => ({
        label: I.POLLUTANT_LABELS[p] || p,
        value: n,
        code: p,
        detail: `${I.pollutantDescription(p)}. Polutan kritis berarti parameter dengan indeks ISPU tertinggi pada catatan hari itu.`
      }))
      .sort((a, b) => b.value - a.value);

    I.drawBars('#pollutant-chart', data, {
      format: v => I.fmt0.format(v),
      unit: ' hari',
      detail: d => d.detail,
      color: '#72a9d0',
      onClick: d => {
        I.state.pollutant = I.state.pollutant === d.code ? 'all' : d.code;
        I.state.month = 'all';
        I.render();
        I.showToast(I.state.pollutant === 'all' ? 'Pilihan polutan dihapus' : `Data disaring menurut polutan ${d.label}`);
      }
    });
  }

  function renderAnalysisInsight(rows) {
    const insight = document.querySelector('#analysis-insight p');
    if (!rows.length) {
      insight.textContent = 'Tidak ada data yang cocok. Ubah pilihan filter.';
      return;
    }

    const comparisons = [
      {
        label: 'hari kerja dan akhir pekan',
        groups: d3.rollups(rows, values => d3.mean(values, d => d.max), d => d.jenis_hari)
          .map(([key, value]) => ({ label: key === 'Weekend' ? 'akhir pekan' : 'hari kerja', value }))
      },
      {
        label: 'musim hujan dan kemarau',
        groups: d3.rollups(rows, values => d3.mean(values, d => d.max), d => d.musim)
          .map(([key, value]) => ({ label: key.toLowerCase(), value }))
      }
    ];
    const largestDifference = comparisons
      .map(comparison => ({
        ...comparison,
        difference: comparison.groups.length === 2
          ? Math.abs(comparison.groups[0].value - comparison.groups[1].value)
          : null
      }))
      .filter(comparison => comparison.difference !== null)
      .sort((a, b) => b.difference - a.difference)[0];

    const stations = d3.rollups(
      rows,
      values => ({
        name: values[0].nama_stasiun || values[0].kode_stasiun,
        code: values[0].kode_stasiun,
        city: values[0].kota_administrasi,
        value: d3.mean(values, d => d.max)
      }),
      d => d.kode_stasiun
    ).map(([, values]) => values).sort((a, b) => b.value - a.value);
    const knownPollutants = rows.filter(d => I.normPol(d.critical) !== 'N/A');
    const pollutants = d3.rollups(knownPollutants, values => values.length, d => I.normPol(d.critical))
      .sort((a, b) => b[1] - a[1])[0];

    const statements = [];
    if (largestDifference) {
      const [first, second] = largestDifference.groups;
      const higher = first.value >= second.value ? first : second;
      const lower = first.value >= second.value ? second : first;
      statements.push(
        `Selisih terbesar: ${largestDifference.label}, ${I.fmt2.format(largestDifference.difference)} poin ISPU (${higher.label} lebih tinggi).`
      );
    }
    if (stations.length) {
      statements.push(
        `Rata-rata tertinggi: ${I.escapeHtml(`${stations[0].code} — ${stations[0].name} (${stations[0].city})`)} (${I.fmt2.format(stations[0].value)} poin ISPU).`
      );
    }
    if (pollutants) {
      const name = I.POLLUTANT_LABELS[pollutants[0]] || pollutants[0];
      statements.push(
        `Polutan kritis paling sering: ${I.escapeHtml(I.pollutantFullLabel(name))} (${I.fmt0.format(pollutants[1])} hari).`
      );
    }
    insight.innerHTML = `${statements.join(' ')} Data menunjukkan pola, bukan sebab-akibat.`;
  }

  const HEATMAP_STATIONS = ['DKI1', 'DKI2', 'DKI3', 'DKI4', 'DKI5'];
  const HEATMAP_POLLUTANTS = ['PM25', 'PM10', 'SO2', 'CO', 'O3', 'NO2'];
  const HEATMAP_CATEGORIES = [
    { value: 'all', label: 'Semua kategori' },
    { value: 'BAIK', label: 'Baik' },
    { value: 'SEDANG', label: 'Sedang' },
    { value: 'TIDAK SEHAT', label: 'Tidak Sehat' },
    { value: 'SANGAT TIDAK SEHAT', label: 'Sangat Tidak Sehat' }
  ];

  function renderHeatmap(rows) {
    const categoryButtons = d3.select('#heatmap-categories')
      .selectAll('button')
      .data(HEATMAP_CATEGORIES, d => d.value)
      .join('button')
      .attr('class', 'heatmap-tab')
      .attr('type', 'button')
      .attr('aria-pressed', d => String(I.state.category === d.value))
      .text(d => d.label)
      .on('click', (event, d) => {
        I.state.category = d.value;
        I.state.heatmapSelection = null;
        I.state.tablePage = 0;
        I.render();
      });

    categoryButtons.classed('is-active', d => I.state.category === d.value);

    const clearButton = document.getElementById('heatmap-clear');
    const selected = I.state.heatmapSelection;
    if (clearButton) {
      clearButton.hidden = !selected;
      clearButton.onclick = () => {
        I.state.heatmapSelection = null;
        I.renderHeatmap(I.filteredValid());
      };
    }

    const stationInfo = new Map(HEATMAP_STATIONS.map(code => {
      const row = I.store.daily.find(d => d.kode_stasiun === code);
      return [code, row ? {
        name: row.nama_stasiun || code,
        city: row.kota_administrasi || ''
      } : { name: code, city: '' }];
    }));
    const pollutantSet = new Set(HEATMAP_POLLUTANTS);
    const eligibleRows = rows.filter(d =>
      HEATMAP_STATIONS.includes(d.kode_stasiun)
      && pollutantSet.has(I.pollutantCode(d.critical))
    );
    const countKey = (station, pollutant) => `${station}|${pollutant}`;
    const counts = new Map();
    eligibleRows.forEach(d => {
      const key = countKey(d.kode_stasiun, I.pollutantCode(d.critical));
      counts.set(key, (counts.get(key) || 0) + 1);
    });

    const timeAndCategoryRows = I.store.daily.filter(d => {
      if (I.state.year !== 'all' && String(d.tahun) !== I.state.year) return false;
      if (I.state.season !== 'all' && d.musim !== I.state.season) return false;
      if (I.state.day !== 'all' && d.jenis_hari !== I.state.day) return false;
      if (I.state.month !== 'all' && d.tahun_bulan !== I.state.month) return false;
      if (I.state.category !== 'all' && d.kategori !== I.state.category) return false;
      return true;
    });
    const denominator = I.validRows(timeAndCategoryRows).filter(d =>
      HEATMAP_STATIONS.includes(d.kode_stasiun)
      && pollutantSet.has(I.pollutantCode(d.critical))
    ).length;

    if (!eligibleRows.length) {
      I.state.heatmapSelection = null;
      if (clearButton) clearButton.hidden = true;
      I.empty('#heatmap-chart', 'Tidak ada catatan yang cocok untuk kategori dan filter aktif.');
      return;
    }

    const selectedValue = selected && counts.get(countKey(selected.station, selected.pollutant)) || 0;
    if (selected && (selected.category !== I.state.category || !selectedValue)) {
      I.state.heatmapSelection = null;
    }

    const { svg, w: availableWidth } = I.svgRoot('#heatmap-chart', 300);
    const compact = availableWidth < 600;
    const width = compact ? 560 : availableWidth;
    const height = compact ? 326 : Math.max(300, Math.min(360, width * 0.36));
    svg.attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', width)
      .attr('height', height);

    const margin = { top: 40, right: 16, bottom: 24, left: 170 };
    const x = d3.scaleBand()
      .domain(HEATMAP_POLLUTANTS)
      .range([margin.left, width - margin.right])
      .paddingInner(0.08);
    const y = d3.scaleBand()
      .domain(HEATMAP_STATIONS)
      .range([margin.top, height - margin.bottom])
      .paddingInner(0.12);
    const maxCount = d3.max(eligibleRows, d => counts.get(countKey(d.kode_stasiun, I.pollutantCode(d.critical)))) || 0;
    const darkMode = window.ISPUTheme.currentScheme() === 'dark';
    const color = d3.scaleSequential(
      darkMode ? d3.interpolateRgb('#192638', '#397fb6') : d3.interpolateBlues
    ).domain([0, Math.max(1, maxCount)]);
    const emptyColor = I.cssVar('--surface-subtle', '#edf3f8');
    const cellBorder = I.cssVar('--surface', '#ffffff');
    const cells = HEATMAP_STATIONS.flatMap(station => HEATMAP_POLLUTANTS.map(pollutant => ({
      station,
      pollutant,
      category: I.state.category,
      value: counts.get(countKey(station, pollutant)) || 0
    })));
    const categoryName = HEATMAP_CATEGORIES.find(d => d.value === I.state.category)?.label || I.state.category;
    const denominatorText = I.state.category === 'all'
      ? 'catatan valid pada semua kategori dan filter waktu aktif'
      : `catatan valid kategori ${categoryName} pada filter waktu aktif`;
    const stationLabel = station => {
      const info = stationInfo.get(station);
      return `${station} — ${info.name}${info.city ? ` (${info.city})` : ''}`;
    };
    const percentLabel = value => denominator
      ? `${I.fmtPct(I.pct(value, denominator))} dari ${I.fmt0.format(denominator)} ${denominatorText} (semua stasiun dan polutan)`
      : 'Tidak tersedia karena tidak ada pembagi yang sesuai.';
    const tooltip = cell => {
      const lines = [
        `<strong>Stasiun:</strong> ${I.escapeHtml(stationLabel(cell.station))}`,
        `<strong>Polutan kritis:</strong> ${I.escapeHtml(I.pollutantFullLabel(cell.pollutant))}`,
        `<strong>Kategori:</strong> ${I.escapeHtml(categoryName)}`,
        `<strong>Jumlah:</strong> ${cell.value ? `${I.fmt0.format(cell.value)} hari` : 'Tidak ada catatan'}`
      ];
      lines.push(`<strong>Proporsi:</strong> ${I.escapeHtml(percentLabel(cell.value))}`);
      return lines.join('<br>');
    };

    svg.append('text')
      .attr('class', 'heatmap-axis-title')
      .attr('x', margin.left)
      .attr('y', 14)
      .attr('fill', I.cssVar('--chart-muted', '#93a3b3'))
      .text('POLUTAN KRITIS');

    svg.selectAll('.heatmap-column-label')
      .data(HEATMAP_POLLUTANTS)
      .join('text')
      .attr('class', 'heatmap-column-label')
      .attr('x', d => x(d) + x.bandwidth() / 2)
      .attr('y', 31)
      .attr('text-anchor', 'middle')
      .text(d => I.POLLUTANT_LABELS[d] || d)
      .append('title')
      .text(d => I.pollutantFullLabel(d));

    const rowLabels = svg.selectAll('.heatmap-row-label')
      .data(HEATMAP_STATIONS)
      .join('text')
      .attr('class', 'heatmap-row-label')
      .attr('x', margin.left - 10)
      .attr('y', d => y(d) + y.bandwidth() / 2)
      .attr('text-anchor', 'end')
      .attr('dominant-baseline', 'middle')
      .text(d => `${d} — ${stationInfo.get(d).name}`);

    const selectedCell = I.state.heatmapSelection;
    const cellGroups = svg.selectAll('.heatmap-cell')
      .data(cells, d => countKey(d.station, d.pollutant))
      .join('g')
      .attr('class', d => `heatmap-cell${d.value ? '' : ' is-empty'}${selectedCell && selectedCell.station === d.station && selectedCell.pollutant === d.pollutant ? ' is-selected' : ''}${selectedCell && (selectedCell.station !== d.station || selectedCell.pollutant !== d.pollutant) ? ' is-dimmed' : ''}`)
      .attr('data-station', d => d.station)
      .attr('data-pollutant', d => d.pollutant)
      .attr('data-category', d => d.category)
      .attr('data-count', d => d.value)
      .attr('transform', d => `translate(${x(d.pollutant)},${y(d.station)})`)
      .attr('tabindex', d => d.value ? 0 : null)
      .attr('role', d => d.value ? 'button' : 'img')
      .attr('aria-pressed', d => d.value
        ? String(Boolean(selectedCell && selectedCell.station === d.station && selectedCell.pollutant === d.pollutant))
        : null)
      .attr('aria-label', d => `${stationLabel(d.station)}; ${I.pollutantFullLabel(d.pollutant)}; ${categoryName}; ${d.value ? `${I.fmt0.format(d.value)} hari, ${percentLabel(d.value)}` : 'tidak ada catatan yang cocok'}`)
      .on('mouseenter', (event, d) => I.showTooltip(event, tooltip(d)))
      .on('mousemove', I.moveTooltip)
      .on('mouseleave', I.hideTooltip)
      .on('click', (event, d) => {
        if (!d.value) return;
        I.state.station = d.station;
        I.state.pollutant = d.pollutant;
        if (d.category !== 'all') I.state.category = d.category;
        I.state.heatmapSelection = { station: d.station, pollutant: d.pollutant, category: I.state.category };
        I.state.month = 'all';
        I.state.tablePage = 0;
        I.render();
        document.getElementById('filter-station').value = d.station;
        I.showToast(`Pilihan diterapkan: ${d.station}, ${I.POLLUTANT_LABELS[d.pollutant]}, ${categoryName}.`);
      });

    I.bindKeyboardActivation(
      cellGroups.filter(d => d.value),
      d => `${stationLabel(d.station)}; ${I.pollutantFullLabel(d.pollutant)}; ${categoryName}; ${I.fmt0.format(d.value)} hari`,
      (event, d) => cellGroups.filter(cell => cell.station === d.station && cell.pollutant === d.pollutant).dispatch('click')
    );

    cellGroups.append('rect')
      .attr('width', x.bandwidth())
      .attr('height', y.bandwidth())
      .attr('rx', 4)
      .attr('fill', d => d.value ? color(d.value) : emptyColor)
      .attr('stroke', d => selectedCell && selectedCell.station === d.station && selectedCell.pollutant === d.pollutant
        ? I.cssVar('--blue-dark', '#245f94')
        : cellBorder)
      .attr('stroke-width', d => selectedCell && selectedCell.station === d.station && selectedCell.pollutant === d.pollutant ? 3 : 1.5);

    cellGroups.append('text')
      .attr('x', x.bandwidth() / 2)
      .attr('y', y.bandwidth() / 2)
      .attr('dominant-baseline', 'middle')
      .attr('text-anchor', 'middle')
      .attr('fill', d => d.value && d.value >= maxCount * 0.58
        ? (darkMode ? '#f0f6fc' : '#fff')
        : I.cssVar('--ink-strong', '#213c59'))
      .text(d => d.value ? I.fmt0.format(d.value) : '—');
  }

  Object.assign(I, { renderWeekday, renderSeason, renderStations, renderPollutants, renderAnalysisInsight, renderHeatmap });
})();
