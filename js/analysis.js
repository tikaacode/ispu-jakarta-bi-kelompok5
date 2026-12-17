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
    }));
    I.drawBars('#weekday-chart', data, { format: v => I.fmt2.format(v), unit: ' poin' });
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
    }));
    I.drawBars('#season-chart', data, { format: v => I.fmt2.format(v), unit: ' poin' });
  }

  function renderStations(rows) {
    const data = d3.rollups(rows, v => ({ label: v[0].nama_stasiun || v[0].kode_stasiun, value: d3.mean(v, d => d.max), n: v.length }), d => d.kode_stasiun)
      .map(([station, v]) => ({ label: v.label, station, value: v.value, n: v.n }))
      .sort((a, b) => b.value - a.value);

    I.drawBars('#station-chart', data, {
      format: v => I.fmt2.format(v),
      unit: ' poin',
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
    const data = d3.rollups(rows, v => v.length, d => I.normPol(d.critical))
      .map(([p, n]) => ({ label: I.POLLUTANT_LABELS[p] || p, value: n, code: p }))
      .sort((a, b) => b.value - a.value);

    I.drawBars('#pollutant-chart', data, {
      format: v => I.fmt0.format(v),
      unit: ' hari',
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
      insight.textContent = 'Tidak ada catatan yang cocok dengan pilihan saat ini. Ubah pilihan data untuk membandingkan hasil.';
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
      values => ({ name: values[0].nama_stasiun || values[0].kode_stasiun, value: d3.mean(values, d => d.max) }),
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
        `Perbedaan terbesar antara ${largestDifference.label} terlihat pada ${higher.label} (${I.fmt2.format(higher.value)} poin) dibanding ${lower.label} (${I.fmt2.format(lower.value)} poin), selisih ${I.fmt2.format(largestDifference.difference)} poin.`
      );
    }
    if (stations.length) {
      statements.push(
        `Di antara catatan saat stasiun menjadi yang tertinggi di Jakarta, rata-rata terbesar tercatat di ${I.escapeHtml(stations[0].name)} (${I.fmt2.format(stations[0].value)} poin).`
      );
    }
    if (pollutants) {
      const name = I.POLLUTANT_LABELS[pollutants[0]] || pollutants[0];
      statements.push(
        `${I.escapeHtml(name)} paling sering memiliki nilai ISPU tertinggi (${I.fmt0.format(pollutants[1])} dari ${I.fmt0.format(knownPollutants.length)} catatan).`
      );
    }
    insight.innerHTML = `${statements.join(' ')} Perbandingan ini menunjukkan pola dalam data, bukan penyebabnya.`;
  }

  function renderSankey(rows) {
    if (!rows.length) {
      I.empty('#sankey-chart');
      return;
    }

    const usePrepared = I.state.year === 'all' && I.state.station === 'all' && I.state.season === 'all'
      && I.state.day === 'all' && I.state.month === 'all' && I.state.pollutant === 'all'
      && I.state.category === 'all' && I.store.sankeyData?.nodes?.length;

    let nodes;
    let allLinks;

    if (usePrepared) {
      const byId = new Map(I.store.sankeyData.nodes.map(n => [n.id, n]));
      nodes = {
        station: I.store.sankeyData.nodes.filter(n => n.layer === 'stasiun').map(n => n.name),
        pollutant: I.store.sankeyData.nodes.filter(n => n.layer === 'polutan').map(n => n.name),
        category: I.store.sankeyData.nodes.filter(n => n.layer === 'kategori').map(n => n.name)
      };
      allLinks = I.store.sankeyData.links.map(l => {
        const source = byId.get(l.source);
        const target = byId.get(l.target);
        return { source: source.name, target: target.name, value: l.value, layer: source.layer === 'stasiun' ? 0 : 1 };
      });
    } else {
      const links1 = d3.rollups(rows, v => v.length, d => d.kode_stasiun, d => I.normPol(d.critical));
      const links2 = d3.rollups(rows, v => v.length, d => I.normPol(d.critical), d => d.kategori);
      nodes = {
        station: [...new Set(rows.map(d => d.kode_stasiun))].sort(),
        pollutant: [...new Set(rows.map(d => I.normPol(d.critical)))].sort(),
        category: [...new Set(rows.map(d => d.kategori))].sort((a, b) => I.categoryOrder(a) - I.categoryOrder(b))
      };
      allLinks = [];
      links1.forEach(([s, ps]) => ps.forEach(([p, v]) => allLinks.push({ source: s, target: p, value: v, layer: 0 })));
      links2.forEach(([p, cs]) => cs.forEach(([c, v]) => allLinks.push({ source: p, target: c, value: v, layer: 1 })));
    }

    const labelColor = I.cssVar('--chart-label', '#5c748c');
    const headerColor = I.cssVar('--chart-muted', '#93a3b3');
    const { svg, w, h } = I.svgRoot('#sankey-chart', 300);
    const left = Math.min(86, w * 0.25);
    const right = Math.min(136, Math.max(72, w * 0.28));
    const top = 26;
    const bottom = 20;
    const nodeW = 13;
    const layerX = [left, w / 2 - nodeW / 2, w - right - nodeW];

    const counts = {};
    nodes.station.forEach(n => {
      counts[`0:${n}`] = d3.sum(allLinks.filter(l => l.layer === 0 && l.source === n), l => l.value);
    });
    nodes.pollutant.forEach(n => {
      counts[`1:${n}`] = Math.max(
        d3.sum(allLinks.filter(l => l.layer === 0 && l.target === n), l => l.value),
        d3.sum(allLinks.filter(l => l.layer === 1 && l.source === n), l => l.value)
      );
    });
    nodes.category.forEach(n => {
      counts[`2:${n}`] = d3.sum(allLinks.filter(l => l.layer === 1 && l.target === n), l => l.value);
    });

    const totalSpace = h - top - bottom;
    const maxNodes = Math.max(nodes.station.length, nodes.pollutant.length, nodes.category.length);
    const maxLayerTotal = Math.max(
      ...[nodes.station, nodes.pollutant, nodes.category].map(arr =>
        d3.sum(arr, n => counts[`${nodes.station.includes(n) ? 0 : nodes.pollutant.includes(n) ? 1 : 2}:${n}`] || 0)
      )
    );
    const scale = (totalSpace - 8 * (maxNodes - 1)) / Math.max(maxLayerTotal, 1);

    const pos = {};
    [nodes.station, nodes.pollutant, nodes.category].forEach((arr, layer) => {
      const totalH = d3.sum(arr, n => Math.max(2, (counts[`${layer}:${n}`] || 0) * scale));
      const gap = arr.length > 1 ? Math.max(3, (totalSpace - totalH) / (arr.length - 1)) : 0;
      let y = top + Math.max(0, (totalSpace - (totalH + gap * (arr.length - 1))) / 2);
      arr.forEach(n => {
        const height = Math.max(2, (counts[`${layer}:${n}`] || 0) * scale);
        pos[`${layer}:${n}`] = { x: layerX[layer], y, h: height, name: n, layer };
        y += height + gap;
      });
    });

    const offsetOut = {};
    const offsetIn = {};
    const g = svg.append('g');
    const nodeLabels = [[], [], []];

    allLinks.sort((a, b) => a.value - b.value).forEach(l => {
      const s = pos[`${l.layer}:${l.source}`];
      const t = pos[`${l.layer + 1}:${l.target}`];
      if (!s || !t) return;
      const sourceKey = `${l.layer}:${l.source}`;
      const targetKey = `${l.layer + 1}:${l.target}`;
      const sourceLabel = I.POLLUTANT_LABELS[l.source] || l.source;
      const targetLabel = I.POLLUTANT_LABELS[l.target] || l.target;
      const sy = s.y + (offsetOut[sourceKey] || 0) + Math.max(2, (l.value * scale) / 2);
      const ty = t.y + (offsetIn[targetKey] || 0) + Math.max(2, (l.value * scale) / 2);
      offsetOut[sourceKey] = (offsetOut[sourceKey] || 0) + Math.max(0.7, l.value * scale);
      offsetIn[targetKey] = (offsetIn[targetKey] || 0) + Math.max(0.7, l.value * scale);
      const sx = s.x + nodeW;
      const tx = t.x;
      const curve = (tx - sx) * 0.48;

      g.append('path')
        .attr('d', `M${sx},${sy} C${sx + curve},${sy} ${tx - curve},${ty} ${tx},${ty}`)
        .attr('fill', 'none')
        .attr('stroke', l.layer === 1 ? I.categoryColor(l.target) : '#8eb8d8')
        .attr('stroke-opacity', 0)
        .attr('stroke-width', Math.max(0.7, l.value * scale))
        .attr('stroke-linecap', 'butt')
        .on('mouseenter', event => I.showTooltip(event, `<strong>${I.escapeHtml(sourceLabel)} → ${I.escapeHtml(targetLabel)}</strong><br>${I.fmt0.format(l.value)} hari`))
        .on('mousemove', I.moveTooltip)
        .on('mouseleave', I.hideTooltip)
        .transition()
        .duration(I.animDuration(400))
        .attr('stroke-opacity', 0.34);
    });

    Object.values(pos).forEach(n => {
      const isStation = n.layer === 0;
      const isPol = n.layer === 1;
      const displayName = I.POLLUTANT_LABELS[n.name] || n.name;
      const activateNode = () => {
        if (isStation) {
          I.state.station = n.name;
          document.getElementById('filter-station').value = n.name;
        } else if (isPol) {
          I.state.pollutant = n.name;
        } else {
          I.state.category = n.name;
        }
        I.state.month = 'all';
        I.render();
        I.showToast(`Data disaring menurut ${displayName}`);
      };
      const node = g.append('rect')
        .attr('x', n.x)
        .attr('y', n.y)
        .attr('width', nodeW)
        .attr('height', n.h)
        .attr('rx', 3)
        .attr('fill', n.layer === 2 ? I.categoryColor(n.name) : isPol ? '#77a9ce' : '#3d83ba')
        .attr('class', 'chart-mark')
        .on('click', activateNode);
      I.bindKeyboardActivation(node, `Pilih ${displayName} untuk menyaring data`, activateNode);

      const labelX = n.layer === 0 ? n.x - 8 : n.layer === 2 ? n.x - 8 : n.x + nodeW + 8;
      const labelAnchor = n.layer === 0 || n.layer === 2 ? 'end' : 'start';
      const categoryLines = n.layer === 2 && w < 360
        ? ({ 'SANGAT TIDAK SEHAT': ['SANGAT', 'TIDAK', 'SEHAT'], 'TIDAK SEHAT': ['TIDAK', 'SEHAT'] }[n.name] || [n.name])
        : [displayName];
      const label = g.append('text')
        .attr('class', 'sankey-node-label')
        .attr('data-layer', n.layer)
        .attr('x', labelX)
        .attr('y', n.y + n.h / 2 + 4 - (categoryLines.length - 1) * 5)
        .attr('text-anchor', labelAnchor)
        .attr('font-size', w < 360 ? 10 : 11)
        .attr('font-weight', 600)
        .attr('fill', labelColor);
      if (categoryLines.length > 1) {
        label.selectAll('tspan')
          .data(categoryLines)
          .join('tspan')
          .attr('x', labelX)
          .attr('dy', (d, i) => (i === 0 ? 0 : 10))
          .text(d => d);
      } else {
        label.text(displayName);
      }
      nodeLabels[n.layer].push(label.node());
    });

    nodeLabels.forEach(labels => {
      labels.sort((a, b) => a.getBBox().y - b.getBBox().y);
      let previousBottom = top;
      labels.forEach(label => {
        let box = label.getBBox();
        const shift = Math.max(0, previousBottom + 2 - box.y);
        if (shift) {
          label.setAttribute('y', Number(label.getAttribute('y')) + shift);
          box = label.getBBox();
        }
        previousBottom = box.y + box.height;
      });
      const shiftUp = Math.max(0, previousBottom - (h - bottom));
      if (shiftUp) {
        labels.forEach(label => {
          label.setAttribute('y', Number(label.getAttribute('y')) - shiftUp);
        });
      }
    });

    const layerLabels = w < 360 ? ['Stasiun', 'Polutan', 'Kategori'] : ['Stasiun', 'Polutan utama', 'Kategori'];
    layerLabels.forEach((label, i) => {
      svg.append('text')
        .attr('x', layerX[i])
        .attr('y', 11)
        .attr('font-size', w < 360 ? 9 : 10)
        .attr('font-weight', 700)
        .attr('fill', headerColor)
        .text(label.toUpperCase());
    });
  }

  Object.assign(I, { renderWeekday, renderSeason, renderStations, renderPollutants, renderAnalysisInsight, renderSankey });
})();
