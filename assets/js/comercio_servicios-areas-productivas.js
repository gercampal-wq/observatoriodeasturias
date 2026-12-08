(() => {
  'use strict';
  const DATA=window.OBS_COMMERCE,MAP=window.OBS_MAP,root=document.querySelector('.commerce-dashboard');
  if(!DATA||!MAP||!root){document.body.innerHTML='<main class="empty-state">No se encontraron los datos de Comercio y servicios. Ejecute el pipeline.</main>';return;}
  const $=id=>document.getElementById(id),qa=s=>[...document.querySelectorAll(s)];
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const f0=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0}),f1=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}),f2=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
  const codes=DATA.codes,municipalCodes=codes.filter(code=>code!=='33000'),names=Array.isArray(DATA.names)?Object.fromEntries(codes.map((code,index)=>[code,DATA.names[index]])):DATA.names;
  const COLORS=['#f4f1f8','#e2d9ea','#c7b6d4','#a28bb5','#796291','#514366'],SERIES=['#655677','#b16d24','#447d64','#8f4c61','#2d7198','#7c8441','#3d7a91','#985f32','#56718b','#a06478'];
  const VIEWS=Object.fromEntries(Object.entries(DATA.sections).map(([id,view])=>[id,Object.assign({},view,{indicators:Object.keys(DATA.indicators).filter(key=>DATA.indicators[key].section===view.label)})]));
  const state={view:'activity',indicator:null,category:null,period:null,selected:new Set(municipalCodes)};
  const meta=()=>DATA.indicators[state.indicator];
  const categoryLabel=()=>meta().categories.find(item=>item.id===state.category)?.label||'Total';
  const datum=(code,period=state.period)=>{
    const rows=meta().values[state.category]?.[period]||{};
    if(Object.hasOwn(rows,code)&&rows[code]!=null)return {value:Number(rows[code]),status:'observado'};
    const notApplicable=meta().notApplicable?.[state.category]?.[period]?.[code];
    return {value:null,status:notApplicable?'no_aplicable':'sin_dato'};
  };
  function display(value){
    if(!Number.isFinite(value))return '—';
    const unit=meta().unit,abs=Math.abs(value),formatter=unit==='%'||unit.includes('índice')||unit.includes('/1.000')||unit.includes('/empleo')?f1:abs>0&&abs<10?f2:f0;
    return formatter.format(value)+(unit==='%'?' %':unit?' '+unit:'');
  }
  function selectedLabel(){const size=state.selected.size;return size===78?'Todos los concejos':size===0?'Ningún concejo':size===1?names[[...state.selected][0]]:size+' concejos';}
  function selection(period=state.period){
    if(state.selected.size===78&&datum('33000',period).status==='observado')return Object.assign({},datum('33000',period),{detail:'Referencia Asturias'});
    if(state.selected.size===1){const row=datum([...state.selected][0],period);if(row.status==='no_aplicable')return Object.assign({},row,{detail:'Denominador igual a cero'});}
    const rows=[...state.selected].map(code=>datum(code,period)).filter(row=>row.status==='observado');
    if(!rows.length)return {value:null,status:'sin_dato',detail:'Sin datos para la selección'};
    if(['sum','count'].includes(meta().aggregation))return {value:rows.reduce((sum,row)=>sum+row.value,0),status:'observado',detail:'Suma de '+rows.length+' concejos'};
    return {value:rows.reduce((sum,row)=>sum+row.value,0)/rows.length,status:'observado',detail:rows.length===1?'Valor municipal':'Media simple de '+rows.length+' concejos'};
  }
  const option=(value,label,selected)=>'<option value="'+esc(value)+'" '+(value===selected?'selected':'')+'>'+esc(label)+'</option>';
  function renderNavigation(){
    $('commerce-tabs').innerHTML=Object.entries(VIEWS).map(([id,view])=>'<button type="button" data-view="'+id+'" class="'+(state.view===id?'active':'')+'" '+(state.view===id?'aria-current="page"':'')+'>'+esc(view.label)+'</button>').join('')+'<button type="button" data-methodology>Metodología</button>';
    $('commerce-tabs').onclick=event=>{
      if(event.target.closest('[data-methodology]')){renderMethod();$('commerce-method-dialog').showModal();return;}
      const button=event.target.closest('[data-view]');if(!button)return;
      state.view=button.dataset.view;state.indicator=VIEWS[state.view].indicators[0];state.category=null;state.period=null;history.replaceState(null,'','#'+state.view);render();
    };
  }
  function renderControls(){
    const view=VIEWS[state.view],current=meta();
    $('commerce-view-title').textContent=view.label;$('commerce-view-description').textContent=view.description;
    $('commerce-indicator').innerHTML=view.indicators.map(id=>option(id,DATA.indicators[id].label,state.indicator)).join('');
    if(!state.category||!current.categories.some(item=>item.id===state.category))state.category=current.defaultCategory||current.categories[0].id;
    $('commerce-category').innerHTML=current.categories.map(item=>option(item.id,item.label,state.category)).join('');
    $('commerce-category-wrap').hidden=current.categories.length<2;
    if(!state.period||!current.periods.includes(state.period))state.period=current.periods.at(-1);
    $('commerce-period').innerHTML=[...current.periods].reverse().map(period=>option(period,period,state.period)).join('');
  }
  function renderTerritories(){
    const host=$('commerce-territories-list');
    if(!host.childElementCount)host.innerHTML=municipalCodes.map(code=>'<label data-name="'+esc(norm(names[code]))+'"><input type="checkbox" value="'+code+'"><span>'+esc(names[code])+'</span></label>').join('');
    qa('#commerce-territories-list input').forEach(input=>input.checked=state.selected.has(input.value));
    $('commerce-territories-summary').textContent=selectedLabel();
  }
  const kpi=(label,value,detail)=>'<article class="primary-kpi"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(detail)+'</small></article>';
  function renderKpis(){
    const current=selection(),region=datum('33000'),available=municipalCodes.filter(code=>datum(code).status==='observado').length,title=state.category==='total'?meta().label:meta().label+' · '+categoryLabel();
    const parts=[kpi(title,current.status==='observado'?display(current.value):current.status==='no_aplicable'?'No aplicable':'Sin dato',selectedLabel()+' · '+current.detail)];
    if(region.status==='observado')parts.push(kpi('Referencia Asturias',display(region.value),state.period));
    parts.push(kpi('Cobertura municipal',available+' de 78',available===78?'Cobertura completa en este periodo':'La fuente no ofrece dato para todos los concejos'));
    $('commerce-kpis').innerHTML=parts.join('')+(meta().note?'<div class="note-strip">'+esc(meta().note)+'</div>':'');
  }
  function renderMap(){
    const rows=municipalCodes.map(code=>({code:code,value:datum(code).value})),finite=rows.map(row=>row.value).filter(Number.isFinite),scale=finite.length?window.OBS_MAP_BREAKS.equalScale(finite,COLORS,{signed:finite.some(v=>v<0)}):{color:()=>COLORS[0],bands:[]},partial=state.selected.size<78,title=state.category==='total'?meta().label:meta().label+' · '+categoryLabel();
    const paths=MAP.paths.map(path=>{const row=datum(path.code),selected=state.selected.has(path.code),fill=row.status==='observado'?scale.color(row.value):'url(#commerce-missing)',shown=row.status==='observado'?display(row.value):row.status==='no_aplicable'?'No aplicable':'Sin dato';return '<path data-code="'+path.code+'" aria-pressed="'+selected+'" class="'+(selected?'selected ':'')+(partial&&!selected?'dimmed':'')+'" data-tooltip="'+esc(names[path.code]+'|'+title+'|'+state.period+'|'+shown)+'" d="'+path.d+'" transform="'+(path.transform||'')+'" fill="'+fill+'"><title>'+esc(names[path.code])+': '+esc(shown)+'</title></path>';}).join('');
    $('commerce-map').innerHTML='<svg viewBox="'+MAP.viewBox+'" role="img" aria-label="Mapa de '+esc(title)+'"><defs><pattern id="commerce-missing" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#d9ddda"/><path d="M0 7L7 0" stroke="#a5aaa7"/></pattern></defs>'+paths+'</svg>';
    qa('#commerce-map path[data-code]').forEach(path=>path.addEventListener('click',event=>{const code=path.dataset.code;if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(code)?state.selected.delete(code):state.selected.add(code);}else state.selected=new Set([code]);render();}));
    $('commerce-legend').innerHTML='<div class="legend-title">'+esc(meta().unit)+'<br><span>'+esc(state.period)+'</span></div>'+scale.bands.map(band=>'<div class="legend-row"><i class="legend-swatch" style="background:'+band.color+'"></i><span>'+esc(band.label)+'</span></div>').join('')+'<div class="legend-row"><i class="legend-swatch legend-missing"></i><span>Sin dato</span></div>';
    $('commerce-map-title').textContent=title;$('commerce-map-period').textContent=state.period;
  }
  function municipalRows(){return municipalCodes.map(code=>Object.assign({code:code},datum(code))).sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity));}
  function renderTable(){
    $('commerce-table-unit').textContent=meta().unit;
    $('commerce-table').innerHTML='<thead><tr><th>Concejo</th><th>Valor</th></tr></thead><tbody>'+municipalRows().map(row=>'<tr data-code="'+row.code+'" class="'+(state.selected.has(row.code)?'selected-row':'')+'"><td><button type="button" class="municipality-row-button">'+esc(names[row.code])+'</button></td><td>'+(row.status==='observado'?esc(display(row.value)):row.status==='no_aplicable'?'No aplicable':'—')+'</td></tr>').join('')+'</tbody>';
    qa('#commerce-table tr[data-code]').forEach(row=>row.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(row.dataset.code)?state.selected.delete(row.dataset.code):state.selected.add(row.dataset.code);}else state.selected=new Set([row.dataset.code]);render();}));
  }
  function arcPath(cx,cy,r,start,end){const point=angle=>{const a=(angle-90)*Math.PI/180;return {x:cx+r*Math.cos(a),y:cy+r*Math.sin(a)}},s=point(end),e=point(start);return 'M '+s.x+' '+s.y+' A '+r+' '+r+' 0 '+(end-start<=180?0:1)+' 0 '+e.x+' '+e.y;}
  function renderComparison(){
    const host=$('commerce-comparison'),current=selection(),region=datum('33000'),additive=['sum','count'].includes(meta().aggregation);$('commerce-comparison-note').textContent=state.period+' · '+selectedLabel();
    if(current.status!=='observado'||region.status!=='observado'){host.innerHTML='<div class="empty-state">No existe una referencia regional comparable para este periodo.</div>';return;}
    if(!additive){const max=Math.max(Math.abs(current.value),Math.abs(region.value),1),row=(label,value,color)=>'<div class="compare-row"><strong>'+label+'</strong><div class="compare-track"><div class="compare-fill" style="width:'+Math.abs(value)/max*100+'%;background:'+color+'"></div></div><span>'+esc(display(value))+'</span></div>';host.innerHTML='<div class="compare-bars">'+row('Selección',current.value,'#235f82')+row('Asturias',region.value,'#7b8f8b')+'</div>';return;}
    const selected=[...state.selected].map((code,index)=>({code,row:datum(code),color:SERIES[index%SERIES.length]})).filter(item=>item.row.status==='observado').map(item=>({label:names[item.code],value:item.row.value,color:item.color})),parts=selected.length<=12?selected:[{label:selected.length+' municipios con dato',value:current.value,color:SERIES[0]}],rest=Math.max(0,region.value-current.value);if(rest)parts.push({label:'Resto de Asturias',value:rest,color:'#dfe6e3'});let angle=0;
    const paths=parts.map(part=>{const sweep=region.value?part.value/region.value*359.999:0,start=angle;angle+=sweep;return '<path data-tooltip="'+esc(part.label+'|'+display(part.value)+'|'+(region.value?f1.format(part.value/region.value*100):'—')+' % de Asturias')+'" d="'+arcPath(100,100,66,start,angle)+'" fill="none" stroke="'+part.color+'" stroke-width="28"/>';}).join('');
    host.innerHTML='<div class="donut-wrap"><svg class="donut" viewBox="0 0 200 200"><circle cx="100" cy="100" r="66" fill="none" stroke="#eef1ef" stroke-width="28"/>'+paths+'<text x="100" y="96" class="donut-value">'+(region.value?f1.format(current.value/region.value*100):'—')+' %</text><text x="100" y="116" class="donut-label">de Asturias</text></svg><div class="donut-legend">'+parts.map(part=>'<div><i style="background:'+part.color+'"></i><span>'+esc(part.label)+'</span><strong>'+esc(display(part.value))+'</strong></div>').join('')+'</div></div>';
  }
  function lineChart(lines,periods){
    const valid=lines.flatMap(line=>line.values).filter(Number.isFinite);if(valid.length<2)return '<div class="empty-state">No existe una serie temporal comparable para este indicador.</div>';
    const width=720,height=310,p={l:72,r:24,t:25,b:50},min=Math.min(0,...valid),max=Math.max(...valid,min+1),x=index=>p.l+(width-p.l-p.r)*(periods.length===1?.5:index/(periods.length-1)),y=value=>p.t+(height-p.t-p.b)*(1-(value-min)/(max-min)),ticks=Array.from({length:5},(_,i)=>min+(max-min)*i/4),every=Math.max(1,Math.ceil(periods.length/8));
    const series=lines.map(line=>{const segments=[];let segment=[];line.values.forEach((value,index)=>{if(Number.isFinite(value))segment.push(x(index)+','+y(value));else if(segment.length){segments.push(segment);segment=[];}});if(segment.length)segments.push(segment);return segments.map(points=>'<polyline class="line" stroke="'+line.color+'" points="'+points.join(' ')+'"/>').join('')+line.values.map((value,index)=>Number.isFinite(value)?'<circle class="dot" cx="'+x(index)+'" cy="'+y(value)+'" r="3.5" fill="'+line.color+'" data-tooltip="'+esc(line.label+'|'+periods[index]+'|'+display(value))+'"/>':'').join('');}).join('');
    return '<div class="multi-line-key">'+lines.map(line=>'<span><i style="background:'+line.color+'"></i>'+esc(line.label)+'</span>').join('')+'</div><svg class="chart-svg" viewBox="0 0 '+width+' '+height+'">'+ticks.map(tick=>'<line class="grid" x1="'+p.l+'" x2="'+(width-p.r)+'" y1="'+y(tick)+'" y2="'+y(tick)+'"/><text x="'+(p.l-8)+'" y="'+(y(tick)+3)+'" text-anchor="end">'+esc(f1.format(tick))+'</text>').join('')+series+periods.map((period,index)=>index%every===0||index===periods.length-1?'<text x="'+x(index)+'" y="'+(height-20)+'" text-anchor="middle">'+esc(period)+'</text>':'').join('')+'</svg>';
  }
  function renderCharts(){
    renderComparison();const current=meta(),periods=current.periods,card=$('commerce-trend-card');card.hidden=periods.length<2;if(card.hidden)return;
    const additive=['sum','count'].includes(current.aggregation),region={label:'Asturias',color:'#7b8f8b',values:periods.map(period=>datum('33000',period).value)};let lines;
    if(additive)lines=[{label:'Total selección · '+selectedLabel(),color:SERIES[0],values:periods.map(period=>selection(period).value)},region];
    else if(state.selected.size<=10)lines=[...[...state.selected].map((code,index)=>({label:names[code],color:SERIES[index%SERIES.length],values:periods.map(period=>datum(code,period).value)})),region];
    else lines=[{label:'Media de '+state.selected.size+' municipios',color:SERIES[0],values:periods.map(period=>selection(period).value)},region];
    $('commerce-trend').innerHTML=lineChart(lines,periods);$('commerce-trend-title').textContent='Evolución · '+current.label;$('commerce-trend-note').textContent=additive?'Total selección y Asturias':'Municipios seleccionados y Asturias';
  }
  function renderMethod(){
    const category=meta().categories.length>1?'<p>Desglose seleccionado: <strong>'+esc(categoryLabel())+'</strong>.</p>':'',aggregation=meta().aggregation==='ratio'?'media simple para selecciones de varios municipios; Asturias conserva su referencia regional':'suma de valores observados';
    const sources=(meta().sources?.length?meta().sources:[{label:meta().source,url:meta().url}]).map(item=>'<a href="'+esc(item.url)+'" target="_blank" rel="noopener noreferrer">'+esc(item.label)+' ↗</a>').join(' · ');
    const text='<p><strong>'+esc(meta().source)+'</strong> · '+esc(meta().label)+'</p><p>'+esc(meta().description)+'</p>'+category+'<p>Unidad: '+esc(meta().unit)+' · Periodos: '+esc(meta().periods[0])+'–'+esc(meta().periods.at(-1))+' · Agregación: '+aggregation+'.</p>'+(meta().note?'<p><strong>Precaución:</strong> '+esc(meta().note)+'</p>':'')+'<p class="source-links">Fuentes: '+sources+'.</p>';
    $('commerce-method-summary').innerHTML=text;$('commerce-method-content').innerHTML='<p class="eyebrow">Fuente y metodología</p><h2>'+esc(meta().label)+'</h2>'+text;
  }
  function csvCell(value){const text=String(value??'');return /[;"\n]/.test(text)?'"'+text.replaceAll('"','""')+'"':text;}
  function exportData(){const rows=municipalRows().map(row=>[row.code,names[row.code],state.period,state.category,categoryLabel(),row.status==='observado'?row.value:'',meta().unit,row.status,meta().source]),header=['codigo_ine','municipio','periodo','categoria_id','categoria','valor','unidad','estado','fuente'],blob=new Blob(['\ufeff'+[header,...rows].map(row=>row.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='comercio_servicios_'+state.indicator+'_'+state.category+'_'+state.period+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);}
  function render(){renderNavigation();renderControls();renderTerritories();renderKpis();renderMap();renderTable();renderCharts();renderMethod();window.OBS_PRODUCTIVE_RENDER?.commerce({state,DATA,names,municipalCodes,anchor:$('commerce-kpis')});window.OBS_CHART_TOOLTIP?.decorate(document);window.OBS_REFRESH_MUNICIPAL_DETAIL?.();window.OBS_REFRESH_SOURCE_LINKS?.();}
  $('commerce-indicator').addEventListener('change',event=>{state.indicator=event.target.value;state.category=null;state.period=null;render();});
  $('commerce-category').addEventListener('change',event=>{state.category=event.target.value;render();});
  $('commerce-period').addEventListener('change',event=>{state.period=event.target.value;render();});
  $('commerce-reset').addEventListener('click',()=>{state.selected=new Set(municipalCodes);state.period=null;render();});
  $('commerce-territories-list').addEventListener('change',event=>{if(event.target.type!=='checkbox')return;event.target.checked?state.selected.add(event.target.value):state.selected.delete(event.target.value);render();});
  $('commerce-territory-search').addEventListener('input',event=>{const term=norm(event.target.value);qa('#commerce-territories-list label').forEach(label=>label.hidden=!label.dataset.name.includes(term));});
  qa('#commerce-filter-territories [data-action]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.action==='done'){$('commerce-filter-territories').open=false;return;}state.selected=new Set(button.dataset.action==='all'?municipalCodes:[]);render();}));
  $('commerce-export').addEventListener('click',exportData);
  document.addEventListener('click',event=>qa('details.filter[open]').forEach(item=>{if(!item.contains(event.target))item.open=false;}));
  const initial=location.hash.slice(1);if(VIEWS[initial])state.view=initial;state.indicator=VIEWS[state.view].indicators[0];render();
})();
