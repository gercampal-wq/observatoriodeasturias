(() => {
  'use strict';
  const rootState={block:'agriculture',sub:'crops',indicator:'agriculture_surface',surfaceSeries:'statistical',category:null,period:null,selected:new Set(window.OBS_PRIMARY.ui.codes.slice(1))};
  const primaryScope=document.querySelector('main.primary-v11');
  function mount(scope,state,embedded=false){
  const selector=s=>embedded?s.replace(/#([\w-]+)/g,'#production-$1'):s;
  const q=s=>scope.querySelector(selector(s)),qa=s=>scope.querySelectorAll(selector(s));
  const elements=new Map();
  const el=id=>{if(elements.has(id))return elements.get(id);const node=embedded?scope.querySelector('#production-'+id):(scope.querySelector('#'+id)||document.getElementById(id));if(node)elements.set(id,node);return node;};

  const ROOT=window.OBS_PRIMARY, UI=ROOT?.ui, MAP=window.OBS_MAP;
  if(!UI||!MAP){document.body.innerHTML='<main class="empty-state">No se encontraron los datos generados. Ejecute el pipeline.</main>';return;}
  const I=UI.indicators, codes=UI.codes, names=Object.fromEntries(codes.map((code,index)=>[code,UI.names[index]]));
  window.OBS_RENEWAL.install(I);
  const municipalCodes=codes.slice(1), codeIndex=Object.fromEntries(codes.map((code,index)=>[code,index]));
  const fmt0=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0}),fmt1=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}),fmt2=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const COLORS=['#3c844c','#2c78bd','#d09a34','#b85f45','#7552a0','#16756e','#9a7345','#397f95'];
  const MAP_SCALE_COLORS=['#edf5f2','#c9e1db','#8fc1b6','#4e9b8d','#176f69','#0c4848'];
  const MAP_DIVERGING_COLORS=['#984634','#c8745a','#e7b5a2','#a9d2c8','#569d90','#176f69'];
  const VIEWS={
    overview:{label:'Empleo y VAB',summary:'Empleo y VAB primario con comparación territorial',subs:{overview:{label:'Empleo y VAB',indicators:['sector_employment','sector_vab']}}},
    agriculture:{label:'Agricultura',summary:'Cultivos, estructura, maquinaria, relevo y PAC',subs:{crops:{label:'Cultivos',indicators:['agriculture_surface','pac_declared_crop_area','agriculture_production']},structure:{label:'Estructura agraria',indicators:['census_holdings','census_sau','census_sau_per_holding','manager_age_mean','manager_sex','manager_training']},machinery:{label:'Maquinaria',indicators:['machinery_current_register','machinery_net_registrations']},renewal:{label:'Relevo y PAC',indicators:['pac_historical_beneficiaries','pac_historical_amount','pac_historical_amount_per_beneficiary','young_first_installation_applications','young_first_installation_investment','young_first_installation_aid','farm_improvement_applications','farm_improvement_investment','farm_improvement_aid']}}},
    livestock:{label:'Ganadería',summary:'Explotaciones, dimensión media, bovino y leche',subs:{general:{label:'Ganadería general',indicators:['livestock_farms','livestock_heads','livestock_heads_per_farm']},bovine:{label:'Bovino y leche',indicators:['bovine_aptitude','milk_producers','milk_deliveries','milk_average','milk_delivery_per_producer_calculated']}}},
    forestry:{label:'Forestal',summary:'Usos forestales, incendios y aprovechamiento maderero',subs:{forest:{label:'Superficie forestal',indicators:['forest_land_use_area']},fires:{label:'Incendios',indicators:['fire_count','fire_area','fire_wooded','fire_nonwooded']},cuts:{label:'Cortas de madera',indicators:['forest_cuts']}}},
    fishing:{label:'Pesca',summary:'Flota y subastas vinculadas a puerto, lonja o cofradía',subs:{fleet:{label:'Flota',indicators:['fishing_vessels']},fishing:{label:'Actividad pesquera',indicators:['fish_weight','fish_value']}}},
  };

  let agriculture,pattern;
  const lookupCache=new Map(), tooltip=el('primary-tooltip');

  function dataset(id){
    if(lookupCache.has(id))return lookupCache.get(id);
    const m=I[id],map=new Map(),cats=Object.fromEntries(m.c.map((item,index)=>[item[0],index]));
    m.v.forEach(row=>map.set(`${row[0]}|${row[1]}|${row[2]}`,row[3]));
    const result={m,map,cats,na:new Set(m.na||[])};lookupCache.set(id,result);return result;
  }
  function categoryId(id,text){const m=I[id];if(!m)return null;const target=norm(text);return m.c.find(item=>norm(item[1])===target)?.[0]||m.c.find(item=>norm(item[1]).includes(target))?.[0]||null;}
  function categoryLabel(id,cat){return I[id]?.c.find(item=>item[0]===cat)?.[1]||cat||'Total';}
  function raw(id,cat,code,period){const original=window.OBS_RENEWAL.source(id,cat);if(original)return raw(original,'total',code,period);const d=dataset(id),pi=d.m.p.indexOf(String(period)),ci=d.cats[cat];if(pi<0||ci==null)return null;const value=d.map.get(`${codeIndex[code]}|${pi}|${ci}`);return Number.isFinite(value)?value:null;}
  function status(id,cat,code,period){const d=dataset(id);if(d.na.has(codeIndex[code]))return 'no_aplicable';return raw(id,cat,code,period)==null?'sin_dato':'observado';}
  function aggregate(id,cat,period,selection=[...state.selected]){
    const m=I[id];if(!m)return null;
    if(m.a==='ratio_recalculado'&&m.num&&m.den){const n=aggregate(m.num,cat,period,selection),d=aggregate(m.den,cat,period,selection);return n==null||d==null||d===0?null:n/d;}
    if(selection.length===1)return raw(id,cat,selection[0],period);
    if(m.a!=='suma')return null;
    const applicable=selection.filter(code=>status(id,cat,code,period)!=='no_aplicable');
    const values=applicable.map(code=>raw(id,cat,code,period));
    return values.length&&values.every(Number.isFinite)?values.reduce((a,b)=>a+b,0):null;
  }
  function region(id,cat,period){return I[id]?.ref?raw(id,cat,'33000',period):null;}
  function displayPeriods(id){return I[id].p.filter(p=>id.startsWith('census_')||parseInt(p,10)>=2000);}
  function applicableMunicipalCodes(id=state.indicator){
    if(state.block!=='fishing'||!I[id])return municipalCodes;
    const excluded=dataset(id).na;
    return municipalCodes.filter(code=>!excluded.has(codeIndex[code]));
  }
  function selectionStatus(id,cat,period){const states=[...state.selected].map(code=>status(id,cat,code,period));return !states.length?'Sin dato — selecciona al menos un territorio':states.every(s=>s==='no_aplicable')?'No aplicable':states.includes('sin_dato')?'Sin dato — cobertura incompleta':'Sin dato';}
  function latest(id){return I[id]?.p.at(-1)||null;}
  function firstCat(id){return I[id]?.c[0]?.[0]||null;}
  function format(value,unit){if(value==null||!Number.isFinite(value))return 'Sin dato';const abs=Math.abs(value),f=abs>=1000?fmt0:abs>=10?fmt1:fmt2;const label=unit==='%'?' %':unit?` ${unit}`:'';return f.format(value)+label;}
  function niceStep(range,target=6){if(!Number.isFinite(range)||range<=0)return 1;const rough=range/target,power=10**Math.floor(Math.log10(rough)),scaled=rough/power;return (scaled<=1?1:scaled<=2?2:scaled<=5?5:10)*power;}
  function mapScale(values){
    const finite=values.filter(Number.isFinite),negative=finite.some(value=>value<0),positive=finite.filter(value=>value>0);
    if(negative){
      const limit=Math.max(...finite.map(value=>Math.abs(value)),1),step=niceStep(limit,3),bands=[
        {color:MAP_DIVERGING_COLORS[0],label:`< −${format(2*step,'')}`,test:value=>value<(-2*step)},
        {color:MAP_DIVERGING_COLORS[1],label:`−${format(2*step,'')} a −${format(step,'')}`,test:value=>value<(-step)},
        {color:MAP_DIVERGING_COLORS[2],label:`−${format(step,'')} a < 0`,test:value=>value<0},
        {color:MAP_DIVERGING_COLORS[3],label:`> 0 a ${format(step,'')}`,test:value=>value<=step},
        {color:MAP_DIVERGING_COLORS[4],label:`> ${format(step,'')} a ${format(2*step,'')}`,test:value=>value<=2*step},
        {color:MAP_DIVERGING_COLORS[5],label:`> ${format(2*step,'')}`,test:()=>true}
      ];
      return {color:value=>bands.find(band=>band.test(value))?.color||bands.at(-1).color,bands};
    }
    if(!positive.length)return {color:()=>MAP_SCALE_COLORS[0],bands:[]};
    const step=niceStep(Math.max(...positive),6),bounds=Array.from({length:5},(_,index)=>(index+1)*step);
    const bands=MAP_SCALE_COLORS.map((color,index)=>({color,label:index===0?`> 0 a ${format(step,'')}`:index<5?`> ${format(index*step,'')} a ${format((index+1)*step,'')}`:`> ${format(5*step,'')}`}));
    return {color:value=>{const found=bounds.findIndex(limit=>value<=limit);return bands[found===-1?5:found].color;},bands};
  }
  function selectedLabel(){const list=[...state.selected],available=applicableMunicipalCodes();return list.length===available.length&&available.every(code=>state.selected.has(code))?'Todos':list.length===0?'Ninguno':list.length===1?names[list[0]]:`${list.length} seleccionados`;}
  function option(value,label,selected){return `<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`;}
  function view(){const v=VIEWS[state.block].subs[state.sub];return state.block==='agriculture'&&state.sub==='renewal'?{...v,indicators:state.renewalChapter==='improvement'?window.OBS_RENEWAL.measures.map(m=>m[0]):window.OBS_RENEWAL.pac}:v;}
  function visibleIndicatorId(id){return id==='pac_declared_crop_area'?'agriculture_surface':id;}
  function effectiveIndicatorId(id){return state.block==='agriculture'&&state.sub==='crops'&&id==='agriculture_surface'&&state.surfaceSeries==='pac'?'pac_declared_crop_area':id;}
  function indicatorName(id){const labels={sector_employment:state.sub==='agrofood'?'Empleo agroalimentario':'Empleo sector primario',sector_vab:state.sub==='agrofood'?'VAB agroalimentario':'VAB primario',forest_land_use_area:'Superficie forestal',fire_count:'Número de incendios',fire_area:'Superficie afectada',fire_wooded:'Superficie arbolada',fire_nonwooded:'Superficie no arbolada',fishing_vessels:'Embarcaciones',fish_weight:'Peso subastado',fish_value:'Valor subastado',bovine_aptitude:'Aptitud/orientación bovina',milk_delivery_per_producer_calculated:'Entrega media por productor',machinery_current_register:'Registro actual de maquinaria',machinery_net_registrations:'Movimientos netos de maquinaria'};return labels[id]||I[id]?.n||id;}

  function setupNavigation(){
    const blocks=['agriculture','livestock','forestry','fishing','overview'];
    el('primary-tabs').innerHTML=blocks.map(key=>key==='overview'?`<button type="button" data-block="overview" data-sub="overview">Empleo y VAB</button>`:`<details class="primary-menu" data-menu="${key}"><summary>${esc(VIEWS[key].label)}</summary><div class="primary-menu-list">${Object.entries(VIEWS[key].subs).map(([sub,item])=>`<button type="button" data-block="${key}" data-sub="${sub}">${esc(item.label)}</button>`).join('')}</div></details>`).join('')+'<button type="button" data-methodology>Metodología</button>';
    el('primary-tabs').addEventListener('click',event=>{const methodology=event.target.closest('button[data-methodology]');if(methodology){renderMethod();el('primary-method-dialog').showModal();return;}const button=event.target.closest('button[data-block]');if(!button)return;const menu=button.closest('details');activate(button.dataset.block,button.dataset.sub);if(menu)menu.open=false;});
    el('primary-tabs').addEventListener('toggle',event=>{const menu=event.target;if(menu.open)qa('.primary-menu[open]').forEach(other=>{if(other!==menu)other.open=false;});},true);
  }
  function setupDismissableMenus(){
    const selector='details.filter[open], details.primary-menu[open]';
    document.addEventListener('click',event=>qa(selector).forEach(item=>{if(!item.contains(event.target))item.open=false;}));
    document.addEventListener('keydown',event=>{if(event.key==='Escape'){qa(selector).forEach(item=>item.open=false);tooltip.classList.remove('visible');}});
  }
  function activate(block,sub,push=true){
    state.block=VIEWS[block]?block:'overview';state.sub=VIEWS[state.block].subs[sub]?sub:Object.keys(VIEWS[state.block].subs)[0];
    if(state.block==='agriculture'&&state.sub==='crops')state.surfaceSeries='statistical';
    const available=view().indicators.filter(id=>I[id]);state.indicator=available[0];state.category=null;state.period=null;
    if(state.sub==='renewal')state.renewalChapter='pac';
    state.selected=new Set(municipalCodes);
    qa('.primary-menu').forEach(menu=>menu.classList.toggle('active-menu',menu.dataset.menu===state.block));
    qa('#primary-tabs button[data-block][data-sub]').forEach(button=>{const current=button.dataset.block===state.block&&button.dataset.sub===state.sub;button.classList.toggle('active',current);if(current)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});
    const employment=q('#primary-tabs > button');if(employment){employment.classList.toggle('active',state.block==='overview');employment.setAttribute('aria-pressed',String(state.block==='overview'));}
    el('primary-view-title').textContent=view().label;el('primary-view-summary').textContent=VIEWS[state.block].summary;
    const contentTitle=el('primary-content-title'),contentDescription=el('primary-content-description');if(contentTitle)contentTitle.textContent=view().label;if(contentDescription)contentDescription.textContent=VIEWS[state.block].summary;
    syncControls();state.selected=new Set(applicableMunicipalCodes());render();if(push)history.replaceState(null,'',`#${state.block}/${state.sub}`);
  }
  function setupMunicipalities(){
    const host=el('primary-municipalities-list');host.innerHTML=municipalCodes.map(code=>`<label data-name="${esc(norm(names[code]))}"><input type="checkbox" value="${code}"><span>${esc(names[code])}</span></label>`).join('');
    host.addEventListener('change',event=>{if(event.target.type!=='checkbox')return;event.target.checked?state.selected.add(event.target.value):state.selected.delete(event.target.value);syncMunicipalityChecks();render();});
    el('primary-municipality-search').addEventListener('input',()=>syncMunicipalityChecks());
    qa('#primary-filter-municipalities [data-action]').forEach(button=>button.addEventListener('click',()=>{const action=button.dataset.action;if(action==='done'){el('primary-filter-municipalities').open=false;return;}state.selected=new Set(action==='all'?applicableMunicipalCodes():[]);syncMunicipalityChecks();render();}));
    qa('details.filter').forEach(item=>item.addEventListener('toggle',()=>{if(item.open)qa('details.filter[open]').forEach(other=>{if(other!==item)other.open=false;});}));
  }
  function syncMunicipalityChecks(){
    const available=new Set(applicableMunicipalCodes()),term=norm(el('primary-municipality-search').value||'');
    qa('#primary-municipalities-list input').forEach(input=>{const label=input.closest('label'),isAvailable=available.has(input.value);input.checked=state.selected.has(input.value);input.disabled=!isAvailable;label.hidden=!isAvailable||!label.dataset.name.includes(term);});
    el('primary-municipalities-summary').textContent=selectedLabel();
  }
  function syncControls(){
    const ids=view().indicators.filter(id=>I[id]),indicator=el('primary-indicator');if(!ids.includes(state.indicator))state.indicator=effectiveIndicatorId(ids[0]);
    const visibleIds=[...new Set(ids.map(visibleIndicatorId))],visibleId=visibleIndicatorId(state.indicator);
    indicator.innerHTML=visibleIds.map(id=>option(id,indicatorName(id),visibleId)).join('');const m=I[state.indicator];if(!m.c.some(item=>item[0]===state.category))state.category=defaultCategory(state.indicator);if(!m.p.includes(state.period))state.period=m.p.at(-1);
    const categories=['sector_employment','sector_vab'].includes(state.indicator)?m.c.filter(item=>item[0]===defaultCategory(state.indicator)):m.c;
    if(!categories.some(item=>item[0]===state.category))state.category=defaultCategory(state.indicator);
    el('primary-category').innerHTML=categories.map(item=>option(item[0],item[1],state.category)).join('');
    const periods=displayPeriods(state.indicator);el('primary-period').innerHTML=[...periods].reverse().map(period=>option(period,period,state.period)).join('');
    el('primary-period').closest('label').hidden=periods.length<2;
    el('primary-category').closest('label').hidden=categories.length<2;syncMunicipalityChecks();
  }
  function defaultCategory(id){
    if(state.sub==='agrofood'&&['sector_employment','sector_vab'].includes(id))return categoryId(id,'Alimentación, bebidas y tabaco');
    const preferred={sector_employment:'Agricultura y pesca',sector_vab:'Agricultura y pesca',forest_land_use_area:'Terreno forestal - Total',forest_cuts:'TOTAL',fishing_vessels:'Número de embarcaciones',fish_weight:'Total',fish_value:'Total',milk_producers:'Total',milk_deliveries:'Total',milk_average:'Total',milk_delivery_per_producer_calculated:'Total',manager_age_mean:'Todas las edades'};
    return categoryId(id,preferred[id]||'Total')||firstCat(id);
  }
  function setupControls(){
    el('primary-indicator').addEventListener('change',event=>{const oldAvailable=applicableMunicipalCodes(),hadAll=oldAvailable.length===state.selected.size&&oldAvailable.every(code=>state.selected.has(code));state.indicator=effectiveIndicatorId(event.target.value);state.category=null;state.period=null;event.target.blur();syncControls();const available=applicableMunicipalCodes();state.selected=hadAll?new Set(available):new Set([...state.selected].filter(code=>available.includes(code)));if(!state.selected.size&&available.length)state.selected=new Set(available);render();});
    el('primary-category').addEventListener('change',event=>{state.category=event.target.value;event.target.blur();render();});
    el('primary-period').addEventListener('change',event=>{state.period=event.target.value;event.target.blur();render();});
    el('primary-reset').addEventListener('click',()=>{if(state.block==='agriculture'&&state.sub==='crops')state.surfaceSeries='statistical';state.indicator=effectiveIndicatorId(view().indicators[0]);state.category=null;state.period=null;syncControls();state.selected=new Set(state.block==='agriculture'?municipalCodes:state.block==='fishing'?applicableMunicipalCodes():['33001']);render();});
  }

  function kpi(label,value,detail=''){return `<article class="primary-kpi"><span>${esc(label)}</span><strong>${value}</strong><small>${esc(detail)}</small></article>`;}
  function lineData(id,cat,selection=[...state.selected]){
    const periods=displayPeriods(id),integer=periods.every(p=>/^\d{4}$/.test(p));let axis=periods;
    if(integer&&periods.length>1&&!id.startsWith('census_')){const first=+periods[0],last=+periods.at(-1);axis=Array.from({length:last-first+1},(_,i)=>String(first+i));}
    const rows=axis.map(period=>({period,value:periods.includes(period)?aggregate(id,cat,period,selection):null}));
    if(id.startsWith('milk_')){const boundary=rows.findIndex(item=>/^2022$/.test(item.period));if(boundary>0)rows.splice(boundary,0,{period:'Ruptura',value:null});}
    return rows;
  }
  function lineChart(series,unit,aria='Evolución temporal'){
    if(!series.length)return '<div class="empty-state">Sin serie disponible.</div>';
    const width=Math.max(300,Math.min(640,document.documentElement.clientWidth-68)),height=280,pad={l:58,r:24,t:22,b:48},values=series.map(x=>x.value).filter(Number.isFinite);if(!values.length)return '<div class="empty-state">Sin datos para la selección.</div>';
    let min=Math.min(...values,0),max=Math.max(...values);if(max===min)max=min+1;const x=i=>pad.l+(width-pad.l-pad.r)*(series.length===1?.5:i/(series.length-1)),y=v=>pad.t+(height-pad.t-pad.b)*(1-(v-min)/(max-min));
    const segments=[];let current=[];series.forEach((item,i)=>{if(item.value==null){if(current.length)segments.push(current);current=[];}else {if(i>0&&/^\d{4}$/.test(item.period)&&/^\d{4}$/.test(series[i-1].period)&&+item.period-+series[i-1].period>1){if(current.length)segments.push(current);current=[];}current.push([x(i),y(item.value)]);}});if(current.length)segments.push(current);
    const ticks=Array.from({length:5},(_,i)=>min+(max-min)*i/4);const every=Math.max(1,Math.ceil(series.length/(document.documentElement.clientWidth<600?4:8)));
    return `<svg class="chart-svg primary-line" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(aria)}"><g class="grid">${ticks.map(v=>`<line x1="${pad.l}" x2="${width-pad.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${pad.l-8}" y="${y(v)+4}">${esc(fmt1.format(v))}</text>`).join('')}</g>${segments.map(points=>`<polyline points="${points.map(p=>p.join(',')).join(' ')}"/>`).join('')}${series.map((item,i)=>item.value==null?'':`<circle cx="${x(i)}" cy="${y(item.value)}" r="4"><title>${esc(item.period)}: ${esc(format(item.value,unit))}</title></circle>`).join('')}<g class="axis-labels">${series.map((item,i)=>i%every===0||i===series.length-1?`<text x="${x(i)}" y="${height-18}">${esc(item.period)}</text>`:'').join('')}</g></svg>`;
  }
  function miniBars(rows,unit){const max=Math.max(...rows.map(row=>Math.max(row.value||0,0)),1);return `<div class="mini-bars">${rows.map(row=>`<div class="mini-row"><span>${esc(row.label)}</span><i><b style="width:${Math.max(0,(row.value||0)/max*100)}%"></b></i><strong>${esc(format(row.value,unit))}</strong></div>`).join('')}</div>`;}
  function compositionBar(id,period,selection,title){
    const m=I[id],rows=m.c.filter(([cat,label])=>norm(label)!=='total').map(([cat,label],index)=>({cat,label,value:aggregate(id,cat,period,selection),color:COLORS[index%COLORS.length]}));
    const complete=rows.every(row=>row.value!=null&&row.value>=0),total=complete?rows.reduce((sum,row)=>sum+row.value,0):null;
    return '<div class="composition-set"><strong>'+esc(title)+'</strong>'+
      (total>0?'<div class="stacked-100">'+rows.filter(row=>row.value>0).map(row=>'<button aria-label="'+esc(row.label)+'" data-cat="'+row.cat+'" style="width:'+row.value/total*100+'%;background:'+row.color+'" title="'+esc(row.label)+': '+fmt1.format(row.value/total*100)+' %"></button>').join('')+'</div>':'<p>'+ (complete?'Superficie o volumen total cero: sin composición porcentual.':'Sin composición: faltan datos de alguna categoría.')+'</p>')+
      '<div class="composition-key">'+rows.map(row=>'<button data-cat="'+row.cat+'"><i style="background:'+row.color+'"></i>'+esc(row.label)+' <b>'+esc(format(row.value,m.u))+(total>0?' · '+fmt1.format(row.value/total*100)+' %':'')+'</b></button>').join('')+'</div></div>';
  }

  function renderFeature(){
    const host=el('primary-feature'),sub=state.sub;
    if(sub==='overview')return renderOverview(host);
    if(sub==='crops')return renderCrops(host);
    if(sub==='structure')return renderStructure(host);
    if(sub==='machinery')return renderMachinery(host);
    if(sub==='renewal')return renderRenewal(host);
    if(sub==='general')return renderLivestock(host);
    if(sub==='bovine')return renderBovine(host);
    if(sub==='forest'||sub==='fires')return renderForest(host);
    if(sub==='cuts')return renderCuts(host);
    if(sub==='fleet')return renderFleet(host);
    if(sub==='fishing')return renderFishing(host);
    if(sub==='agrofood')return renderAgrofood(host);
  }
  function renderOverview(host){
    const id=state.indicator,m=I[id],primary=categoryId(id,'Agricultura y pesca'),total=categoryId(id,'Total'),value=aggregate(id,primary,state.period),all=aggregate(id,total,state.period),regional=region(id,primary,state.period);
    host.innerHTML=`<div class="primary-kpis">${kpi(indicatorName(id),format(value,m.u),`${selectedLabel()} · ${state.period}`)}${kpi(id==='sector_employment'?'% del empleo municipal':'% del VAB municipal',format(value!=null&&all>0?value/all*100:null,'%'),'Ratio recalculado')}${kpi('Asturias',format(regional,m.u),`Referencia oficial · ${state.period}`)}</div><div class="note-strip">Los porcentajes se recalculan con su denominador correspondiente. La evolución conserva las rupturas CNAE documentadas.</div>`;
  }
  function renderCrops(host){
    const id='agriculture_surface',year=state.period&&I[id].p.includes(state.period)?state.period:latest(id),cats=I[id].c.map(x=>x[0]);if(!cats.includes(state.category))state.category=cats[0];const surface=aggregate(id,state.category,year),prod=aggregate('agriculture_production',state.category,year),yieldValue=surface>0&&prod!=null?prod/surface:null,localTotal=I[id].c.reduce((s,[c])=>s+(aggregate(id,c,year)||0),0),regional=region(id,state.category,year),regionalTotal=I[id].c.reduce((s,[c])=>s+(region(id,c,year)||0),0),special=surface!=null&&localTotal&&regional!=null&&regionalTotal?(surface/localTotal)/(regional/regionalTotal):null;
    host.innerHTML=`<article class="feature-card"><div class="card-title"><h3>Composición de cultivos</h3><span>Superficie cultivada · ${year}</span></div>${compositionBar(id,year,[...state.selected],selectedLabel())}${compositionBar(id,year,['33000'],'Asturias')}</article><div class="primary-kpis">${kpi('Superficie',format(surface,'ha'),categoryLabel(id,state.category))}${kpi('Producción',format(prod,'t'),year)}${kpi('Rendimiento',format(yieldValue,'t/ha'),'Producción / superficie compatible')}${kpi('Especialización',format(special,''),'1 = mismo peso que Asturias')}</div><div class="note-strip"><strong>Serie municipal disponible: 2006–2016, años seleccionados.</strong> Las barras usan superficie; no se interpolan años.</div>`;
    host.querySelectorAll('[data-cat]').forEach(button=>button.addEventListener('click',()=>{state.indicator='agriculture_surface';state.category=button.dataset.cat;state.period=year;syncControls();render();}));
  }
  function renderStructure(host){const ids=['census_holdings','census_sau','census_sau_per_holding'];host.innerHTML=`<div class="feature-card"><div class="card-title"><h3>Cortes censales</h3><span>1999 · 2009 · 2020</span></div><div class="census-grid">${ids.map(id=>`<section><h4>${esc(I[id].n)}</h4>${miniBars(I[id].p.map(period=>({label:period,value:aggregate(id,firstCat(id),period)})),I[id].u)}</section>`).join('')}</div></div><div class="note-strip"><strong>No es una serie anual.</strong> Cambian universo, umbrales, localización y periodo de referencia. Edad, sexo y formación comparables se muestran para 2020.</div>`;}
  function renderMachinery(host){const current='machinery_current_register',period=latest(current);host.innerHTML=`<div class="feature-card"><div class="card-title"><h3>Maquinaria que figura en el registro publicado</h3><span>Corte ${period}</span></div>${miniBars(I[current].c.map(([cat,label])=>({label,value:aggregate(current,cat,period)})),I[current].u)}</div><div class="note-strip"><strong>No equivale a parque activo.</strong> El CSV del ROMA no publica campo de baja o estado. Los movimientos netos 2003–2010 se muestran aparte y no se acumulan para reconstruir un parque.</div>`;}
  function renderRenewal(host){const m=I[state.indicator],periods=m.p;host.innerHTML=`<div class="primary-kpis">${kpi(m.n,format(aggregate(state.indicator,state.category,state.period),m.u),`${selectedLabel()} · ${state.period}`)}${kpi('Asturias',m.ref?format(region(state.indicator,state.category,state.period),m.u):'No comparable',m.ref?'Dato oficial':'Sin total homogéneo')}${kpi('Primer periodo',periods[0],'Cobertura real')}${kpi('Último periodo',periods.at(-1),'Los huecos permanecen visibles')}</div><div class="note-strip">PAC: 2013–2018 y 2020–2024; falta 2019. Primera instalación y planes de mejora conservan exclusivamente los años de resolución publicados. Solicitudes no significa incorporaciones efectivas.</div>`;}
  function renderLivestock(host){const m=I[state.indicator],value=aggregate(state.indicator,state.category,state.period),reference=region(state.indicator,state.category,state.period);host.innerHTML=`<div class="primary-kpis">${kpi(indicatorName(state.indicator),format(value,m.u),`${selectedLabel()} · ${state.period}`)}${kpi('Asturias',format(reference,m.u),categoryLabel(state.indicator,state.category))}</div><div class="note-strip">Las especies se presentan por separado. No se construye una composición porcentual sumando cabezas de especies distintas y no se publica porcino municipal.</div>`;}
  function renderBovine(host){const m=I[state.indicator],value=aggregate(state.indicator,state.category,state.period),reference=region(state.indicator,state.category,state.period);host.innerHTML=`<div class="primary-kpis">${kpi(indicatorName(state.indicator),format(value,m.u),`${selectedLabel()} · ${state.period}`)}${kpi('Asturias',format(reference,m.u),categoryLabel(state.indicator,state.category))}</div>${state.indicator.startsWith('milk_')?'<div class="note-strip rupture-note"><strong>Ruptura temporal:</strong> hasta 2021, campaña abril–marzo; desde 2022, año natural.</div>':'<div class="note-strip">La aptitud bovina conserva las clasificaciones y rupturas documentadas en la fuente.</div>'}`;}
  function renderForest(host){const id=state.indicator,period=state.period;let rolling=null;if(id.startsWith('fire_')&&/^\d{4}$/.test(period)){const values=Array.from({length:5},(_,i)=>aggregate('fire_area',firstCat('fire_area'),String(+period-i)));rolling=values.every(v=>v!=null)?values.reduce((a,b)=>a+b,0):null;}const forestCat=categoryId('forest_land_use_area','Terreno forestal - Total'),totalCat=categoryId('forest_land_use_area','TOTAL SUPERFICIE'),forestPeriod=id==='forest_land_use_area'?period:latest('forest_land_use_area'),forest=aggregate('forest_land_use_area',forestCat,forestPeriod),total=aggregate('forest_land_use_area',totalCat,forestPeriod),share=forest!=null&&total>0?forest/total*100:null;host.innerHTML=`<div class="primary-kpis">${kpi(I[id].n,format(aggregate(id,state.category,period),I[id].u),`${selectedLabel()} · ${period}`)}${kpi('% de superficie forestal',format(share,'%'),`Usos del suelo · ${forestPeriod}`)}${kpi('Acumulado incendios 5 años',format(rolling,'ha'),rolling==null?'Requiere cinco años observados':`${+period-4}–${period}`)}${kpi('Último uso forestal',forestPeriod,'La serie no se prolonga')}</div><div class="note-strip">Usos forestales hasta 2018. Para incendios, el mapa usa el acumulado móvil de cinco años cuando todos sus componentes están disponibles.</div>`;}
  function renderCuts(host){const id='forest_cuts',year=state.period&&I[id].p.includes(state.period)?state.period:latest(id),cut=aggregate(id,state.category,year),forestCat=categoryId('forest_land_use_area','Terreno forestal - Total'),forest=aggregate('forest_land_use_area',forestCat,year),intensity=cut!=null&&forest>0?cut/forest:null;host.innerHTML=`<div class="feature-card"><div class="card-title"><h3>Composición de cortas</h3><span>${year}</span></div>${compositionBar(id,year,[...state.selected],selectedLabel())}</div><div class="primary-kpis">${kpi('Madera cortada',format(cut,'m³'),categoryLabel(id,state.category))}${kpi('Intensidad de aprovechamiento',format(intensity,'m³/ha forestal'),'Solo años temporalmente compatibles')}</div><div class="note-strip"><strong>Último dato municipal disponible: 2018.</strong> La intensidad no se interpreta como productividad ni sostenibilidad.</div>`;host.querySelectorAll('[data-cat]').forEach(button=>button.addEventListener('click',()=>{state.category=button.dataset.cat;syncControls();render();}));}
  function renderFleet(host){const m=I.fishing_vessels,value=aggregate('fishing_vessels',state.category,state.period),reference=region('fishing_vessels',state.category,state.period);host.innerHTML=`<div class="primary-kpis">${kpi('Embarcaciones',format(value,m.u),`${selectedLabel()} · ${state.period}`)}${kpi('Asturias',format(reference,m.u),categoryLabel('fishing_vessels',state.category))}</div><div class="note-strip">La flota se asigna por puerto base. Los concejos sin puerto se muestran como No aplicable, nunca como cero.</div>`;}
  function commonPeriod(ids){const sets=ids.map(id=>new Set(I[id].p));return [...sets[0]].filter(p=>sets.every(s=>s.has(p))).at(-1);}
  function renderFishing(host){if([...state.selected].every(code=>dataset(state.indicator).na.has(codeIndex[code]))){host.innerHTML='<div class="note-strip"><strong>No aplicable.</strong> La selección no tiene puerto, lonja o cofradía en esta fuente. No se interpreta como un valor cero.</div>';return;}const cat=state.category,weightPeriod=I.fish_weight.p.includes(state.period)?state.period:latest('fish_weight'),common=I.fishing_vessels.p.includes(weightPeriod)?weightPeriod:commonPeriod(['fish_weight','fish_value','fishing_vessels']),weightCat=I.fish_weight.c.some(x=>x[0]===cat)?cat:categoryId('fish_weight','Total'),totalFish=categoryId('fish_weight','Total'),totalValue=categoryId('fish_value','Total'),vesselCat=categoryId('fishing_vessels','Número de embarcaciones'),weight=aggregate('fish_weight',weightCat,weightPeriod),value=aggregate('fish_value',I.fish_value.c.some(x=>x[0]===weightCat)?weightCat:totalValue,weightPeriod),w=aggregate('fish_weight',totalFish,common),val=aggregate('fish_value',totalValue,common),boats=aggregate('fishing_vessels',vesselCat,common);host.innerHTML=`<div class="primary-kpis">${kpi('Peso subastado',format(weight,'kg'),`${categoryLabel('fish_weight',weightCat)} · ${weightPeriod}`)}${kpi('Valor subastado',format(value,'€'),`${categoryLabel('fish_weight',weightCat)} · ${weightPeriod}`)}${kpi('Precio medio',format(weight>0&&value!=null?value/weight:null,'€/kg'),'Mismo periodo y especie')}${kpi('Toneladas por embarcación',format(w!=null&&boats>0?w/1000/boats:null,'t/embarcación'),`Totales · ${common||'sin dato'}`)}${kpi('Valor por embarcación',format(val!=null&&boats>0?val/boats:null,'€/embarcación'),`Totales · ${common||'sin dato'}`)}</div><div class="note-strip">Los datos se asignan al concejo de la lonja o cofradía según la tabla documentada. En concejos sin puerto o lonja el estado es <strong>No aplicable</strong>, nunca cero.</div>`;}
  function industrialTotal(period,selection){const id='sector_employment',industrial=['industrias extractivas','alimentacion, bebidas y tabaco','otras industrias manufactureras','metalurgia y productos metalicos','industria transformadora de los metales','energia electrica, gas, agua y saneamiento'];const values=industrial.map(label=>{const cat=categoryId(id,label);return cat?aggregate(id,cat,period,selection):null;});return values.every(Number.isFinite)?values.reduce((a,b)=>a+b,0):null;}
  function renderAgrofood(host){const id=state.indicator,m=I[id],value=aggregate(id,state.category,state.period),reference=m.ref?region(id,state.category,state.period):null;let extra='';if(id==='sector_employment'){const food=categoryId(id,'Alimentación, bebidas y tabaco'),total=categoryId(id,'Total'),employment=aggregate(id,food,state.period),industry=industrialTotal(state.period,[...state.selected]),all=aggregate(id,total,state.period),regEmp=region(id,food,state.period),regAll=region(id,total,state.period),special=employment!=null&&all>0&&regEmp!=null&&regAll>0?(employment/all)/(regEmp/regAll):null;extra=kpi('% del empleo industrial',format(employment!=null&&industry>0?employment/industry*100:null,'%'),'Ratio recalculado')+kpi('Especialización agroindustrial',format(special,''),'1 = mismo peso que Asturias');}host.innerHTML=`<div class="primary-kpis">${kpi(indicatorName(id),format(value,m.u),`${selectedLabel()} · ${state.period}`)}${m.ref?kpi('Asturias',format(reference,m.u),`Referencia oficial · ${state.period}`):''}${extra}</div><div class="note-strip">La ruptura CNAE permanece documentada. Las ayudas sin total Asturias homogéneo no generan cuota ni donut.</div>`;}

  function renderMap(){
    const id=state.indicator,m=I[id],cat=state.category,period=state.period,host=el('primary-map');
    let mapUnit=m.u,mapTitle=m.c.length>1?`${m.n} · ${categoryLabel(id,cat)}`:m.n,mapPeriod=period;
    const mapDatum=code=>state.block==='agriculture'?agriculture.datum(code):pattern.datum(code);
    if(state.block==='agriculture'&&agriculture.categories().length>1)mapTitle=m.n+' · '+agriculture.categories().length+(state.sub==='renewal'?(state.renewalChapter==='improvement'?' tipos de actuación':' líneas PAC'):' categorías');
    let getDatum=mapDatum;
    if(state.sub==='fires'&&id==='fire_area'&&/^\d{4}$/.test(period)){mapUnit='ha';mapTitle='Superficie quemada acumulada 5 años';mapPeriod=`${+period-4}–${period}`;getDatum=code=>{const values=Array.from({length:5},(_,i)=>raw('fire_area',firstCat('fire_area'),code,String(+period-i)));return {value:values.every(v=>v!=null)?values.reduce((a,b)=>a+b,0):null,status:values.every(v=>v!=null)?'observado':'sin_dato'};};}
    const mapRows=new Map(municipalCodes.map(code=>[code,getDatum(code)])),values=[...mapRows.values()].filter(row=>row.status==='observado').map(row=>row.value).filter(Number.isFinite),scale=mapScale(values),hasSelection=state.selected.size<municipalCodes.length;
    host.innerHTML=`<svg viewBox="${MAP.viewBox}" role="img" aria-label="Mapa de ${esc(mapTitle)}"><defs><pattern id="na-pattern-${embedded?'production':'main'}" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#959b9c"/><path d="M0 7L7 0" stroke="#747b7c"/></pattern></defs>${MAP.paths.map(path=>{const datum=mapRows.get(path.code)||getDatum(path.code),display=datum.status==='no_aplicable'?'No aplicable':datum.status==='sin_dato'?'Sin dato':format(datum.value,mapUnit),fill=datum.status==='no_aplicable'?`url(#na-pattern-${embedded?'production':'main'})`:datum.status==='sin_dato'?'#d8ddda':datum.value===0?'#f9fbf8':scale.color(datum.value),selected=state.selected.has(path.code),classes=[selected?'selected':'',hasSelection&&!selected?'dimmed':''].filter(Boolean).join(' ');return `<path tabindex="0" role="button" aria-label="${esc(names[path.code])}: ${display}" aria-pressed="${selected}" data-code="${path.code}" data-tooltip="${esc(`${names[path.code]}|${mapTitle}|${mapPeriod}|${display}`)}" class="${classes}" d="${path.d}" transform="${path.transform||''}" fill="${fill}"><title>${esc(names[path.code])}: ${display}</title></path>`;}).join('')}</svg>`;
    host.querySelectorAll('path[data-code]').forEach(path=>{path.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();path.dispatchEvent(new MouseEvent('click',{bubbles:true,ctrlKey:event.ctrlKey,shiftKey:event.shiftKey}));document.querySelector(`#primary-map path[data-code="${path.dataset.code}"]`)?.focus();}});path.addEventListener('click',event=>{const code=path.dataset.code;if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(code)?state.selected.delete(code):state.selected.add(code);}else state.selected=new Set([code]);syncMunicipalityChecks();render();});});
    const rows=[...mapRows.values()],rangeLegend=scale.bands.map(band=>`<div class="legend-row"><i class="legend-swatch" style="background:${band.color}"></i><span>${esc(band.label)}</span></div>`).join(''),stateLegend=`${rows.some(row=>row.status==='observado'&&row.value===0)?'<div class="legend-row"><i class="legend-swatch legend-zero"></i><span>Cero observado</span></div>':''}${rows.some(row=>row.status==='sin_dato')?'<div class="legend-row"><i class="legend-swatch legend-missing"></i><span>Sin dato</span></div>':''}${rows.some(row=>row.status==='no_aplicable')?'<div class="legend-row"><i class="legend-swatch legend-na"></i><span>No aplicable</span></div>':''}`;
    el('primary-legend').innerHTML=`<div class="legend-title">Unidad: ${esc(mapUnit)}<br><span>${esc(mapPeriod)}</span></div>${rangeLegend}${stateLegend}`;
    el('primary-map-title').textContent=mapTitle;el('primary-map-period').textContent=mapPeriod;
  }
  function renderTrend(){
    const id=state.indicator,m=I[id],series=lineData(id,state.category),periods=displayPeriods(id);
    const discrete=id.startsWith('census_')||id.startsWith('young_')||id.startsWith('farm_improvement')||id.startsWith('agriculture_');
    const host=el('primary-trend');
    host.innerHTML=(discrete?miniBars(periods.map(period=>({label:period,value:aggregate(id,state.category,period)})),m.u):lineChart(series,m.u,m.n))+
      '<details class="series-detail"><summary>Ver valores de la serie</summary>'+periods.map(period=>'<div>'+esc(period)+': '+esc(format(aggregate(id,state.category,period),m.u))+'</div>').join('')+'</details>';
    el('primary-trend-title').textContent=m.n+' · '+categoryLabel(id,state.category);
    el('primary-trend-note').textContent=selectedLabel()+' · '+m.u+' · '+periods[0]+'–'+periods.at(-1)+(id.startsWith('milk_')?' · Ruptura en 2022: campaña → año natural':discrete?' · Observaciones discretas':series.some(x=>x.value==null)?' · Los huecos interrumpen la línea':'');
  }
  function renderTable(){const id=state.indicator,m=I[id],cat=state.category,period=state.period,rows=municipalCodes.map(code=>({code,value:raw(id,cat,code,period),status:status(id,cat,code,period)})).sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity));el('primary-table-unit').textContent=m.u;el('primary-table').innerHTML=`<thead><tr><th>Concejo</th><th>Valor</th><th>Estado</th></tr></thead><tbody>${rows.map(row=>`<tr data-code="${row.code}" class="${state.selected.has(row.code)?'selected-row':''}"><td><button type="button" class="municipality-row-button">${esc(names[row.code])}</button></td><td>${row.status==='no_aplicable'?'—':format(row.value,m.u)}</td><td><span class="data-state ${row.status}">${row.status==='observado'?(row.value===0?'Cero observado':'Observado'):row.status==='no_aplicable'?'No aplicable':'Sin dato'}</span></td></tr>`).join('')}</tbody>`;qa('#primary-table tr[data-code]').forEach(row=>row.addEventListener('click',()=>{state.selected=new Set([row.dataset.code]);syncMunicipalityChecks();render();}));}
  function renderReading(){const m=I[state.indicator],selected=aggregate(state.indicator,state.category,state.period),regional=m.ref?region(state.indicator,state.category,state.period):null,ratio=m.ref&&selected!=null&&regional?selected/regional*100:null;el('primary-reading').innerHTML=`<dl class="reading-list"><div><dt>Selección</dt><dd>${esc(selected==null?selectionStatus(state.indicator,state.category,state.period):format(selected,m.u))}</dd></div><div><dt>Asturias</dt><dd>${m.ref?esc(format(regional,m.u)):'Comparación no válida'}</dd></div>${m.a==='suma'&&ratio!=null?`<div><dt>Peso sobre Asturias</dt><dd>${fmt2.format(ratio)} %</dd></div>`:''}<div><dt>Agregación</dt><dd>${esc(m.a.replaceAll('_',' '))}</dd></div><div><dt>Cobertura</dt><dd>${esc(m.p[0])}–${esc(m.p.at(-1))}</dd></div></dl>`;}
  function renderMethod(indicatorId=state.indicator){const m=I[indicatorId],sourceIds=[m.f,...(m.fs||[])].filter((v,i,a)=>v&&a.indexOf(v)===i),sources=sourceIds.map(id=>UI.sources[id]).filter(Boolean),ruptures=(m.r||[]).map(id=>UI.ruptures[id]).filter(Boolean);el('primary-method-content').innerHTML=`<p class="eyebrow">Fuente y metodología</p><h2>${esc(m.n)}</h2><p>${esc(m.d)}</p><dl class="method-details"><div><dt>Unidad</dt><dd>${esc(m.u)}</dd></div><div><dt>Cobertura</dt><dd>${esc(m.p[0])}–${esc(m.p.at(-1))}</dd></div><div><dt>Actualización</dt><dd>${esc(m.updated||'No indicada')}</dd></div><div><dt>Fuente</dt><dd>${sources.map(s=>s.url?`<a href="${esc(s.url)}">${esc(s.organismo||s.nombre)}</a>`:esc(s.organismo||s.nombre)).join('<br>')||esc(m.f)}</dd></div></dl><h3>Observaciones</h3><p>${esc(m.o||'Sin observaciones adicionales.')}</p>${ruptures.length?`<h3>Rupturas metodológicas</h3>${ruptures.map(r=>`<article class="rupture"><strong>${esc(r.nombre)}</strong><p>${esc(r.descripcion)}</p></article>`).join('')}`:''}`;}
  function render(){
    syncControls();renderMethod();
    if(state.block==='agriculture'){
      pattern.sync();agriculture.sync();renderMap();qa('.primary-method-card .feature-sources').forEach(node=>node.remove());
      if(state.sub!=='crops'&&!(state.sub==='renewal'&&state.renewalChapter==='improvement'))renderTrend();
      agriculture.render();
    }else{
      agriculture.sync();pattern.sync();renderMap();renderFeature();pattern.render();
    }
    tooltip.classList.remove('visible');
  }

  el('primary-method-button').addEventListener('click',()=>{renderMethod();el('primary-method-dialog').showModal();});
  agriculture=window.OBS_AGRICULTURE.create({scope,el,q,qa,embedded,I,UI,state,aggregate,raw,status,region,names,codes:municipalCodes,esc,format,render,compositionBar,lineData,lineChart,renderMethod,indicators:()=>view().indicators,viewLabel:()=>view().label});
  pattern=window.OBS_PRIMARY_PATTERN.create({scope,el,q,qa,I,UI,state,aggregate,raw,status,region,names,codes:municipalCodes,esc,format,render,lineData,lineChart,miniBars,renderMethod,indicators:()=>view().indicators,viewLabel:()=>view().label,indicatorName});
  if(!embedded)setupNavigation();
  setupMunicipalities();setupControls();setupDismissableMenus();
  if(embedded){render();}else{const [hashBlock,hashSub]=(location.hash.slice(1)||'agriculture/crops').split('/');activate(hashBlock,hashSub,false);}
  return {reset:()=>{state.selected=new Set(municipalCodes);state.category=null;state.period=null;agriculture.reset();pattern.reset();render();}};
  }
  mount(primaryScope,rootState);
})();
