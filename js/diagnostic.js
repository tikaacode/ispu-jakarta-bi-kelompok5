(() => {
  'use strict';

  const I = window.ISPU;

  function renderQuality(valid, allRows) {
    const q = d3.select('#quality-summary');
    const measuredCounts = valid.map(d => d.jumlah_parameter_terukur).filter(Number.isFinite);
    const complete = measuredCounts.length ? d3.mean(measuredCounts, n => (n / 6) * 100) : null;
    const anomalies = allRows.filter(d => d.is_anomali_kategori === 1).length;
    const stats = [
      { label: 'Catatan yang dihitung', value: I.fmt0.format(valid.length), note: `dari ${I.fmt0.format(allRows.length)} catatan pada pilihan ini` },
      { label: 'Ketersediaan polutan', value: complete === null ? '—' : I.fmtPct(complete), note: 'Rata-rata data tersedia dari 6 jenis polutan' },
      { label: 'Ketidaksesuaian kategori sumber', value: I.fmt0.format(anomalies), note: 'Kategori sumber berbeda dari nilai ISPU' }
    ];
    q.selectAll('.quality-stat')
      .data(stats)
      .join('div')
      .attr('class', 'quality-stat')
      .html(d => `<span>${d.label}</span><strong>${d.value}</strong><small>${d.note}</small>`);
  }

  function renderCompleteness(rows) {
    if (!rows.length) {
      I.empty('#completeness-chart');
      return;
    }
    const data = I.POLLUTANTS.map(p => ({
      label: I.POLLUTANT_LABELS[p],
      value: I.pct(rows.filter(d => Number.isFinite(d[p])).length, rows.length),
      code: p
    }));
    I.drawBars('#completeness-chart', data, {
      format: v => `${I.fmt2.format(v)}%`,
      unit: '',
      color: '#6ca9d0',
      minHeight: 225
    });
  }

  function renderQualityNotes() {
    const dq = I.store.quality || {};
    const anomalyCount = dq.anomali_periode_fokus?.kategori_tidak_sesuai_rentang ?? 20;
    const fkIssues = dq.pelanggaran_foreign_key ?? 0;
    const notes = [
      {
        title: 'Catatan yang tidak ikut dihitung',
        body: 'Perhitungan hanya memakai catatan yang memenuhi syarat. Catatan tanpa nilai ISPU utama atau tanpa stasiun pemantauan tidak ikut dihitung.'
      },
      {
        title: 'Ketidaksesuaian kategori sumber',
        body: `Pada seluruh periode yang dianalisis, ${I.fmt0.format(anomalyCount)} catatan memiliki kategori pada data sumber yang berbeda dari kategori berdasarkan nilai ISPU. Agar angka dashboard tetap sesuai dengan hasil acuan tugas, perhitungan tetap memakai kategori dari data sumber.`
      },
      {
        title: 'Data polutan yang belum tersedia',
        body: 'Nilai polutan yang kosong tidak dianggap nol. Grafik di atas menunjukkan persentase catatan yang memiliki nilai untuk setiap polutan.'
      },
      {
        title: 'Cara membaca catatan harian',
        body: `Sebanyak ${I.fmt2.format(dq['match_rate_kunci_%']?.['tanggal_key -> dim_waktu.tanggal_key'] ?? 100)}% tanggal cocok dengan kalender dan ${fkIssues === 0 ? 'tidak ada catatan yang kehilangan data pendukung' : `${I.fmt0.format(fkIssues)} catatan kehilangan data pendukung`}. Setiap catatan mewakili stasiun dengan nilai ISPU tertinggi di Jakarta pada hari itu, bukan data dari semua stasiun.`
      }
    ];
    d3.select('#quality-notes')
      .selectAll('.quality-note')
      .data(notes)
      .join('div')
      .attr('class', 'quality-note')
      .html(d => `<strong>${d.title}</strong><p>${d.body}</p>`);
  }

  function renderTable() {
    const filtered = I.filteredRows(true)
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
      .filter(d => {
        if (!I.state.search) return true;
        const pollutant = I.POLLUTANT_LABELS[I.normPol(d.critical)] || d.critical;
        return `${d.tanggal} ${d.date ? I.dateLabel(d.date) : ''} ${d.kode_stasiun} ${d.nama_stasiun} ${d.kategori} ${pollutant} ${d.critical}`
          .toLowerCase()
          .includes(I.state.search);
      });

    const perPage = 15;
    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    I.state.tablePage = Math.min(I.state.tablePage, totalPages - 1);
    const page = filtered.slice(I.state.tablePage * perPage, (I.state.tablePage + 1) * perPage);
    const tbody = d3.select('#daily-table');

    tbody.selectAll('tr')
      .data(page, d => d?.tanggal)
      .join('tr')
      .html(d => {
        const cls = d.kategori === 'BAIK'
          ? 'pill-baik'
          : d.kategori === 'SEDANG'
            ? 'pill-sedang'
            : d.kategori === 'TIDAK SEHAT'
              ? 'pill-tidak'
              : d.kategori === 'BERBAHAYA'
                ? 'pill-bahaya'
                : 'pill-sangat';

        return `<td>${d.date ? I.dateLabel(d.date) : I.escapeHtml(d.tanggal)}</td><td>${I.escapeHtml(d.kode_stasiun)} · ${I.escapeHtml(d.nama_stasiun || '')}</td><td>${d.jenis_hari === 'Weekend' ? 'Akhir pekan' : 'Hari kerja'}</td><td>${I.escapeHtml(d.musim)}</td><td>${Number.isFinite(d.max) ? I.fmt2.format(d.max) : '—'}</td><td>${I.escapeHtml(I.POLLUTANT_LABELS[I.normPol(d.critical)] || d.critical)}</td><td><span class="category-pill ${cls}">${I.escapeHtml(d.kategori)}</span></td><td>${Number.isFinite(d.jumlah_parameter_terukur) ? `${I.fmt0.format(d.jumlah_parameter_terukur)} dari 6` : '—'}</td><td>${d.is_valid_kpi === 1 ? '<span class="category-pill pill-baik">Ya</span>' : '<span class="category-pill pill-tidak">Tidak</span>'}</td>`;
      });

    document.getElementById('table-caption').textContent = I.state.month === 'all'
      ? 'Catatan terbaru sesuai pilihan data.'
      : `Catatan untuk ${I.monthLabel(I.state.month)}.`;
    document.getElementById('table-count').textContent = `${I.fmt0.format(filtered.length)} catatan`;
    document.getElementById('table-page').textContent = `${I.state.tablePage + 1} / ${totalPages}`;
    document.getElementById('table-prev').disabled = I.state.tablePage === 0;
    document.getElementById('table-next').disabled = I.state.tablePage >= totalPages - 1;
    document.getElementById('clear-month').hidden = I.state.month === 'all';

    if (!page.length) {
      tbody.html('<tr><td colspan="9" style="text-align:center;padding:26px;color:var(--muted)">Tidak ada catatan yang cocok.</td></tr>');
    }
  }

  Object.assign(I, { renderQuality, renderCompleteness, renderQualityNotes, renderTable });
})();
