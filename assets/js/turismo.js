(() => {
  'use strict';
  const DATA=window.OBS_TOURISM,MAP=window.OBS_MAP,COMP=window.OBS_COMPARISONS,root=document.querySelector('.tourism-dashboard');
  if(!DATA||!MAP||!root){document.body.innerHTML='<main class="empty-state">No se encontraron los datos de Turismo. Ejecute el pipeline.</main>';return;}
  const $=id=>document.getElementById(id),qa=s=>[...document.querySelectorAll(s)];
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const f0=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0}),f1=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}),f2=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
  const codes=DATA.codes,municipalCodes=codes.filter(code=>code!=='33000'),names=Object.fromEntries(codes.map((code,index)=>[code,DATA.names[index]]));
  const COLORS=['#edf5f2','#c9e1db','#8fc1b6','#4e9b8d','#176f69','#0c4848'];
  const SERIES_COLORS=['#176f69','#3d78a2','#d6a331','#b85f45','#7e6a92','#5e8265','#397f95','#995e77','#6d8f4a','#5368a2','#9a7345','#c17d2d'];
  const MONTHS=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  const VIEWS={
    offer:{label:'Oferta y capacidad',description:'Establecimientos, plazas e intensidad de la oferta por modalidad de alojamiento.',scope:'municipal'},
    services:{label:'Restauración y empresas',description:'Restauración, turismo activo e intermediación turística.',scope:'municipal'},
    mobility:{label:'Demanda municipal',description:'Turistas nacionales y extranjeros estimados mediante telefonía móvil.',scope:'municipal'},
    seasonality:{label:'Ocupación y estacionalidad',description:'Viajeros, pernoctaciones, estancia media y ocupación por tipo de alojamiento. Serie mensual para Asturias.',scope:'regional'},
    context:{label:'Rentabilidad hotelera',description:'Tarifa media diaria e ingresos por habitación disponible. Serie mensual para Asturias.',scope:'regional'},
    employment:{label:'Empleo e impacto',description:'Empleo en hostelería, peso en el empleo y gasto turístico local.',scope:'municipal'}
  };
  const state={view:'offer',context:'',metric:'',period:'',selected:new Set(municipalCodes),categories:new Set(),origins:new Set()};

  function option(value,label,selected){return `<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`;}
  function findLabel(items,id){return items.find(item=>item.id===id)?.label||id;}
  function currentConfig(){
    if(state.view==='offer'){
      const d=DATA.municipal.offer;
      return {scope:'municipal',aggregation:['beds_1000','beds_km2'].includes(state.metric)?'ratio':'sum',data:d,contexts:[],metrics:[...d.measures,{id:'beds_1000',label:'Plazas por 1.000 habitantes'},{id:'beds_km2',label:'Plazas por km²'}],categories:d.categories,origins:[],categoryTotal:true,periods:d.periods,unit:state.metric==='0'?'establecimientos':state.metric==='1'?'plazas':state.metric==='beds_1000'?'plazas/1.000 hab.':'plazas/km²',source:d.source,url:d.url,note:d.note};
    }
    if(state.view==='services'){
      const contexts=Object.entries(DATA.municipal.services).map(([id,item])=>({id,label:item.label}));
      const d=DATA.municipal.services[state.context]||DATA.municipal.services.restaurants;
      return {scope:'municipal',aggregation:'sum',data:d,contexts,metrics:d.measures,categories:d.categories,origins:[],categoryTotal:true,periods:d.periods,unit:state.metric==='1'?'plazas':state.context==='restaurants'?'establecimientos':'empresas',source:d.source,url:d.url,note:state.context==='restaurants'?'El total de plazas de restauración excluye las plazas de bares según la definición de la fuente.':''};
    }
    if(state.view==='mobility'){
      const d=DATA.municipal.mobility;
      return {scope:'municipal',aggregation:'sum',data:d,contexts:[],metrics:[{id:'tourists',label:'Número de turistas'}],categories:d.categories,origins:[],periods:d.periods,unit:'turistas',source:d.source,url:d.url,note:d.note};
    }
    if(state.view==='employment'){
      const contexts=[{id:'employment',label:'Empleo en hostelería'},{id:'publicSpending',label:'Gasto público local'}],d=DATA.municipal[state.context]||DATA.municipal.employment;
      const relative=state.metric==='share'||state.metric==='tourism_spending_pc';
      return {scope:'municipal',aggregation:relative?'ratio':'sum',data:d,contexts,metrics:d.metrics,categories:d.categories||[],origins:[],categoryTotal:state.context==='employment',periods:d.periods,unit:d.metrics.find(item=>item.id===state.metric)?.unit||'empleos',source:d.source,url:d.url,note:d.note};
    }
    if(state.view==='demand'){
      const d=DATA.regional.demand;
      return {scope:'regional',data:d,contexts:[],metrics:d.metrics,categories:d.accommodations,origins:d.origins,categoryTotal:false,originTotal:true,periods:d.annualPeriods,unit:state.metric==='0'?'viajeros':'pernoctaciones',source:d.source,url:d.url,note:'Ámbito Asturias. Estos resultados no se distribuyen artificialmente entre concejos.'};
    }
    if(state.view==='seasonality'){
      const contexts=[{id:'demand',label:'Viajeros y pernoctaciones'},{id:'occupancy',label:'Estancia y ocupación'}],d=DATA.regional[state.context]||DATA.regional.demand;
      const periods=Object.keys(Object.values(state.context==='demand'?d.values['0']['0']:d.values['0'])[0]).filter(period=>/^\d{4}-\d{2}$/.test(period)).sort();
      return {scope:'regional',data:d,contexts,metrics:d.metrics,categories:d.accommodations,origins:state.context==='demand'?d.origins:[],categoryTotal:false,originTotal:state.context==='demand',periods,unit:state.context==='demand'?(state.metric==='0'?'viajeros':'pernoctaciones'):(state.metric==='0'?'días':'%'),source:d.source,url:d.url,note:'Se muestran los meses publicados, no estimaciones ni totales anuales de años incompletos. 2020 refleja los cierres por la COVID-19.'};
    }
    const d=DATA.regional.profitability;
    return {scope:'regional',data:d,contexts:[],metrics:d.metrics,categories:[],origins:[],periods:Object.keys(d.values['0']).filter(period=>/^\d{4}-\d{2}$/.test(period)).sort(),unit:'euros',source:d.source,url:d.url,note:'Indicadores hoteleros para el conjunto de Asturias; no se atribuyen a cada concejo.'};
  }

  function defaults(view=state.view){
    state.view=view;state.context=view==='services'?'restaurants':view==='seasonality'?'demand':view==='employment'?'employment':'';state.metric=view==='offer'?'1':view==='mobility'?'tourists':view==='employment'?'employment':view==='context'?'0':'0';state.period='';state.categories=view==='mobility'?new Set(['national','foreign']):new Set(['0']);state.origins=new Set(['0']);
  }
  function ensureSelection(options,set,preferTotal=true){
    const valid=new Set(options.map(item=>item.id));set.forEach(id=>{if(!valid.has(id))set.delete(id);});
    if(!set.size&&options.length)set.add(preferTotal&&valid.has('0')?'0':options[0].id);
  }
  function selectedLabel(){const list=[...state.selected];return list.length===78?'Todos los concejos':list.length===0?'Ningún concejo':list.length===1?names[list[0]]:`${list.length} concejos`;}
  function selectedCategories(config){return [...state.categories].filter(id=>config.categories.some(item=>item.id===id));}
  function selectedOrigins(config){return [...state.origins].filter(id=>config.origins.some(item=>item.id===id));}
  function sumExact(values){return values.length&&values.every(Number.isFinite)?values.reduce((sum,value)=>sum+value,0):null;}

  function rawOffer(code,period,categories,measure='1'){
    const data=DATA.municipal.offer.values[measure]||{};
    return sumExact(categories.map(category=>data[category]?.[period]?.[code]));
  }
  function datum(code,period=state.period){
    const config=currentConfig(),categories=selectedCategories(config);
    if(state.view==='offer'){
      const beds=rawOffer(code,period,categories,'1');
      if(state.metric==='beds_1000'){const pop=DATA.bases.population[period]?.[code];return Number.isFinite(beds)&&pop?beds/pop*1000:null;}
      if(state.metric==='beds_km2'){const area=DATA.bases.surface[code];return Number.isFinite(beds)&&area?beds/area:null;}
      return rawOffer(code,period,categories,state.metric);
    }
    if(state.view==='services'){
      const d=config.data.values[state.metric]||{};
      return sumExact(categories.map(category=>d[category]?.[period]?.[code]));
    }
    if(state.view==='mobility')return sumExact(categories.map(origin=>config.data.annual[origin]?.[period]?.[code]));
    if(state.view==='employment'){
      if(state.context==='publicSpending')return config.data.values[state.metric]?.[period]?.[code]??null;
      if(state.metric==='employment')return sumExact(categories.map(category=>config.data.values.employment[category]?.[period]?.[code]));
      const numerator=sumExact(categories.map(category=>config.data.values.employment[category]?.[period]?.[code]));
      const denominator=sumExact(categories.map(category=>config.data.values.base[category]?.[period]?.[code]));
      return Number.isFinite(numerator)&&denominator?numerator/denominator*100:null;
    }
    return null;
  }
  function aggregate(period=state.period,selection=[...state.selected]){
    const selected=[...selection];
    if(selected.length===78){const official=datum('33000',period);if(Number.isFinite(official))return official;}
    const config=currentConfig(),categories=selectedCategories(config);
    if(state.view==='offer'&&(state.metric==='beds_1000'||state.metric==='beds_km2')){
      const numerator=sumExact(selected.map(code=>rawOffer(code,period,categories,'1')));if(!Number.isFinite(numerator))return null;
      const denominator=state.metric==='beds_1000'?sumExact(selected.map(code=>DATA.bases.population[period]?.[code])):sumExact(selected.map(code=>DATA.bases.surface[code]));
      return denominator?numerator/denominator*(state.metric==='beds_1000'?1000:1):null;
    }
    if(state.view==='employment'&&state.metric==='share'){
      const numerator=sumExact(selected.flatMap(code=>categories.map(category=>config.data.values.employment[category]?.[period]?.[code])));
      const denominator=sumExact(selected.flatMap(code=>categories.map(category=>config.data.values.base[category]?.[period]?.[code])));
      return Number.isFinite(numerator)&&denominator?numerator/denominator*100:null;
    }
    if(state.view==='employment'&&state.context==='publicSpending'&&state.metric==='tourism_spending_pc'){
      const numerator=sumExact(selected.map(code=>config.data.values.tourism_spending?.[period]?.[code]));
      const denominator=sumExact(selected.map(code=>DATA.bases.population[period]?.[code]));
      return Number.isFinite(numerator)&&denominator?numerator/denominator:null;
    }
    return sumExact(selected.map(code=>datum(code,period)));
  }
  function regionalValue(period=state.period,categoryOverride=null,originOverride=null){
    const config=currentConfig();
    if(state.view==='context')return config.data.values[state.metric]?.[period]??null;
    const categories=categoryOverride?[categoryOverride]:selectedCategories(config),origins=originOverride?[originOverride]:selectedOrigins(config);
    if(state.view==='demand'||(state.view==='seasonality'&&state.context==='demand')){
      return sumExact(categories.flatMap(category=>origins.map(origin=>config.data.values[state.metric]?.[category]?.[origin]?.[period])));
    }
    const values=categories.map(category=>config.data.values[state.metric]?.[category]?.[period]).filter(Number.isFinite);
    return values.length?values.reduce((sum,value)=>sum+value,0)/values.length:null;
  }
  function format(value,unit=currentConfig().unit){if(!Number.isFinite(value))return '—';const fmt=unit==='euros'?f2:unit==='%'||unit==='días'||unit.includes('/')?f1:f0;return `${fmt.format(value)}${unit==='%'?' %':unit?` ${unit}`:''}`;}

  function renderNavigation(){
    $('tourism-tabs').innerHTML=Object.entries(VIEWS).map(([id,view])=>`<button type="button" data-view="${id}" class="${state.view===id?'active':''}" ${state.view===id?'aria-current="page"':''}>${esc(view.label)}</button>`).join('')+'<button type="button" data-methodology>Metodología</button>';
    $('tourism-tabs').onclick=event=>{if(event.target.closest('[data-methodology]')){renderMethod();$('tourism-method-dialog').showModal();return;}const button=event.target.closest('[data-view]');if(!button)return;defaults(button.dataset.view);history.replaceState(null,'',`#${state.view}`);render();};
  }
  function renderTerritories(){
    const host=$('tourism-territories-list');if(!host.childElementCount)host.innerHTML=municipalCodes.map(code=>`<label data-name="${esc(norm(names[code]))}"><input type="checkbox" value="${code}"><span>${esc(names[code])}</span></label>`).join('');
    qa('#tourism-territories-list input').forEach(input=>input.checked=state.selected.has(input.value));$('tourism-territories-summary').textContent=selectedLabel();
  }
  function checkboxList(hostId,items,selected,group){
    $(hostId).innerHTML=items.map(item=>`<label><input type="checkbox" value="${esc(item.id)}" data-group="${group}" ${selected.has(item.id)?'checked':''}><span>${esc(item.label)}</span></label>`).join('');
  }
  function setSummary(id,items,selected){const chosen=items.filter(item=>selected.has(item.id));$(id).textContent=chosen.length===1?chosen[0].label:chosen.length===items.length?'Todos':`${chosen.length} seleccionados`;}
  function renderControls(){
    let config=currentConfig();
    if(config.contexts.length&&!config.contexts.some(item=>item.id===state.context)){state.context=config.contexts[0].id;config=currentConfig();}
    if(!config.metrics.some(item=>item.id===state.metric))state.metric=config.metrics[0]?.id||'';
    config=currentConfig();ensureSelection(config.categories,state.categories,config.categoryTotal!==false);ensureSelection(config.origins,state.origins,config.originTotal!==false);
    if(state.view==='seasonality' && state.context==='occupancy' && state.categories.size>1)state.categories=new Set([[...state.categories].at(-1)]);
    if(!state.period||!config.periods.includes(state.period))state.period=config.periods.at(-1)||'';
    const view=VIEWS[state.view];$('tourism-view-title').textContent=view.label;$('tourism-view-description').textContent=view.description;
    $('tourism-context-wrap').hidden=!config.contexts.length;$('tourism-context').innerHTML=config.contexts.map(item=>option(item.id,item.label,state.context)).join('');
    $('tourism-context-label').textContent=state.view==='seasonality'?'Serie':'Actividad';$('tourism-metric').innerHTML=config.metrics.map(item=>option(item.id,item.label,state.metric)).join('');
    $('tourism-period').innerHTML=[...config.periods].reverse().map(period=>option(period,period,state.period)).join('');$('tourism-period-label').textContent=config.scope==='regional'?'Mes':'Periodo';
    $('tourism-filter-categories').hidden=!config.categories.length;$('tourism-categories-label').textContent=state.view==='mobility'?'Procedencia':state.view==='employment'?'Tipo de empleo':state.view==='services'?'Tipo':'Alojamiento';
    checkboxList('tourism-categories-list',config.categories,state.categories,'tourism-categories');setSummary('tourism-categories-summary',config.categories,state.categories);
    $('tourism-filter-origins').hidden=!config.origins.length;if(config.origins.length){checkboxList('tourism-origins-list',config.origins,state.origins,'tourism-origins');setSummary('tourism-origins-summary',config.origins,state.origins);}
    $('tourism-filter-territories').hidden=config.scope!=='municipal';$('tourism-scope-badge').textContent=config.scope==='municipal'?'Cobertura municipal':'Ámbito Asturias';
    $('tourism-filter-note').textContent=config.scope==='municipal'?'Clic en el mapa selecciona un concejo; Ctrl/Cmd/Mayús permite selección múltiple. Los datos protegidos o ausentes no se muestran como cero.':'Serie para el conjunto de Asturias. Los filtros de alojamiento y procedencia actualizan la evolución y el perfil mensual.';
  }

  function kpi(label,value,detail){return `<article class="primary-kpi"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(detail)}</small></article>`;}
  function currentMetricLabel(config=currentConfig()){return findLabel(config.metrics,state.metric);}
  function previousPeriod(config){const index=config.periods.indexOf(state.period);return index>0?config.periods[index-1]:null;}
  function renderKpis(){
    const config=currentConfig(),value=config.scope==='municipal'?aggregate():regionalValue(),previous=previousPeriod(config),previousValue=previous?(config.scope==='municipal'?aggregate(previous):regionalValue(previous)):null,change=Number.isFinite(value)&&Number.isFinite(previousValue)&&previousValue!==0?(value/previousValue-1)*100:null;
    const cards=[kpi(currentMetricLabel(config),format(value),config.scope==='municipal'?selectedLabel():'Asturias')];
    cards.push(kpi('Variación respecto al periodo anterior',Number.isFinite(change)?`${f1.format(change)} %`:'—',previous?`${previous} → ${state.period}`:'Sin periodo anterior comparable'));
    if(config.scope==='municipal'){
      const coverage=municipalCodes.filter(code=>Number.isFinite(datum(code))).length;cards.push(kpi('Cobertura municipal',`${coverage} de 78`,coverage===78?'Cobertura completa':'Ausencias o secreto estadístico'));
    }else cards.push(kpi('Cobertura territorial','Asturias','Indicador regional no municipalizable'));
    $('tourism-kpis').innerHTML=cards.join('')+(config.note?`<div class="note-strip">${esc(config.note)}</div>`:'');
  }

  function niceStep(range,target=6){if(!Number.isFinite(range)||range<=0)return 1;const rough=range/target,power=10**Math.floor(Math.log10(rough)),scaled=rough/power;return (scaled<=1?1:scaled<=2?2:scaled<=5?5:10)*power;}
  function scaleFor(rows){const valid=rows.map(row=>row.value).filter(value=>Number.isFinite(value)&&value>=0);if(!valid.length)return {color:()=>COLORS[0],bands:[]};const max=Math.max(...valid),step=niceStep(max,6),bounds=Array.from({length:5},(_,i)=>(i+1)*step);return {color:value=>{const index=bounds.findIndex(limit=>value<=limit);return COLORS[index<0?5:index];},bands:COLORS.map((color,index)=>({color,label:index===0?`0–${f1.format(step)}`:index<5?`${f1.format(index*step)}–${f1.format((index+1)*step)}`:`> ${f1.format(5*step)}`}))};}
  function municipalRows(period=state.period){return municipalCodes.map(code=>({code,value:datum(code,period)})).sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity));}
  function renderMap(){
    const rows=municipalRows(),scale=scaleFor(rows),partial=state.selected.size<78,config=currentConfig();
    $('tourism-map').innerHTML=`<svg viewBox="${MAP.viewBox}" role="img" aria-label="Mapa de ${esc(currentMetricLabel())}"><defs><pattern id="tourism-missing" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#e0e1df"/><path d="M0 7L7 0" stroke="#a9aaa8"/></pattern></defs>${MAP.paths.map(path=>{const value=datum(path.code),selected=state.selected.has(path.code),shown=format(value),fill=Number.isFinite(value)?scale.color(value):'url(#tourism-missing)';return `<path data-code="${path.code}" aria-pressed="${selected}" class="${selected?'selected':''} ${partial&&!selected?'dimmed':''}" data-tooltip="${esc(`${names[path.code]}|${currentMetricLabel()}|${state.period}|${shown}`)}" d="${path.d}" transform="${path.transform||''}" fill="${fill}"><title>${esc(names[path.code])}: ${esc(shown)}</title></path>`;}).join('')}</svg>`;
    qa('#tourism-map path[data-code]').forEach(path=>path.addEventListener('click',event=>{const code=path.dataset.code;if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(code)?state.selected.delete(code):state.selected.add(code);}else state.selected=new Set([code]);render();}));
    $('tourism-legend').innerHTML=`<div class="legend-title">${esc(config.unit)}<br><span>${esc(state.period)}</span></div>${scale.bands.map(band=>`<div class="legend-row"><i class="legend-swatch" style="background:${band.color}"></i><span>${esc(band.label)}</span></div>`).join('')}<div class="legend-row"><i class="legend-swatch legend-missing"></i><span>Sin dato / protegido</span></div>`;
    $('tourism-map-title').textContent=currentMetricLabel();$('tourism-map-period').textContent=state.period;
  }
  function renderTable(){
    const config=currentConfig();$('tourism-table-unit').textContent=config.unit;
    $('tourism-table').innerHTML=`<thead><tr><th>Concejo</th><th>Valor</th></tr></thead><tbody>${municipalRows().map(row=>`<tr data-code="${row.code}" class="${state.selected.has(row.code)?'selected-row':''}"><td><button type="button" class="municipality-row-button">${esc(names[row.code])}</button></td><td>${Number.isFinite(row.value)?esc(format(row.value)):'—'}</td></tr>`).join('')}</tbody>`;
    qa('#tourism-table tr[data-code]').forEach(row=>row.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(row.dataset.code)?state.selected.delete(row.dataset.code):state.selected.add(row.dataset.code);}else state.selected=new Set([row.dataset.code]);render();}));
  }

  function seriesColor(index,total){return total<=SERIES_COLORS.length?SERIES_COLORS[index%SERIES_COLORS.length]:`hsl(${Math.round(index*337/Math.max(1,total))} 48% 42%)`;}
  function lineChart(points,color='#176f69',label=currentMetricLabel()){return multiLineChart([{label,color,values:points.map(point=>point.value)}],points.map(point=>point.period));}
  function multiLineChart(lines,periods){
    const valid=lines.flatMap(line=>line.values).filter(Number.isFinite);if(valid.length<2)return '<div class="empty-state">No hay suficientes periodos comparables para dibujar la evolución.</div>';
    const width=720,height=300,p={l:78,r:22,t:25,b:50},min=Math.min(0,...valid),max=Math.max(...valid,min+1),x=i=>p.l+(width-p.l-p.r)*(periods.length===1?.5:i/(periods.length-1)),y=v=>p.t+(height-p.t-p.b)*(1-(v-min)/(max-min)),ticks=Array.from({length:5},(_,i)=>min+(max-min)*i/4),labelEvery=Math.max(1,Math.ceil(periods.length/9));
    const series=lines.map(line=>{const segments=[];let current=[];line.values.forEach((value,index)=>{if(Number.isFinite(value))current.push(`${x(index)},${y(value)}`);else if(current.length){segments.push(current);current=[];}});if(current.length)segments.push(current);return segments.map(segment=>`<polyline class="line" stroke="${line.color}" points="${segment.join(' ')}"/>`).join('')+line.values.map((value,index)=>Number.isFinite(value)?`<circle class="dot" cx="${x(index)}" cy="${y(value)}" r="3.2" fill="${line.color}" data-tooltip="${esc(`${line.label}|${periods[index]}|${format(value)}`)}"/>`:'').join('');}).join('');
    return `<div class="multi-line-key">${lines.map(line=>`<span><i style="background:${line.color}"></i>${esc(line.label)}</span>`).join('')}</div><svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Evolución de ${esc(currentMetricLabel())}">${ticks.map(tick=>`<line class="grid" x1="${p.l}" x2="${width-p.r}" y1="${y(tick)}" y2="${y(tick)}"/><text x="${p.l-8}" y="${y(tick)+3}" text-anchor="end">${esc(f1.format(tick))}</text>`).join('')}${series}${periods.map((period,index)=>index%labelEvery===0||index===periods.length-1?`<text x="${x(index)}" y="${height-20}" text-anchor="middle">${esc(period)}</text>`:'').join('')}</svg>`;
  }
  function renderMunicipalComparison(config){
    const host=$('tourism-secondary'),selected=[...state.selected],selection=aggregate(state.period,selected),asturias=aggregate(state.period,municipalCodes);$('tourism-secondary-card').hidden=false;$('tourism-secondary-title').textContent='Selección frente a Asturias';$('tourism-secondary-note').textContent=`${state.period} · ${selectedLabel()}`;
    if(!selected.length||!Number.isFinite(selection)||!Number.isFinite(asturias)){host.innerHTML='<div class="empty-state">No existe una referencia comparable para la selección y el periodo elegidos.</div>';return;}
    if(config.aggregation!=='sum'){host.innerHTML=COMP.bars([{label:selectedLabel(),value:selection},{label:'Asturias',value:asturias}],value=>format(value));return;}
    const municipalityParts=selected.map((code,index)=>({label:names[code],value:datum(code,state.period),color:seriesColor(index,selected.length)})).filter(part=>Number.isFinite(part.value)&&part.value>=0),represented=municipalityParts.reduce((sum,part)=>sum+part.value,0),parts=[...municipalityParts],rest=Math.max(0,asturias-represented);if(rest)parts.push({label:'Resto de Asturias',value:rest,color:'#dfe6e3'});
    let angle=0;const denominator=Math.max(asturias,represented,1),paths=parts.map(part=>{const start=angle;angle+=part.value/denominator*359.999;return `<path data-tooltip="${esc(`${part.label}|${format(part.value)}|${f1.format(part.value/asturias*100)} % de Asturias`)}" d="${COMP.arcPath(100,100,66,start,angle)}" fill="none" stroke="${part.color}" stroke-width="28"/>`;}).join('');
    host.innerHTML=`<div class="donut-wrap"><svg class="donut" viewBox="0 0 200 200" role="img" aria-label="Peso de la selección sobre Asturias"><circle cx="100" cy="100" r="66" fill="none" stroke="#eef1ef" stroke-width="28"/>${paths}<text x="100" y="96" class="donut-value">${f1.format(selection/asturias*100)} %</text><text x="100" y="116" class="donut-label">de Asturias</text></svg><div class="donut-legend">${parts.map(part=>`<div><i style="background:${part.color}"></i><span>${esc(part.label)}</span><strong>${esc(format(part.value))}</strong></div>`).join('')}</div></div>`;
  }
  function renderMunicipalCharts(){
    const config=currentConfig(),periods=config.periods;let lines;
    if(config.aggregation==='sum')lines=[{label:`Total selección · ${selectedLabel()}`,color:SERIES_COLORS[0],values:periods.map(period=>aggregate(period))},{label:'Asturias',color:'#7b8f8b',values:periods.map(period=>aggregate(period,municipalCodes))}];
    else {const selected=[...state.selected];lines=selected.map((code,index)=>({label:names[code],color:seriesColor(index,selected.length),values:periods.map(period=>datum(code,period))}));lines.push({label:'Asturias',color:'#7b8f8b',values:periods.map(period=>aggregate(period,municipalCodes))});}
    $('tourism-trend').innerHTML=multiLineChart(lines,periods);$('tourism-trend-title').textContent=`Evolución · ${currentMetricLabel()}`;$('tourism-trend-note').textContent=`${config.aggregation==='sum'?'Total seleccionado y Asturias':'Municipios seleccionados y Asturias'} · ${config.periods[0]}–${config.periods.at(-1)}`;
    renderMunicipalComparison(config);
  }

  function monthlyPoints(year=state.period){return Array.from({length:12},(_,index)=>{const period=`${year}-${String(index+1).padStart(2,'0')}`;return {period:MONTHS[index],rawPeriod:period,value:regionalValue(period)};});}
  function renderMonthProfile(){
    const points=monthlyPoints(),valid=points.map(item=>item.value).filter(Number.isFinite),max=Math.max(...valid,1);$('tourism-profile-title').textContent=`Perfil mensual · ${currentMetricLabel()}`;$('tourism-profile-period').textContent=state.period;
    $('tourism-month-profile').innerHTML=valid.length?`<div class="tourism-month-bars">${points.map(item=>`<div class="tourism-month"><div class="tourism-month-track"><i style="height:${Number.isFinite(item.value)?item.value/max*100:0}%" data-tooltip="${esc(`${currentMetricLabel()}|${item.rawPeriod}|${format(item.value)}`)}"></i></div><strong>${esc(item.period)}</strong><small>${Number.isFinite(item.value)?esc((currentConfig().unit==='euros'?f2:['%','días'].includes(currentConfig().unit)?f1:f0).format(item.value)):'—'}</small></div>`).join('')}</div>`:'<div class="empty-state">Sin datos mensuales para esta selección.</div>';
  }
  function breakdownRows(){
    const config=currentConfig();if(state.view==='context')return config.metrics.map(item=>({label:item.label,value:config.data.values[item.id]?.[state.period]}));
    return config.categories.map(category=>({label:category.label,value:regionalValue(state.period,category.id,null)}));
  }
  function renderBreakdown(){
    const config=currentConfig(),rows=breakdownRows();$('tourism-breakdown-title').textContent=state.view==='context'?'Indicadores hoteleros':'Detalle por alojamiento';$('tourism-breakdown-unit').textContent=config.unit;
    $('tourism-breakdown').innerHTML=`<thead><tr><th>${state.view==='context'?'Indicador':'Modalidad'}</th><th>Valor</th></tr></thead><tbody>${rows.map(row=>`<tr><td>${esc(row.label)}</td><td>${esc(format(row.value))}</td></tr>`).join('')}</tbody>`;
  }
  function heatmap(){
    const config=currentConfig(),years=config.periods.map(period=>period.slice(0,4)),unique=[...new Set(years)].filter(year=>Number(year)>=2016).slice(-8),matrix=unique.flatMap(year=>monthlyPoints(year).map((point,index)=>({year,month:index,value:point.value}))),valid=matrix.map(item=>item.value).filter(Number.isFinite),max=Math.max(...valid,1);
    if(!matrix.length)return '<div class="empty-state">No hay serie mensual disponible.</div>';
    return `<div class="tourism-heatmap"><div></div>${MONTHS.map(month=>`<strong>${month}</strong>`).join('')}${unique.map(year=>`<strong>${year}</strong>${matrix.filter(item=>item.year===year).map(item=>`<i style="--heat:${Number.isFinite(item.value)?item.value/max:0}" title="${year}-${String(item.month+1).padStart(2,'0')}: ${format(item.value)}"></i>`).join('')}`).join('')}</div>`;
  }
  function renderRegionalCharts(){
    $('tourism-secondary-card').hidden=false;
    const config=currentConfig(),end=config.periods.indexOf(state.period)+1,visible=config.periods.slice(Math.max(0,end-36),end),points=visible.map(period=>({period,value:regionalValue(period)}));$('tourism-trend').innerHTML=lineChart(points);$('tourism-trend-title').textContent=`Evolución mensual · ${currentMetricLabel()}`;$('tourism-trend-note').textContent=`Asturias · ${visible[0]}–${visible.at(-1)}`;
    $('tourism-secondary-title').textContent='Estacionalidad mes × año';$('tourism-secondary-note').textContent='Mayor intensidad, color más oscuro';$('tourism-secondary').innerHTML=heatmap();
    const saved=state.period;state.period=saved.slice(0,4);renderMonthProfile();state.period=saved;
    renderBreakdown();
  }
  function renderPanels(){const regional=currentConfig().scope==='regional';$('tourism-municipal-panel').hidden=regional;$('tourism-regional-panel').hidden=!regional;if(regional)renderRegionalCharts();else{renderMap();renderTable();renderMunicipalCharts();}}

  function renderMethod(){
    const config=currentConfig(),coverage=config.scope==='municipal'?'Cobertura municipal; los mapas distinguen dato observado, secreto estadístico y ausencia de dato.':'Dato para el conjunto de Asturias; no se municipaliza mediante estimaciones.';
    const text=`<p><strong>${esc(config.source)}</strong> · ${esc(currentMetricLabel(config))}</p><p>${esc(coverage)}</p><p>Unidad: ${esc(config.unit)} · Cobertura temporal mostrada: ${esc(config.periods[0]||'—')}–${esc(config.periods.at(-1)||'—')}.</p>${config.note?`<p><strong>Precaución:</strong> ${esc(config.note)}</p>`:''}<p class="source-links">Fuente: <a href="${esc(config.url)}" target="_blank" rel="noopener noreferrer">consultar publicación oficial</a>.</p>`;
    $('tourism-method-summary').innerHTML=text;$('tourism-method-content').innerHTML=`<p class="eyebrow">Fuente y metodología</p><h2>${esc(currentMetricLabel(config))}</h2>${text}<h3>Criterios comunes</h3><ul><li>Los valores censurados no se estiman ni se convierten en cero.</li><li>Los indicadores relativos se recalculan con los denominadores de la selección siempre que están disponibles.</li><li>La oferta registral representa capacidad potencial, no apertura u ocupación diaria.</li><li>El empleo en hostelería no equivale estrictamente a empleo turístico.</li></ul>`;
  }
  function csvCell(value){const text=String(value??'');return /[;"\n]/.test(text)?`"${text.replaceAll('"','""')}"`:text;}
  function exportData(){
    const config=currentConfig();let rows,header;
    if(config.scope==='municipal'){header=['codigo_ine','municipio','periodo','indicador','valor','unidad','estado'];rows=municipalRows().map(row=>[row.code,names[row.code],state.period,currentMetricLabel(),Number.isFinite(row.value)?row.value:'',config.unit,Number.isFinite(row.value)?'observado':'sin_dato_o_censurado']);}
    else{header=['ambito','periodo','indicador','valor','unidad'];rows=config.periods.map(period=>['Asturias',period,currentMetricLabel(),regionalValue(period)??'',config.unit]);}
    const blob=new Blob(['\ufeff'+[header,...rows].map(row=>row.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`turismo_${state.view}_${state.metric}_${state.period}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }

  function render(){renderNavigation();renderControls();renderTerritories();renderKpis();renderPanels();renderMethod();window.OBS_CHART_TOOLTIP?.decorate(document);window.OBS_REFRESH_MUNICIPAL_DETAIL?.();window.OBS_REFRESH_SOURCE_LINKS?.();}
  $('tourism-context').addEventListener('change',event=>{state.context=event.target.value;state.metric='';state.period='';state.categories=new Set(['0']);state.origins=new Set(['0']);render();});
  $('tourism-metric').addEventListener('change',event=>{state.metric=event.target.value;render();});$('tourism-period').addEventListener('change',event=>{state.period=event.target.value;render();});
  $('tourism-reset').addEventListener('click',()=>{const view=state.view;defaults(view);state.selected=new Set(municipalCodes);render();});
  $('tourism-territories-list').addEventListener('change',event=>{if(event.target.type!=='checkbox')return;event.target.checked?state.selected.add(event.target.value):state.selected.delete(event.target.value);render();});
  $('tourism-territory-search').addEventListener('input',event=>{const term=norm(event.target.value);qa('#tourism-territories-list label').forEach(label=>label.hidden=!label.dataset.name.includes(term));});
  qa('#tourism-filter-territories [data-action]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.action==='done'){$('tourism-filter-territories').open=false;return;}state.selected=new Set(button.dataset.action==='all'?municipalCodes:[]);render();}));
  function toggleDimension(event,set,exclusiveTotal){const input=event.target;if(input.type!=='checkbox')return;if(input.checked){if(exclusiveTotal&&input.value==='0')set.clear();else if(exclusiveTotal)set.delete('0');set.add(input.value);}else set.delete(input.value);render();}
  $('tourism-categories-list').addEventListener('change',event=>toggleDimension(event,state.categories,currentConfig().categoryTotal===true));$('tourism-origins-list').addEventListener('change',event=>toggleDimension(event,state.origins,currentConfig().originTotal===true));
  qa('[data-category-action]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.categoryAction==='done'){$('tourism-filter-categories').open=false;return;}const config=currentConfig(),items=config.categories;state.categories=new Set(button.dataset.categoryAction==='all'?items.filter(item=>!config.categoryTotal||item.id!=='0').map(item=>item.id):[]);ensureSelection(items,state.categories,config.categoryTotal!==false);render();}));
  qa('[data-origin-action]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.originAction==='done'){$('tourism-filter-origins').open=false;return;}const config=currentConfig(),items=config.origins;state.origins=new Set(button.dataset.originAction==='all'?items.filter(item=>!config.originTotal||item.id!=='0').map(item=>item.id):[]);ensureSelection(items,state.origins,config.originTotal!==false);render();}));
  $('tourism-export').addEventListener('click',exportData);$('tourism-method-button').addEventListener('click',()=>{$('tourism-method-dialog').showModal();});
  document.addEventListener('click',event=>qa('details.filter[open]').forEach(item=>{if(!item.contains(event.target))item.open=false;}));
  const initial=()=>{const target=location.hash.slice(1);defaults(VIEWS[target]?target:'offer');render();};
  window.addEventListener('hashchange',initial);initial();
})();
