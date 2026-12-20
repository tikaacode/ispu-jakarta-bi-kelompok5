(() => {
  'use strict';

  const I = window.ISPU;

  function renderKpis(rows) {
    const cards = I.KPI_DEFS.map(k => ({ ...k, value: rows.length ? k.calc(rows) : null }));
    const el = d3.select('#kpi-grid');
    el.selectAll('.kpi-card')
      .data(cards)
      .join('article')
      .attr('class', 'kpi-card')
      .html(d => {
        const meta = I.store.summary?.kpi?.find(item => item.kode === d.code);
        const stationScopedKpi = d.code === 'KPI6' && I.state.station !== 'all';
        const display = d.value === null || stationScopedKpi
          ? '—'
          : d.unit === '%'
            ? I.fmtPct(d.value)
            : `${I.fmt2.format(d.value)} <small style="font-size:10px;font-weight:600">poin</small>`;
        const hasTarget = Number.isFinite(meta?.target);
        const targetValue = hasTarget
          ? `${I.fmt2.format(meta.target)}${d.unit === '%' ? '%' : ' poin'}`
          : d.target.replace(/^[≤≥]\s*/, '');
        const target = `Target: ${d.direction === 'turun' ? 'Maksimal' : 'Minimal'} ${targetValue}${stationScopedKpi ? ' (semua stasiun)' : ''}`;
        const indicatorNote = d.code === 'KPI4'
          ? I.pollutantDescription('PM25')
          : d.code === 'KPI5'
            ? 'Polutan kritis: parameter dengan indeks ISPU tertinggi hari itu.'
            : '';
        let status;
        let difference = '';
        if (stationScopedKpi) {
          status = { label: 'Tidak dapat dinilai', className: 'is-unknown' };
          difference = 'Pilih Semua stasiun untuk menilai pangsa DKI4.';
        } else if (d.value === null) {
          status = { label: 'Tidak dapat dinilai', className: 'is-unknown' };
          difference = 'Data tidak cukup untuk membandingkan target.';
        } else if (!hasTarget) {
          status = { label: 'Target tidak tersedia', className: 'is-unknown' };
        } else {
          const meetsTarget = d.direction === 'turun'
            ? d.value <= meta.target
            : d.value >= meta.target;
          if (meetsTarget) {
            status = { label: 'Mencapai target', className: 'is-met' };
          } else {
            status = { label: 'Belum mencapai target', className: 'is-not-met' };
          }
          const delta = Math.abs(d.value - meta.target);
          difference = delta === 0
            ? 'Nilai saat ini tepat pada target.'
            : `Nilai saat ini ${I.fmt2.format(delta)}${d.unit === '%' ? ' poin persentase' : ' poin'} ${d.value > meta.target ? 'di atas' : 'di bawah'} target.`;
        }
        return `<div class="kpi-top"><span class="kpi-label">${d.label}${indicatorNote ? `<small class="kpi-hint">${indicatorNote}</small>` : ''}</span></div><div class="kpi-value">${display}</div><div class="kpi-meta"><span class="kpi-target">${target}</span><strong class="kpi-status ${status.className}">${status.label}</strong>${difference ? `<small class="kpi-note">${difference}</small>` : ''}</div>`;
      });
  }

  function renderTrend(rows) {
    if (!rows.length) {
      I.empty('#monthly-trend');
      return;
    }
    const usePrepared = I.state.year === 'all' && I.state.station === 'all' && I.state.season === 'all'
      && I.state.day === 'all' && I.state.month === 'all' && I.state.pollutant === 'all'
      && I.state.category === 'all' && I.store.monthlySource.length;

    const data = (usePrepared
      ? I.store.monthlySource.map(d => ({ month: d.tahun_bulan, value: +d.avg_max, n: +d.n_hari }))
      : d3.rollups(rows, v => ({ value: d3.mean(v, d => d.max), n: v.length }), d => d.tahun_bulan)
          .map(([month, v]) => ({ month, ...v })))
      .sort((a, b) => a.month.localeCompare(b.month));

    if (!data.length) {
      I.empty('#monthly-trend');
      return;
    }

    const ringColor = I.cssVar('--chart-ring', '#fff');
    const { svg, w, h } = I.svgRoot('#monthly-trend', 230);
    const m = { top: 14, right: 20, bottom: 34, left: 43 };
    const x = d3.scalePoint().domain(data.map(d => d.month)).range([m.left, w - m.right]).padding(0.35);
    const y = d3.scaleLinear().domain([0, Math.max(110, d3.max(data, d => d.value) || 0) * 1.12]).nice().range([h - m.bottom, m.top]);
    const yearTicks = data.filter((d, i) => i === 0 || d.month.slice(0, 4) !== data[i - 1].month.slice(0, 4));

    svg.append('g').attr('class', 'grid-line').attr('transform', `translate(${m.left},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(w - m.left - m.right)).tickFormat(''));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${h - m.bottom})`).call(d3.axisBottom(x).tickValues(yearTicks.map(d => d.month)).tickFormat(d => d.slice(0, 4))).selectAll('text').attr('dy', '1.1em');
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.left},0)`).call(d3.axisLeft(y).ticks(4).tickSize(0));

    const target = 82;
    svg.append('line').attr('x1', m.left).attr('x2', w - m.right).attr('y1', y(target)).attr('y2', y(target)).attr('stroke', '#d6a34b').attr('stroke-dasharray', '5 4').attr('stroke-width', 1.4);

    const dur = I.animDuration(420);
    const line = d3.line().x(d => x(d.month)).y(d => y(d.value)).curve(d3.curveMonotoneX);
    const path = svg.append('path').datum(data).attr('fill', 'none').attr('stroke', I.COLORS.blue).attr('stroke-width', 2.6).attr('d', line);
    const totalLen = path.node().getTotalLength();
    if (dur > 0 && totalLen > 0) {
      path.attr('stroke-dasharray', `${totalLen} ${totalLen}`).attr('stroke-dashoffset', totalLen)
        .transition().duration(dur).ease(d3.easeCubicOut).attr('stroke-dashoffset', 0)
        .on('end', () => path.attr('stroke-dasharray', null));
    }

    const activateMonth = (event, d) => {
      I.state.month = I.state.month === d.month ? 'all' : d.month;
      I.state.tablePage = 0;
      I.setPage('diagnostic');
      I.showToast(I.state.month === 'all' ? 'Pilihan bulan dihapus' : `Rincian ${I.monthLabel(d.month)}`);
    };
    const dots = svg.selectAll('.trend-dot')
      .data(data)
      .join('circle')
      .attr('class', 'chart-mark trend-dot')
      .attr('cx', d => x(d.month))
      .attr('cy', d => y(d.value))
      .attr('r', 0)
      .attr('fill', d => (I.state.month === d.month ? I.COLORS.blueDark : I.COLORS.blue))
      .attr('stroke', ringColor)
      .attr('stroke-width', 1.5)
      .on('mouseenter', (event, d) => I.showTooltip(event, `<strong>${I.monthLabel(d.month)}</strong><br>Rata-rata ISPU tertinggi harian: ${I.fmt2.format(d.value)} poin<br>${d.n} catatan`))
      .on('mousemove', I.moveTooltip)
      .on('mouseleave', I.hideTooltip)
      .on('click', activateMonth)
      .transition()
      .duration(dur)
      .attr('r', d => (I.state.month === d.month ? 5 : 3.2));
    I.bindKeyboardActivation(svg.selectAll('.trend-dot'), d => `Buka rincian ${I.monthLabel(d.month)}, rata-rata ISPU tertinggi harian ${I.fmt2.format(d.value)} poin`, activateMonth);
  }

  function renderCategory(rows) {
    if (!rows.length) {
      I.empty('#category-donut');
      document.getElementById('category-legend').innerHTML = '';
      return;
    }
    const cats = ['BAIK', 'SEDANG', 'TIDAK SEHAT', 'SANGAT TIDAK SEHAT', 'BERBAHAYA']
      .map(k => ({ name: k, value: rows.filter(d => d.kategori === k).length }))
      .filter(d => d.value > 0);

    const ringColor = I.cssVar('--chart-ring', '#fff');
    const strongColor = I.cssVar('--ink-strong', '#274967');
    const mutedColor = I.cssVar('--chart-muted', '#8b9bad');

    const { svg, w, h } = I.svgRoot('#category-donut', 210);
    const r = Math.min(w * 0.27, 76);
    const cx = w / 2;
    const cy = h / 2;
    const pie = d3.pie().sort(null).value(d => d.value).padAngle(0.025);
    const arc = d3.arc().innerRadius(r * 0.64).outerRadius(r);

    const dur = I.animDuration(450);
    const activateCategory = (event, d) => {
      I.state.category = I.state.category === d.data.name ? 'all' : d.data.name;
      I.state.month = 'all';
      I.render();
      I.showToast(I.state.category === 'all' ? 'Pilihan kategori dihapus' : `Kategori ${I.state.category} dipilih`);
    };
    svg.append('g')
      .attr('transform', `translate(${cx},${cy})`)
      .selectAll('path')
      .data(pie(cats))
      .join('path')
      .attr('d', arc)
      .attr('fill', d => I.categoryColor(d.data.name))
      .attr('stroke', ringColor)
      .attr('stroke-width', 2)
      .attr('class', 'chart-mark')
      .on('mouseenter', (event, d) => I.showTooltip(event, `<strong>${d.data.name}</strong><br>${I.fmt0.format(d.data.value)} hari · ${I.fmtPct(I.pct(d.data.value, rows.length))}`))
      .on('mousemove', I.moveTooltip)
      .on('mouseleave', I.hideTooltip)
      .on('click', activateCategory)
      .transition()
      .duration(dur)
      .attrTween('d', d => {
        const i = d3.interpolate({ startAngle: d.startAngle, endAngle: d.startAngle }, d);
        return t => arc(i(t));
      });
    I.bindKeyboardActivation(svg.selectAll('path.chart-mark'), d => `Pilih kategori ${d.data.name} untuk menyaring data, ${I.fmt0.format(d.data.value)} hari`, activateCategory);

    svg.append('text').attr('x', cx).attr('y', cy - 3).attr('text-anchor', 'middle').attr('font-size', 20).attr('font-weight', 800).attr('fill', strongColor).text(I.fmt0.format(rows.length));
    svg.append('text').attr('x', cx).attr('y', cy + 15).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', mutedColor).text('hari');

    d3.select('#category-legend')
      .selectAll('.legend-item')
      .data(cats)
      .join('div')
      .attr('class', 'legend-item')
      .html(d => `<span class="legend-swatch" style="background:${I.categoryColor(d.name)}"></span><span>${d.name === 'SANGAT TIDAK SEHAT' ? 'Sangat tidak sehat' : d.name[0] + d.name.slice(1).toLowerCase()}</span><b>${I.fmtPct(I.pct(d.value, rows.length))}</b>`);
  }

  function renderOverviewInsight(rows) {
    if (!rows.length) {
      document.getElementById('overview-insight').innerHTML = '<span class="insight-icon">✦</span><div><strong>Tidak ada data yang cocok</strong><p>Coba ubah pilihan atau tekan Reset Filter untuk melihat ringkasan.</p></div>';
      return;
    }
    const unhealthyPct = I.pct(rows.filter(d => ['TIDAK SEHAT', 'SANGAT TIDAK SEHAT'].includes(d.kategori)).length, rows.length);
    const byMonth = d3.rollups(rows, v => d3.mean(v, d => d.max), d => d.tahun_bulan).map(([month, value]) => ({ month, value }));
    byMonth.sort((a, b) => b.value - a.value);
    const peak = byMonth[0];
    const knownPollutants = rows.filter(d => I.normPol(d.critical) !== 'N/A');
    const crit = d3.rollups(knownPollutants, v => v.length, d => I.normPol(d.critical)).sort((a, b) => b[1] - a[1])[0];
    const pollutantPct = crit ? I.fmtPct(I.pct(crit[1], knownPollutants.length)) : '—';
    const insight = `${I.fmtPct(unhealthyPct)} dari ${I.fmt0.format(rows.length)} catatan berkategori Tidak Sehat atau Sangat Tidak Sehat. Rata-rata ISPU bulanan tertinggi: ${peak ? `<b>${I.monthLabel(peak.month)}</b> (${I.fmt2.format(peak.value)} poin)` : '—'}. Polutan kritis paling sering: <b>${crit ? I.pollutantFullLabel(crit[0]) : 'belum diketahui'}</b> (${pollutantPct}). Kategori mengikuti data sumber.`;
    document.getElementById('overview-insight').innerHTML = `<span class="insight-icon" aria-hidden="true">i</span><div><strong>Temuan utama pada data terpilih</strong><p>${insight}</p></div>`;
  }

  Object.assign(I, { renderKpis, renderTrend, renderCategory, renderOverviewInsight });
})();
