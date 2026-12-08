(() => {
  'use strict';
  const DATA = window.OBS_DATA;
  const MAP = window.OBS_MAP;
  if (!DATA || !MAP) {
    document.body.innerHTML = '<main class="empty-state">No se han encontrado los datos generados. Ejecute el pipeline de construcción.</main>';
    return;
  }

  const METRICS = {
    poblacion_total:{label:'Población municipal',section:'population',unit:'personas',magnitude:true},
    poblacion_parroquial:{label:'Población parroquial',section:'population',unit:'personas',magnitude:true,parish:true},
    densidad_municipal:{label:'Densidad municipal',section:'density',unit:'hab./km²',totalOnly:true},
    densidad_parroquial:{label:'Densidad parroquial',section:'density',unit:'hab./km²',synthetic:true,parish:true},
    variacion_abs:{label:'Variación anual absoluta',section:'evolution',unit:'personas',magnitude:false,diverging:true},
    variacion_pct:{label:'Variación anual porcentual',section:'evolution',unit:'%',magnitude:false,diverging:true},
    indice_2001:{label:'Índice 2001 = 100',section:'evolution',unit:'índice',magnitude:false},
    edad_0_14:{label:'Población de 0 a 14 años',section:'age',unit:'personas',magnitude:true,age:'0-14'},
    edad_15_64:{label:'Población de 15 a 64 años',section:'age',unit:'personas',magnitude:true,age:'15-64'},
    edad_65:{label:'Población de 65 o más años',section:'age',unit:'personas',magnitude:true,age:'65+'},
    pct_0_14:{label:'Porcentaje de 0 a 14 años',section:'age',unit:'%',magnitude:false,age:'0-14'},
    pct_65_mas:{label:'Porcentaje de 65 o más años',section:'age',unit:'%',magnitude:false,age:'65+'},
    indice_envejecimiento:{label:'Índice de envejecimiento',section:'age',unit:'índice',magnitude:false},
    tasa_dependencia:{label:'Tasa de dependencia',section:'age',unit:'%',magnitude:false},
    piramide_edad:{label:'Pirámide de población · grupos quinquenales',section:'age',unit:'personas',pyramid:true},
    nacionalidad_es:{label:'Población española',section:'nationality',unit:'personas',magnitude:true,nat:'española'},
    nacionalidad_ext:{label:'Población extranjera',section:'nationality',unit:'personas',magnitude:true,nat:'extranjera'},
    pct_poblacion_extranjera:{label:'Porcentaje de población extranjera',section:'nationality',unit:'%',magnitude:false,nat:'extranjera'},
    nacimientos:{label:'Nacimientos',section:'dynamics',unit:'personas',magnitude:true,totalOnly:true},
    tasa_natalidad:{label:'Tasa bruta de natalidad',section:'dynamics',unit:'‰',magnitude:false,totalOnly:true,rateBase:'nacimientos'},
    defunciones:{label:'Defunciones',section:'dynamics',unit:'personas',magnitude:true,totalOnly:true},
    tasa_mortalidad:{label:'Tasa bruta de mortalidad',section:'dynamics',unit:'‰',magnitude:false,totalOnly:true,rateBase:'defunciones'},
    saldo_vegetativo:{label:'Saldo vegetativo',section:'dynamics',unit:'personas',magnitude:false,additive:true,diverging:true,totalOnly:true},
    tasa_saldo_vegetativo:{label:'Tasa de saldo vegetativo',section:'dynamics',unit:'‰',magnitude:false,diverging:true,totalOnly:true,rateBase:'saldo_vegetativo'},
    saldo_migratorio:{label:'Saldo migratorio total',section:'dynamics',unit:'personas',magnitude:false,additive:true,diverging:true,totalOnly:true},
    saldo_migratorio_interior:{label:'Saldo migratorio interior',section:'dynamics',unit:'personas',magnitude:false,additive:true,diverging:true,totalOnly:true},
    saldo_migratorio_exterior:{label:'Saldo migratorio exterior',section:'dynamics',unit:'personas',magnitude:false,additive:true,diverging:true,totalOnly:true}
  };
  const SECTION_DEFAULTS = {population:'poblacion_total',density:'densidad_municipal',evolution:'variacion_pct',age:'indice_envejecimiento',nationality:'pct_poblacion_extranjera',dynamics:'saldo_vegetativo'};
  const SECTION_SELECTS = {population:'metric-population',density:'metric-density',evolution:'metric-evolution',age:'metric-age',nationality:'metric-nationality',dynamics:'metric-dynamics'};
  const HASH_TO_SECTION = {poblacion:'population',densidad:'density',evolucion:'evolution',edad:'age',nacionalidad:'nationality',dinamica:'dynamics',metodologia:'methodology'};
  const SECTION_TO_HASH = Object.fromEntries(Object.entries(HASH_TO_SECTION).map(([hash,section])=>[section,hash]));
  const CONTEXT_FILTERS = {
    population:['filter-years','filter-municipalities','filter-sex'],
    density:['filter-years','filter-municipalities'],
    evolution:['filter-years','filter-municipalities','filter-sex'],
    age:['filter-years','filter-municipalities','filter-sex','filter-age'],
    nationality:['filter-years','filter-municipalities','filter-sex','filter-nationality'],
    dynamics:['filter-years','filter-municipalities'],
    methodology:[]
  };
  const CONTEXT_NOTES = {
    population:'Años, municipios y sexo', density:'Años y municipios', evolution:'Años, municipios y sexo',
    age:'Años, municipios, sexo y grupos de edad', nationality:'Años, municipios, sexo y nacionalidad',
    dynamics:'Años y municipios · indicadores referidos al total de población'
  };
  const COLORS = ['#16756e','#3d78a2','#d6a331','#b85f45','#7e6a92','#5e8265','#c17d2d','#397f95','#995e77','#6d8f4a','#5368a2','#9a7345'];
  const SEQUENTIAL = ['#edf5f2','#c9e1db','#8fc1b6','#4e9b8d','#176f69','#0c4848'];
  const DIVERGING = ['#a94e45','#e3a38f','#f0e9df','#9cc8c0','#25766f'];
  const codes = DATA.municipalities.map(d => d.code);
  const names = Object.fromEntries(DATA.municipalities.map(d => [d.code,d.name]));
  const allYears = Array.from(new Set(Object.values(DATA.meta.coverage).flatMap(([a,b]) => Array.from({length:b-a+1},(_,i)=>a+i)))).sort((a,b)=>a-b);
  const state = {
    years:new Set(allYears), municipalities:new Set(codes), sex:'Total',
    age:new Set(DATA.meta.filters.age), nationality:new Set(DATA.meta.filters.nationality), indicators:new Set(Object.keys(METRICS)),
    section:'population', metrics:{...SECTION_DEFAULTS}
  };
  const tooltip = document.getElementById('tooltip');

  const fmtInt = new Intl.NumberFormat('es-ES',{maximumFractionDigits:0});
  const fmtDec = new Intl.NumberFormat('es-ES',{minimumFractionDigits:0,maximumFractionDigits:2});
  const escapeHtml = text => String(text).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function formatValue(metric,value){ if(value==null || !Number.isFinite(value)) return '—'; return METRICS[metric].unit==='personas' ? fmtInt.format(value) : `${fmtDec.format(value)}${METRICS[metric].unit==='%'?' %':METRICS[metric].unit==='‰'?' ‰':''}`; }
  function dataSex(metric){ return state.section==='dynamics'||METRICS[metric]?.totalOnly?'Total':state.sex; }
  function value(code,metric,year){ const item=DATA.series[metric]?.[dataSex(metric)]?.[code]?.[String(year)]; return item==null?null:Number(item); }
  function sumMetric(metric,selected,year){ const vals=selected.map(c=>value(c,metric,year)).filter(Number.isFinite); return vals.length?vals.reduce((a,b)=>a+b,0):null; }
  function aggregate(metric,selected,year){
    if(!selected.length) return null;
    if(metric==='densidad_municipal'){
      const areas=DATA.meta.municipalAreas||{},populationValue=code=>{const item=DATA.series.poblacion_total?.Total?.[code]?.[String(year)];return item==null?null:Number(item)},valid=selected.filter(code=>Number.isFinite(populationValue(code))&&Number.isFinite(Number(areas[code]))),area=valid.reduce((total,code)=>total+Number(areas[code]),0),population=valid.reduce((total,code)=>total+populationValue(code),0);
      return area?population/area:null;
    }
    if(METRICS[metric].magnitude || METRICS[metric].additive || metric==='variacion_abs') return sumMetric(metric,selected,year);
    const sum=(m,y)=>sumMetric(m,selected,y);
    if(metric==='variacion_pct'){ const prev=sum('poblacion_total',year-1),cur=sum('poblacion_total',year); return prev&&cur!=null?(cur-prev)/prev*100:null; }
    if(metric==='indice_2001'){ const base=sum('poblacion_total',2001),cur=sum('poblacion_total',year); return base&&cur!=null?cur/base*100:null; }
    const young=sum('edad_0_14',year),adult=sum('edad_15_64',year),old=sum('edad_65',year);
    if(metric==='pct_0_14') return young!=null&&adult!=null&&old!=null?young/(young+adult+old)*100:null;
    if(metric==='pct_65_mas') return young!=null&&adult!=null&&old!=null?old/(young+adult+old)*100:null;
    if(metric==='indice_envejecimiento') return young?old/young*100:null;
    if(metric==='tasa_dependencia') return adult?(young+old)/adult*100:null;
    if(metric==='pct_poblacion_extranjera'){ const es=sum('nacionalidad_es',year),ext=sum('nacionalidad_ext',year); return es!=null&&ext!=null&&es+ext?ext/(es+ext)*100:null; }
    if(METRICS[metric].rateBase){ const weights=selected.map(c=>({rate:value(c,metric,year),pop:value(c,'poblacion_total',year)})).filter(d=>Number.isFinite(d.rate)&&Number.isFinite(d.pop)); const den=weights.reduce((a,d)=>a+d.pop,0); return den?weights.reduce((a,d)=>a+d.rate*d.pop,0)/den:null; }
    return null;
  }
  function metricYears(metric){
    if(METRICS[metric]?.pyramid)return DATA.agePyramid?.years||[];
    const years=new Set(); Object.values(DATA.series[metric]?.[dataSex(metric)]||{}).forEach(series=>Object.keys(series).forEach(y=>years.add(Number(y))));
    return [...years].sort((a,b)=>a-b);
  }
  function visibleYears(metric){ const available=new Set(metricYears(metric)); return [...state.years].filter(y=>available.has(y)).sort((a,b)=>a-b); }
  function mapYear(metric){ const years=visibleYears(metric); return years.length?years[years.length-1]:null; }
  function activeCodes(){ return codes.filter(c=>state.municipalities.has(c)); }
  function metricAllowed(key){
    const m=METRICS[key];
    if(!state.indicators.has(key)) return false;
    if(m.age && !state.age.has(m.age)) return false;
    if(m.nat && !state.nationality.has(m.nat)) return false;
    return true;
  }

  function checkbox(label,value,checked,group){ return `<label><input type="checkbox" value="${escapeHtml(value)}" data-group="${group}" ${checked?'checked':''}><span>${escapeHtml(label)}</span></label>`; }
  function buildFilters(){
    document.getElementById('years-list').innerHTML=allYears.map(y=>checkbox(String(y),y,state.years.has(y),'years')).join('');
    document.getElementById('municipalities-list').innerHTML=DATA.municipalities.map(m=>checkbox(m.name,m.code,state.municipalities.has(m.code),'municipalities')).join('');
    document.getElementById('sex-list').innerHTML=DATA.meta.filters.sex.map(v=>`<label><input type="radio" name="sex" value="${escapeHtml(v)}" data-group="sex" ${state.sex===v?'checked':''}><span>${escapeHtml(v)}</span></label>`).join('');
    document.getElementById('age-list').innerHTML=DATA.meta.filters.age.map(v=>checkbox(v,v,state.age.has(v),'age')).join('');
    document.getElementById('nationality-list').innerHTML=DATA.meta.filters.nationality.map(v=>checkbox(v[0].toUpperCase()+v.slice(1),v,state.nationality.has(v),'nationality')).join('');
    document.getElementById('indicators-list').innerHTML=Object.entries(METRICS).map(([k,m])=>checkbox(m.label,k,state.indicators.has(k),'indicators')).join('');
    document.querySelectorAll('.check-list input[data-group]').forEach(input=>input.addEventListener('change',onFilterChange));
    updateSummaries();
  }
  function onFilterChange(event){ const group=event.target.dataset.group,key=event.target.value; if(group==='sex'){state.sex=key}else{const set=state[group],value=group==='years'?Number(key):key;event.target.checked?set.add(value):set.delete(value)} updateSummaries(); populateMetricSelects(); renderActive(); }
  function updateSummaries(){
    document.getElementById('years-summary').textContent=state.years.size===allYears.length?'Todos':`${state.years.size} seleccionados`;
    document.getElementById('municipalities-summary').textContent=`${state.municipalities.size} seleccionados`;
    document.getElementById('sex-summary').textContent=state.sex;
    document.getElementById('age-summary').textContent=state.age.size===3?'3 grupos':`${state.age.size} grupos`;
    document.getElementById('nationality-summary').textContent=state.nationality.size===2?'2 categorías':`${state.nationality.size} categorías`;
    document.getElementById('indicators-summary').textContent=state.indicators.size===Object.keys(METRICS).length?'Todos':`${state.indicators.size} activos`;
  }
  function syncFilterChecks(group){ document.querySelectorAll(`input[data-group="${group}"]`).forEach(i=>{ const v=group==='years'?Number(i.value):i.value; i.checked=group==='sex'?state.sex===v:state[group].has(v); }); updateSummaries(); }
  function setupFilterControls(){
    document.querySelectorAll('.filter-actions button:not([data-parish-action])').forEach(button=>button.addEventListener('click',()=>{
      const details=button.closest('details'); const input=details.querySelector('input[type="checkbox"]'); if(!input)return;
      const group=input.dataset.group; const values=[...details.querySelectorAll('input[type="checkbox"]')].filter(i=>i.closest('label').style.display!=='none').map(i=>group==='years'?Number(i.value):i.value);
      if(button.dataset.action==='all') values.forEach(v=>state[group].add(v)); else values.forEach(v=>state[group].delete(v));
      syncFilterChecks(group); populateMetricSelects(); renderActive();
    }));
    document.getElementById('municipality-search').addEventListener('input',event=>{
      const q=event.target.value.trim().toLocaleLowerCase('es'); document.querySelectorAll('#municipalities-list label').forEach(label=>label.style.display=label.textContent.toLocaleLowerCase('es').includes(q)?'':'none');
    });
    document.addEventListener('click',event=>{ if(!event.target.closest('details.filter')) document.querySelectorAll('details.filter[open]').forEach(d=>d.open=false); });
    document.querySelectorAll('details.filter').forEach(details=>{ let timer; details.addEventListener('pointerleave',()=>{timer=setTimeout(()=>details.open=false,420)}); details.addEventListener('pointerenter',()=>clearTimeout(timer)); });
    document.getElementById('reset-filters').addEventListener('click',()=>{
      state.years=new Set(allYears); state.municipalities=new Set(codes); state.sex='Total'; state.age=new Set(DATA.meta.filters.age); state.nationality=new Set(DATA.meta.filters.nationality); state.indicators=new Set(Object.keys(METRICS)); buildFilters(); populateMetricSelects(); renderActive();
    });
  }

  function populateMetricSelects(){
    Object.entries(SECTION_SELECTS).forEach(([section,id])=>{
      const select=document.getElementById(id); const options=Object.entries(METRICS).filter(([key,m])=>m.section===section&&metricAllowed(key));
      select.innerHTML=options.map(([key,m])=>`<option value="${key}">${escapeHtml(m.label)}</option>`).join('');
      if(!options.some(([key])=>key===state.metrics[section])) state.metrics[section]=options[0]?.[0]||null;
      if(state.metrics[section]) select.value=state.metrics[section];
      select.disabled=!options.length;
    });
  }
  function updateContextFilters(section){
    const shell=document.querySelector('.contextual-filters');
    const parish=METRICS[state.metrics[section]]?.parish===true;
    const pyramid=METRICS[state.metrics[section]]?.pyramid===true;
    const visible=new Set(parish?['filter-municipalities','filter-parishes']:pyramid?['filter-years','filter-municipalities']:(CONTEXT_FILTERS[section]||[]));
    shell.hidden=section==='methodology';
    shell.querySelectorAll('details.filter').forEach(filter=>{
      filter.classList.toggle('context-hidden',!visible.has(filter.id));
      filter.hidden=!visible.has(filter.id);
      if(!visible.has(filter.id))filter.open=false;
    });
    const scope=document.getElementById('filter-scope-note');
    if(scope)scope.textContent=parish?'Municipios y parroquias · total 2025':pyramid?'Años y municipios · grupos quinquenales':CONTEXT_NOTES[section]||'';
    const note=document.getElementById('context-filter-note');
    if(note)note.textContent=parish
      ? 'Las parroquias disponibles dependen de los municipios seleccionados. La población y la densidad parroquial corresponden al total de 2025.'
      : pyramid
      ? 'La pirámide agrega los municipios seleccionados y muestra el último año seleccionado con datos. Están disponibles los años 2001–2026.'
      : section==='density'
      ? 'El mapa y la comparación muestran el último año seleccionado con datos; la evolución conserva todos los años elegidos. Clic en un concejo para seleccionar y comparar.'
      : section==='dynamics'
      ? 'Estos indicadores no se desglosan por sexo, edad o nacionalidad. El mapa y la tabla muestran el último año seleccionado disponible.'
      : 'Si hay varios años seleccionados, el mapa y la tabla muestran el último disponible; la serie temporal conserva todos los años elegidos. Clic en un concejo para seleccionarlo; Ctrl/Cmd/Mayús + clic para comparar varios.';
  }
  function activateSection(section,updateHash=false){
    if(!SECTION_TO_HASH[section])section='population';
    state.section=section;
    document.querySelectorAll('.section-tabs button').forEach(button=>button.classList.toggle('active',button.dataset.section===section));
    document.querySelectorAll('.data-section').forEach(panel=>panel.classList.toggle('active',panel.dataset.panel===section));
    updateContextFilters(section);
    if(updateHash)history.replaceState(null,'',`#${SECTION_TO_HASH[section]}`);
    renderActive();
  }
  function setupSections(){
    document.querySelectorAll('.section-tabs button').forEach(button=>button.addEventListener('click',()=>activateSection(button.dataset.section,true)));
    window.addEventListener('hashchange',()=>activateSection(HASH_TO_SECTION[location.hash.slice(1)]||'population'));
    Object.entries(SECTION_SELECTS).forEach(([section,id])=>document.getElementById(id).addEventListener('change',event=>{state.metrics[section]=event.target.value;updateContextFilters(state.section);renderActive();}));
    activateSection(HASH_TO_SECTION[location.hash.slice(1)]||'population');
  }

  function niceStep(range,target=5){ if(!range||range<=0)return 1; const rough=range/target,pow=10**Math.floor(Math.log10(rough)),n=rough/pow; return (n<=1?1:n<=2?2:n<=5?5:10)*pow; }
  const QUANTILE_MAP_METRICS=new Set(['edad_0_14','edad_15_64','edad_65','nacionalidad_es','nacionalidad_ext']);
  function quantileScale(metric,finite){
    const sorted=[...finite].sort((a,b)=>a-b),quantile=p=>sorted[Math.min(sorted.length-1,Math.max(0,Math.ceil(p*sorted.length)-1))];
    const edges=Array.from({length:5},(_,i)=>quantile((i+1)/6)),f=value=>METRICS[metric].unit==='personas'?fmtInt.format(value):fmtDec.format(value);
    return {color:value=>SEQUENTIAL[Math.min(5,edges.findIndex(edge=>value<=edge)<0?5:edges.findIndex(edge=>value<=edge))],legend:SEQUENTIAL.map((color,index)=>({color,label:index===0?`Hasta ${f(edges[0])}`:index===5?`Más de ${f(edges[4])}`:`${f(edges[index-1])}–${f(edges[index])}`}))};
  }
  function scaleFor(metric,values){
    const finite=values.filter(Number.isFinite); if(!finite.length)return {color:()=> '#e6ebe9',legend:[]};
    if(metric==='poblacion_total'){
      const edges=[0,500,1000,5000,10000,50000,Infinity],labels=['Menos de 500','500–999','1.000–4.999','5.000–9.999','10.000–49.999','50.000 o más'];
      return {color:v=>SEQUENTIAL[Math.max(0,edges.findIndex((e,i)=>i<edges.length-1&&v>=e&&v<edges[i+1]))],legend:labels.map((label,i)=>({label,color:SEQUENTIAL[i]}))};
    }
    if(QUANTILE_MAP_METRICS.has(metric))return quantileScale(metric,finite);
    if(METRICS[metric].diverging){
      const maxAbs=Math.max(...finite.map(Math.abs)),step=niceStep(maxAbs,2),limit=step*2;
      const color=v=>v<-step?DIVERGING[0]:v<0?DIVERGING[1]:v===0?DIVERGING[2]:v<=step?DIVERGING[3]:DIVERGING[4];
      const f=v=>METRICS[metric].unit==='%'?fmtDec.format(v):fmtInt.format(v);
      return {color,legend:[{label:`Menos de −${f(step)}`,color:DIVERGING[0]},{label:`−${f(step)} a < 0`,color:DIVERGING[1]},{label:'Sin variación',color:DIVERGING[2]},{label:`> 0 a ${f(step)}`,color:DIVERGING[3]},{label:`Más de ${f(step)}`,color:DIVERGING[4]}],limit};
    }
    const min=Math.min(...finite),max=Math.max(...finite),step=niceStep(max-min||max,5),start=METRICS[metric].magnitude?0:Math.floor(min/step)*step;
    const edges=Array.from({length:7},(_,i)=>start+i*step); edges[6]=Infinity;
    const color=v=>SEQUENTIAL[Math.min(5,Math.max(0,Math.floor((v-start)/step)))];
    const f=v=>METRICS[metric].unit==='personas'?fmtInt.format(v):fmtDec.format(v);
    const legend=Array.from({length:6},(_,i)=>({label:i===5?`${f(start+5*step)} o más`:`${f(start+i*step)}–${f(start+(i+1)*step)}`,color:SEQUENTIAL[i]}));
    return {color,legend};
  }
  function showTooltip(event,html){ tooltip.innerHTML=html; tooltip.style.left=`${event.clientX}px`; tooltip.style.top=`${event.clientY}px`; tooltip.classList.add('visible'); }
  function hideTooltip(){tooltip.classList.remove('visible')}
  function renderMap(section,metric,year){
    const host=document.getElementById(`map-${section}`),legend=document.getElementById(`legend-${section}`);
    if(!metric||year==null){host.innerHTML='<div class="empty-state">No hay datos con los filtros actuales.</div>';legend.innerHTML='';return;}
    const vals=codes.map(c=>value(c,metric,year)).filter(Number.isFinite),scale=scaleFor(metric,vals),selected=state.municipalities,total=aggregate(metric,codes,year);
    host.innerHTML=`<svg viewBox="${MAP.viewBox}" role="img" aria-label="Mapa municipal de Asturias: ${escapeHtml(METRICS[metric].label)}">${MAP.paths.map(p=>{const v=value(p.code,metric,year),share=METRICS[metric].magnitude&&total&&v!=null?`|${fmtDec.format(v/total*100)} % de Asturias`:'';return `<path data-code="${p.code}" data-tooltip="${escapeHtml(`${names[p.code]||p.code}|${METRICS[metric].label}|${year}|${formatValue(metric,v)}${share}`)}" d="${p.d}" ${p.transform?`transform="${p.transform}"`:''} fill="${v==null?'#e6ebe9':scale.color(v)}" class="${selected.has(p.code)?'selected':'dimmed'}"><title>${escapeHtml(names[p.code]||p.code)}: ${formatValue(metric,v)}</title></path>`}).join('')}</svg>`;
    host.querySelectorAll('path').forEach(path=>{
      path.addEventListener('click',event=>{const c=path.dataset.code;if(event.ctrlKey||event.metaKey||event.shiftKey){state.municipalities.has(c)?state.municipalities.delete(c):state.municipalities.add(c)}else{state.municipalities=new Set([c])}syncFilterChecks('municipalities');renderActive();});
    });
    legend.innerHTML=`<div class="legend-title">${escapeHtml(METRICS[metric].label)} · ${year}</div>${scale.legend.map(x=>`<div class="legend-row"><i class="legend-swatch" style="background:${x.color}"></i><span>${escapeHtml(x.label)}</span></div>`).join('')}`;
  }
  function renderTable(section,metric,year){
    const table=document.getElementById(`table-${section}`),yearEl=document.getElementById(`table-${section}-year`);yearEl.textContent=year??'';
    if(!metric||year==null){table.innerHTML='<tbody><tr><td>No hay datos con los filtros actuales.</td></tr></tbody>';return;}
    const selected=activeCodes(),ast=aggregate(metric,codes,year),rows=selected.map(code=>({code,val:value(code,metric,year)})).sort((a,b)=>(b.val??-Infinity)-(a.val??-Infinity));
    const isMagnitude=METRICS[metric].magnitude;
    table.innerHTML=`<thead><tr><th>Municipio</th><th>Valor</th>${isMagnitude?'<th>% Asturias</th>':'<th>Diferencia</th>'}</tr></thead><tbody>${rows.map(r=>`<tr><td>${escapeHtml(names[r.code])}</td><td>${formatValue(metric,r.val)}</td><td>${r.val==null||ast==null?'—':isMagnitude?`${fmtDec.format(r.val/ast*100)} %`:formatValue(metric,r.val-ast)}</td></tr>`).join('')}<tr class="total-row"><td>${selected.length===1?'Selección':'Total seleccionado'}</td><td>${formatValue(metric,aggregate(metric,selected,year))}</td><td>${isMagnitude&&ast?`${fmtDec.format(aggregate(metric,selected,year)/ast*100)} %`:'Asturias: '+formatValue(metric,ast)}</td></tr></tbody>`;
  }
  function polar(cx,cy,r,angle){const a=(angle-90)*Math.PI/180;return {x:cx+r*Math.cos(a),y:cy+r*Math.sin(a)}}
  function arcPath(cx,cy,r,start,end){const s=polar(cx,cy,r,end),e=polar(cx,cy,r,start),large=end-start<=180?0:1;return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 0 ${e.x} ${e.y}`}
  function renderShare(section,metric,year){
    const host=document.getElementById(`share-${section}`),note=document.getElementById(`share-${section}-note`),selected=activeCodes();
    if(!metric||year==null||!selected.length){host.innerHTML='<div class="empty-state">Seleccione al menos un municipio y un año disponible.</div>';note.textContent='';return;}
    const ast=aggregate(metric,codes,year),sel=aggregate(metric,selected,year);note.textContent=`Último año seleccionado con datos: ${year}`;
    if(!METRICS[metric].magnitude){
      const max=Math.max(Math.abs(sel||0),Math.abs(ast||0),1),width=v=>Math.min(100,Math.abs(v)/max*100);
      host.innerHTML=`<div class="compare-bars"><div class="compare-row"><strong>Selección</strong><div class="compare-track"><div class="compare-fill" style="width:${width(sel)}%"></div></div><span>${formatValue(metric,sel)}</span></div><div class="compare-row"><strong>Asturias</strong><div class="compare-track"><div class="compare-fill" style="width:${width(ast)}%"></div></div><span>${formatValue(metric,ast)}</span></div></div>`;return;
    }
    const parts=selected.length<=12?selected.map((code,i)=>({label:names[code],value:value(code,metric,year)||0,color:COLORS[i%COLORS.length]})):[{label:`${selected.length} municipios seleccionados`,value:sel||0,color:COLORS[0]}];
    const rest=Math.max(0,(ast||0)-(sel||0)); if(rest>0)parts.push({label:'Resto de Asturias',value:rest,color:'#dfe6e3'});
    let angle=0;const paths=parts.map(part=>{const sweep=ast?part.value/ast*359.999:0,start=angle,end=angle+sweep;angle=end;return `<path data-tooltip="${escapeHtml(`${part.label}|${year}|${formatValue(metric,part.value)}|${ast?fmtDec.format(part.value/ast*100):'—'} % de Asturias`)}" d="${arcPath(100,100,66,start,end)}" fill="none" stroke="${part.color}" stroke-width="28"/>`}).join('');
    host.innerHTML=`<div class="donut-wrap"><svg class="donut" viewBox="0 0 200 200" role="img" aria-label="Peso de la selección sobre Asturias"><circle cx="100" cy="100" r="66" fill="none" stroke="#eef1ef" stroke-width="28"/>${paths}<text x="100" y="96" class="donut-value">${ast?fmtDec.format(sel/ast*100):'—'} %</text><text x="100" y="116" class="donut-label">${formatValue(metric,sel)}</text></svg><div class="donut-legend">${parts.map(p=>`<div><i style="background:${p.color}"></i><span>${escapeHtml(p.label)}</span><strong>${formatValue(metric,p.value)}</strong></div>`).join('')}</div></div>`;
  }
  function renderTrend(section,metric){
    const host=document.getElementById(`trend-${section}`),note=document.getElementById(`trend-${section}-note`),years=visibleYears(metric),selected=activeCodes();
    if(!metric||years.length<2||!selected.length){host.innerHTML='<div class="empty-state">Seleccione al menos dos años disponibles y un municipio.</div>';note.textContent='';return;}
    let lines;const absolute=METRICS[metric].unit==='personas',allSelected=selected.length===codes.length;
    if(allSelected)lines=[{label:'Asturias',color:COLORS[0],values:years.map(y=>aggregate(metric,codes,y))}];
    else if(selected.length<=12)lines=selected.map((code,i)=>({label:names[code],color:COLORS[i%COLORS.length],values:years.map(y=>value(code,metric,y))}));
    else lines=[{label:`Total / indicador de ${selected.length} municipios`,color:COLORS[0],values:years.map(y=>aggregate(metric,selected,y))}];
    if(!absolute&&!allSelected)lines.push({label:'Asturias',color:'#879b98',values:years.map(y=>aggregate(metric,codes,y))});
    const all=lines.flatMap(l=>l.values).filter(Number.isFinite);if(!all.length){host.innerHTML='<div class="empty-state">No hay valores para la selección.</div>';return;}
    let min=Math.min(...all),max=Math.max(...all);if(min===max){min-=1;max+=1}const pad=(max-min)*.08;min-=pad;max+=pad;
    const W=760,H=285,m={l:58,r:18,t:20,b:45},iw=W-m.l-m.r,ih=H-m.t-m.b,x=i=>m.l+(years.length===1?iw/2:i/(years.length-1)*iw),y=v=>m.t+(max-v)/(max-min)*ih;
    const ticks=5,grid=Array.from({length:ticks},(_,i)=>{const v=max-i/(ticks-1)*(max-min),yy=y(v);return `<line class="grid" x1="${m.l}" y1="${yy}" x2="${W-m.r}" y2="${yy}"/><text x="${m.l-7}" y="${yy+3}" text-anchor="end">${METRICS[metric].unit==='personas'?fmtInt.format(v):fmtDec.format(v)}</text>`}).join('');
    const yearTicks=years.map((yr,i)=>i===0||i===years.length-1||i%Math.ceil(years.length/7)===0?`<text x="${x(i)}" y="${H-18}" text-anchor="middle">${yr}</text>`:'').join('');
    const methodIndex=years.indexOf(2023),methodLine=section!=='dynamics'&&methodIndex>=0?`<line class="method-break" x1="${x(methodIndex)}" y1="${m.t}" x2="${x(methodIndex)}" y2="${H-m.b}"/><text x="${x(methodIndex)+5}" y="${m.t+10}">Censo INE</text>`:'';
    const series=lines.map(line=>{const points=line.values.map((v,i)=>Number.isFinite(v)?`${x(i)},${y(v)}`:null);const segments=[];let current=[];points.forEach(p=>{if(p)current.push(p);else if(current.length){segments.push(current);current=[]}});if(current.length)segments.push(current);return segments.map(seg=>`<polyline class="line" stroke="${line.color}" points="${seg.join(' ')}"/>`).join('')+line.values.map((v,i)=>Number.isFinite(v)?`<circle class="dot" cx="${x(i)}" cy="${y(v)}" r="3" fill="${line.color}"><title>${escapeHtml(line.label)} · ${years[i]}: ${formatValue(metric,v)}</title></circle>`:'').join('')}).join('');
    host.innerHTML=`<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Serie temporal de ${escapeHtml(METRICS[metric].label)}">${grid}<line class="axis" x1="${m.l}" y1="${H-m.b}" x2="${W-m.r}" y2="${H-m.b}"/>${yearTicks}${methodLine}${series}</svg>`;
    note.textContent=lines.map(l=>l.label).join(' · ');
  }
  function demographySnapshot(){return {section:state.section,metric:state.metrics[state.section]||null,municipalities:[...state.municipalities]};}
  window.OBS_DEMOGRAPHY_UI={
    getState:demographySnapshot,
    setMunicipalities(selection){state.municipalities=new Set(selection.filter(code=>codes.includes(code)));syncFilterChecks('municipalities');renderActive();}
  };
  function syncScaleViews(){
    const activeMetric=state.metrics[state.section];
    document.querySelectorAll('[data-demography-view]').forEach(node=>{
      const view=node.dataset.demographyView;
      const visible=(view==='population-municipal'&&state.section==='population'&&activeMetric==='poblacion_total')
        ||(view==='population-parish'&&state.section==='population'&&activeMetric==='poblacion_parroquial')
        ||(view==='density-municipal'&&state.section==='density'&&activeMetric==='densidad_municipal')
        ||(view==='density-parish'&&state.section==='density'&&activeMetric==='densidad_parroquial')
        ||(view==='age-standard'&&state.section==='age'&&activeMetric!=='piramide_edad')
        ||(view==='age-pyramid'&&state.section==='age'&&activeMetric==='piramide_edad');
      node.hidden=!visible;
    });
  }
  function renderAgePyramid(){
    const host=document.getElementById('age-pyramid-chart'),table=document.getElementById('age-pyramid-table'),kpis=document.getElementById('age-pyramid-kpis'),note=document.getElementById('age-pyramid-year'),data=DATA.agePyramid,selected=activeCodes(),years=visibleYears('piramide_edad'),year=years.at(-1);
    if(!host||!table||!kpis)return;
    if(!data||!selected.length||year==null){host.innerHTML='<div class="empty-state">Seleccione al menos un municipio y un año disponible.</div>';table.innerHTML='<tbody><tr><td>Sin datos para la selección.</td></tr></tbody>';kpis.innerHTML='';note.textContent='';return;}
    const sumGroup=(sex,index)=>selected.reduce((total,code)=>total+Number(data.series?.[sex]?.[code]?.[String(year)]?.[index]||0),0),men=data.groups.map((_,index)=>sumGroup('Hombres',index)),women=data.groups.map((_,index)=>sumGroup('Mujeres',index)),totalMen=men.reduce((a,b)=>a+b,0),totalWomen=women.reduce((a,b)=>a+b,0),total=totalMen+totalWomen,max=Math.max(1,...men,...women),groups=[...data.groups].reverse(),menDisplay=[...men].reverse(),womenDisplay=[...women].reverse();
    const W=820,rowH=26,top=42,bottom=38,H=top+bottom+groups.length*rowH,center=W/2,labelGap=42,half=center-labelGap-34,bar=value=>value/max*half;
    const rows=groups.map((group,index)=>{const male=menDisplay[index],female=womenDisplay[index],y=top+index*rowH,widthM=bar(male),widthF=bar(female);return `<g><rect class="pyramid-men" x="${center-labelGap-widthM}" y="${y}" width="${widthM}" height="18" data-tooltip="${escapeHtml(`${group}|Hombres|${year}|${fmtInt.format(male)} personas`)}"><title>${escapeHtml(`${group} · Hombres: ${fmtInt.format(male)}`)}</title></rect><rect class="pyramid-women" x="${center+labelGap}" y="${y}" width="${widthF}" height="18" data-tooltip="${escapeHtml(`${group}|Mujeres|${year}|${fmtInt.format(female)} personas`)}"><title>${escapeHtml(`${group} · Mujeres: ${fmtInt.format(female)}`)}</title></rect><text class="pyramid-age-label" x="${center}" y="${y+13}" text-anchor="middle">${escapeHtml(group)}</text></g>`}).join('');
    host.innerHTML=`<div class="pyramid-legend"><span><i class="men"></i>Hombres</span><span><i class="women"></i>Mujeres</span></div><svg class="population-pyramid" viewBox="0 0 ${W} ${H}" role="img" aria-label="Pirámide de población por grupos quinquenales, ${year}"><line class="pyramid-axis" x1="${center-labelGap}" x2="${center-labelGap}" y1="${top-8}" y2="${H-bottom+2}"/><line class="pyramid-axis" x1="${center+labelGap}" x2="${center+labelGap}" y1="${top-8}" y2="${H-bottom+2}"/>${rows}<text x="${center-labelGap-half/2}" y="22" text-anchor="middle">Hombres</text><text x="${center+labelGap+half/2}" y="22" text-anchor="middle">Mujeres</text></svg>`;
    table.innerHTML=`<thead><tr><th>Grupo de edad</th><th>Hombres</th><th>Mujeres</th><th>Total</th></tr></thead><tbody>${groups.map((group,index)=>`<tr><td>${escapeHtml(group)}</td><td>${fmtInt.format(menDisplay[index])}</td><td>${fmtInt.format(womenDisplay[index])}</td><td>${fmtInt.format(menDisplay[index]+womenDisplay[index])}</td></tr>`).join('')}</tbody>`;
    const kpi=(label,value,detail)=>`<article class="primary-kpi"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong><small>${escapeHtml(detail)}</small></article>`;
    kpis.innerHTML=kpi('Población representada',fmtInt.format(total),`${selected.length} municipio${selected.length===1?'':'s'}`)+kpi('Hombres',fmtInt.format(totalMen),total?`${fmtDec.format(totalMen/total*100)} %`:'—')+kpi('Mujeres',fmtInt.format(totalWomen),total?`${fmtDec.format(totalWomen/total*100)} %`:'—');note.textContent=`${year} · ${selected.length===codes.length?'Asturias':selected.length===1?names[selected[0]]:`${selected.length} municipios`}`;
  }
  function emitDemographyState(){window.dispatchEvent(new CustomEvent('obs:demography-change',{detail:demographySnapshot()}));}
  function renderActive(){
    syncScaleViews();emitDemographyState();
    if(state.section==='methodology'||METRICS[state.metrics[state.section]]?.parish)return;
    if(state.section==='age'&&state.metrics.age==='piramide_edad'){renderAgePyramid();return;}
    const section=state.section,metric=state.metrics[section],year=metric?mapYear(metric):null;
    renderMap(section,metric,year);renderTable(section,metric,year);renderShare(section,metric,year);renderTrend(section,metric);window.OBS_REFRESH_MUNICIPAL_DETAIL?.();
  }

  buildFilters();setupFilterControls();populateMetricSelects();setupSections();
  document.getElementById('data-version').textContent=`Datos generados ${DATA.meta.generated} · v${DATA.meta.version}`;
  renderActive();
})();
