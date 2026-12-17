(() => {
  'use strict';

  const I = window.ISPU;

  function initFilters() {
    const years = [...new Set(I.store.daily.map(d => d.tahun).filter(Number.isFinite))].sort((a, b) => a - b);
    const stations = [...new Set(I.store.daily.map(d => d.kode_stasiun).filter(s => s && s !== 'UNK'))].sort();

    d3.select('#filter-year')
      .selectAll('option.year-opt')
      .data(years)
      .join('option')
      .attr('class', 'year-opt')
      .attr('value', d => d)
      .text(d => d);

    d3.select('#filter-station')
      .selectAll('option.station-opt')
      .data(stations)
      .join('option')
      .attr('class', 'station-opt')
      .attr('value', d => d)
      .text(d => {
        const found = I.store.daily.find(r => r.kode_stasiun === d);
        return found ? `${d} · ${found.nama_stasiun}` : d;
      });

    ['year', 'station', 'season', 'day'].forEach(key => {
      const id = key === 'day' ? 'filter-day' : `filter-${key}`;
      d3.select(`#${id}`).on('change', function () {
        I.state[key] = this.value;
        I.state.month = 'all';
        I.state.tablePage = 0;
        I.render();
      });
    });

    d3.select('#reset-all').on('click', resetAll);
    d3.selectAll('.nav-link').on('click', function () {
      setPage(this.dataset.page);
    });
    d3.select('#table-search').on('input', function () {
      I.state.search = this.value.trim().toLowerCase();
      I.state.tablePage = 0;
      I.renderTable();
    });
    d3.select('#table-prev').on('click', () => {
      I.state.tablePage = Math.max(0, I.state.tablePage - 1);
      I.renderTable();
    });
    d3.select('#table-next').on('click', () => {
      I.state.tablePage += 1;
      I.renderTable();
    });
    d3.select('#clear-month').on('click', () => {
      I.state.month = 'all';
      I.state.tablePage = 0;
      I.render();
    });
  }

  function resetAll() {
    Object.assign(I.state, {
      year: 'all',
      station: 'all',
      season: 'all',
      day: 'all',
      month: 'all',
      pollutant: 'all',
      category: 'all',
      search: '',
      tablePage: 0
    });
    ['year', 'station', 'season'].forEach(k => {
      document.getElementById(`filter-${k}`).value = 'all';
    });
    document.getElementById('filter-day').value = 'all';
    document.getElementById('table-search').value = '';
    I.render();
    I.showToast('Semua pilihan dikembalikan ke keadaan awal.');
  }

  function setPage(page) {
    I.state.page = page;
    d3.selectAll('.nav-link').classed('active', function () {
      return this.dataset.page === page;
    });
    d3.selectAll('.page-view').classed('active', function () {
      return this.dataset.view === page;
    });

    const labels = {
      overview: 'Ringkasan',
      analysis: 'Analisis',
      diagnostic: 'Detail & kualitas data'
    };
    const title = {
      overview: 'Gambaran kualitas udara Jakarta',
      analysis: 'Bandingkan kondisi udara',
      diagnostic: 'Detail dan pemeriksaan data'
    };
    const subtitle = {
      overview: 'ISPU (Indeks Standar Pencemar Udara) menunjukkan tingkat pencemaran udara. Lihat ringkasan, perubahan bulanan, dan enam ukuran utama.',
      analysis: 'Lihat perbedaan nilai menurut waktu, stasiun pemantauan, dan jenis polutan.',
      diagnostic: 'Lihat catatan harian dan ketersediaan data untuk enam jenis polutan.'
    };

    document.getElementById('crumb-current').textContent = labels[page];
    document.getElementById('page-title').textContent = title[page];
    document.getElementById('page-subtitle').textContent = subtitle[page];
    d3.selectAll('.nav-link').attr('aria-current', function () {
      return this.dataset.page === page ? 'page' : null;
    });
    I.render();
  }

  function updateFilterInfo(rows, valid) {
    const filters = [];
    if (I.state.year !== 'all') filters.push(I.state.year);
    if (I.state.station !== 'all') {
      const station = I.store.daily.find(d => d.kode_stasiun === I.state.station);
      filters.push(station?.nama_stasiun ? `${I.state.station} · ${station.nama_stasiun}` : I.state.station);
    }
    if (I.state.season !== 'all') filters.push(I.state.season);
    if (I.state.day !== 'all') filters.push(I.state.day === 'Weekend' ? 'Akhir pekan' : 'Hari kerja');
    if (I.state.month !== 'all') filters.push(I.monthLabel(I.state.month));
    if (I.state.pollutant !== 'all') filters.push(I.POLLUTANT_LABELS[I.state.pollutant] || I.state.pollutant);
    if (I.state.category !== 'all') filters.push(I.state.category);

    document.getElementById('filter-count').textContent = filters.length ? `${filters.length} pilihan aktif` : 'Semua data';
    document.getElementById('valid-basis').textContent = `${I.fmt0.format(valid.length)} catatan digunakan`;
    document.getElementById('period-label').textContent = I.periodText(valid);

    const note = document.getElementById('selection-note');
    if (filters.length) {
      note.hidden = false;
      const hasCrossfilter = I.state.month !== 'all' || I.state.pollutant !== 'all' || I.state.category !== 'all';
      note.innerHTML = `Pilihan aktif: <strong>${I.escapeHtml(filters.join(' · '))}</strong>${hasCrossfilter ? ' <button type="button" id="clear-crossfilter">Hapus pilihan dari grafik</button>' : ''}`;
      if (hasCrossfilter) {
        document.getElementById('clear-crossfilter').onclick = () => {
          I.state.month = 'all';
          I.state.pollutant = 'all';
          I.state.category = 'all';
          I.state.tablePage = 0;
          I.render();
        };
      }
    } else {
      note.hidden = true;
      note.textContent = '';
    }
  }

  Object.assign(I, { initFilters, resetAll, setPage, updateFilterInfo });
})();
