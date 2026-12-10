(() => {
  'use strict';

  const I = window.ISPU;

  function renderQuality(valid, allRows) {
    const q = d3.select('#quality-summary');
    const complete = valid.length ? d3.mean(valid, d => (d.jumlah_parameter_terukur / 6) * 100) : 0;
    const anomalies = allRows.filter(d => d.is_anomali_kategori === 1).length;
    const stats = [
      { label: 'Hari valid KPI', value: I.fmt0.format(valid.length), note: `dari ${I.fmt0.format(allRows.length)} baris terfilter` },
      { label: 'Rata-rata kelengkapan parameter', value: valid.length ? I.fmtPct(complete) : '—', note: 'Rata-rata 6 parameter per hari' },
      { label: 'Anomali kategori sumber', value: I.fmt0.format(anomalies), note: 'Perbedaan label sumber dan hasil rekonsiliasi' }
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
        title: 'Baris yang dikecualikan dari KPI',
        body: 'Kolom is_valid_kpi digunakan sebagai penanda. Perhitungan KPI hanya menggunakan baris bernilai 1 agar catatan tanpa data atau tanpa stasiun tidak ikut memengaruhi hasil.'
      },
      {
        title: 'Anomali kategori pada sumber',
        body: `Pada periode fokus terdapat ${I.fmt0.format(anomalyCount)} baris dengan label kategori sumber yang tidak sesuai hasil rekonsiliasi. Dashboard memakai kategori sumber agar konsisten dengan baseline Tugas 1; kategori hasil rekonsiliasi tetap tersedia untuk pemeriksaan.`
      },
      {
        title: 'Nilai parameter kosong',
        body: 'Nilai polutan yang kosong tidak diisi dengan nol. Grafik kelengkapan menghitung ketersediaan setiap parameter pada baris valid yang sedang dipilih.'
      },
      {
        title: 'Integrasi dan cakupan data',
        body: `Pemeriksaan ETL mencatat ${I.fmt2.format(dq['match_rate_kunci_%']?.['tanggal_key -> dim_waktu.tanggal_key'] ?? 100)}% kecocokan kunci tanggal dan ${I.fmt0.format(fkIssues)} pelanggaran foreign key. Satu baris fakta harian mewakili stasiun dengan skor ISPU puncak regional tertinggi pada tanggal tersebut, bukan seluruh pembacaan semua stasiun pada hari yang sama.`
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
      .filter(d => !I.state.search || `${d.tanggal} ${d.kode_stasiun} ${d.nama_stasiun} ${d.kategori} ${d.critical}`.toLowerCase().includes(I.state.search));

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

        return `<td>${d.tanggal}</td><td>${I.escapeHtml(d.kode_stasiun)} · ${I.escapeHtml(d.nama_stasiun || '')}</td><td>${d.jenis_hari === 'Weekend' ? 'Akhir pekan' : 'Hari kerja'}</td><td>${I.escapeHtml(d.musim)}</td><td>${Number.isFinite(d.max) ? I.fmt2.format(d.max) : '—'}</td><td>${I.escapeHtml(I.POLLUTANT_LABELS[I.normPol(d.critical)] || d.critical)}</td><td><span class="category-pill ${cls}">${I.escapeHtml(d.kategori)}</span></td><td>${d.jumlah_parameter_terukur}/6</td><td>${d.is_valid_kpi === 1 ? '<span class="category-pill pill-baik">Valid</span>' : '<span class="category-pill pill-tidak">Dikecualikan</span>'}</td>`;
      });

    document.getElementById('table-caption').textContent = I.state.month === 'all'
      ? 'Menampilkan catatan terbaru sesuai filter aktif.'
      : `Rincian untuk bulan ${I.state.month}.`;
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
