(() => {
  'use strict';

  const I = window.ISPU;
  const STATIONS = { DKI1: 'Bundaran HI', DKI2: 'Kelapa Gading', DKI3: 'Jagakarsa', DKI4: 'Lubang Buaya', DKI5: 'Kebon Jeruk' };
  const POLLUTANT_ORDER = ['PM25', 'PM10', 'SO2', 'CO', 'O3', 'NO2'];
  const CATEGORY_LABELS = { BAIK: 'Baik', SEDANG: 'Sedang', 'TIDAK SEHAT': 'Tidak Sehat', 'SANGAT TIDAK SEHAT': 'Sangat Tidak Sehat', BERBAHAYA: 'Berbahaya' };
  const stationLabel = d => `${d.code} — ${STATIONS[d.code] || d.name || d.code}`;
  const pollutantLabel = code => I.pollutantFullLabel(code);
  const categoryLabel = code => CATEGORY_LABELS[code] || code;

  function renderSankey(rows) {
    const clear = document.getElementById('sankey-clear');
    const status = document.getElementById('sankey-selection');
    const usable = rows.filter(d => d.kode_stasiun && POLLUTANT_ORDER.includes(I.normPol(d.critical)) && d.kategori && d.kategori !== 'TIDAK ADA DATA');
    if (!usable.length) {
      I.state.sankeySelection = null;
      clear.hidden = true;
      status.hidden = true;
      I.empty('#sankey-chart', 'Tidak ada catatan valid yang cocok dengan filter aktif.');
      d3.select('#sankey-legend').selectAll('*').remove();
      return;
    }

    const stations = d3.rollups(usable, v => ({ count: v.length, name: v[0].nama_stasiun }), d => d.kode_stasiun)
      .map(([code, d]) => ({ id: `s:${code}`, type: 'station', code, name: d.name, value: d.count }))
      .sort((a, b) => b.value - a.value || a.code.localeCompare(b.code));
    const pollutants = d3.rollups(usable, v => v.length, d => I.normPol(d.critical))
      .map(([code, value]) => ({ id: `p:${code}`, type: 'pollutant', code, value }))
      .sort((a, b) => b.value - a.value || POLLUTANT_ORDER.indexOf(a.code) - POLLUTANT_ORDER.indexOf(b.code));
    const categories = d3.rollups(usable, v => v.length, d => d.kategori)
      .map(([code, value]) => ({ id: `c:${code}`, type: 'category', code, value }))
      .sort((a, b) => I.categoryOrder(a.code) - I.categoryOrder(b.code) || b.value - a.value || a.code.localeCompare(b.code));
    const nodes = [...stations, ...pollutants, ...categories];
    const triples = d3.rollups(usable, v => v.length, d => d.kode_stasiun, d => I.normPol(d.critical), d => d.kategori)
      .flatMap(([station, pollutantsForStation]) => pollutantsForStation.flatMap(([pollutant, categoriesForPollutant]) => categoriesForPollutant.map(([category, value]) => ({ station, pollutant, category, value, key: `${station}|${pollutant}|${category}` }))));
    const links = triples.flatMap(triple => [
      { source: `s:${triple.station}`, target: `p:${triple.pollutant}`, value: triple.value, triple },
      { source: `p:${triple.pollutant}`, target: `c:${triple.category}`, value: triple.value, triple }
    ]);
    const lookup = new Map(nodes.map(d => [d.id, d]));
    const rank = new Map(nodes.map((d, i) => [d.id, i]));
    const incoming = new Map(nodes.map(d => [d.id, []]));
    const outgoing = new Map(nodes.map(d => [d.id, []]));
    links.forEach(d => { d.from = lookup.get(d.source); d.to = lookup.get(d.target); outgoing.get(d.source).push(d); incoming.get(d.target).push(d); });

    const { svg, w: viewportWidth } = I.svgRoot('#sankey-chart', 530);
    const compact = viewportWidth < 780;
    const width = compact ? 1060 : Math.max(1060, viewportWidth);
    const maxNodes = Math.max(stations.length, pollutants.length, categories.length);
    const height = Math.max(530, 110 + maxNodes * 26);
    const margin = { top: 66, right: 235, bottom: 24, left: 235 };
    const plotHeight = height - margin.top - margin.bottom;
    const gap = Math.min(20, plotHeight / Math.max(2, maxNodes * 2));
    const scale = (plotHeight - gap * Math.max(0, maxNodes - 1)) / usable.length;
    const x = [margin.left, width / 2 - 9, width - margin.right];
    [stations, pollutants, categories].forEach((layer, col) => {
      const layerHeight = d3.sum(layer, d => d.value * scale) + gap * Math.max(0, layer.length - 1);
      let y = margin.top + Math.max(0, (plotHeight - layerHeight) / 2);
      layer.forEach(node => { node.x0 = x[col]; node.x1 = x[col] + 18; node.y0 = y; node.y1 = y + node.value * scale; node.height = node.y1 - node.y0; node.inOffset = 0; node.outOffset = 0; y = node.y1 + gap; });
    });
    [stations, pollutants, categories].forEach(layer => {
      const labelScale = d3.scalePoint().domain(layer.map(d => d.id)).range([margin.top + 14, height - margin.bottom - 14]);
      layer.forEach(node => { node.labelY = layer.length === 1 ? (margin.top + height - margin.bottom) / 2 : labelScale(node.id); });
    });
    nodes.forEach(node => {
      incoming.get(node.id).sort((a, b) => rank.get(a.source) - rank.get(b.source));
      outgoing.get(node.id).sort((a, b) => rank.get(a.target) - rank.get(b.target));
    });
    links.forEach(link => {
      link.width = link.value * scale;
      link.sy = link.from.y0 + link.from.outOffset;
      link.ty = link.to.y0 + link.to.inOffset;
      link.from.outOffset += link.width;
      link.to.inOffset += link.width;
    });

    let selected = I.state.sankeySelection;
    if (selected && !links.some(link => selectionMatches(selected, link))) selected = null;
    I.state.sankeySelection = selected;
    clear.hidden = !selected;
    status.hidden = !selected;
    status.textContent = selected ? `Sorotan aktif: ${selectionText(selected, lookup)}` : '';
    clear.onclick = () => { I.state.sankeySelection = null; renderSankey(I.filteredValid()); };

    const total = usable.length;
    const percent = value => `${I.fmtPct(I.pct(value, total))} dari ${I.fmt0.format(total)} catatan valid dengan polutan kritis pada filter aktif`;
    const nodeTip = node => {
      const label = node.type === 'station' ? stationLabel(node) : node.type === 'pollutant' ? pollutantLabel(node.code) : categoryLabel(node.code);
      const name = node.type === 'pollutant' ? 'Polutan kritis' : node.type === 'category' ? 'Kategori' : 'Stasiun';
      return `<strong>${name}:</strong> ${I.escapeHtml(label)}<br><strong>Catatan hari:</strong> ${I.fmt0.format(node.value)}<br><strong>Proporsi:</strong> ${I.escapeHtml(percent(node.value))}`;
    };
    const linkTip = link => {
      return `<strong>Stasiun:</strong> ${I.escapeHtml(stationLabel(lookup.get(`s:${link.triple.station}`)))}<br><strong>Polutan kritis:</strong> ${I.escapeHtml(pollutantLabel(link.triple.pollutant))}<br><strong>Kategori:</strong> ${I.escapeHtml(categoryLabel(link.triple.category))}<br><strong>Catatan hari:</strong> ${I.fmt0.format(link.triple.value)}`;
    };
    const matchesNode = (selection, node) => selection.type === node.type && selection.id === node.id || selection.type === 'link' && (selection.source === node.id || selection.target === node.id);
    const path = link => {
      const x0 = link.from.x1, x1 = link.to.x0, y0 = link.sy + link.width / 2, y1 = link.ty + link.width / 2, middle = (x0 + x1) / 2;
      return `M${x0},${y0}C${middle},${y0} ${middle},${y1} ${x1},${y1}`;
    };
    svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height);
    svg.selectAll('.sankey-stage-label').data([
      { text: 'STASIUN', x: margin.left + 9 }, { text: 'POLUTAN KRITIS', x: width / 2 }, { text: 'KATEGORI KUALITAS UDARA', x: width - margin.right + 9 }
    ]).join('text').attr('class', 'sankey-stage-label').attr('x', d => d.x).attr('y', 30).attr('text-anchor', 'middle').text(d => d.text);
    const groups = svg.selectAll('.sankey-link-group').data(links, d => `${d.triple.key}:${d.source}>${d.target}`).join('g').attr('class', 'sankey-link-group');
    groups.selectAll('.sankey-link').data(d => [d]).join('path').attr('class', 'sankey-link').attr('d', path).attr('fill', 'none')
      .attr('stroke', d => d.to.type === 'category' ? I.categoryColor(d.to.code) : '#527ea5')
      .attr('stroke-width', d => Math.max(0.65, d.width)).attr('stroke-opacity', d => !selected ? 0.36 : selectionMatches(selected, d) ? 0.88 : 0.045).attr('pointer-events', 'none');
    groups.selectAll('.sankey-link-hit').data(d => [d]).join('path').attr('class', 'sankey-link-hit').attr('d', path).attr('fill', 'none')
      .attr('stroke', 'transparent').attr('stroke-width', d => Math.max(12, d.width)).attr('pointer-events', 'stroke').attr('tabindex', 0).attr('role', 'button')
      .attr('aria-label', d => `${linkTip(d).replace(/<[^>]+>/g, ' ')}. Pilih untuk menyorot alur.`)
      .on('mouseenter', (event, d) => I.showTooltip(event, linkTip(d))).on('mousemove', I.moveTooltip).on('mouseleave', I.hideTooltip)
      .on('click', (event, d) => { I.state.sankeySelection = { type: 'link', key: d.triple.key }; renderSankey(I.filteredValid()); })
      .on('keydown', function (event) { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); d3.select(this).dispatch('click'); } });
    const nodeGroups = svg.selectAll('.sankey-node').data(nodes, d => d.id).join('g')
      .attr('class', d => `sankey-node${selected && matchesNode(selected, d) ? ' is-selected' : ''}${selected && !matchesNode(selected, d) ? ' is-dimmed' : ''}`)
      .attr('transform', d => `translate(${d.x0},${d.y0})`).attr('tabindex', 0).attr('role', 'button')
      .attr('aria-pressed', d => String(Boolean(selected && matchesNode(selected, d))))
      .attr('aria-label', d => `${d.type === 'station' ? stationLabel(d) : d.type === 'pollutant' ? pollutantLabel(d.code) : categoryLabel(d.code)}; ${I.fmt0.format(d.value)} hari. Pilih untuk menyorot aliran.`)
      .on('mouseenter', (event, d) => I.showTooltip(event, nodeTip(d))).on('mousemove', I.moveTooltip).on('mouseleave', I.hideTooltip)
      .on('click', (event, d) => { I.state.sankeySelection = { type: d.type, id: d.id }; renderSankey(I.filteredValid()); })
      .on('keydown', function (event) { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); d3.select(this).dispatch('click'); } });
    nodeGroups.selectAll('.sankey-node-body').data(d => [d]).join('rect').attr('class', 'sankey-node-body').attr('width', 18).attr('height', d => d.height).attr('rx', 3)
      .attr('fill', d => d.type === 'station' ? '#183d5c' : d.type === 'pollutant' ? '#4d83ad' : I.categoryColor(d.code));
    nodeGroups.selectAll('.sankey-node-label').data(d => [d]).join('text').attr('class', 'sankey-node-label')
      .attr('x', d => d.type === 'station' ? -10 : 28).attr('y', d => d.labelY - d.y0 - 3)
      .attr('text-anchor', d => d.type === 'station' ? 'end' : 'start')
      .text(d => d.type === 'station' ? stationLabel(d) : d.type === 'pollutant' ? I.POLLUTANT_LABELS[d.code] : categoryLabel(d.code));
    nodeGroups.selectAll('.sankey-node-count').data(d => [d]).join('text').attr('class', 'sankey-node-count')
      .attr('x', d => d.type === 'station' ? -10 : 28).attr('y', d => d.labelY - d.y0 + 12)
      .attr('text-anchor', d => d.type === 'station' ? 'end' : 'start').text(d => `${I.fmt0.format(d.value)} hari`);
    d3.select('#sankey-legend').selectAll('span').data(categories, d => d.code).join('span')
      .html(d => `<i style="background:${I.categoryColor(d.code)}"></i>${I.escapeHtml(categoryLabel(d.code))}`);

    function selectionMatches(selection, link) {
      if (selection.type === 'link') return selection.key === link.triple.key;
      return selection.id === link.source || selection.id === link.target;
    }
    function selectionText(selection, byId) {
      if (selection.type !== 'link') {
        const d = byId.get(selection.id);
        return d ? `${d.type === 'station' ? stationLabel(d) : d.type === 'pollutant' ? pollutantLabel(d.code) : categoryLabel(d.code)} · ${I.fmt0.format(d.value)} hari` : 'bagian diagram';
      }
      const triple = links.find(d => d.triple.key === selection.key)?.triple;
      return triple ? `${stationLabel(byId.get(`s:${triple.station}`))} → ${I.POLLUTANT_LABELS[triple.pollutant]} → ${categoryLabel(triple.category)} · ${I.fmt0.format(triple.value)} hari` : 'hubungan';
    }
  }

  I.renderSankey = renderSankey;
})();
