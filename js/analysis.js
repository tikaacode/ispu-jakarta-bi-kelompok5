(() => {
  'use strict';

  const I = window.ISPU;

  function renderWeekday(rows) {
    const data = ['Weekday', 'Weekend'].map(k => ({
      label: k === 'Weekday' ? 'Hari kerja' : 'Akhir pekan',
      value: I.avg(rows.filter(d => d.jenis_hari === k), 'max'),
      n: rows.filter(d => d.jenis_hari === k).length,
      color: k === 'Weekend' ? '#80afd3' : I.COLORS.blue
    }));
    I.drawBars('#weekday-chart', data, { format: v => I.fmt2.format(v), unit: ' poin' });
  }

  function renderSeason(rows) {
    const data = ['Musim Hujan', 'Musim Kemarau'].map(k => ({
      label: k,
      value: I.avg(rows.filter(d => d.musim === k), 'max'),
      n: rows.filter(d => d.musim === k).length,
      color: k === 'Musim Hujan' ? '#79afd1' : '#4d8fc4'
    }));
    I.drawBars('#season-chart', data, { format: v => I.fmt2.format(v), unit: ' poin' });
  }

  function renderStations(rows) {
    const data = d3.rollups(rows, v => ({ value: d3.mean(v, d => d.max), n: v.length }), d => d.kode_stasiun)
      .map(([station, v]) => ({ label: station, value: v.value, n: v.n }))
      .sort((a, b) => b.value - a.value);

    I.drawBars('#station-chart', data, {
      format: v => I.fmt2.format(v),
      unit: ' poin',
      onClick: d => {
        I.state.station = d.label;
        document.getElementById('filter-station').value = d.label;
        I.state.month = 'all';
        I.render();
        I.showToast(`Filter stasiun ${d.label} diterapkan`);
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
        I.showToast(I.state.pollutant === 'all' ? 'Filter polutan dihapus' : `Polutan ${d.label} dipilih`);
      }
    });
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
    const left = 86;
    const right = 136;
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

    allLinks.sort((a, b) => a.value - b.value).forEach(l => {
      const s = pos[`${l.layer}:${l.source}`];
      const t = pos[`${l.layer + 1}:${l.target}`];
      if (!s || !t) return;
      const sourceKey = `${l.layer}:${l.source}`;
      const targetKey = `${l.layer + 1}:${l.target}`;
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
        .on('mouseenter', event => I.showTooltip(event, `<strong>${I.escapeHtml(l.source)} → ${I.escapeHtml(l.target)}</strong><br>${I.fmt0.format(l.value)} hari`))
        .on('mousemove', I.moveTooltip)
        .on('mouseleave', I.hideTooltip)
        .transition()
        .duration(I.animDuration(400))
        .attr('stroke-opacity', 0.34);
    });

    Object.values(pos).forEach(n => {
      const isStation = n.layer === 0;
      const isPol = n.layer === 1;
      g.append('rect')
        .attr('x', n.x)
        .attr('y', n.y)
        .attr('width', nodeW)
        .attr('height', n.h)
        .attr('rx', 3)
        .attr('fill', n.layer === 2 ? I.categoryColor(n.name) : isPol ? '#77a9ce' : '#3d83ba')
        .attr('class', 'chart-mark')
        .on('click', () => {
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
          I.showToast(`Pilihan ${n.name} diterapkan`);
        });

      const anchor = n.layer === 0 ? 'end' : 'start';
      const x = n.layer === 0 ? n.x - 8 : n.x + nodeW + 8;
      g.append('text')
        .attr('x', x)
        .attr('y', n.y + n.h / 2 + 4)
        .attr('text-anchor', anchor)
        .attr('font-size', 11)
        .attr('font-weight', 600)
        .attr('fill', labelColor)
        .text(n.name);
    });

    ['Stasiun', 'Polutan kritis', 'Kategori'].forEach((label, i) => {
      svg.append('text')
        .attr('x', layerX[i])
        .attr('y', 11)
        .attr('font-size', 10)
        .attr('font-weight', 700)
        .attr('fill', headerColor)
        .text(label.toUpperCase());
    });
  }

  Object.assign(I, { renderWeekday, renderSeason, renderStations, renderPollutants, renderSankey });
})();
