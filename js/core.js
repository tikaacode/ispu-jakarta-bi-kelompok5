(() => {
  'use strict';

  const DATA = {
    daily: 'data/dashboard/ispu_harian.csv',
    monthly: 'data/dashboard/agg_bulanan.csv',
    summary: 'data/dashboard/kpi_ringkasan.json',
    quality: 'data/dashboard/data_quality.json',
    sankey: 'data/dashboard/sankey_stasiun_polutan_kategori.json'
  };

  const COLORS = {
    blue: '#438bc5',
    blueDark: '#245f94',
    blueLight: '#dcecf8',
    grid: '#edf2f6',
    text: '#36516e',
    muted: '#8b9bad',
    categories: {
      BAIK: '#58a77b',
      SEDANG: '#589bc8',
      'TIDAK SEHAT': '#e3b14d',
      'SANGAT TIDAK SEHAT': '#d87575',
      BERBAHAYA: '#303943',
      'TIDAK ADA DATA': '#a8b2bd'
    }
  };

  const POLLUTANTS = ['pm25', 'pm10', 'so2', 'co', 'o3', 'no2'];
  const POLLUTANT_LABELS = {
    pm25: 'PM2.5', pm10: 'PM10', so2: 'SO2', co: 'CO', o3: 'O3', no2: 'NO2',
    PM25: 'PM2.5', PM10: 'PM10', SO2: 'SO2', CO: 'CO', O3: 'O3', NO2: 'NO2'
  };
  const POLLUTANT_DESCRIPTIONS = {
    PM25: 'partikel halus berdiameter ≤2,5 µm',
    PM10: 'partikel berdiameter ≤10 µm',
    SO2: 'sulfur dioksida',
    CO: 'karbon monoksida',
    O3: 'ozon permukaan',
    NO2: 'nitrogen dioksida'
  };

  const fmt0 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
  const fmt2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const monthFormatter = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' });
  const dateFormatter = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  const monthLabel = month => monthFormatter.format(new Date(`${month}-01T00:00:00`));
  const dateLabel = date => dateFormatter.format(date);
  const fmtPct = v => `${fmt2.format(v ?? 0)}%`;
  const fmtNum = v => fmt2.format(v ?? 0);
  const pct = (n, d) => (d ? (n / d) * 100 : 0);
  const avg = (rows, key) => {
    const values = rows.map(d => d[key]).filter(Number.isFinite);
    return values.length ? d3.mean(values) : null;
  };
  const normPol = v => String(v ?? '').toUpperCase().replaceAll('.', '');
  const pollutantCode = v => normPol(v).replaceAll('₂', '2');
  const pollutantDescription = v => POLLUTANT_DESCRIPTIONS[pollutantCode(v)] || '';
  const pollutantFullLabel = v => {
    const code = pollutantCode(v);
    const label = POLLUTANT_LABELS[code] || String(v ?? 'Tidak diketahui');
    const description = pollutantDescription(code);
    return description ? `${label} (${description})` : label;
  };
  const categoryColor = key => COLORS.categories[key] || '#9aa8b6';
  const categoryOrder = key => ({ BAIK: 1, SEDANG: 2, 'TIDAK SEHAT': 3, 'SANGAT TIDAK SEHAT': 4, BERBAHAYA: 5 }[key] ?? 9);
  const validRows = rows => rows.filter(d => d.is_valid_kpi === 1 && Number.isFinite(d.max));
  const num = v => (v === '' || v === null || v === undefined ? null : (Number.isFinite(+v) ? +v : null));

  const KPI_DEFS = [
    { code: 'KPI1', label: 'Hari Tidak Sehat atau Sangat Tidak Sehat', unit: '%', target: '≤ 25,00%', direction: 'turun', calc: rows => pct(rows.filter(d => ['TIDAK SEHAT', 'SANGAT TIDAK SEHAT'].includes(d.kategori)).length, rows.length) },
    { code: 'KPI2', label: 'Hari berkategori Baik', unit: '%', target: '≥ 7,40%', direction: 'naik', calc: rows => pct(rows.filter(d => d.kategori === 'BAIK').length, rows.length) },
    { code: 'KPI3', label: 'Rata-rata ISPU tertinggi harian', unit: 'Poin', target: '≤ 82,00', direction: 'turun', calc: rows => avg(rows, 'max') },
    { code: 'KPI4', label: 'Rata-rata ISPU untuk PM2.5', unit: 'Poin', target: '≤ 80,00', direction: 'turun', calc: rows => avg(rows, 'pm25') },
    { code: 'KPI5', label: 'Hari saat PM2.5 menjadi polutan utama', unit: '%', target: '≤ 81,50%', direction: 'turun', calc: rows => pct(rows.filter(d => normPol(d.critical) === 'PM25').length, rows.length) },
    { code: 'KPI6', label: 'Hari dengan ISPU tertinggi di Lubang Buaya', unit: '%', target: '≤ 31,00%', direction: 'turun', calc: rows => pct(rows.filter(d => d.kode_stasiun === 'DKI4').length, rows.length) }
  ];

  const state = {
    page: 'overview',
    year: 'all',
    station: 'all',
    season: 'all',
    day: 'all',
    month: 'all',
    pollutant: 'all',
    category: 'all',
    sankeySelection: null,
    search: '',
    tablePage: 0
  };

  const store = {
    daily: [],
    summary: null,
    quality: null,
    sankeyData: null,
    monthlySource: []
  };

  const tooltip = d3.select('#tooltip');

  function cssVar(name, fallback) {
    const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return val || fallback;
  }

  function animDuration(ms = 380) {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms;
  }

  function showToast(message) {
    const el = document.getElementById('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function escapeHtml(v) {
    return String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function showTooltip(event, html) {
    tooltip.style('display', 'block').html(html);
    moveTooltip(event);
  }

  function moveTooltip(event) {
    const w = tooltip.node().offsetWidth;
    const h = tooltip.node().offsetHeight;
    let x = event.clientX + 13;
    let y = event.clientY + 13;
    if (x + w > window.innerWidth - 10) x = event.clientX - w - 13;
    if (y + h > window.innerHeight - 10) y = event.clientY - h - 13;
    tooltip.style('left', `${Math.max(8, x)}px`).style('top', `${Math.max(8, y)}px`);
  }

  function hideTooltip() {
    tooltip.style('display', 'none');
  }

  function bindKeyboardActivation(selection, label, activate) {
    return selection
      .attr('tabindex', 0)
      .attr('role', 'button')
      .attr('aria-label', label)
      .on('keydown', function (event, d) {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        activate(event, d);
      });
  }

  function svgRoot(selector, minHeight = 220) {
    const el = document.querySelector(selector);
    el.innerHTML = '';
    const w = Math.max(260, el.clientWidth || 500);
    const h = Math.max(minHeight, Math.min(330, w * 0.56));
    const title = el.closest('.card')?.querySelector('.card-heading h3')?.textContent.trim() || 'Visualisasi data';
    const svg = d3.select(el).append('svg')
      .attr('viewBox', `0 0 ${w} ${h}`)
      .attr('role', 'img')
      .attr('aria-label', title);
    svg.append('title').text(title);
    return { svg, w, h };
  }

  function empty(selector, message = 'Tidak ada data yang cocok. Coba ubah pilihan data.') {
    document.querySelector(selector).innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
  }

  function drawBars(selector, data, { key = 'label', value = 'value', format = v => fmt2.format(v), onClick = null, color = COLORS.blue, unit = '', detail = null, minHeight = 220 } = {}) {
    const chartData = data.filter(d => Number.isFinite(d[value]));
    if (!chartData.length) {
      empty(selector);
      return;
    }
    const fmt = typeof format === 'function' ? format : v => format.format(v);
    const labelColor = cssVar('--chart-label', '#637d96');
    const { svg, w, h } = svgRoot(selector, minHeight);
    const valueLabelWidth = d3.max(chartData, d => `${fmt(d[value])}${unit}`.length) * 6.2 + 6;
    const m = { top: 10, right: Math.max(56, Math.min(valueLabelWidth, w * 0.4)), bottom: 32, left: Math.min(126, Math.max(96, w * 0.34)) };
    const x = d3.scaleLinear().domain([0, (d3.max(chartData, d => d[value]) || 0) * 1.16 || 1]).nice().range([m.left, w - m.right]);
    const y = d3.scaleBand().domain(chartData.map(d => d[key])).range([m.top, h - m.bottom]).padding(0.25);

    const dur = animDuration(380);
    svg.append('g').attr('class', 'grid-line').attr('transform', `translate(0,${h - m.bottom})`).call(d3.axisBottom(x).ticks(4).tickSize(-(h - m.top - m.bottom)).tickFormat(''));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.left},0)`).call(d3.axisLeft(y).tickSize(0));
    const bars = svg.selectAll('.bar-rect')
      .data(chartData)
      .join('rect')
      .attr('class', onClick ? 'bar-rect chart-mark' : 'bar-rect')
      .attr('x', m.left)
      .attr('y', d => y(d[key]))
      .attr('height', y.bandwidth())
      .attr('width', 0)
      .attr('rx', 4)
      .attr('fill', d => d.color || color)
      .on('mouseenter', (event, d) => showTooltip(event, `<strong>${escapeHtml(d[key])}</strong><br>${fmt(d[value])}${unit}${detail ? `<br>${escapeHtml(detail(d))}` : ''}`))
      .on('mousemove', moveTooltip)
      .on('mouseleave', hideTooltip)
      .on('click', (event, d) => onClick && onClick(d))
    if (onClick) {
      bindKeyboardActivation(bars, d => `${d[key]}: ${fmt(d[value])}${unit}${detail ? `. ${detail(d)}` : ''}`, (event, d) => onClick(d));
    }
    bars.transition()
      .duration(dur)
      .ease(d3.easeCubicOut)
      .attr('width', d => Math.max(1, x(d[value]) - m.left));

    svg.selectAll('.bar-value')
      .data(chartData)
      .join('text')
      .attr('class', 'bar-value')
      .attr('x', d => Math.min(w - m.right + 2, x(d[value]) + 6))
      .attr('y', d => y(d[key]) + y.bandwidth() / 2 + 4)
      .attr('font-size', 11)
      .attr('fill', labelColor)
      .attr('opacity', 0)
      .text(d => `${fmt(d[value])}${unit}`)
      .transition()
      .duration(dur)
      .attr('opacity', 1);
  }

  function parseDaily(raw) {
    return raw.map(d => ({
      ...d,
      tahun: num(d.tahun),
      kuartal: num(d.kuartal),
      bulan: num(d.bulan),
      pm25: num(d.pm25),
      pm10: num(d.pm10),
      so2: num(d.so2),
      co: num(d.co),
      o3: num(d.o3),
      no2: num(d.no2),
      max: num(d.max),
      jumlah_parameter_terukur: num(d.jumlah_parameter_terukur),
      is_valid_kpi: num(d.is_valid_kpi) === 1 ? 1 : 0,
      is_anomali_kategori: num(d.is_anomali_kategori) || 0,
      is_anomali_critical: num(d.is_anomali_critical) || 0,
      date: d.tanggal ? new Date(`${d.tanggal}T00:00:00`) : null,
      kategori: String(d.kategori || 'TIDAK ADA DATA').toUpperCase(),
      critical: String(d.critical || 'N/A').toUpperCase()
    }));
  }

  function filteredRows(includeMonth = true) {
    return store.daily.filter(d => {
      if (state.year !== 'all' && String(d.tahun) !== state.year) return false;
      if (state.station !== 'all' && d.kode_stasiun !== state.station) return false;
      if (state.season !== 'all' && d.musim !== state.season) return false;
      if (state.day !== 'all' && d.jenis_hari !== state.day) return false;
      if (includeMonth && state.month !== 'all' && d.tahun_bulan !== state.month) return false;
      if (state.pollutant !== 'all' && normPol(d.critical) !== state.pollutant) return false;
      if (state.category !== 'all' && d.kategori !== state.category) return false;
      return true;
    });
  }

  function filteredValid() {
    return validRows(filteredRows(true));
  }

  function periodText(rows) {
    if (!rows.length) return 'Tidak ada data yang cocok dengan pilihan ini';
    const dates = rows.map(d => d.date).filter(Boolean).sort((a, b) => a - b);
    if (!dates.length) return 'Periode tidak tersedia';
    return `${dateLabel(dates[0])} – ${dateLabel(dates[dates.length - 1])}`;
  }

  window.ISPU = {
    DATA,
    COLORS,
    POLLUTANTS,
    POLLUTANT_LABELS,
    POLLUTANT_DESCRIPTIONS,
    pollutantCode,
    pollutantDescription,
    pollutantFullLabel,
    KPI_DEFS,
    state,
    store,
    fmt0,
    fmt2,
    monthLabel,
    dateLabel,
    fmtPct,
    fmtNum,
    pct,
    avg,
    normPol,
    categoryColor,
    categoryOrder,
    validRows,
    num,
    cssVar,
    animDuration,
    showToast,
    escapeHtml,
    showTooltip,
    moveTooltip,
    hideTooltip,
    bindKeyboardActivation,
    svgRoot,
    empty,
    drawBars,
    parseDaily,
    filteredRows,
    filteredValid,
    periodText
  };
})();
