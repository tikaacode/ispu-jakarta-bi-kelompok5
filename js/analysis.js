(() => {
  'use strict';

  const I = window.ISPU;
  const POLLUTANT_COLORS = {
    PM25: '#3c78a8',
    PM10: '#72a6c8',
    SO2: '#8c6bb1',
    CO: '#d28a43',
    O3: '#4d9b83',
    NO2: '#b56576'
  };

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

  function renderSankey(rows) {
    const clearButton = document.getElementById('sankey-clear');
    if (!rows.length) {
      I.state.sankeySelection = null;
      if (clearButton) clearButton.hidden = true;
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
    const compactLayout = w < 520;
    const left = compactLayout ? 42 : Math.min(86, w * 0.25);
    const right = compactLayout ? 56 : Math.min(136, Math.max(72, w * 0.28));
    const top = 26;
    const bottom = 20;
    const nodeW = 13;
    const layerX = compactLayout
      ? [left, w * 0.43, w - right - nodeW]
      : [left, w / 2 - nodeW / 2, w - right - nodeW];

    const nodeKey = (layer, name) => `${layer}:${name}`;
    const counts = new Map();
    nodes.station.forEach(n => {
      counts.set(nodeKey(0, n), d3.sum(allLinks.filter(l => l.layer === 0 && l.source === n), l => l.value));
    });
    nodes.pollutant.forEach(n => {
      counts.set(nodeKey(1, n), d3.sum(allLinks.filter(l => l.layer === 1 && l.source === n), l => l.value));
    });
    nodes.category.forEach(n => {
      counts.set(nodeKey(2, n), d3.sum(allLinks.filter(l => l.layer === 1 && l.target === n), l => l.value));
    });
    const nodeTotal = (layer, name) => counts.get(nodeKey(layer, name)) || 0;
    nodes.station.sort((a, b) => nodeTotal(0, b) - nodeTotal(0, a) || a.localeCompare(b));
    nodes.pollutant.sort((a, b) => nodeTotal(1, b) - nodeTotal(1, a) || a.localeCompare(b));
    nodes.category.sort((a, b) => nodeTotal(2, b) - nodeTotal(2, a) || I.categoryOrder(a) - I.categoryOrder(b));

    const totalSpace = h - top - bottom;
    const maxNodes = Math.max(nodes.station.length, nodes.pollutant.length, nodes.category.length);
    const maxLayerTotal = Math.max(
      ...[
        [0, nodes.station],
        [1, nodes.pollutant],
        [2, nodes.category]
      ].map(([layer, items]) => d3.sum(items, n => nodeTotal(layer, n)))
    );
    const scale = Math.max(0, totalSpace - 7 * (maxNodes - 1)) / Math.max(maxLayerTotal, 1);

    const pos = {};
    [nodes.station, nodes.pollutant, nodes.category].forEach((arr, layer) => {
      const totalH = d3.sum(arr, n => Math.max(2, nodeTotal(layer, n) * scale));
      const gap = arr.length > 1 ? Math.max(3, (totalSpace - totalH) / (arr.length - 1)) : 0;
      let y = top + Math.max(0, (totalSpace - (totalH + gap * (arr.length - 1))) / 2);
      arr.forEach(n => {
        const height = Math.max(2, nodeTotal(layer, n) * scale);
        pos[`${layer}:${n}`] = { x: layerX[layer], y, h: height, name: n, layer };
        y += height + gap;
      });
    });

    const linkWidth = link => Math.max(0.7, link.value * scale);
    const sourceOffsets = new Map();
    const targetOffsets = new Map();
    const outgoingCursors = new Map();
    const incomingCursors = new Map();
    allLinks.slice().sort((a, b) => {
      const sourceY = pos[nodeKey(a.layer, a.source)].y - pos[nodeKey(b.layer, b.source)].y;
      return a.layer - b.layer || sourceY
        || pos[nodeKey(a.layer + 1, a.target)].y - pos[nodeKey(b.layer + 1, b.target)].y
        || b.value - a.value;
    }).forEach(link => {
      const key = nodeKey(link.layer, link.source);
      sourceOffsets.set(link, outgoingCursors.get(key) || 0);
      outgoingCursors.set(key, (outgoingCursors.get(key) || 0) + linkWidth(link));
    });
    allLinks.slice().sort((a, b) => {
      const targetY = pos[nodeKey(a.layer + 1, a.target)].y - pos[nodeKey(b.layer + 1, b.target)].y;
      return a.layer - b.layer || targetY
        || pos[nodeKey(a.layer, a.source)].y - pos[nodeKey(b.layer, b.source)].y
        || b.value - a.value;
    }).forEach(link => {
      const key = nodeKey(link.layer + 1, link.target);
      targetOffsets.set(link, incomingCursors.get(key) || 0);
      incomingCursors.set(key, (incomingCursors.get(key) || 0) + linkWidth(link));
    });

    const g = svg.append('g');
    const nodeLabels = [[], [], []];
    const linkElements = [];
    const nodeElements = [];
    const stationInfo = new Map();
    const categoriesByStationPollutant = new Map();
    const stationsByPollutantCategory = new Map();
    rows.forEach(row => {
      if (!stationInfo.has(row.kode_stasiun)) stationInfo.set(row.kode_stasiun, row);
      const pollutant = I.normPol(row.critical);
      const stationPollutantKey = `${row.kode_stasiun}|${pollutant}`;
      const categoryCounts = categoriesByStationPollutant.get(stationPollutantKey) || new Map();
      categoryCounts.set(row.kategori, (categoryCounts.get(row.kategori) || 0) + 1);
      categoriesByStationPollutant.set(stationPollutantKey, categoryCounts);

      const pollutantCategoryKey = `${pollutant}|${row.kategori}`;
      const stationCodes = stationsByPollutantCategory.get(pollutantCategoryKey) || new Set();
      stationCodes.add(row.kode_stasiun);
      stationsByPollutantCategory.set(pollutantCategoryKey, stationCodes);
    });
    const stationLabel = code => {
      const station = stationInfo.get(code);
      return station
        ? `${code} — ${station.nama_stasiun || code} (${station.kota_administrasi || 'wilayah tidak diketahui'})`
        : code;
    };

    allLinks.forEach(l => {
      const s = pos[nodeKey(l.layer, l.source)];
      const t = pos[nodeKey(l.layer + 1, l.target)];
      if (!s || !t) return;
      const width = linkWidth(l);
      const sy = s.y + sourceOffsets.get(l) + width / 2;
      const ty = t.y + targetOffsets.get(l) + width / 2;
      const sx = s.x + nodeW;
      const tx = t.x;
      const curve = (tx - sx) * 0.48;
      const pollutant = l.layer === 0 ? l.target : l.source;
      const categoryCounts = l.layer === 0
        ? [...(categoriesByStationPollutant.get(`${l.source}|${pollutant}`) || new Map())]
            .sort((a, b) => b[1] - a[1])
            .map(([category, count]) => `${category} (${I.fmt0.format(count)} hari)`)
            .join(', ')
        : l.target;
      const stationCodes = l.layer === 0
        ? [l.source]
        : [...(stationsByPollutantCategory.get(`${pollutant}|${l.target}`) || new Set())].sort();
      const denominator = nodeTotal(l.layer, l.source);
      const share = denominator
        ? `${I.fmtPct(I.pct(l.value, denominator))} dari ${I.fmt0.format(denominator)} hari pada ${l.layer === 0 ? 'stasiun' : 'polutan'} ini`
        : '';
      const tooltip = `<strong>Stasiun:</strong> ${I.escapeHtml(stationCodes.map(stationLabel).join(', ') || 'Tidak diketahui')}<br><strong>Polutan:</strong> ${I.escapeHtml(I.pollutantFullLabel(pollutant))}<br><strong>Kategori:</strong> ${I.escapeHtml(categoryCounts || 'Tidak dirinci')}<br><strong>Jumlah:</strong> ${I.fmt0.format(l.value)} hari${share ? `<br><strong>Proporsi:</strong> ${I.escapeHtml(share)}` : ''}`;

      const pathData = `M${sx},${sy} C${sx + curve},${sy} ${tx - curve},${ty} ${tx},${ty}`;
      const linkColor = l.layer === 1 ? I.categoryColor(l.target) : (POLLUTANT_COLORS[pollutant] || '#8eb8d8');
      const hit = g.append('path')
        .datum(l)
        .attr('d', pathData)
        .attr('fill', 'none')
        .attr('stroke', linkColor)
        .attr('stroke-opacity', 0)
        .attr('stroke-width', Math.max(8, Math.min(12, width)))
        .attr('class', 'sankey-link-hit')
        .on('mouseenter', event => I.showTooltip(event, tooltip))
        .on('mousemove', I.moveTooltip)
        .on('mouseleave', I.hideTooltip);
      const path = g.append('path')
        .datum(l)
        .attr('d', pathData)
        .attr('fill', 'none')
        .attr('stroke', linkColor)
        .attr('stroke-opacity', 0.34)
        .attr('stroke-width', width)
        .attr('stroke-linecap', 'butt')
        .attr('class', 'sankey-link')
        .attr('pointer-events', 'none');
      linkElements.push({ path, hit, link: l });
    });

    Object.values(pos).forEach(n => {
      const displayName = n.layer === 1 ? I.POLLUTANT_LABELS[n.name] || n.name : n.name;
      const count = nodeTotal(n.layer, n.name);
      const percent = I.fmtPct(I.pct(count, rows.length));
      const fullName = n.layer === 0
        ? stationLabel(n.name)
        : n.layer === 1
          ? I.pollutantFullLabel(n.name)
          : n.name;
      const tooltip = `<strong>${I.escapeHtml(fullName)}</strong><br>${I.fmt0.format(count)} hari (${percent} dari ${I.fmt0.format(rows.length)} catatan terpilih)`;
      const nodeKeyValue = nodeKey(n.layer, n.name);
      const node = g.append('g')
        .datum(n)
        .attr('class', 'chart-mark sankey-node')
        .attr('tabindex', 0)
        .attr('role', 'button')
        .attr('aria-label', `Sorot alur ${fullName}, ${I.fmt0.format(count)} hari`)
        .attr('aria-pressed', 'false')
        .on('click', () => {
          const current = I.state.sankeySelection;
          I.state.sankeySelection = current && nodeKey(current.layer, current.name) === nodeKeyValue
            ? null
            : { layer: n.layer, name: n.name };
          applyHighlight();
          I.showToast(I.state.sankeySelection ? `Alur ${displayName} disorot` : 'Sorotan alur dihapus');
        })
        .on('mouseenter', event => I.showTooltip(event, tooltip))
        .on('mousemove', I.moveTooltip)
        .on('mouseleave', I.hideTooltip);
      I.bindKeyboardActivation(node, d => `Sorot alur ${fullName}, ${I.fmt0.format(count)} hari`, () => {
        const current = I.state.sankeySelection;
        I.state.sankeySelection = current && nodeKey(current.layer, current.name) === nodeKeyValue
          ? null
          : { layer: n.layer, name: n.name };
        applyHighlight();
      });

      const hitHeight = Math.max(16, n.h);
      node.append('rect')
        .attr('class', 'sankey-hit-area')
        .attr('x', n.x - 4)
        .attr('y', n.y + n.h / 2 - hitHeight / 2)
        .attr('width', nodeW + 8)
        .attr('height', hitHeight);
      node.append('rect')
        .attr('x', n.x)
        .attr('y', n.y)
        .attr('width', nodeW)
        .attr('height', n.h)
        .attr('rx', 3)
        .attr('fill', n.layer === 2 ? I.categoryColor(n.name) : n.layer === 1 ? (POLLUTANT_COLORS[n.name] || '#77a9ce') : '#3d83ba')
        .attr('pointer-events', 'none');

      const labelX = n.layer === 0
        ? n.x - 8
        : n.layer === 2 && !compactLayout
          ? n.x - 8
          : n.x + nodeW + 8;
      const labelAnchor = n.layer === 0 || (n.layer === 2 && !compactLayout) ? 'end' : 'start';
      const labelLines = n.layer === 2 && w < 360
        ? ({ 'SANGAT TIDAK SEHAT': ['SANGAT', 'TIDAK', 'SEHAT'], 'TIDAK SEHAT': ['TIDAK', 'SEHAT'] }[n.name] || [n.name])
        : [displayName];
      const label = node.append('text')
        .attr('class', 'sankey-node-label')
        .attr('data-layer', n.layer)
        .attr('x', labelX)
        .attr('y', n.y + n.h / 2 + 4 - (labelLines.length - 1) * 5)
        .attr('text-anchor', labelAnchor)
        .attr('font-size', w < 360 ? 11 : 12)
        .attr('font-weight', 600)
        .attr('fill', labelColor)
        .attr('pointer-events', 'auto');
      if (labelLines.length > 1) {
        label.selectAll('tspan')
          .data(labelLines)
          .join('tspan')
          .attr('x', labelX)
          .attr('dy', (d, i) => (i === 0 ? 0 : 11))
          .text(d => d);
      } else {
        label.text(displayName);
      }
      nodeLabels[n.layer].push(label.node());
      nodeElements.push({ element: node, data: n });
    });

    nodeLabels.forEach(labels => {
      labels.sort((a, b) => a.getBBox().y - b.getBBox().y);
      let previousBottom = top;
      labels.forEach(label => {
        let box = label.getBBox();
        const shift = Math.max(0, previousBottom + 5 - box.y);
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

    const layerLabels = ['Stasiun', 'Polutan kritis', 'Kategori'];
    layerLabels.forEach((label, i) => {
      svg.append('text')
        .attr('x', layerX[i] + nodeW / 2)
        .attr('y', 11)
        .attr('font-size', 11)
        .attr('font-weight', 700)
        .attr('fill', headerColor)
        .attr('text-anchor', 'middle')
        .text(label.toUpperCase());
    });

    function applyHighlight() {
      let selected = I.state.sankeySelection;
      if (selected && !pos[nodeKey(selected.layer, selected.name)]) {
        I.state.sankeySelection = null;
        selected = null;
      }
      const selectedKey = selected ? nodeKey(selected.layer, selected.name) : null;
      const relatedNodes = new Set(selectedKey ? [selectedKey] : []);
      const linkedPollutants = new Set();
      if (selectedKey) {
        allLinks.forEach(link => {
          const sourceKey = nodeKey(link.layer, link.source);
          const targetKey = nodeKey(link.layer + 1, link.target);
          if (sourceKey === selectedKey) {
            relatedNodes.add(targetKey);
            if (link.layer === 0) linkedPollutants.add(link.target);
          }
          if (targetKey === selectedKey) {
            relatedNodes.add(sourceKey);
            if (link.layer === 1) linkedPollutants.add(link.source);
          }
        });
        if (selected.layer === 0) {
          allLinks.filter(link => link.layer === 1 && linkedPollutants.has(link.source))
            .forEach(link => relatedNodes.add(nodeKey(2, link.target)));
        } else if (selected.layer === 2) {
          allLinks.filter(link => link.layer === 0 && linkedPollutants.has(link.target))
            .forEach(link => relatedNodes.add(nodeKey(0, link.source)));
        }
      }
      linkElements.forEach(({ path, hit, link }) => {
        const related = !selectedKey
          || nodeKey(link.layer, link.source) === selectedKey
          || nodeKey(link.layer + 1, link.target) === selectedKey
          || (selected?.layer === 0 && link.layer === 1 && linkedPollutants.has(link.source))
          || (selected?.layer === 2 && link.layer === 0 && linkedPollutants.has(link.target));
        path
          .classed('is-dimmed', !related)
          .attr('stroke-opacity', related ? (selectedKey ? 0.92 : 0.34) : 0.035);
        hit.classed('is-dimmed', !related);
      });
      nodeElements.forEach(({ element, data }) => {
        const key = nodeKey(data.layer, data.name);
        element
          .classed('is-dimmed', Boolean(selectedKey) && !relatedNodes.has(key))
          .attr('aria-pressed', String(key === selectedKey));
      });
      if (clearButton) {
        clearButton.hidden = !selectedKey;
        clearButton.onclick = () => {
          I.state.sankeySelection = null;
          applyHighlight();
        };
      }
    }

    applyHighlight();
  }

  Object.assign(I, { renderWeekday, renderSeason, renderStations, renderPollutants, renderAnalysisInsight, renderSankey });
})();
