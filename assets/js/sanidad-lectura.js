(() => {
  'use strict';
  const DATA=window.OBS_HEALTH,MAP=window.OBS_MAP,root=document.querySelector('.health-dashboard');
  if(!DATA||!MAP||!root){document.body.innerHTML='<main class="empty-state">No se encontraron los datos de Sanidad. Ejecute el pipeline.</main>';return;}
  const $=id=>document.getElementById(id),qa=s=>[...document.querySelectorAll(s)];
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const fmt0=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0}),fmt1=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1});
  const codes=DATA.codes,municipalCodes=codes.filter(code=>code!=='33000'),names=Object.fromEntries(codes.map((code,index)=>[code,DATA.names[index]]));
  const COLORS=['#e7f5f4','#c8e8e5','#98d2cf','#60b5b2','#2a8c8c','#0b5e6b'];
  const SERIES_COLORS=['#0b7285','#4b8f63','#c08a2d','#a95d55','#776297','#438b8c','#9b6c3f','#5f76ae','#8a5771','#688c48','#a56c21','#377181'];
  const CATALOG=Object.fromEntries(DATA.catalog.map(item=>[item.id,item]));
  const VIEWS={
    primary:{label:'Atención primaria',description:'Centros de atención primaria y atención urgente extrahospitalaria, con series municipales.',indicators:['primary_centres','primary_centres_rate','urgent_centres','urgent_centres_rate']},
    network:{label:'Red asistencial',description:'Recursos públicos georreferenciados y centros sanitarios registrados por tipo y dependencia.',indicators:['network_resources','network_resources_rate','registered_centres','registered_centres_rate']},
    pharmacy:{label:'Farmacias y botiquines',description:'Distribución municipal de las oficinas de farmacia y los botiquines registrados.',indicators:['pharmacy_resources','pharmacy_resources_rate']},
    services:{label:'Oferta asistencial',description:'Centros que declaran cada servicio asistencial en el registro sanitario.',indicators:['service_centres','service_centres_rate']},
    hospitals:{label:'Atención hospitalaria',description:'Hospitales y camas según dependencia funcional y pertenencia al Sistema Nacional de Salud.',indicators:['hospitals','installed_beds','operating_beds','operating_beds_rate']},
    mortality:{label:'Mortalidad por causas',description:'Defunciones por causa y sexo de las personas residentes, con tasas brutas y evolución.',indicators:['deaths_cause','mortality_rate','mortality_share']}
  };
  const state={view:'primary',indicator:'primary_centres',period:null,urgentType:'0',networkType:'all',registryType:'0',dependency:'0',pharmacyType:'all',service:'0',hospitalDependency:'0',sex:'0',cause:'2',selected:new Set(municipalCodes)};
  const metric=()=>CATALOG[state.indicator],source=()=>DATA.meta.sources[metric().source];
  const labelsById=items=>Object.fromEntries(items.map(item=>[item.id,item.label]));
  const sexNames=labelsById(DATA.dimensions.sexes);
  const populationSex=()=>state.sex==='1'?'Hombres':state.sex==='2'?'Mujeres':'Total';
  const periodSets={
    primary:DATA.dimensions.primaryPeriods,urgent:DATA.dimensions.urgentPeriods,
    registry:[{id:'2025',label:'2025'}],services:[{id:'2025',label:'2025'}],
    network:[{id:'snapshot',label:DATA.meta.snapshot}],pharmacy:[{id:'snapshot',label:DATA.meta.snapshot}],healthmap:[{id:'snapshot',label:DATA.meta.snapshot}],
    hospitals:DATA.dimensions.hospitalPeriods,mortality:DATA.dimensions.mortalityPeriods
  };
  const currentPeriods=()=>periodSets[metric().source]||[];
  const periodLabel=id=>(currentPeriods().find(item=>item.id===id)||Object.values(periodSets).flat().find(item=>item.id===id)||{label:id}).label;
  const populationYear=period=>['network','pharmacy','registry','services','healthmap'].includes(metric().source)?DATA.meta.populationReferenceForCurrentResources:periodLabel(period);
  const population=(code,period=state.period,sex='Total')=>DATA.population?.[sex]?.[populationYear(period)]?.[code];
  const option=(value,label,selected)=>`<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`;
  const fillSelect=(id,items,current)=>{$(id).innerHTML=items.map(item=>option(item.id,item.label,current)).join('');};
  const measureId=()=>state.indicator==='hospitals'?'0':state.indicator==='installed_beds'?'1':'2';

  function components(code,period=state.period){
    let numerator=null,denominator=null;
    if(state.indicator.startsWith('primary_centres'))numerator=DATA.primary?.[period]?.[code];
    else if(state.indicator.startsWith('urgent_centres'))numerator=DATA.urgent?.[state.urgentType]?.[period]?.[code];
    else if(state.indicator.startsWith('network_resources'))numerator=DATA.network?.[state.networkType]?.[code];
    else if(state.indicator.startsWith('registered_centres'))numerator=DATA.registry?.[state.registryType]?.[state.dependency]?.[code];
    else if(state.indicator.startsWith('pharmacy_resources'))numerator=DATA.pharmacies?.[state.pharmacyType]?.[code];
    else if(state.indicator.startsWith('service_centres'))numerator=DATA.services?.[state.service]?.[code];
    else if(['hospitals','installed_beds','operating_beds','operating_beds_rate'].includes(state.indicator))numerator=DATA.hospitals?.[measureId()]?.[state.hospitalDependency]?.[period]?.[code];
    else if(['deaths_cause','mortality_rate','mortality_share'].includes(state.indicator))numerator=DATA.mortality?.[state.cause]?.[state.sex]?.[period]?.[code];
    if(metric().aggregation==='ratio'){
      if(state.indicator==='mortality_share')denominator=DATA.mortality?.['0']?.[state.sex]?.[period]?.[code];
      else denominator=population(code,period,state.indicator==='mortality_rate'?populationSex():'Total');
    }
    return {numerator:numerator==null?null:Number(numerator),denominator:denominator==null?null:Number(denominator)};
  }
  function datum(code,period=state.period){
    const parts=components(code,period);let current=parts.numerator;
    if(metric().aggregation==='ratio')current=parts.numerator==null||!parts.denominator?null:parts.numerator/parts.denominator*(metric().factor||1);
    return Number.isFinite(current)?{value:current,status:'observado',...parts}:{value:null,status:'sin_dato',...parts};
  }
  function selection(period=state.period){
    if(state.selected.size===78&&datum('33000',period).status==='observado')return {...datum('33000',period),detail:'Referencia Asturias'};
    const rows=[...state.selected].map(code=>datum(code,period)).filter(row=>row.status==='observado');
    if(!rows.length)return {value:null,status:'sin_dato',detail:'Sin datos para la selección'};
    if(metric().aggregation==='sum')return {value:rows.reduce((sum,row)=>sum+row.value,0),status:'observado',detail:`Suma de ${rows.length} municipios`};
    const parts=[...state.selected].map(code=>components(code,period)).filter(row=>row.numerator!=null&&row.denominator>0),numerator=parts.reduce((sum,row)=>sum+row.numerator,0),denominator=parts.reduce((sum,row)=>sum+row.denominator,0);
    return denominator?{value:numerator/denominator*(metric().factor||1),status:'observado',detail:parts.length===1?'Valor municipal':`Cálculo conjunto de ${parts.length} municipios`}:{value:null,status:'sin_dato',detail:'Sin denominador comparable'};
  }
  function display(value){if(!Number.isFinite(value))return '—';const unit=metric().unit,number=metric().aggregation==='ratio'?fmt1:fmt0;return `${number.format(value)}${unit==='%'?' %':unit?` ${unit}`:''}`;}
  function selectedLabel(){const amount=state.selected.size;return amount===78?'Todos los municipios':amount===0?'Ningún municipio':amount===1?names[[...state.selected][0]]:`${amount} municipios`;}
  function filterContext(){
    if(metric().source==='urgent')return labelsById(DATA.dimensions.urgentTypes)[state.urgentType];
    if(metric().source==='network')return labelsById(DATA.dimensions.networkTypes)[state.networkType];
    if(metric().source==='registry')return `${labelsById(DATA.dimensions.registryTypes)[state.registryType]} · ${labelsById(DATA.dimensions.dependencies)[state.dependency]}`;
    if(metric().source==='pharmacy')return labelsById(DATA.dimensions.pharmacyTypes)[state.pharmacyType];
    if(metric().source==='services')return labelsById(DATA.dimensions.services)[state.service];
    if(metric().source==='hospitals')return labelsById(DATA.dimensions.hospitalDependencies)[state.hospitalDependency];
    if(metric().source==='mortality')return `${labelsById(DATA.dimensions.causes)[state.cause]} · ${sexNames[state.sex]}`;
    return '';
  }
  function sidebarFilterContext(){
    if(metric().source==='services')return '';
    if(metric().source==='mortality')return sexNames[state.sex];
    return filterContext();
  }
  function activeMetricLabel(){
    if(metric().source==='services')return `${labelsById(DATA.dimensions.services)[state.service]} · ${metric().label}`;
    if(metric().source==='mortality')return `${labelsById(DATA.dimensions.causes)[state.cause]} · ${metric().label}`;
    return metric().label;
  }
  function renderNavigation(){
    $('health-tabs').innerHTML=Object.entries(VIEWS).map(([id,view])=>`<button type="button" data-view="${id}" class="${state.view===id?'active':''}" ${state.view===id?'aria-current="page"':''}>${esc(view.label)}</button>`).join('')+'<button type="button" data-methodology>Metodología</button>';
    $('health-tabs').onclick=event=>{if(event.target.closest('[data-methodology]')){renderMethod();$('health-method-dialog').showModal();return;}const button=event.target.closest('[data-view]');if(!button)return;state.view=button.dataset.view;state.indicator=VIEWS[state.view].indicators[0];state.period=null;history.replaceState(null,'',`#${state.view}`);render();};
  }
  function renderControls(){
    const view=VIEWS[state.view];$('health-view-title').textContent=view.label;$('health-view-description').textContent=view.description;
    $('health-indicator').innerHTML=view.indicators.map(id=>option(id,CATALOG[id].label,state.indicator)).join('');
    fillSelect('health-urgent-type',DATA.dimensions.urgentTypes,state.urgentType);fillSelect('health-network-type',DATA.dimensions.networkTypes,state.networkType);fillSelect('health-registry-type',DATA.dimensions.registryTypes,state.registryType);fillSelect('health-dependency',DATA.dimensions.dependencies,state.dependency);fillSelect('health-pharmacy-type',DATA.dimensions.pharmacyTypes,state.pharmacyType);fillSelect('health-service',DATA.dimensions.services,state.service);fillSelect('health-hospital-dependency',DATA.dimensions.hospitalDependencies,state.hospitalDependency);fillSelect('health-sex',DATA.dimensions.sexes,state.sex);
    const causes=state.indicator==='mortality_share'?DATA.dimensions.causes.filter(item=>item.id!=='0'):DATA.dimensions.causes;
    if(!causes.some(item=>item.id===state.cause))state.cause=causes[0]?.id||'2';
    fillSelect('health-cause',causes,state.cause);
    const periods=currentPeriods();if(!state.period||!periods.some(item=>item.id===state.period))state.period=periods.at(-1)?.id;$('health-period').innerHTML=[...periods].reverse().map(item=>option(item.id,item.label,state.period)).join('');
    const src=metric().source;$('health-period-wrap').hidden=periods.length<2;$('health-urgent-type-wrap').hidden=src!=='urgent';$('health-network-type-wrap').hidden=src!=='network';$('health-registry-type-wrap').hidden=src!=='registry';$('health-dependency-wrap').hidden=src!=='registry';$('health-pharmacy-type-wrap').hidden=src!=='pharmacy';$('health-service-wrap').hidden=src!=='services';$('health-hospital-dependency-wrap').hidden=src!=='hospitals';$('health-sex-wrap').hidden=src!=='mortality';$('health-cause-wrap').hidden=src!=='mortality';
    $('health-filter-summary').textContent=['Selección municipal',periods.length>1?'año':'',sidebarFilterContext()].filter(Boolean).join(' · ');
  }
  function renderTerritories(){const host=$('health-territories-list');if(!host.childElementCount)host.innerHTML=municipalCodes.map(code=>`<label data-name="${esc(norm(names[code]))}"><input type="checkbox" value="${code}"><span>${esc(names[code])}</span></label>`).join('');qa('#health-territories-list input').forEach(input=>input.checked=state.selected.has(input.value));$('health-territories-summary').textContent=selectedLabel();}
  const kpi=(label,value,detail)=>`<article class="primary-kpi"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(detail)}</small></article>`;
  function renderKpis(){
    const current=selection(),region=datum('33000'),available=municipalCodes.filter(code=>datum(code).status==='observado').length,period=periodLabel(state.period),context=filterContext();let note='';
    if(['network','pharmacy'].includes(metric().source))note='<div class="note-strip">Fotografía del registro cartográfico actual: informa de presencia física, no de horarios, capacidad ni población efectivamente atendida.</div>';
    if(metric().source==='mortality')note='<div class="note-strip">Tasa bruta no ajustada por edad. En municipios pequeños conviene interpretar el valor junto al número de defunciones y a la evolución.</div>';
    if(metric().source==='hospitals')note='<div class="note-strip">El recurso se asigna al municipio donde se localiza el hospital; su ámbito asistencial puede abarcar otros municipios.</div>';
    $('health-kpis').innerHTML=kpi(activeMetricLabel(),current.status==='observado'?display(current.value):'Sin dato',`${selectedLabel()} · ${current.detail}`)+kpi('Referencia Asturias',region.status==='observado'?display(region.value):'Sin dato',`${period}${context?' · '+context:''}`)+kpi('Cobertura municipal',`${available} de 78`,available===78?'Cobertura completa':'Municipios sin valor para la selección')+note;
  }
  function renderMap(){
    const rows=municipalCodes.map(code=>datum(code)).filter(row=>row.status==='observado'),scale=window.OBS_MAP_BREAKS.equalScale(rows.map(row=>row.value),COLORS,{signed:rows.map(row=>row.value).some(v=>v<0)}),partial=state.selected.size<78,period=periodLabel(state.period);
    const activeLabel=activeMetricLabel();
    $('health-map').innerHTML=`<svg viewBox="${MAP.viewBox}" role="img" aria-label="Mapa de ${esc(activeLabel)}"><defs><pattern id="health-missing" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#d9ddda"/><path d="M0 7L7 0" stroke="#a5aaa7"/></pattern></defs>${MAP.paths.map(path=>{const row=datum(path.code),selected=state.selected.has(path.code),shown=row.status==='observado'?display(row.value):'Sin dato';return `<path data-code="${path.code}" aria-pressed="${selected}" class="${selected?'selected':''} ${partial&&!selected?'dimmed':''}" data-tooltip="${esc(`${names[path.code]}|${activeLabel}|${period}|${shown}`)}" d="${path.d}" transform="${path.transform||''}" fill="${row.status==='observado'?scale.color(row.value):'url(#health-missing)'}"><title>${esc(names[path.code])}: ${esc(shown)}</title></path>`;}).join('')}</svg>`;
    qa('#health-map path[data-code]').forEach(path=>path.addEventListener('click',event=>{const code=path.dataset.code;if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(code)?state.selected.delete(code):state.selected.add(code);}else state.selected=new Set([code]);render();}));
    $('health-legend').innerHTML=`<div class="legend-title">${esc(metric().unit)}<br><span>${esc(period)}</span></div>${scale.bands.map(band=>`<div class="legend-row"><i class="legend-swatch" style="background:${band.color}"></i><span>${esc(band.label)}</span></div>`).join('')}<div class="legend-row"><i class="legend-swatch legend-missing"></i><span>Sin dato</span></div>`;$('health-map-title').textContent=activeLabel;$('health-map-period').textContent=period;
  }
  function municipalRows(){return municipalCodes.map(code=>({code,...datum(code)})).sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity));}
  function renderTable(){$('health-table-unit').textContent=metric().unit;$('health-table').innerHTML=`<thead><tr><th>Municipio</th><th>Valor</th></tr></thead><tbody>${municipalRows().map(row=>`<tr data-code="${row.code}" class="${state.selected.has(row.code)?'selected-row':''}"><td><button type="button" class="municipality-row-button">${esc(names[row.code])}</button></td><td>${row.status==='observado'?esc(display(row.value)):'—'}</td></tr>`).join('')}</tbody>`;qa('#health-table tr[data-code]').forEach(row=>row.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(row.dataset.code)?state.selected.delete(row.dataset.code):state.selected.add(row.dataset.code);}else state.selected=new Set([row.dataset.code]);render();}));}
  function arcPath(cx,cy,r,start,end){const point=angle=>{const a=(angle-90)*Math.PI/180;return{x:cx+r*Math.cos(a),y:cy+r*Math.sin(a)}},s=point(end),e=point(start);return`M ${s.x} ${s.y} A ${r} ${r} 0 ${end-start<=180?0:1} 0 ${e.x} ${e.y}`;}
  function renderComparison(){
    const host=$('health-comparison'),current=selection(),region=datum('33000'),additive=metric().aggregation==='sum';$('health-comparison-note').textContent=`${periodLabel(state.period)} · ${selectedLabel()}`;
    if(current.status!=='observado'||region.status!=='observado'){host.innerHTML='<div class="empty-state">No existe una referencia regional comparable para esta selección.</div>';return;}
    if(!additive){const max=Math.max(current.value,region.value,1),row=(label,value,color)=>`<div class="compare-row"><strong>${esc(label)}</strong><div class="compare-track"><div class="compare-fill" style="width:${value/max*100}%;background:${color}"></div></div><span>${esc(display(value))}</span></div>`;host.innerHTML=`<div class="compare-bars">${row('Selección',current.value,'#0b7285')}${row('Asturias',region.value,'#7b8f8b')}</div>`;return;}
    const selected=[...state.selected].map((code,index)=>({label:names[code],value:datum(code).value||0,color:SERIES_COLORS[index%SERIES_COLORS.length]})),parts=selected.length<=12?selected:[{label:`${selected.length} municipios seleccionados`,value:current.value,color:SERIES_COLORS[0]}],rest=Math.max(0,region.value-current.value);if(rest)parts.push({label:'Resto de Asturias',value:rest,color:'#dfe6e3'});let angle=0;const paths=parts.map(part=>{const sweep=region.value?part.value/region.value*359.999:0,start=angle;angle+=sweep;return`<path data-tooltip="${esc(`${part.label}|${display(part.value)}|${region.value?fmt1.format(part.value/region.value*100):'—'} % de Asturias`)}" d="${arcPath(100,100,66,start,angle)}" fill="none" stroke="${part.color}" stroke-width="28"/>`;}).join('');host.innerHTML=`<div class="donut-wrap"><svg class="donut" viewBox="0 0 200 200" role="img"><circle cx="100" cy="100" r="66" fill="none" stroke="#eef1ef" stroke-width="28"/>${paths}<text x="100" y="96" class="donut-value">${region.value?fmt1.format(current.value/region.value*100):'—'} %</text><text x="100" y="116" class="donut-label">de Asturias</text></svg><div class="donut-legend">${parts.map(part=>`<div><i style="background:${part.color}"></i><span>${esc(part.label)}</span><strong>${esc(display(part.value))}</strong></div>`).join('')}</div></div>`;
  }
  function lineChart(lines,periods){const valid=lines.flatMap(line=>line.values).filter(Number.isFinite);if(valid.length<2)return'<div class="empty-state">Este indicador es una fotografía actual y no dispone de serie temporal.</div>';const width=720,height=310,p={l:72,r:24,t:25,b:55},min=Math.min(0,...valid),max=Math.max(...valid,min+1),x=index=>p.l+(width-p.l-p.r)*(periods.length===1?.5:index/(periods.length-1)),y=value=>p.t+(height-p.t-p.b)*(1-(value-min)/(max-min)),ticks=Array.from({length:5},(_,i)=>min+(max-min)*i/4),labelEvery=Math.max(1,Math.ceil(periods.length/7));const series=lines.map(line=>{const segments=[];let segment=[];line.values.forEach((current,index)=>{if(Number.isFinite(current))segment.push(`${x(index)},${y(current)}`);else if(segment.length){segments.push(segment);segment=[];}});if(segment.length)segments.push(segment);return segments.map(points=>`<polyline class="line" stroke="${line.color}" points="${points.join(' ')}"/>`).join('')+line.values.map((current,index)=>Number.isFinite(current)?`<circle class="dot" cx="${x(index)}" cy="${y(current)}" r="3.5" fill="${line.color}" data-tooltip="${esc(`${line.label}|${periodLabel(periods[index].id)}|${display(current)}`)}"/>`:'').join('');}).join('');return`<div class="multi-line-key">${lines.map(line=>`<span><i style="background:${line.color}"></i>${esc(line.label)}</span>`).join('')}</div><svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img">${ticks.map(tick=>`<line class="grid" x1="${p.l}" x2="${width-p.r}" y1="${y(tick)}" y2="${y(tick)}"/><text x="${p.l-8}" y="${y(tick)+3}" text-anchor="end">${esc(fmt1.format(tick))}</text>`).join('')}${series}${periods.map((period,index)=>index%labelEvery===0||index===periods.length-1?`<text x="${x(index)}" y="${height-20}" text-anchor="middle">${esc(period.label)}</text>`:'').join('')}</svg>`;}
  function renderCharts(){renderComparison();const periods=currentPeriods(),additive=metric().aggregation==='sum';if(periods.length<2){$('health-trend').innerHTML='<div class="empty-state">Esta fuente ofrece una fotografía actual y no se presenta como serie histórica.</div>';$('health-trend-title').textContent='Evolución';$('health-trend-note').textContent='No disponible para esta fuente';return;}const region={label:'Asturias',color:'#7b8f8b',values:periods.map(period=>datum('33000',period.id).value)};let lines;if(additive)lines=[{label:`Total selección · ${selectedLabel()}`,color:SERIES_COLORS[0],values:periods.map(period=>selection(period.id).value)},region];else if(state.selected.size<=10)lines=[...[...state.selected].map((code,index)=>({label:names[code],color:SERIES_COLORS[index%SERIES_COLORS.length],values:periods.map(period=>datum(code,period.id).value)})),region];else lines=[{label:`Selección conjunta · ${state.selected.size} municipios`,color:SERIES_COLORS[0],values:periods.map(period=>selection(period.id).value)},region];$('health-trend').innerHTML=lineChart(lines,periods);$('health-trend-title').textContent=`Evolución · ${activeMetricLabel()}`;$('health-trend-note').textContent=additive?'Total selección y Asturias':'Municipios seleccionados y Asturias';}
  function description(){return {primary_centres:'Centros de atención primaria del Sistema Nacional de Salud localizados en el municipio.',primary_centres_rate:'Centros de atención primaria por cada 10.000 residentes.',urgent_centres:'Servicios de Urgencias de Atención Primaria y Puntos de Atención Continuada.',urgent_centres_rate:'Centros de atención urgente extrahospitalaria por cada 10.000 residentes.',network_resources:'Hospitales, centros de salud, consultorios y centros especializados de la red cartográfica oficial.',network_resources_rate:'Recursos de la red asistencial por cada 10.000 residentes.',registered_centres:'Centros y establecimientos inscritos en el registro sanitario según tipo y dependencia.',registered_centres_rate:'Centros registrados por cada 10.000 residentes.',pharmacy_resources:'Oficinas de farmacia y botiquines georreferenciados por el Principado de Asturias.',pharmacy_resources_rate:'Farmacias y botiquines por cada 10.000 residentes.',service_centres:'Centros sanitarios que declaran la oferta asistencial seleccionada.',service_centres_rate:'Centros con el servicio seleccionado por cada 10.000 residentes.',hospitals:'Hospitales localizados en el municipio según dependencia funcional.',installed_beds:'Camas instaladas en los hospitales del municipio.',operating_beds:'Camas en funcionamiento en los hospitales del municipio.',operating_beds_rate:'Camas en funcionamiento por cada 10.000 residentes.',deaths_cause:'Defunciones de residentes por la causa y el sexo seleccionados.',mortality_rate:'Tasa bruta anual de defunciones por causa y sexo por 100.000 residentes.',mortality_share:'Porcentaje de todas las defunciones que corresponde a la causa seleccionada.'}[state.indicator];}
  function renderMethod(){const src=source(),periods=currentPeriods(),periodText=periods.length>1?`${periods[0].label}–${periods.at(-1).label}`:periods[0]?.label||DATA.meta.snapshot,notes=DATA.meta.notes.map(note=>`<li>${esc(note)}</li>`).join(''),context=filterContext(),text=`<p><strong>${esc(src.label)}</strong> · ${esc(metric().label)}</p><p>${esc(description())}</p><p>Unidad: ${esc(metric().unit)} · Periodo: ${esc(periodText)}${context?` · Filtro actual: ${esc(context)}`:''}.</p><ul>${notes}</ul><p class="source-links">Fuente: <a href="${esc(src.url)}" target="_blank" rel="noopener noreferrer">consultar conjunto de datos oficial ↗</a>.</p>`;$('health-method-summary').innerHTML=text;$('health-method-content').innerHTML=`<p class="eyebrow">Fuente y metodología</p><h2>${esc(metric().label)}</h2>${text}`;}
  function csvCell(value){const text=String(value??'');return/[;"\n]/.test(text)?`"${text.replaceAll('"','""')}"`:text;}
  function exportData(){const period=periodLabel(state.period),rows=municipalRows().map(row=>[row.code,names[row.code],period,filterContext(),row.status==='observado'?row.value:'',metric().unit,row.status,source().label]),header=['codigo_ine','municipio','periodo','filtros','valor','unidad','estado','fuente'],blob=new Blob(['\ufeff'+[header,...rows].map(row=>row.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`sanidad_${state.indicator}_${period}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);}
  function socialCard(id,title,intro,body,note=''){
    const el=$(id);if(!el)return;el.hidden=false;
    el.setAttribute('aria-labelledby',id+'-heading');
    el.innerHTML=`<p class="obs-social__eyebrow">Lectura del indicador</p><h3 id="${id}-heading">${esc(title)}</h3><p class="obs-social__intro">${esc(intro)}</p>${body}${note?`<p class="obs-social__note">${note}</p>`:''}`;
  }
  function socialKpis(items){
    return `<div class="obs-social__grid">${items.map(([label,value,note])=>`<div class="obs-social__kpi"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(note||'')}</small></div>`).join('')}</div>`;
  }
  function socialTable(headers,rows,caption){
    return `<div class="obs-social__tbl"><table><caption class="sr-only">${esc(caption)}</caption><thead><tr>${headers.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(([head,...rest])=>`<tr><th scope="row">${esc(head)}</th>${rest.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  function socialSource(url,label='Fuente oficial'){return url&&/^https:\/\//.test(url)?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`:'';}
  function renderSocialInsight(){
    const id='health-social-insight';
    const srcId=metric().source,hospital=srcId==='hospitals';
    if(!['primary','urgent','hospitals','network','registry','pharmacy','services'].includes(srcId)){$(id).hidden=true;return;}
    const beds=hospital?(state.indicator==='installed_beds'?'1':'2'):null;
    const label=beds==='1'?'Camas instaladas':beds==='2'?'Camas en funcionamiento':CATALOG[state.indicator.replace(/_rate$/,'')]?.label;
    const unit=hospital?'camas':CATALOG[state.indicator.replace(/_rate$/,'')]?.unit;
    const year=populationYear(state.period),selAll=state.selected.size===municipalCodes.length;
    const pairsFor=code=>{
      const raw=hospital?DATA.hospitals?.[beds]?.[state.hospitalDependency]?.[state.period]?.[code]:components(code).numerator;
      const n=Number.isFinite(raw)?raw:null,p=population(code,state.period);
      const hospitals=hospital?DATA.hospitals?.['0']?.[state.hospitalDependency]?.[state.period]?.[code]:null;
      return {code,n,p:Number.isFinite(p)?p:null,hospitals:Number.isFinite(hospitals)?hospitals:null};
    };
    const sel=selAll?[pairsFor('33000')]:[...state.selected].map(pairsFor),region=pairsFor('33000');
    const sum=key=>sel.length&&sel.every(row=>Number.isFinite(row[key]))?sel.reduce((a,row)=>a+row[key],0):null;
    const n=sum('n'),p=sum('p'),hospitalN=sum('hospitals');
    const rate=(n,p)=>Number.isFinite(n)&&p>0?n/p*10000:null,selectedRate=rate(n,p),rateAsturias=rate(region.n,region.p);
    const fmt=(n,dec=false)=>Number.isFinite(n)?(dec?fmt1:fmt0).format(n):'—';
    const where=selAll?'Asturias':selectedLabel(),labelContext=filterContext();
    const kpis=socialKpis([[label,fmt(n),where],...(hospital?[['Hospitales',fmt(hospitalN),'Misma dependencia funcional']]:[]),['Por 10.000 habitantes',fmt(selectedRate,true),`Asturias: ${fmt(rateAsturias,true)}`],['Población de referencia',fmt(p),`Población municipal del año ${year}`]]);
    const bars=[[where,selectedRate],...(selAll?[]:[['Asturias',rateAsturias]])],maximum=Math.max(1,...bars.map(([,v])=>v??0));
    const graph=`<div role="group" aria-label="Comparación de recursos por 10.000 habitantes">${bars.map(([label,value])=>`<div class="obs-social__barrow"><span>${esc(label)}</span><span class="obs-social__rail" aria-hidden="true">${Number.isFinite(value)?`<i style="width:${value/maximum*100}%"></i>`:''}</span><strong>${esc(fmt(value,true))} ${Number.isFinite(value)?esc(unit):''}</strong></div>`).join('')}</div>`;
    const detailRows=[region,...(selAll?municipalCodes.map(pairsFor):sel).sort((a,b)=>names[a.code].localeCompare(names[b.code],'es'))];
    const table=`<details><summary>Ver recuentos, población y tasas por concejo</summary>${socialTable(['Concejo',...(hospital?['Hospitales']:[]),unit, 'Población','Por 10.000 hab.'],detailRows.map(row=>[row.code==='33000'?'Asturias':names[row.code],...(hospital?[fmt(row.hospitals)]:[]),fmt(row.n),fmt(row.p),fmt(rate(row.n,row.p),true)]),'Dotación y habitantes por concejo')}</details>`;
    const period=periodLabel(state.period);
    const sourcePop=socialSource(year>=2023?'https://www.ine.es/jaxiT3/Tabla.htm?t=68542':'https://www.sadei.es/','población de referencia');
    socialCard(id,hospital?'Hospitales y camas: recuento y tasa':`${label}: recuento y tasa`,`${period}${labelContext?' · '+labelContext:''}. La dotación indica dónde están los recursos, no a qué población atienden.`,kpis+graph+table,`Tasa = recursos ÷ habitantes × 10.000; población base de ${esc(year)} (${sourcePop}). No se rellena la falta de datos. ${socialSource(source()?.url,'Fuente de la dotación')}. <a href="accesibilidad.html#sanidad">Ver tiempos de viaje en coche</a>.`);
  }
  function render(){renderNavigation();renderControls();renderTerritories();renderKpis();renderMap();renderTable();renderCharts();renderMethod();renderSocialInsight();window.OBS_CHART_TOOLTIP?.decorate(document);window.OBS_REFRESH_MUNICIPAL_DETAIL?.();window.OBS_REFRESH_SOURCE_LINKS?.();}
  $('health-indicator').addEventListener('change',event=>{state.indicator=event.target.value;state.period=null;render();});$('health-period').addEventListener('change',event=>{state.period=event.target.value;render();});$('health-urgent-type').addEventListener('change',event=>{state.urgentType=event.target.value;render();});$('health-network-type').addEventListener('change',event=>{state.networkType=event.target.value;render();});$('health-registry-type').addEventListener('change',event=>{state.registryType=event.target.value;render();});$('health-dependency').addEventListener('change',event=>{state.dependency=event.target.value;render();});$('health-pharmacy-type').addEventListener('change',event=>{state.pharmacyType=event.target.value;render();});$('health-service').addEventListener('change',event=>{state.service=event.target.value;render();});$('health-hospital-dependency').addEventListener('change',event=>{state.hospitalDependency=event.target.value;render();});$('health-sex').addEventListener('change',event=>{state.sex=event.target.value;render();});$('health-cause').addEventListener('change',event=>{state.cause=event.target.value;render();});
  $('health-reset').addEventListener('click',()=>{state.selected=new Set(municipalCodes);state.period=null;state.urgentType='0';state.networkType='all';state.registryType='0';state.dependency='0';state.pharmacyType='all';state.service='0';state.hospitalDependency='0';state.sex='0';state.cause='2';render();});$('health-territories-list').addEventListener('change',event=>{if(event.target.type!=='checkbox')return;event.target.checked?state.selected.add(event.target.value):state.selected.delete(event.target.value);render();});$('health-territory-search').addEventListener('input',event=>{const term=norm(event.target.value);qa('#health-territories-list label').forEach(label=>label.hidden=!label.dataset.name.includes(term));});qa('#health-filter-territories [data-action]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.action==='done'){$('health-filter-territories').open=false;return;}state.selected=new Set(button.dataset.action==='all'?municipalCodes:[]);render();}));$('health-export').addEventListener('click',exportData);document.addEventListener('click',event=>qa('details.filter[open]').forEach(item=>{if(!item.contains(event.target))item.open=false;}));
  const initial=location.hash.slice(1);if(VIEWS[initial])state.view=initial;state.indicator=VIEWS[state.view].indicators[0];render();
})();
