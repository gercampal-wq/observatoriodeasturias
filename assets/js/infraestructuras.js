(() => {
  'use strict';
  const DATA = window.OBS_INFRA;
  const MAP = window.OBS_MAP;
  if (!DATA || !MAP) {
    document.body.innerHTML = '<main class="empty-state">No se han encontrado los datos generados. Ejecute el pipeline de construcción.</main>';
    return;
  }
  const waterCoverageKey=Object.keys(DATA.indicators).find(key=>(DATA.indicators[key].id||key)==='INF-01');
  if(waterCoverageKey)DATA.indicators[waterCoverageKey].label='% de viviendas conectadas a la red de abastecimiento';

  const BLOCKS = {
    abastecimiento: {title:'Abastecimiento', kicker:'Servicios básicos', description:'Cobertura del servicio, red de distribución y capacidad de almacenamiento.'},
    saneamiento: {title:'Saneamiento', kicker:'Servicios básicos', description:'Conexión a red, ramales, tratamiento de caudales y soluciones autónomas.'},
    red_viaria: {title:'Red viaria', kicker:'Conectividad local', description:'Longitud de las vías locales según su tipo y estado de conservación.'},
    alumbrado: {title:'Alumbrado', kicker:'Espacio público', description:'Puntos de luz y dotación relativa a la población encuestada.'},
    equipamientos: {title:'Equipamientos', kicker:'Servicios locales', description:'Instalaciones municipales, accesibilidad y edificios públicos sin uso.'}
  };
  const HASH_TO_BLOCK = {abastecimiento:'abastecimiento',saneamiento:'saneamiento','red-viaria':'red_viaria',alumbrado:'alumbrado',equipamientos:'equipamientos',conectividad:'connectivity',metodologia:'methodology'};
  const BLOCK_TO_HASH = Object.fromEntries(Object.entries(HASH_TO_BLOCK).map(([hash,block])=>[block,hash]));
  const COLORS = ['#16756e','#3d78a2','#d6a331','#b85f45','#7e6a92','#5e8265','#c17d2d','#397f95','#995e77','#6d8f4a','#5368a2','#9a7345'];
  const SCALE_COLORS = ['#edf5f2','#c9e1db','#8fc1b6','#4e9b8d','#176f69','#0c4848'];
  const covered = DATA.municipalities.filter(d => d.coverage === 'eiel').map(d => d.code);
  const names = Object.fromEntries(DATA.municipalities.map(d => [d.code,d.name]));
  const excluded = new Set(DATA.meta.excludedCodes);
  const state = {block:'abastecimiento', metric:null, municipalities:new Set(covered), indicators:new Set(Object.keys(DATA.indicators))};
  const fmtInt = new Intl.NumberFormat('es-ES',{maximumFractionDigits:0});
  const fmtDec = new Intl.NumberFormat('es-ES',{minimumFractionDigits:0,maximumFractionDigits:2});
  const tooltip = document.getElementById('infra-tooltip');
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const indicatorId = key => DATA.indicators[key].id || key;
  const format = (key,value) => {
    if (value == null || !Number.isFinite(Number(value))) return 'n.d.';
    const unit=DATA.indicators[key].unit, number=Number(value);
    if (unit==='%' ) return `${fmtDec.format(number)} %`;
    if (unit==='km') return `${fmtDec.format(number)} km`;
    if (unit==='m³') return `${fmtInt.format(number)} m³`;
    if (unit==='puntos/1.000 hab.') return `${fmtDec.format(number)}`;
    return fmtInt.format(number);
  };
  const activeCodes = () => covered.filter(code => state.municipalities.has(code));
  const entry = (key,code) => DATA.series[key]?.[code] || {value:null,numerator:null,denominator:null};
  function aggregate(key,codes){
    const meta=DATA.indicators[key], rows=codes.map(code=>entry(key,code));
    const numerator=rows.reduce((sum,row)=>sum+(Number.isFinite(Number(row.numerator))?Number(row.numerator):0),0);
    if(meta.aggregation==='sum') return numerator;
    const denominator=rows.reduce((sum,row)=>sum+(Number.isFinite(Number(row.denominator))?Number(row.denominator):0),0);
    return denominator ? numerator/denominator*meta.scale : null;
  }

  function buildFilters(){
    const municipalityHost=document.getElementById('infra-municipalities-list');
    municipalityHost.innerHTML=DATA.municipalities.map(item=>`<label data-name="${esc(item.name.toLowerCase())}" class="${item.coverage==='eiel'?'':'unavailable-option'}"><input type="checkbox" value="${item.code}" ${item.coverage==='eiel'?'checked':'disabled'}><span>${esc(item.name)}</span>${item.coverage==='eiel'?'':'<small>Sin cobertura</small>'}</label>`).join('');
    const indicatorHost=document.getElementById('infra-indicators-list');
    indicatorHost.innerHTML=Object.entries(DATA.indicators).map(([key,meta])=>`<label><input type="checkbox" value="${esc(key)}" checked><span>${esc(meta.label)}</span></label>`).join('');
    municipalityHost.addEventListener('change',event=>{if(event.target.type!=='checkbox')return;event.target.checked?state.municipalities.add(event.target.value):state.municipalities.delete(event.target.value);updateSummaries();render();});
    indicatorHost.addEventListener('change',event=>{if(event.target.type!=='checkbox')return;event.target.checked?state.indicators.add(event.target.value):state.indicators.delete(event.target.value);populateMetricSelect();render();updateSummaries();});
    document.getElementById('infra-municipality-search').addEventListener('input',event=>{const term=event.target.value.trim().toLowerCase();municipalityHost.querySelectorAll('label').forEach(label=>label.hidden=!label.dataset.name.includes(term));});
    document.querySelectorAll('#infra-filter-municipalities [data-action],#infra-filter-indicators [data-action]').forEach(button=>button.addEventListener('click',()=>{
      const isMunicipality=button.closest('details').id==='infra-filter-municipalities';
      const boxes=button.closest('.filter-popover').querySelectorAll('input[type=checkbox]:not(:disabled)');
      boxes.forEach(box=>box.checked=button.dataset.action==='all');
      if(isMunicipality) state.municipalities=new Set(button.dataset.action==='all'?covered:[]);
      else state.indicators=new Set(button.dataset.action==='all'?Object.keys(DATA.indicators):[]);
      populateMetricSelect(); updateSummaries(); render();
    }));
    document.getElementById('infra-reset').addEventListener('click',()=>{state.block='abastecimiento';state.municipalities=new Set(covered);state.indicators=new Set(Object.keys(DATA.indicators));document.querySelectorAll('#infra-municipalities-list input:not(:disabled),#infra-indicators-list input').forEach(box=>box.checked=true);document.querySelectorAll('#infra-tabs button').forEach(button=>button.classList.toggle('active',button.dataset.block==='abastecimiento'));showDataPanel();populateMetricSelect();updateSummaries();render();});
    document.querySelectorAll('details.filter').forEach(details=>{
      details.addEventListener('toggle',()=>{if(details.open)document.querySelectorAll('details.filter[open]').forEach(other=>{if(other!==details)other.open=false;});});
      details.addEventListener('mouseleave',()=>{if(details.open)details.open=false;});
    });
  }
  function updateSummaries(){
    document.getElementById('infra-municipalities-summary').textContent=`${state.municipalities.size} seleccionados`;
    document.getElementById('infra-indicators-summary').textContent=state.indicators.size===Object.keys(DATA.indicators).length?'Todos':`${state.indicators.size} visibles`;
  }
  function populateMetricSelect(){
    const select=document.getElementById('infra-metric');
    const options=Object.entries(DATA.indicators).filter(([key,meta])=>meta.block===state.block&&state.indicators.has(key));
    if(!options.length){select.innerHTML='<option value="">Sin indicadores visibles</option>';state.metric=null;return;}
    if(!options.some(([key])=>key===state.metric))state.metric=options[0][0];
    select.innerHTML=options.map(([key,meta])=>`<option value="${esc(key)}" ${key===state.metric?'selected':''}>${esc(meta.label)}</option>`).join('');
  }
  function activateBlock(block,updateHash=false){
    if(!BLOCK_TO_HASH[block])block='abastecimiento';
    document.querySelectorAll('#infra-tabs button').forEach(button=>button.classList.toggle('active',button.dataset.block===block));
    if(updateHash)history.replaceState(null,'',`#${BLOCK_TO_HASH[block]}`);
    const filters=document.getElementById('infra-filter-municipalities').closest('.filters');
    if(filters)filters.hidden=block==='connectivity';
    document.getElementById('infra-connectivity').classList.toggle('active',block==='connectivity');
    if(block==='connectivity'){document.getElementById('infra-data-panel').classList.remove('active');document.getElementById('infra-methodology').classList.remove('active');window.OBS_REFRESH_SOURCE_LINKS?.();return;}
    if(block==='methodology'){document.getElementById('infra-data-panel').classList.remove('active');document.getElementById('infra-methodology').classList.add('active');window.OBS_REFRESH_SOURCE_LINKS?.();return;}
    state.block=block;showDataPanel();populateMetricSelect();render();
  }
  function setupTabs(){
    document.getElementById('infra-tabs').addEventListener('click',event=>{const button=event.target.closest('button');if(button)activateBlock(button.dataset.block,true);});
    window.addEventListener('hashchange',()=>activateBlock(HASH_TO_BLOCK[location.hash.slice(1)]||'abastecimiento'));
    document.getElementById('infra-metric').addEventListener('change',event=>{state.metric=event.target.value;render();});
    activateBlock(HASH_TO_BLOCK[location.hash.slice(1)]||'abastecimiento');
  }
  function showDataPanel(){
    document.getElementById('infra-methodology').classList.remove('active');document.getElementById('infra-connectivity').classList.remove('active');document.getElementById('infra-data-panel').classList.add('active');
    const block=BLOCKS[state.block];document.getElementById('infra-block-title').textContent=block.title;document.getElementById('infra-block-kicker').textContent=block.kicker;document.getElementById('infra-block-description').textContent=block.description;
  }

  function breaksFor(key){return window.OBS_MAP_BREAKS.cleanBreaks(covered.map(code=>entry(key,code).value));}
  function colorsFor(breaks){return Array.from({length:breaks.length+1},(_,index)=>SCALE_COLORS[Math.round(index*(SCALE_COLORS.length-1)/Math.max(1,breaks.length))]);}
  function colorFor(value,breaks,colors){if(value==null)return '#d9dedc';let index=breaks.findIndex(limit=>value<=limit);if(index<0)index=breaks.length;return colors[Math.min(index,colors.length-1)];}
  function renderMap(){
    const key=state.metric, host=document.getElementById('infra-map'), legend=document.getElementById('infra-legend');
    if(!key){host.innerHTML='<div class="empty-state">Active algún indicador.</div>';legend.innerHTML='';return;}
    const breaks=breaksFor(key),colors=colorsFor(breaks),selected=state.municipalities;
    host.innerHTML=`<svg viewBox="${MAP.viewBox}" role="img" aria-label="Mapa municipal de ${esc(DATA.indicators[key].label)}">${MAP.paths.map(path=>{const item=entry(key,path.code),isExcluded=excluded.has(path.code),classes=[selected.has(path.code)?'selected':'',!selected.has(path.code)&&selected.size<covered.length&&!isExcluded?'dimmed':'',isExcluded?'no-coverage':''].filter(Boolean).join(' '),display=isExcluded?'Sin cobertura EIEL':format(key,item.value);return `<path data-code="${path.code}" data-tooltip="${esc(`${names[path.code]}|${DATA.indicators[key].label}|${display}`)}" class="${classes}" d="${path.d}" transform="${path.transform||''}" fill="${isExcluded?'#cfd4d2':colorFor(item.value,breaks,colors)}"><title>${esc(names[path.code])}: ${display}</title></path>`}).join('')}</svg>`;
    host.querySelectorAll('path').forEach(path=>{
      path.addEventListener('click',event=>{const code=path.dataset.code;if(excluded.has(code))return;if(event.ctrlKey||event.metaKey||event.shiftKey){state.municipalities.has(code)?state.municipalities.delete(code):state.municipalities.add(code);}else state.municipalities=new Set([code]);syncMunicipalityChecks();updateSummaries();render();});
    });
    const labels=colors.map((_,index)=>index===0?`Hasta ${fmtDec.format(breaks[0])}`:index===breaks.length?`Más de ${fmtDec.format(breaks.at(-1))}`:`${fmtDec.format(breaks[index-1])}–${fmtDec.format(breaks[index])}`);
    legend.innerHTML=`<div class="legend-title">${esc(DATA.indicators[key].unit)}</div>${labels.map((label,index)=>`<div class="legend-row"><i class="legend-swatch" style="background:${colors[index]}"></i><span>${label}</span></div>`).join('')}<div class="legend-row"><i class="legend-swatch" style="background:#cfd4d2"></i><span>Sin cobertura</span></div>`;
  }
  function syncMunicipalityChecks(){document.querySelectorAll('#infra-municipalities-list input:not(:disabled)').forEach(box=>box.checked=state.municipalities.has(box.value));}
  function renderTable(){
    const key=state.metric, table=document.getElementById('infra-table');if(!key){table.innerHTML='';return;}
    const sorted=covered.map(code=>({code,value:entry(key,code).value})).sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity));
    const selected=activeCodes(),total=aggregate(key,selected),scopeRows=covered.map(code=>entry(key,code).value),scope=scopeRows.every(Number.isFinite)?scopeRows.reduce((a,b)=>a+b,0):null,showShare=DATA.indicators[key].aggregation==='sum'&&scope>0&&scopeRows.every(v=>v>=0),percentage=value=>value==null?'—':fmtDec.format(value/scope*100)+' %';
    table.innerHTML=`<thead><tr><th>Concejo</th><th>${esc(DATA.indicators[key].unit)}</th>${showShare?'<th>% sobre total ámbito EIEL</th>':''}</tr></thead><tbody>${sorted.map(row=>`<tr data-code="${row.code}" class="${state.municipalities.has(row.code)?'selected-row':''}"><td>${esc(names[row.code])}</td><td>${format(key,row.value)}</td>${showShare?'<td>'+percentage(row.value)+'</td>':''}</tr>`).join('')}<tr class="total-row"><td>Total selección (${selected.length})</td><td>${format(key,total)}</td>${showShare?'<td>'+percentage(total)+'</td>':''}</tr></tbody>`;
    table.querySelectorAll('tbody tr[data-code]').forEach(row=>row.addEventListener('click',event=>{const code=row.dataset.code;if(event.ctrlKey||event.metaKey||event.shiftKey){state.municipalities.has(code)?state.municipalities.delete(code):state.municipalities.add(code);}else state.municipalities=new Set([code]);syncMunicipalityChecks();updateSummaries();render();}));
  }
  const arcPath=window.OBS_COMPARISONS.arcPath;
  function renderShare(){
    const key=state.metric,host=document.getElementById('infra-share'),selected=activeCodes();if(!key||!selected.length){host.innerHTML='<div class="empty-state">Seleccione al menos un concejo.</div>';return;}
    const meta=DATA.indicators[key],selection=aggregate(key,selected),scope=aggregate(key,covered);
    document.getElementById('infra-share-title').textContent='Selección frente al total EIEL';
    if(meta.aggregation==='ratio'){
      const max=Math.max(Math.abs(selection||0),Math.abs(scope||0),1),row=(label,value,color)=>`<div class="compare-row"><strong>${label}</strong><div class="compare-track"><div class="compare-fill" style="width:${Math.abs(value||0)/max*100}%;background:${color}"></div></div><span>${format(key,value)}</span></div>`;
      host.innerHTML=`<div class="compare-bars">${row(`Selección (${selected.length})`,selection,'#197d83')}${row('Total ámbito EIEL',scope,'#7b8f8b')}</div><p class="eiel-scope-note"><strong>Total EIEL: 74 concejos.</strong> Porcentaje recalculado con la suma de numeradores y denominadores, no mediante una media simple.</p>`;return;
    }
    const palette=['#16756e','#3d78a2','#d6a331','#b85f45','#7e6a92','#5e8265','#397f95','#995e77','#6d8f4a','#5368a2','#9a7345','#c17d2d'],parts=selected.length<=12?selected.map((code,index)=>({label:names[code],value:Number(entry(key,code).value)||0,color:palette[index%palette.length]})):[{label:`${selected.length} concejos seleccionados`,value:selection||0,color:palette[0]}],rest=Math.max(0,(scope||0)-(selection||0));if(rest)parts.push({label:'Resto del ámbito EIEL',value:rest,color:'#dfe6e3'});let angle=0;const paths=parts.map(part=>{const sweep=scope?part.value/scope*359.999:0,start=angle;angle+=sweep;return `<path data-tooltip="${esc(`${part.label}|${format(key,part.value)}|${scope?fmtDec.format(part.value/scope*100):'—'} % del total EIEL`)}" d="${arcPath(100,100,66,start,angle)}" fill="none" stroke="${part.color}" stroke-width="28"/>`;}).join('');
    host.innerHTML=`<div class="donut-wrap"><svg class="donut" viewBox="0 0 200 200" role="img" aria-label="Peso de la selección sobre el total del ámbito EIEL"><circle cx="100" cy="100" r="66" fill="none" stroke="#dfe6e3" stroke-width="28"/>${paths}<text x="100" y="96" class="donut-value">${scope?fmtDec.format(selection/scope*100):'—'} %</text><text x="100" y="116" class="donut-label">del total EIEL</text></svg><div class="donut-legend">${parts.map(part=>`<div><i style="background:${part.color}"></i><span>${esc(part.label)}</span><strong>${format(key,part.value)}</strong></div>`).join('')}</div></div><p class="eiel-scope-note"><strong>Total EIEL: 74 concejos.</strong> No incluye Gijón, Oviedo, Avilés ni Siero.</p>`;
  }
  function renderRanking(){
    const key=state.metric,host=document.getElementById('infra-ranking'),selected=activeCodes();if(!key||!selected.length){host.innerHTML='<div class="empty-state">Seleccione al menos un concejo.</div>';return;}
    const rows=selected.map((code,index)=>({code,value:entry(key,code).value,color:COLORS[index%COLORS.length]})).filter(row=>row.value!=null).sort((a,b)=>b.value-a.value).slice(0,12),max=Math.max(...rows.map(row=>row.value),1);
    host.innerHTML=`<div class="ranking-bars">${rows.map(row=>`<div class="ranking-row"><span title="${esc(names[row.code])}">${esc(names[row.code])}</span><div class="ranking-track"><i style="width:${row.value/max*100}%;background:${row.color}"></i></div><strong>${format(key,row.value)}</strong></div>`).join('')}</div>`;
    document.getElementById('infra-ranking-note').textContent=selected.length>12?`12 mayores de ${selected.length} seleccionados`:`${selected.length} seleccionados`;
  }
  function render(){if(!document.getElementById('infra-data-panel').classList.contains('active'))return;renderMap();renderTable();renderShare();window.OBS_REFRESH_MUNICIPAL_DETAIL?.();window.OBS_REFRESH_SOURCE_LINKS?.();}

  buildFilters();setupTabs();populateMetricSelect();updateSummaries();
  document.getElementById('infra-data-version').textContent=`EIEL ${DATA.meta.phase} · datos generados ${DATA.meta.generated}`;
  render();
})();
