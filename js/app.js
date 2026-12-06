/* ISPU Jakarta Dashboard — D3.js v7
 * Data source: data/dashboard (prepared by the group's ETL pipeline).
 * KPI calculations always use rows where is_valid_kpi === 1.
 */
(() => {
  'use strict';

  const DATA = {
    daily: 'data/dashboard/ispu_harian.csv',
    monthly: 'data/dashboard/agg_bulanan.csv',
    summary: 'data/dashboard/kpi_ringkasan.json',
    quality: 'data/dashboard/data_quality.json',
    sankey: 'data/dashboard/sankey_stasiun_polutan_kategori.json'
  };
  const COLORS = {
    blue: '#438bc5', blueDark: '#245f94', blueLight: '#dcecf8', grid: '#edf2f6',
    text: '#36516e', muted: '#8b9bad',
    categories: {
      BAIK: '#58a77b', SEDANG: '#589bc8', 'TIDAK SEHAT': '#e3b14d',
      'SANGAT TIDAK SEHAT': '#d87575', BERBAHAYA: '#303943', 'TIDAK ADA DATA': '#a8b2bd'
    }
  };
  const POLLUTANTS = ['pm25', 'pm10', 'so2', 'co', 'o3', 'no2'];
  const POLLUTANT_LABELS = {pm25:'PM2.5', pm10:'PM10', so2:'SO₂', co:'CO', o3:'O₃', no2:'NO₂', PM25:'PM2.5', PM10:'PM10', SO2:'SO₂', CO:'CO', O3:'O₃', NO2:'NO₂'};
  const KPI_DEFS = [
    {code:'KPI1', label:'Hari tidak sehat & sangat tidak sehat', unit:'%', target:'≤ 25,00%', direction:'turun', calc: rows => pct(rows.filter(d => ['TIDAK SEHAT','SANGAT TIDAK SEHAT'].includes(d.kategori)).length, rows.length)},
    {code:'KPI2', label:'Hari dengan kualitas udara baik', unit:'%', target:'≥ 7,40%', direction:'naik', calc: rows => pct(rows.filter(d => d.kategori === 'BAIK').length, rows.length)},
    {code:'KPI3', label:'Rata-rata skor Max ISPU harian', unit:'Poin', target:'≤ 82,00', direction:'turun', calc: rows => avg(rows, 'max')},
    {code:'KPI4', label:'Rata-rata indeks PM2.5 harian', unit:'Poin', target:'≤ 80,00', direction:'turun', calc: rows => avg(rows, 'pm25')},
    {code:'KPI5', label:'Dominasi PM2.5 sebagai polutan kritis', unit:'%', target:'≤ 81,50%', direction:'turun', calc: rows => pct(rows.filter(d => normPol(d.critical) === 'PM25').length, rows.length)},
    {code:'KPI6', label:'Pangsa hari puncak stasiun DKI4', unit:'%', target:'≤ 31,00%', direction:'turun', calc: rows => pct(rows.filter(d => d.kode_stasiun === 'DKI4').length, rows.length)}
  ];
  const state = {page:'overview', year:'all', station:'all', season:'all', day:'all', month:'all', pollutant:'all', category:'all', search:'', tablePage:0};
  let daily = [], summary = null, quality = null, sankeyData = null, monthlySource = [];
  const tooltip = d3.select('#tooltip');
  const fmt0 = new Intl.NumberFormat('id-ID', {maximumFractionDigits:0});
  const fmt2 = new Intl.NumberFormat('id-ID', {minimumFractionDigits:2, maximumFractionDigits:2});
  const fmtPct = v => `${fmt2.format(v ?? 0)}%`;
  const fmtNum = v => fmt2.format(v ?? 0);
  const pct = (n,d) => d ? (n / d) * 100 : 0;
  const avg = (rows,key) => { const values=rows.map(d=>d[key]).filter(Number.isFinite); return values.length ? d3.mean(values) : 0; };
  const normPol = v => String(v ?? '').toUpperCase().replaceAll('.', '');
  const categoryColor = key => COLORS.categories[key] || '#9aa8b6';
  const categoryOrder = key => ({BAIK:1,SEDANG:2,'TIDAK SEHAT':3,'SANGAT TIDAK SEHAT':4,BERBAHAYA:5}[key] ?? 9);
  const validRows = rows => rows.filter(d => d.is_valid_kpi === 1 && Number.isFinite(d.max));
  const num = v => v === '' || v === null || v === undefined ? null : (Number.isFinite(+v) ? +v : null);
  const showToast = message => {
    const el = document.getElementById('toast'); el.textContent = message; el.classList.add('show');
    clearTimeout(showToast.timer); showToast.timer = setTimeout(() => el.classList.remove('show'), 2200);
  };

  function parseDaily(raw) {
    return raw.map(d => ({
      ...d,
      tahun: num(d.tahun), kuartal: num(d.kuartal), bulan: num(d.bulan),
      pm25:num(d.pm25), pm10:num(d.pm10), so2:num(d.so2), co:num(d.co), o3:num(d.o3), no2:num(d.no2),
      max:num(d.max), jumlah_parameter_terukur:num(d.jumlah_parameter_terukur),
      is_valid_kpi:num(d.is_valid_kpi) === 1 ? 1 : 0,
      is_anomali_kategori:num(d.is_anomali_kategori) || 0,
      is_anomali_critical:num(d.is_anomali_critical) || 0,
      date: d.tanggal ? new Date(`${d.tanggal}T00:00:00`) : null,
      kategori:String(d.kategori || 'TIDAK ADA DATA').toUpperCase(),
      critical:String(d.critical || 'N/A').toUpperCase()
    }));
  }

  function initFilters() {
    const years = [...new Set(daily.map(d=>d.tahun).filter(Number.isFinite))].sort((a,b)=>a-b);
    const stations = [...new Set(daily.map(d=>d.kode_stasiun).filter(s=>s && s!=='UNK'))].sort();
    d3.select('#filter-year').selectAll('option.year-opt').data(years).join('option').attr('class','year-opt').attr('value',d=>d).text(d=>d);
    d3.select('#filter-station').selectAll('option.station-opt').data(stations).join('option').attr('class','station-opt').attr('value',d=>d).text(d=>{
      const found=daily.find(r=>r.kode_stasiun===d); return found ? `${d} · ${found.nama_stasiun}` : d;
    });
    ['year','station','season','day'].forEach(key=>{
      const id = key==='day'?'filter-day':`filter-${key}`;
      d3.select(`#${id}`).on('change', function(){ state[key] = this.value; state.month='all'; state.tablePage=0; render(); });
    });
    d3.select('#reset-all').on('click', resetAll);
    d3.selectAll('.nav-link').on('click', function(){ setPage(this.dataset.page); });
    d3.select('#table-search').on('input', function(){state.search=this.value.trim().toLowerCase();state.tablePage=0;renderTable();});
    d3.select('#table-prev').on('click',()=>{state.tablePage=Math.max(0,state.tablePage-1);renderTable();});
    d3.select('#table-next').on('click',()=>{state.tablePage+=1;renderTable();});
    d3.select('#clear-month').on('click',()=>{state.month='all';state.tablePage=0;render();});
  }

  function resetAll() {
    Object.assign(state,{year:'all',station:'all',season:'all',day:'all',month:'all',pollutant:'all',category:'all',search:'',tablePage:0});
    ['year','station','season'].forEach(k=>document.getElementById(`filter-${k}`).value='all');
    document.getElementById('filter-day').value='all'; document.getElementById('table-search').value=''; render();
    showToast('Semua filter telah direset.');
  }
  function setPage(page) {
    state.page=page;
    d3.selectAll('.nav-link').classed('active',function(){return this.dataset.page===page;});
    d3.selectAll('.page-view').classed('active',function(){return this.dataset.view===page;});
    const labels={overview:'Ringkasan',analysis:'Analisis',diagnostic:'Detail & kualitas data'};
    const title={overview:'Gambaran kualitas udara Jakarta',analysis:'Pola dan faktor kualitas udara',diagnostic:'Detail pemantauan dan kualitas data'};
    const subtitle={overview:'Ringkasan kondisi ISPU, tren bulanan, dan indikator utama dari data historis.',analysis:'Bandingkan kondisi berdasarkan waktu, stasiun pemantauan, dan polutan kritis.',diagnostic:'Telusuri catatan harian dan periksa kelengkapan data parameter.'};
    document.getElementById('crumb-current').textContent=labels[page];
    document.getElementById('page-title').textContent=title[page];
    document.getElementById('page-subtitle').textContent=subtitle[page];
    render();
  }

  function filteredRows(includeMonth=true) {
    return daily.filter(d=>{
      if (state.year!=='all' && String(d.tahun)!==state.year) return false;
      if (state.station!=='all' && d.kode_stasiun!==state.station) return false;
      if (state.season!=='all' && d.musim!==state.season) return false;
      if (state.day!=='all' && d.jenis_hari!==state.day) return false;
      if (includeMonth && state.month!=='all' && d.tahun_bulan!==state.month) return false;
      if (state.pollutant!=='all' && normPol(d.critical)!==state.pollutant) return false;
      if (state.category!=='all' && d.kategori!==state.category) return false;
      return true;
    });
  }
  function filteredValid() { return validRows(filteredRows(true)); }

  function render() {
    const rows=filteredRows(true), valid=validRows(rows);
    updateFilterInfo(rows,valid);
    if(state.page==='overview'){renderKpis(valid);renderTrend(valid);renderCategory(valid);renderOverviewInsight(valid);}
    if(state.page==='analysis'){renderWeekday(valid);renderSeason(valid);renderStations(valid);renderPollutants(valid);renderSankey(valid);}
    if(state.page==='diagnostic'){renderQuality(valid,rows);renderCompleteness(valid);renderQualityNotes();renderTable();}
  }
  function updateFilterInfo(rows,valid) {
    const filters=[];
    if(state.year!=='all')filters.push(state.year);
    if(state.station!=='all')filters.push(state.station);
    if(state.season!=='all')filters.push(state.season);
    if(state.day!=='all')filters.push(state.day==='Weekend'?'Akhir pekan':'Hari kerja');
    if(state.month!=='all')filters.push(state.month);
    if(state.pollutant!=='all')filters.push(POLLUTANT_LABELS[state.pollutant]||state.pollutant);
    if(state.category!=='all')filters.push(state.category);
    document.getElementById('filter-count').textContent=filters.length?`${filters.length} filter aktif`:'Semua data';
    document.getElementById('valid-basis').textContent=`${fmt0.format(valid.length)} hari valid KPI`;
    document.getElementById('period-label').textContent=periodText(valid);
    const note=document.getElementById('selection-note');
    if(filters.length){note.hidden=false;note.innerHTML=`Pilihan aktif: <strong>${escapeHtml(filters.join(' · '))}</strong> <button type="button" id="clear-crossfilter">Hapus pilihan silang</button>`;document.getElementById('clear-crossfilter').onclick=()=>{state.month='all';state.pollutant='all';state.category='all';state.tablePage=0;render();};}
    else {note.hidden=true;note.textContent='';}
  }
  function periodText(rows){if(!rows.length)return 'Tidak ada data pada filter ini';const dates=rows.map(d=>d.date).filter(Boolean).sort((a,b)=>a-b);if(!dates.length)return 'Periode tidak tersedia';return `${d3.timeFormat('%d %b %Y')(dates[0])} – ${d3.timeFormat('%d %b %Y')(dates[dates.length-1])}`;}
  function escapeHtml(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function showTooltip(event,html){tooltip.style('display','block').html(html);moveTooltip(event);}
  function moveTooltip(event){const w=tooltip.node().offsetWidth,h=tooltip.node().offsetHeight;let x=event.clientX+13,y=event.clientY+13;if(x+w>window.innerWidth-10)x=event.clientX-w-13;if(y+h>window.innerHeight-10)y=event.clientY-h-13;tooltip.style('left',`${Math.max(8,x)}px`).style('top',`${Math.max(8,y)}px`);}
  function hideTooltip(){tooltip.style('display','none');}
  function svgRoot(selector,minHeight=220){const el=document.querySelector(selector);el.innerHTML='';const w=Math.max(260,el.clientWidth||500),h=Math.max(minHeight,Math.min(330,w*.56));const svg=d3.select(el).append('svg').attr('viewBox',`0 0 ${w} ${h}`).attr('role','img');return {svg,w,h};}
  function empty(selector,message='Tidak ada data untuk kombinasi filter ini.'){document.querySelector(selector).innerHTML=`<div class="empty-state">${escapeHtml(message)}</div>`;}
  function renderKpis(rows){
    const cards=KPI_DEFS.map(k=>{const value=k.calc(rows);return {...k,value};});
    const el=d3.select('#kpi-grid');
    el.selectAll('.kpi-card').data(cards).join('article').attr('class','kpi-card').html(d=>{
      const meta=summary?.kpi?.find(item=>item.kode===d.code);
      const display=d.unit==='%'?fmtPct(d.value):`${fmt2.format(d.value)} <small style="font-size:10px;font-weight:600">poin</small>`;
      const target=meta ? `${meta.target}${d.unit==='%'?'%':' poin'}` : d.target;
      return `<div class="kpi-top"><span class="kpi-label">${d.label}</span><span class="kpi-code">${d.code}</span></div><div class="kpi-value">${display}</div><div class="kpi-meta"><span>Target ${target}</span><span class="kpi-status">${d.direction==='turun'?'↓ lebih rendah':'↑ lebih tinggi'}</span></div>`;
    });
  }
  function renderTrend(rows){
    if(!rows.length){empty('#monthly-trend');return;}
    const usePrepared = state.year==='all' && state.station==='all' && state.season==='all' && state.day==='all' && state.month==='all' && state.pollutant==='all' && state.category==='all' && monthlySource.length;
    const data=(usePrepared
      ? monthlySource.map(d=>({month:d.tahun_bulan,value:+d.avg_max,n:+d.n_hari}))
      : d3.rollups(rows,v=>({value:d3.mean(v,d=>d.max),n:v.length}),d=>d.tahun_bulan).map(([month,v])=>({month,...v})))
      .sort((a,b)=>a.month.localeCompare(b.month));
    if(!data.length){empty('#monthly-trend');return;}
    const {svg,w,h}=svgRoot('#monthly-trend',230),m={top:14,right:20,bottom:34,left:43};
    const x=d3.scalePoint().domain(data.map(d=>d.month)).range([m.left,w-m.right]).padding(.35);
    const y=d3.scaleLinear().domain([0,Math.max(110,d3.max(data,d=>d.value)||0)*1.12]).nice().range([h-m.bottom,m.top]);
    svg.append('g').attr('class','grid-line').attr('transform',`translate(${m.left},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(w-m.left-m.right)).tickFormat(''));
    svg.append('g').attr('class','axis').attr('transform',`translate(0,${h-m.bottom})`).call(d3.axisBottom(x).tickValues(data.filter((d,i)=>i%Math.max(1,Math.ceil(data.length/7))===0||i===data.length-1).map(d=>d.month)).tickFormat(d=>d.slice(2))).selectAll('text').attr('dy','1.1em');
    svg.append('g').attr('class','axis').attr('transform',`translate(${m.left},0)`).call(d3.axisLeft(y).ticks(4).tickSize(0));
    const target=82;
    svg.append('line').attr('x1',m.left).attr('x2',w-m.right).attr('y1',y(target)).attr('y2',y(target)).attr('stroke','#d6a34b').attr('stroke-dasharray','5 4').attr('stroke-width',1.4);
    const line=d3.line().x(d=>x(d.month)).y(d=>y(d.value)).curve(d3.curveMonotoneX);
    svg.append('path').datum(data).attr('fill','none').attr('stroke',COLORS.blue).attr('stroke-width',2.6).attr('d',line);
    svg.selectAll('.trend-dot').data(data).join('circle').attr('class','chart-mark trend-dot').attr('cx',d=>x(d.month)).attr('cy',d=>y(d.value)).attr('r',d=>state.month===d.month?5:3.2).attr('fill',d=>state.month===d.month?COLORS.blueDark:COLORS.blue).attr('stroke','#fff').attr('stroke-width',1.5)
      .on('mouseenter',(event,d)=>showTooltip(event,`<strong>${d.month}</strong><br>Rata-rata Max ISPU: ${fmt2.format(d.value)}<br>${d.n} hari valid`)).on('mousemove',moveTooltip).on('mouseleave',hideTooltip)
      .on('click',(event,d)=>{state.month=state.month===d.month?'all':d.month;state.tablePage=0;setPage('diagnostic');showToast(state.month==='all'?'Pilihan bulan dihapus':`Detail ${d.month}`);});
  }
  function renderCategory(rows){
    if(!rows.length){empty('#category-donut');document.getElementById('category-legend').innerHTML='';return;}
    const cats=['BAIK','SEDANG','TIDAK SEHAT','SANGAT TIDAK SEHAT','BERBAHAYA'].map(k=>({name:k,value:rows.filter(d=>d.kategori===k).length})).filter(d=>d.value>0);
    const {svg,w,h}=svgRoot('#category-donut',210),r=Math.min(w*.27,76),cx=w/2,cy=h/2;
    const pie=d3.pie().sort(null).value(d=>d.value).padAngle(.025),arc=d3.arc().innerRadius(r*.64).outerRadius(r);
    svg.append('g').attr('transform',`translate(${cx},${cy})`).selectAll('path').data(pie(cats)).join('path').attr('d',arc).attr('fill',d=>categoryColor(d.data.name)).attr('stroke','#fff').attr('stroke-width',2)
      .on('mouseenter',(event,d)=>showTooltip(event,`<strong>${d.data.name}</strong><br>${fmt0.format(d.data.value)} hari · ${fmtPct(pct(d.data.value,rows.length))}`)).on('mousemove',moveTooltip).on('mouseleave',hideTooltip)
      .on('click',(event,d)=>{state.category=state.category===d.data.name?'all':d.data.name;state.month='all';render();showToast(state.category==='all'?'Filter kategori dihapus':`Kategori ${state.category} dipilih`);});
    svg.append('text').attr('x',cx).attr('y',cy-3).attr('text-anchor','middle').attr('font-size',19).attr('font-weight',800).attr('fill','#274967').text(fmt0.format(rows.length));
    svg.append('text').attr('x',cx).attr('y',cy+13).attr('text-anchor','middle').attr('font-size',9).attr('fill','#8b9bad').text('hari valid');
    d3.select('#category-legend').selectAll('.legend-item').data(cats).join('div').attr('class','legend-item').html(d=>`<span class="legend-swatch" style="background:${categoryColor(d.name)}"></span><span>${d.name==='SANGAT TIDAK SEHAT'?'Sangat tidak sehat':d.name[0]+d.name.slice(1).toLowerCase()}</span><b>${fmtPct(pct(d.value,rows.length))}</b>`);
  }
  function renderOverviewInsight(rows){
    if(!rows.length){document.getElementById('overview-insight').innerHTML='<span class="insight-icon">✦</span><div><strong>Tidak ada data pada filter</strong><p>Coba ubah atau reset filter untuk melihat ringkasan.</p></div>';return;}
    const byMonth=d3.rollups(rows,v=>d3.mean(v,d=>d.max),d=>d.tahun_bulan).map(([month,value])=>({month,value}));
    byMonth.sort((a,b)=>b.value-a.value);const peak=byMonth[0];const crit=d3.rollups(rows,v=>v.length,d=>normPol(d.critical)).sort((a,b)=>b[1]-a[1])[0];
    document.getElementById('overview-insight').innerHTML=`<span class="insight-icon">✦</span><div><strong>Yang perlu diperhatikan</strong><p>Rata-rata Max ISPU tertinggi pada filter ini terjadi pada <b>${peak?.month||'—'}</b> (${fmt2.format(peak?.value||0)} poin). Polutan kritis yang paling sering tercatat adalah <b>${POLLUTANT_LABELS[crit?.[0]]||crit?.[0]||'—'}</b>. Ini menunjukkan pola pada data pemantauan, bukan bukti penyebab pencemaran.</p></div>`;
  }
  function drawBars(selector,data,{key='label',value='value',format=v=>fmt2.format(v),onClick=null,color=COLORS.blue,unit='',minHeight=220}={}){
    if(!data.length){empty(selector);return;}
    const {svg,w,h}=svgRoot(selector,minHeight),m={top:10,right:44,bottom:30,left:Math.min(118,w*.34)};
    const x=d3.scaleLinear().domain([0,(d3.max(data,d=>d[value])||0)*1.16||1]).nice().range([m.left,w-m.right]);
    const y=d3.scaleBand().domain(data.map(d=>d[key])).range([m.top,h-m.bottom]).padding(.25);
    svg.append('g').attr('class','grid-line').attr('transform',`translate(0,${h-m.bottom})`).call(d3.axisBottom(x).ticks(4).tickSize(-(h-m.top-m.bottom)).tickFormat(''));
    svg.append('g').attr('class','axis').attr('transform',`translate(${m.left},0)`).call(d3.axisLeft(y).tickSize(0));
    svg.selectAll('.bar-rect').data(data).join('rect').attr('class','bar-rect chart-mark').attr('x',m.left).attr('y',d=>y(d[key])).attr('height',y.bandwidth()).attr('width',d=>Math.max(1,x(d[value])-m.left)).attr('rx',4).attr('fill',d=>d.color||color)
      .on('mouseenter',(event,d)=>showTooltip(event,`<strong>${escapeHtml(d[key])}</strong><br>${format(d[value])}${unit}`)).on('mousemove',moveTooltip).on('mouseleave',hideTooltip).on('click',(event,d)=>onClick&&onClick(d));
    svg.selectAll('.bar-value').data(data).join('text').attr('x',d=>Math.min(w-m.right+2,x(d[value])+6)).attr('y',d=>y(d[key])+y.bandwidth()/2+3).attr('font-size',9).attr('fill','#637d96').text(d=>format(d[value]));
  }
  function renderWeekday(rows){
    const data=['Weekday','Weekend'].map(k=>({label:k==='Weekday'?'Hari kerja':'Akhir pekan',value:avg(rows.filter(d=>d.jenis_hari===k),'max'),n:rows.filter(d=>d.jenis_hari===k).length,color:k==='Weekend'?'#80afd3':COLORS.blue}));
    drawBars('#weekday-chart',data,{format:fmt2,unit:' poin'});
  }
  function renderSeason(rows){
    const data=['Musim Hujan','Musim Kemarau'].map(k=>({label:k,value:avg(rows.filter(d=>d.musim===k),'max'),n:rows.filter(d=>d.musim===k).length,color:k==='Musim Hujan'?'#79afd1':'#4d8fc4'}));
    drawBars('#season-chart',data,{format:fmt2,unit:' poin'});
  }
  function renderStations(rows){
    const data=d3.rollups(rows,v=>({value:d3.mean(v,d=>d.max),n:v.length}),d=>d.kode_stasiun).map(([station,v])=>({label:station,value:v.value,n:v.n})).sort((a,b)=>b.value-a.value);
    drawBars('#station-chart',data,{format:fmt2,unit:' poin',onClick:d=>{state.station=d.label;document.getElementById('filter-station').value=d.label;state.month='all';render();showToast(`Filter stasiun ${d.label} diterapkan`);}});
  }
  function renderPollutants(rows){
    const data=d3.rollups(rows,v=>v.length,d=>normPol(d.critical)).map(([p,n])=>({label:POLLUTANT_LABELS[p]||p,value:n,code:p})).sort((a,b)=>b.value-a.value);
    drawBars('#pollutant-chart',data,{format:fmt0,unit:' hari',color:'#72a9d0',onClick:d=>{state.pollutant=state.pollutant===d.code?'all':d.code;state.month='all';render();showToast(state.pollutant==='all'?'Filter polutan dihapus':`Polutan ${d.label} dipilih`);}});
  }
  function renderSankey(rows){
    if(!rows.length){empty('#sankey-chart');return;}
    const usePrepared = state.year==='all' && state.station==='all' && state.season==='all' && state.day==='all' && state.month==='all' && state.pollutant==='all' && state.category==='all' && sankeyData?.nodes?.length;
    let nodes, allLinks;
    if(usePrepared){
      const byId=new Map(sankeyData.nodes.map(n=>[n.id,n]));
      nodes={station:sankeyData.nodes.filter(n=>n.layer==='stasiun').map(n=>n.name),pollutant:sankeyData.nodes.filter(n=>n.layer==='polutan').map(n=>n.name),category:sankeyData.nodes.filter(n=>n.layer==='kategori').map(n=>n.name)};
      allLinks=sankeyData.links.map(l=>{const source=byId.get(l.source),target=byId.get(l.target);return {source:source.name,target:target.name,value:l.value,layer:source.layer==='stasiun'?0:1};});
    }else{
      const links1=d3.rollups(rows,v=>v.length,d=>d.kode_stasiun,d=>normPol(d.critical));
      const links2=d3.rollups(rows,v=>v.length,d=>normPol(d.critical),d=>d.kategori);
      nodes={station:[...new Set(rows.map(d=>d.kode_stasiun))].sort(),pollutant:[...new Set(rows.map(d=>normPol(d.critical)))].sort(),category:[...new Set(rows.map(d=>d.kategori))].sort((a,b)=>categoryOrder(a)-categoryOrder(b))};
      allLinks=[];
      links1.forEach(([s,ps])=>ps.forEach(([p,v])=>allLinks.push({source:s,target:p,value:v,layer:0})));
      links2.forEach(([p,cs])=>cs.forEach(([c,v])=>allLinks.push({source:p,target:c,value:v,layer:1})));
    }
    const {svg,w,h}=svgRoot('#sankey-chart',300),left=90,right=100,top=20,bottom=20,nodeW=13;
    const layerX=[left,w/2-nodeW/2,w-right-nodeW];
    const counts={};
    nodes.station.forEach(n=>counts[`0:${n}`]=d3.sum(allLinks.filter(l=>l.layer===0&&l.source===n),l=>l.value));
    nodes.pollutant.forEach(n=>counts[`1:${n}`]=Math.max(d3.sum(allLinks.filter(l=>l.layer===0&&l.target===n),l=>l.value),d3.sum(allLinks.filter(l=>l.layer===1&&l.source===n),l=>l.value)));
    nodes.category.forEach(n=>counts[`2:${n}`]=d3.sum(allLinks.filter(l=>l.layer===1&&l.target===n),l=>l.value));
    const totalSpace=h-top-bottom;const maxNodes=Math.max(nodes.station.length,nodes.pollutant.length,nodes.category.length);const maxLayerTotal=Math.max(...[nodes.station,nodes.pollutant,nodes.category].map(arr=>d3.sum(arr,n=>counts[`${nodes.station.includes(n)?0:nodes.pollutant.includes(n)?1:2}:${n}`]||0)));const scale=(totalSpace-8*(maxNodes-1))/Math.max(maxLayerTotal,1);
    const pos={};
    [nodes.station,nodes.pollutant,nodes.category].forEach((arr,layer)=>{
      const totalH=d3.sum(arr,n=>Math.max(2,(counts[`${layer}:${n}`]||0)*scale));
      const gap=arr.length>1?Math.max(3,(totalSpace-totalH)/(arr.length-1)):0;
      let y=top+Math.max(0,(totalSpace-(totalH+gap*(arr.length-1)))/2);
      arr.forEach(n=>{const height=Math.max(2,(counts[`${layer}:${n}`]||0)*scale);pos[`${layer}:${n}`]={x:layerX[layer],y,h:height,name:n,layer};y+=height+gap;});
    });
    const offsetOut={},offsetIn={};
    const g=svg.append('g');
    allLinks.sort((a,b)=>a.value-b.value).forEach(l=>{
      const s=pos[`${l.layer}:${l.source}`],t=pos[`${l.layer+1}:${l.target}`];if(!s||!t)return;
      const sourceKey=`${l.layer}:${l.source}`,targetKey=`${l.layer+1}:${l.target}`;
      const sy=s.y+(offsetOut[sourceKey]||0)+Math.max(2,(l.value*scale)/2);const ty=t.y+(offsetIn[targetKey]||0)+Math.max(2,(l.value*scale)/2);
      offsetOut[sourceKey]=(offsetOut[sourceKey]||0)+Math.max(0.7,l.value*scale);offsetIn[targetKey]=(offsetIn[targetKey]||0)+Math.max(0.7,l.value*scale);
      const sx=s.x+nodeW,tx=t.x,curve=(tx-sx)*.48;
      g.append('path').attr('d',`M${sx},${sy} C${sx+curve},${sy} ${tx-curve},${ty} ${tx},${ty}`).attr('fill','none').attr('stroke',l.layer===1?categoryColor(l.target):'#8eb8d8').attr('stroke-opacity',.34).attr('stroke-width',Math.max(0.7,l.value*scale)).attr('stroke-linecap','round')
        .on('mouseenter',event=>showTooltip(event,`<strong>${escapeHtml(l.source)} → ${escapeHtml(l.target)}</strong><br>${fmt0.format(l.value)} hari`)).on('mousemove',moveTooltip).on('mouseleave',hideTooltip);
    });
    Object.values(pos).forEach(n=>{
      const isStation=n.layer===0,isPol=n.layer===1;
      g.append('rect').attr('x',n.x).attr('y',n.y).attr('width',nodeW).attr('height',n.h).attr('rx',3).attr('fill',n.layer===2?categoryColor(n.name):isPol?'#77a9ce':'#3d83ba').attr('class','chart-mark')
        .on('click',()=>{if(isStation){state.station=n.name;document.getElementById('filter-station').value=n.name;}else if(isPol){state.pollutant=n.name;}else{state.category=n.name;}state.month='all';render();showToast(`Pilihan ${n.name} diterapkan`);});
      const anchor=n.layer===0?'end':'start';const x=n.layer===0?n.x-8:n.x+nodeW+8;
      g.append('text').attr('x',x).attr('y',n.y+n.h/2+3).attr('text-anchor',anchor).attr('font-size',9).attr('font-weight',600).attr('fill','#5c748c').text(n.name);
    });
    ['Stasiun','Polutan kritis','Kategori'].forEach((label,i)=>svg.append('text').attr('x',layerX[i]).attr('y',11).attr('font-size',8).attr('font-weight',700).attr('fill','#93a3b3').text(label.toUpperCase()));
  }
  function renderQuality(valid,allRows){
    const q=d3.select('#quality-summary');
    const complete=valid.length?d3.mean(valid,d=>d.jumlah_parameter_terukur/6*100):0;
    const anomalies=allRows.filter(d=>d.is_anomali_kategori===1).length;
    const stats=[{label:'Hari valid KPI',value:fmt0.format(valid.length),note:`dari ${fmt0.format(allRows.length)} baris terfilter`},{label:'Rata-rata kelengkapan parameter',value:fmtPct(complete),note:'Rata-rata 6 parameter per hari'},{label:'Anomali kategori sumber',value:fmt0.format(anomalies),note:'Perbedaan label sumber dan hasil rekonsiliasi'}];
    q.selectAll('.quality-stat').data(stats).join('div').attr('class','quality-stat').html(d=>`<span>${d.label}</span><strong>${d.value}</strong><small>${d.note}</small>`);
  }
  function renderCompleteness(rows){
    const data=POLLUTANTS.map(p=>({label:POLLUTANT_LABELS[p],value:pct(rows.filter(d=>Number.isFinite(d[p])).length,rows.length),code:p}));
    drawBars('#completeness-chart',data,{format:v=>`${fmt2.format(v)}%`,unit:'',color:'#6ca9d0',minHeight:225});
  }
  function renderQualityNotes(){
    const dq=quality||{};
    const anomalyCount=dq.anomali_periode_fokus?.kategori_tidak_sesuai_rentang ?? 20;
    const fkIssues=dq.pelanggaran_foreign_key ?? 0;
    const notes=[
      {title:'Baris yang dikecualikan dari KPI',body:'Kolom is_valid_kpi digunakan sebagai penanda. Perhitungan KPI hanya menggunakan baris bernilai 1 agar catatan tanpa data atau tanpa stasiun tidak ikut memengaruhi hasil.'},
      {title:'Anomali kategori pada sumber',body:`Pada periode fokus terdapat ${fmt0.format(anomalyCount)} baris dengan label kategori sumber yang tidak sesuai hasil rekonsiliasi. Dashboard memakai kategori sumber agar konsisten dengan baseline Tugas 1; kategori hasil rekonsiliasi tetap tersedia untuk pemeriksaan.`},
      {title:'Nilai parameter kosong',body:'Nilai polutan yang kosong tidak diisi dengan nol. Grafik kelengkapan menghitung ketersediaan setiap parameter pada baris valid yang sedang dipilih.'},
      {title:'Integrasi dan cakupan data',body:`Pemeriksaan ETL mencatat ${fmt2.format(dq['match_rate_kunci_%']?.['tanggal_key -> dim_waktu.tanggal_key'] ?? 100)}% kecocokan kunci tanggal dan ${fmt0.format(fkIssues)} pelanggaran foreign key. Satu baris fakta harian mewakili stasiun dengan skor ISPU puncak regional tertinggi pada tanggal tersebut, bukan seluruh pembacaan semua stasiun pada hari yang sama.`}
    ];
    d3.select('#quality-notes').selectAll('.quality-note').data(notes).join('div').attr('class','quality-note').html(d=>`<strong>${d.title}</strong><p>${d.body}</p>`);
  }
  function renderTable(){
    const filtered=filteredRows(true).sort((a,b)=>b.tanggal.localeCompare(a.tanggal)).filter(d=>!state.search||`${d.tanggal} ${d.kode_stasiun} ${d.nama_stasiun} ${d.kategori} ${d.critical}`.toLowerCase().includes(state.search));
    const perPage=15,totalPages=Math.max(1,Math.ceil(filtered.length/perPage));state.tablePage=Math.min(state.tablePage,totalPages-1);
    const page=filtered.slice(state.tablePage*perPage,(state.tablePage+1)*perPage);
    const tbody=d3.select('#daily-table');
    tbody.selectAll('tr').data(page,d=>d.tanggal).join('tr').html(d=>{
      const cls=d.kategori==='BAIK'?'pill-baik':d.kategori==='SEDANG'?'pill-sedang':d.kategori==='TIDAK SEHAT'?'pill-tidak':d.kategori==='BERBAHAYA'?'pill-bahaya':'pill-sangat';
      return `<td>${d.tanggal}</td><td>${escapeHtml(d.kode_stasiun)} · ${escapeHtml(d.nama_stasiun||'')}</td><td>${d.jenis_hari==='Weekend'?'Akhir pekan':'Hari kerja'}</td><td>${escapeHtml(d.musim)}</td><td>${Number.isFinite(d.max)?fmt2.format(d.max):'—'}</td><td>${escapeHtml(POLLUTANT_LABELS[normPol(d.critical)]||d.critical)}</td><td><span class="category-pill ${cls}">${escapeHtml(d.kategori)}</span></td><td>${d.jumlah_parameter_terukur}/6</td><td>${d.is_valid_kpi===1?'<span class="category-pill pill-baik">Valid</span>':'<span class="category-pill pill-tidak">Dikecualikan</span>'}</td>`;
    });
    document.getElementById('table-caption').textContent=state.month==='all'?'Menampilkan catatan terbaru sesuai filter aktif.':`Rincian untuk bulan ${state.month}.`;
    document.getElementById('table-count').textContent=`${fmt0.format(filtered.length)} catatan`;
    document.getElementById('table-page').textContent=`${state.tablePage+1} / ${totalPages}`;
    document.getElementById('table-prev').disabled=state.tablePage===0;
    document.getElementById('table-next').disabled=state.tablePage>=totalPages-1;
    document.getElementById('clear-month').hidden=state.month==='all';
    if(!page.length)tbody.html('<tr><td colspan="9" style="text-align:center;padding:26px;color:#8b9bad">Tidak ada catatan yang cocok.</td></tr>');
  }

  async function boot(){
    try{
      const [dailyRaw,summaryData,qualityData,sankeyJson,monthlyRaw]=await Promise.all([
        d3.csv(DATA.daily),d3.json(DATA.summary),d3.json(DATA.quality),d3.json(DATA.sankey),d3.csv(DATA.monthly)
      ]);
      daily=parseDaily(dailyRaw);summary=summaryData;quality=qualityData;sankeyData=sankeyJson;
      monthlySource=monthlyRaw.map(d=>({...d,avg_max:+d.avg_max,n_hari:+d.n_hari}));
      if(!daily.length)throw new Error('File ispu_harian.csv tidak berisi data.');
      initFilters();render();
    }catch(error){
      console.error(error);
      document.querySelector('.main-content').insertAdjacentHTML('beforeend',`<div class="load-error"><strong>Data dashboard belum berhasil dimuat.</strong><p>Jalankan halaman melalui Live Server dari root repository agar path data/dashboard dapat dibaca. Pastikan file CSV/JSON tersedia dan internet aktif untuk memuat D3.js.</p><small>${escapeHtml(error.message||'Kesalahan pemuatan data')}</small></div>`);
    }
  }
  boot();
})();
