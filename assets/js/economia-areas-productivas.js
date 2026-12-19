(() => {
  'use strict';
  const DATA=window.OBS_ECONOMY,MAP=window.OBS_MAP;
  const root=document.querySelector('.economy-dashboard');
  if(!DATA||!MAP||!root){document.body.innerHTML='<main class="empty-state">No se encontraron los datos de Economía. Ejecute el pipeline.</main>';return;}
  const $=id=>document.getElementById(id),qa=s=>[...document.querySelectorAll(s)];
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const fmt0=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0}),fmt1=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}),fmt2=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
  const codes=DATA.codes,municipalCodes=codes.filter(code=>code!=='33000'),names=Object.fromEntries(codes.map((code,index)=>[code,DATA.names[index]]));
  const COLORS=['#edf5f2','#c9e1db','#8fc1b6','#4e9b8d','#176f69','#0c4848'];
  const NEGATIVE_COLORS=['#f6eadc','#e4c49f','#c59059','#9a6334','#75431f','#512c14'];
  const SERIES_COLORS=['#176f69','#3d78a2','#d6a331','#b85f45','#7e6a92','#5e8265','#397f95','#995e77','#6d8f4a','#5368a2','#9a7345','#c17d2d'];
  const VIEWS={
    business:{label:'Tejido empresarial',description:'Empresas activas, densidad empresarial y centros de empresas.',indicators:['empresas_activas','empresas_por_1000','numero_centros_empresas','superficie_centros_empresas']},
    production:{label:'Producción y estructura',description:'Valor añadido bruto y estructura sectorial municipal.',indicators:['vab_total','vab_por_habitante','vab_primario_pct','vab_industria_pct','vab_construccion_pct','vab_servicios_pct']},
    finance:{label:'Servicios financieros',description:'Presencia municipal de oficinas bancarias abiertas al público.',indicators:['oficinas_bancarias','oficinas_bancarias_por_10000','municipio_sin_oficina']},
    composition:{label:'Renta de los hogares',description:'¿De dónde vienen los ingresos? Composición de la renta bruta por concejo.',indicators:[...DATA.adrhComposition.components.map(x=>x.id),'adrh_saldo']},
    'local-finance':{label:'Hacienda local',description:'Liquidación presupuestaria de los ayuntamientos y esfuerzo económico local.',indicators:['gasto_total_por_habitante','inversion_real_por_habitante','gasto_actuaciones_economicas_por_habitante','gasto_comercio_turismo_pymes_por_habitante','gasto_desarrollo_empresarial_por_habitante']}
  };
  const state={view:'business',indicator:'empresas_activas',period:null,selected:new Set(municipalCodes)};
  const meta=()=>DATA.indicators[state.indicator];
  const values=(period=state.period)=>meta().values[period]||{};
  const datum=(code,period=state.period)=>{const rows=meta().values[period]||{};return Object.hasOwn(rows,code)&&rows[code]!=null?{value:Number(rows[code]),status:'observado'}:{value:null,status:'sin_dato'};};
  function display(value,aggregate=false){
    if(!Number.isFinite(value))return '—';
    if(state.indicator==='municipio_sin_oficina')return aggregate?`${fmt0.format(value)} concejos`:value?'Sí':'No';
    const unit=meta().unit,number=unit==='%'||unit==='p. p.'||unit.includes('/hab.')||unit.includes('10.000')||unit.includes('1.000')?fmt1:fmt0;
    return `${number.format(value)}${unit==='%'?' %':unit?` ${unit}`:''}`;
  }
  function selectedLabel(){const list=[...state.selected];return list.length===78?'Todos los concejos':list.length===0?'Ningún concejo':list.length===1?names[list[0]]:`${list.length} concejos`;}
  function selection(period=state.period){
    if(state.selected.size===78&&datum('33000',period).status==='observado')return {...datum('33000',period),detail:'Referencia Asturias'};
    const rows=[...state.selected].map(code=>datum(code,period)).filter(row=>row.status==='observado');
    if(!rows.length)return {value:null,status:'sin_dato',detail:'Sin datos para la selección'};
    if(meta().aggregation==='nonadditive'&&rows.length>1)return {value:null,status:'sin_dato',detail:'Las participaciones no se agregan entre concejos'};
    if(meta().aggregation==='sum'||meta().aggregation==='count')return {value:rows.reduce((sum,row)=>sum+row.value,0),status:'observado',detail:`Suma de ${rows.length} concejos`};
    return {value:rows.reduce((sum,row)=>sum+row.value,0)/rows.length,status:'observado',detail:rows.length===1?'Valor municipal':`Media simple de ${rows.length} concejos`};
  }
  function option(value,label,selected){return `<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`;}
  function renderNavigation(){
    $('economy-tabs').innerHTML=Object.entries(VIEWS).map(([id,view])=>`<button type="button" data-view="${id}" class="${state.view===id?'active':''}" ${state.view===id?'aria-current="page"':''}>${esc(view.label)}</button>`).join('')+'<button type="button" data-methodology>Metodología</button>';
    $('economy-tabs').onclick=event=>{const methodology=event.target.closest('[data-methodology]');if(methodology){renderMethod();$('economy-method-dialog').showModal();return;}const button=event.target.closest('[data-view]');if(!button)return;state.view=button.dataset.view;state.indicator=VIEWS[state.view].indicators[0];state.period=null;history.replaceState(null,'',`#${state.view}`);render();};
  }
  function renderControls(){
    const view=VIEWS[state.view],current=meta();
    $('economy-view-title').textContent=view.label;$('economy-view-description').textContent=view.description;
    $('economy-indicator').innerHTML=view.indicators.map(id=>option(id,DATA.indicators[id].label,state.indicator)).join('');
    if(!state.period||!current.periods.includes(state.period))state.period=current.periods.at(-1);
    $('economy-period').innerHTML=[...current.periods].reverse().map(period=>option(period,period,state.period)).join('');
  }
  function renderTerritories(){
    const host=$('economy-territories-list');
    if(!host.childElementCount)host.innerHTML=municipalCodes.map(code=>`<label data-name="${esc(norm(names[code]))}"><input type="checkbox" value="${code}"><span>${esc(names[code])}</span></label>`).join('');
    qa('#economy-territories-list input').forEach(input=>input.checked=state.selected.has(input.value));
    $('economy-territories-summary').textContent=selectedLabel();
  }
  function kpi(label,value,detail){return `<article class="primary-kpi"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(detail)}</small></article>`;}
  function renderKpis(){
    const current=selection(),region=datum('33000'),available=municipalCodes.filter(code=>datum(code).status==='observado').length;
    const parts=[kpi(meta().label,current.status==='observado'?display(current.value,true):state.view==='composition'&&state.selected.size>1?'No agregable':'Sin dato',`${selectedLabel()} · ${current.detail}`)];
    if(region.status==='observado')parts.push(kpi('Referencia Asturias',display(region.value,true),state.period));
    parts.push(kpi('Cobertura municipal',`${available} de 78`,available===78?'Cobertura completa':'La fuente no publica todos los concejos'));
    $('economy-kpis').innerHTML=parts.join('')+(meta().note?`<div class="note-strip">${esc(meta().note)}</div>`:'');
  }
  function scaleFor(rows){
    if(state.view==='composition'){
      const id=state.indicator, signed=id==='adrh_saldo', max=signed?40:100;
      const palette=signed?['#7f361d','#a65a3b','#cc9276','#ead1c1','#c4e3de','#88beb4','#49998e','#11665f']:COLORS;
      const start=signed?-40:0, width=signed?10:20, n=(max-start)/width;
      const bands=Array.from({length:n},(_,i)=>({label:`${start+i*width} a ${i===n-1?'≤':'<'} ${start+(i+1)*width}`,color:palette[i]}));
      if(signed)bands.splice(4,0,{label:'0 · Igual participación',color:'#fcf5dd'});
      return {bands,color:v=>signed&&v===0?'#fcf5dd':palette[Math.min(n-1,Math.max(0,Math.floor((v-start)/width)))]};
    }
    return window.OBS_MAP_BREAKS.equalScale(rows.map(row=>row.value),COLORS,{signed:rows.some(row=>row.value<0)});
  }
  function renderMap(){
    const rows=municipalCodes.map(code=>({code,...datum(code)})),scale=scaleFor(rows),partial=state.selected.size<78;
    $('economy-map').innerHTML=`<svg viewBox="${MAP.viewBox}" role="img" aria-label="Mapa de ${esc(meta().label)}"><defs><pattern id="economy-missing" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#d9ddda"/><path d="M0 7L7 0" stroke="#a5aaa7"/></pattern></defs>${MAP.paths.map(path=>{const row=datum(path.code),selected=state.selected.has(path.code),fill=row.status==='observado'?scale.color(row.value):'url(#economy-missing)',shown=row.status==='observado'?display(row.value):'Sin dato';return `<path data-code="${path.code}" aria-pressed="${selected}" class="${selected?'selected':''} ${partial&&!selected?'dimmed':''}" data-tooltip="${esc(`${names[path.code]}|${meta().label}|${state.period}|${shown}`)}" d="${path.d}" transform="${path.transform||''}" fill="${fill}"><title>${esc(names[path.code])}: ${esc(shown)}</title></path>`;}).join('')}</svg>`;
    qa('#economy-map path[data-code]').forEach(path=>path.addEventListener('click',event=>{const code=path.dataset.code;if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(code)?state.selected.delete(code):state.selected.add(code);}else state.selected=new Set([code]);render();}));
    $('economy-legend').innerHTML=`<div class="legend-title">${esc(meta().unit)}<br><span>${esc(state.period)}</span></div>${scale.bands.map(band=>`<div class="legend-row"><i class="legend-swatch" style="background:${band.color}"></i><span>${esc(band.label)}</span></div>`).join('')}<div class="legend-row"><i class="legend-swatch legend-missing"></i><span>Sin dato</span></div>`;
    $('economy-map-title').textContent=meta().label;$('economy-map-period').textContent=state.period;
  }
  function municipalRows(){return municipalCodes.map(code=>({code,...datum(code)})).sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity));}
  function renderTable(){
    $('economy-table-unit').textContent=meta().unit;
    $('economy-table').innerHTML=`<thead><tr><th>Concejo</th><th>Valor</th></tr></thead><tbody>${municipalRows().map(row=>`<tr data-code="${row.code}" class="${state.selected.has(row.code)?'selected-row':''}"><td><button type="button" class="municipality-row-button">${esc(names[row.code])}</button></td><td>${row.status==='observado'?esc(display(row.value)):'—'}</td></tr>`).join('')}</tbody>`;
    qa('#economy-table tr[data-code]').forEach(row=>row.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(row.dataset.code)?state.selected.delete(row.dataset.code):state.selected.add(row.dataset.code);}else state.selected=new Set([row.dataset.code]);render();}));
  }
  function lineChart(lines,periods){
    const valid=lines.flatMap(line=>line.values).filter(Number.isFinite);if(valid.length<2)return '<div class="empty-state">La fuente no ofrece una serie temporal comparable para este indicador.</div>';
    const width=720,height=310,p={l:72,r:24,t:25,b:50},min=Math.min(0,...valid),max=Math.max(...valid,min+1),x=index=>p.l+(width-p.l-p.r)*(periods.length===1?.5:index/(periods.length-1)),y=value=>p.t+(height-p.t-p.b)*(1-(value-min)/(max-min)),ticks=Array.from({length:5},(_,i)=>min+(max-min)*i/4),labelEvery=Math.max(1,Math.ceil(periods.length/8));
    const series=lines.map(line=>{const segments=[];let segment=[];line.values.forEach((value,index)=>{if(Number.isFinite(value))segment.push(`${x(index)},${y(value)}`);else if(segment.length){segments.push(segment);segment=[];}});if(segment.length)segments.push(segment);return segments.map(points=>`<polyline class="line" stroke="${line.color}" points="${points.join(' ')}"/>`).join('')+line.values.map((value,index)=>Number.isFinite(value)?`<circle class="dot" cx="${x(index)}" cy="${y(value)}" r="3.5" fill="${line.color}" data-tooltip="${esc(`${line.label}|${periods[index]}|${display(value,true)}`)}"/>`:'').join('');}).join('');
    return `<div class="multi-line-key">${lines.map(line=>`<span><i style="background:${line.color}"></i>${esc(line.label)}</span>`).join('')}</div><svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Evolución de ${esc(meta().label)}">${ticks.map(tick=>`<line class="grid" x1="${p.l}" x2="${width-p.r}" y1="${y(tick)}" y2="${y(tick)}"/><text x="${p.l-8}" y="${y(tick)+3}" text-anchor="end">${esc(fmt1.format(tick))}</text>`).join('')}${series}${periods.map((period,index)=>index%labelEvery===0||index===periods.length-1?`<text x="${x(index)}" y="${height-20}" text-anchor="middle">${esc(period)}</text>`:'').join('')}</svg>`;
  }
  function arcPath(cx,cy,r,start,end){const point=angle=>{const a=(angle-90)*Math.PI/180;return {x:cx+r*Math.cos(a),y:cy+r*Math.sin(a)}},s=point(end),e=point(start);return `M ${s.x} ${s.y} A ${r} ${r} 0 ${end-start<=180?0:1} 0 ${e.x} ${e.y}`;}
  function renderComparison(){
    const host=$('economy-comparison'),current=selection(),region=datum('33000'),additive=meta().aggregation==='sum'||meta().aggregation==='count';$('economy-comparison-note').textContent=`${state.period} · ${selectedLabel()}`;
    $('economy-comparison-title').textContent=state.view==='composition'?'De cada 100 € de renta bruta':'Selección frente a Asturias';
    if(state.view==='composition'){
      const list=[...state.selected];
      const selected=list.length<78?list.slice(0,6):[];
      const items=DATA.adrhComposition.components;
      const nums=code=>items.map(item=>DATA.indicators[item.id].values[state.period][code]);
      const rows=['33000',...selected].map(code=>{
        const values=nums(code),sum=values.reduce((a,b)=>a+b,0);
        const label=items.map((item,i)=>`${item.label}: ${fmt1.format(values[i])} %`).join(' · ');
        return `<div style="margin:.75rem 0" data-composition-code="${code}"><strong>${esc(names[code])}</strong><div role="img" aria-label="${esc(label)}" style="display:flex;height:1.05rem;border-radius:.3rem;overflow:hidden;margin:.35rem 0">${items.map((item,i)=>`<i style="width:${values[i]/sum*100}%;background:${item.color}" title="${esc(item.label+': '+fmt1.format(values[i])+' %')}"></i>`).join('')}</div><small>${esc(label)}</small></div>`;
      }).join('');
      host.innerHTML=rows+(list.length>6&&list.length<78?'<p class="map-note">Para comparar mejor, se muestran hasta seis concejos seleccionados, sin agregarlos.</p>':'')+'<p class="map-note">Las barras se ajustan a 100 por el redondeo de origen; las cifras conservan el valor publicado.</p>';
      return;
    }
    if(current.status!=='observado'||region.status!=='observado'){host.innerHTML='<div class="empty-state">No existe una referencia regional comparable para este periodo.</div>';return;}
    if(!additive){const max=Math.max(Math.abs(current.value),Math.abs(region.value),1),row=(label,value,color)=>`<div class="compare-row"><strong>${label}</strong><div class="compare-track"><div class="compare-fill" style="width:${Math.abs(value)/max*100}%;background:${color}"></div></div><span>${esc(display(value,true))}</span></div>`;host.innerHTML=`<div class="compare-bars">${row('Selección',current.value,'#176f69')}${row('Asturias',region.value,'#7b8f8b')}</div>`;return;}
    const selected=[...state.selected].map((code,index)=>({label:names[code],value:datum(code).value||0,color:SERIES_COLORS[index%SERIES_COLORS.length]})),parts=selected.length<=12?selected:[{label:`${selected.length} municipios seleccionados`,value:current.value,color:SERIES_COLORS[0]}],rest=Math.max(0,region.value-current.value);if(rest)parts.push({label:'Resto de Asturias',value:rest,color:'#dfe6e3'});let angle=0;const paths=parts.map(part=>{const sweep=region.value?part.value/region.value*359.999:0,start=angle;angle+=sweep;return `<path data-tooltip="${esc(`${part.label}|${display(part.value,true)}|${region.value?fmt1.format(part.value/region.value*100):'—'} % de Asturias`)}" d="${arcPath(100,100,66,start,angle)}" fill="none" stroke="${part.color}" stroke-width="28"/>`;}).join('');
    host.innerHTML=`<div class="donut-wrap"><svg class="donut" viewBox="0 0 200 200" role="img"><circle cx="100" cy="100" r="66" fill="none" stroke="#eef1ef" stroke-width="28"/>${paths}<text x="100" y="96" class="donut-value">${region.value?fmt1.format(current.value/region.value*100):'—'} %</text><text x="100" y="116" class="donut-label">de Asturias</text></svg><div class="donut-legend">${parts.map(part=>`<div><i style="background:${part.color}"></i><span>${esc(part.label)}</span><strong>${esc(display(part.value,true))}</strong></div>`).join('')}</div></div>`;
  }
  function renderCharts(){
    renderComparison();const periods=meta().periods,additive=meta().aggregation==='sum'||meta().aggregation==='count',region={label:'Asturias',color:'#7b8f8b',values:periods.map(period=>datum('33000',period).value)};let lines;
    if(additive)lines=[{label:`Total selección · ${selectedLabel()}`,color:SERIES_COLORS[0],values:periods.map(period=>selection(period).value)},region];
    else if(state.selected.size<=10)lines=[...[...state.selected].map((code,index)=>({label:names[code],color:SERIES_COLORS[index%SERIES_COLORS.length],values:periods.map(period=>datum(code,period).value)})),region];
    else if(state.view==='composition')lines=[region];
    else lines=[{label:`Indicador de ${state.selected.size} municipios`,color:SERIES_COLORS[0],values:periods.map(period=>selection(period).value)},region];
    $('economy-trend').innerHTML=lineChart(lines,periods);$('economy-trend-title').textContent=`Evolución · ${meta().label}`;$('economy-trend-note').textContent=`${additive?'Total selección y Asturias':'Municipios seleccionados y Asturias'} · periodos publicados`;
  }
  function renderMethod(){
    const text=`<p><strong>${esc(meta().source)}</strong> · ${esc(meta().label)}</p><p>${esc(meta().description)}</p><p>Unidad: ${esc(meta().unit)} · Periodos: ${esc(meta().periods[0])}–${esc(meta().periods.at(-1))} · Agregación: ${meta().aggregation==='nonadditive'?'no se suman ni se promedian participaciones de varios concejos; la referencia regional es la fila provincial oficial':meta().aggregation==='ratio'?'los valores multiterritoriales se muestran como media simple; Asturias usa la referencia publicada o calculada para el ámbito disponible':meta().aggregation==='count'?'recuento de concejos que cumplen la condición':'suma de valores observados'}.</p>${meta().note?`<p><strong>Precaución:</strong> ${esc(meta().note)}</p>`:''}<p class="source-links">Fuente: <a href="${esc(meta().url)}" target="_blank" rel="noopener noreferrer">consultar publicación oficial</a>${state.view==='composition'?` · <a href="${esc(DATA.adrhComposition.regionalSource)}" target="_blank" rel="noopener noreferrer">Tabla provincial de referencia</a>`:''}.</p>`;
    $('economy-method-summary').innerHTML=text;$('economy-method-content').innerHTML=`<p class="eyebrow">Fuente y metodología</p><h2>${esc(meta().label)}</h2>${text}`;
  }
  function csvCell(value){const text=String(value??'');return /[;"\n]/.test(text)?`"${text.replaceAll('"','""')}"`:text;}
  function exportData(){
    if(state.view==='composition'){
      const items=[...DATA.adrhComposition.components.map(o=>o.id),'adrh_saldo'];
      const head=['codigo_ine','territorio','anio','salarios_pct','pensiones_pct','desempleo_pct','otras_prestaciones_pct','otros_ingresos_pct','pensiones_menos_salarios_pp','fuente'];
      const tab=['33000',...municipalCodes].map(code=>[code,names[code],state.period,...items.map(id=>DATA.indicators[id].values[state.period][code]),meta().source]);
      const blob=new Blob(['\ufeff'+[head,...tab].map(row=>row.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),link=document.createElement('a');
      link.href=URL.createObjectURL(blob);link.download=`economia_renta_bruta_${state.period}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);return;
    }
    const rows=municipalRows().map(row=>[row.code,names[row.code],state.period,row.status==='observado'?row.value:'',meta().unit,row.status,meta().source]);const header=['codigo_ine','municipio','periodo','valor','unidad','estado','fuente'],blob=new Blob(['\ufeff'+[header,...rows].map(row=>row.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`economia_${state.indicator}_${state.period}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);}
  function render(){renderNavigation();renderControls();renderTerritories();renderKpis();renderMap();renderTable();renderCharts();renderMethod();window.OBS_PRODUCTIVE_RENDER?.economy({state,DATA,names,municipalCodes,anchor:$('economy-kpis')});window.OBS_CHART_TOOLTIP?.decorate(document);window.OBS_REFRESH_MUNICIPAL_DETAIL?.();window.OBS_REFRESH_SOURCE_LINKS?.();}
  $('economy-indicator').addEventListener('change',event=>{state.indicator=event.target.value;state.period=null;render();});
  $('economy-period').addEventListener('change',event=>{state.period=event.target.value;render();});
  $('economy-reset').addEventListener('click',()=>{state.selected=new Set(municipalCodes);state.period=null;render();});
  $('economy-territories-list').addEventListener('change',event=>{if(event.target.type!=='checkbox')return;event.target.checked?state.selected.add(event.target.value):state.selected.delete(event.target.value);render();});
  $('economy-territory-search').addEventListener('input',event=>{const term=norm(event.target.value);qa('#economy-territories-list label').forEach(label=>label.hidden=!label.dataset.name.includes(term));});
  qa('#economy-filter-territories [data-action]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.action==='done'){$('economy-filter-territories').open=false;return;}state.selected=new Set(button.dataset.action==='all'?municipalCodes:[]);render();}));
  $('economy-export').addEventListener('click',exportData);
  document.addEventListener('click',event=>qa('details.filter[open]').forEach(item=>{if(!item.contains(event.target))item.open=false;}));
  function applyAnchor(){const target=location.hash.slice(1);state.view=Object.hasOwn(VIEWS,target)?target:'business';state.indicator=VIEWS[state.view].indicators[0];state.period=null;render();}
  window.addEventListener('hashchange',applyAnchor);applyAnchor();
})();
