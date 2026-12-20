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

  Object.assign(I, { renderWeekday, renderSeason, renderStations, renderPollutants, renderAnalysisInsight });
})();
