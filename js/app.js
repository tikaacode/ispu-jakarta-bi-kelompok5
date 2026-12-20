(() => {
  'use strict';

  const I = window.ISPU;

  function render() {
    I.state.sankeySelection = null;
    const rows = I.filteredRows(true);
    const valid = I.validRows(rows);
    I.updateFilterInfo(rows, valid);

    if (I.state.page === 'overview') {
      I.renderKpis(valid);
      I.renderTrend(valid);
      I.renderCategory(valid);
      I.renderOverviewInsight(valid);
    } else if (I.state.page === 'analysis') {
      I.renderWeekday(valid);
      I.renderSeason(valid);
      I.renderStations(valid);
      I.renderPollutants(valid);
      I.renderAnalysisInsight(valid);
      I.renderSankey(valid);
    } else if (I.state.page === 'diagnostic') {
      I.renderQuality(valid, rows);
      I.renderCompleteness(valid);
      I.renderQualityNotes();
      I.renderTable();
    }
  }

  I.render = render;
  I.onThemeChange = () => {
    if (I.store.daily.length) render();
  };

  let resizeTimer;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (I.store.daily.length) render();
    }, 140);
  });

  async function boot() {
    window.ISPUTheme.initTheme();
    try {
      const [dailyRaw, summaryData, qualityData, sankeyJson, monthlyRaw] = await Promise.all([
        d3.csv(I.DATA.daily),
        d3.json(I.DATA.summary),
        d3.json(I.DATA.quality),
        d3.json(I.DATA.sankey),
        d3.csv(I.DATA.monthly)
      ]);
      I.store.daily = I.parseDaily(dailyRaw);
      I.store.summary = summaryData;
      I.store.quality = qualityData;
      I.store.sankeyData = sankeyJson;
      I.store.monthlySource = monthlyRaw.map(d => ({ ...d, avg_max: +d.avg_max, n_hari: +d.n_hari }));
      if (!I.store.daily.length) throw new Error('File ispu_harian.csv tidak berisi data.');
      I.initFilters();
      render();
    } catch (error) {
      console.error(error);
      document.querySelector('.main-content').insertAdjacentHTML(
        'beforeend',
        `<div class="load-error"><strong>Data belum dapat ditampilkan.</strong><p>Buka dashboard melalui Herd atau server lokal dari folder proyek. Pastikan berkas data tersedia dan koneksi internet aktif.</p><small>Detail teknis: ${I.escapeHtml(error.message || 'Terjadi kesalahan saat memuat data.')}</small></div>`
      );
    }
  }

  boot();
})();
