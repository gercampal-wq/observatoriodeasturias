(() => {
  'use strict';
  const DATA=window.OBS_ELECTIONS,MAP=window.OBS_MAP,root=document.querySelector('.elections-dashboard');
  if(!DATA||!MAP||!root){document.body.innerHTML='<main class="empty-state">No se encontraron los datos de Elecciones. Ejecute el pipeline.</main>';return;}
  const $=id=>document.getElementById(id),qa=s=>[...document.querySelectorAll(s)];
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const f0=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0}),f1=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}),f2=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
  const codes=DATA.municipalities.map(item=>item.code),names=Object.fromEntries(DATA.municipalities.map(item=>[item.code,item.name]));
  const TYPE_INFO={
    municipales:{label:'Municipales',title:'Elecciones municipales',description:'Participación, candidaturas y concejales por municipio desde 1979.'},
    autonomicas:{label:'Autonómicas',title:'Elecciones autonómicas',description:'Resultados por municipio y por las circunscripciones central, occidental y oriental desde 1983.'},
    congreso:{label:'Generales · Congreso',title:'Elecciones generales · Congreso',description:'Participación y voto al Congreso por municipio desde 1977.'}
  };
  const METRICS=[
    {id:'turnout',label:'Participación',unit:'%',party:false},
    {id:'results',label:'Resultado electoral',unit:'candidatura',party:false},
    {id:'historical',label:'Evolución histórica',unit:'%',party:false,historical:true},
    {id:'comparison_results',label:'Comparar resultados de dos convocatorias',unit:'%',party:false,comparison:true,resultsComparison:true}
  ];
  const SCALE=['#eef5f3','#cfe4df','#99c8bd','#5ca99a','#217b73','#0a4d50'];
  const DEFAULT_FORMATIONS=['psoe','pp','iu','foro','podemos','vox'];
  const state={type:'municipales',election:'',metric:'turnout',party:'',family:'psoe',selected:new Set(codes),circ:'all',compareA:'',compareB:'',years:new Set(),formations:new Set()};

  function typeData(){return DATA.types[state.type];}
  function elections(){return typeData().elections;}
  function election(id=state.election){return elections().find(item=>item.id===id)||elections()[0];}
  function metric(){return METRICS.find(item=>item.id===state.metric)||METRICS[0];}
  function party(item=election()){return item.parties.find(candidate=>candidate.id===state.party)||item.parties[0]||null;}
  function option(value,label,selected){return `<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`;}
  function formationIds(){return Object.keys(DATA.families).filter(id=>id!=='other'&&elections().some(item=>item.parties.some(candidate=>candidate.family===id)));}
  function defaultFormations(){const available=formationIds(),selected=DEFAULT_FORMATIONS.filter(id=>available.includes(id));return new Set([...selected,...available.filter(id=>!selected.includes(id))].slice(0,6));}
  function historicalElections(){return [...elections()].reverse().filter(item=>state.years.has(item.id));}
  function selectedLabel(){return state.selected.size===78?'Todos los municipios':state.selected.size===0?'Ningún municipio':state.selected.size===1?names[[...state.selected][0]]:`${state.selected.size} municipios`;}
  function exactSelection(items){return items.length===state.selected.size&&items.every(code=>state.selected.has(code));}
  function officialCode(){
    if(state.selected.size===78)return '33000';
    if(state.type==='autonomicas')for(const [id,item] of Object.entries(DATA.circumscriptions))if(exactSelection(item.codes))return id;
    return null;
  }
  function representationScope(){
    if(!state.selected.size)return {valid:false,codes:[],label:'Sin municipios seleccionados'};
    if(state.type==='municipales')return {valid:true,codes:state.selected.size===78?['33000']:[...state.selected],label:selectedLabel()};
    if(state.type==='congreso')return state.selected.size===78?{valid:true,codes:['33000'],label:'Circunscripción de Asturias'}:{valid:false,codes:[],label:'Seleccione los 78 municipios de la circunscripción de Asturias'};
    if(state.selected.size===78)return {valid:true,codes:['33000'],label:'Principado de Asturias'};
    const complete=Object.entries(DATA.circumscriptions).filter(([,item])=>item.codes.every(code=>state.selected.has(code))),covered=new Set(complete.flatMap(([,item])=>item.codes)),valid=complete.length>0&&covered.size===state.selected.size&&[...state.selected].every(code=>covered.has(code));
    return valid?{valid:true,codes:complete.map(([id])=>id),label:complete.map(([,item])=>item.label).join(' + ')}:{valid:false,codes:[],label:'Seleccione todos los municipios de una o varias circunscripciones autonómicas'};
  }
  function representationRows(item){
    const scope=representationScope();if(!scope.valid)return {scope,rows:[],total:null};
    const value=candidate=>sum(scope.codes.map(code=>item.values?.['1']?.[candidate.id]?.[code])),rows=item.parties.map(candidate=>({label:candidate.short,value:value(candidate),color:candidate.color})).filter(row=>Number.isFinite(row.value)&&row.value>0).sort((a,b)=>b.value-a.value);
    return {scope,rows,total:sum(rows.map(row=>row.value))};
  }
  function familyRepresentation(item,familyId){
    const scope=representationScope();if(!scope.valid)return null;
    const candidates=item.parties.filter(candidate=>candidate.family===familyId);
    return sum(candidates.flatMap(candidate=>scope.codes.map(code=>item.values?.['1']?.[candidate.id]?.[code])));
  }
  function sum(values){const valid=values.filter(Number.isFinite);return valid.length?valid.reduce((total,value)=>total+value,0):null;}
  function aggregateMap(map){const official=officialCode();if(official&&Number.isFinite(map?.[official]))return map[official];return sum([...state.selected].map(code=>map?.[code]));}
  function participationValue(item,measure){return aggregateMap(Object.fromEntries(Object.entries(item.participation||{}).map(([code,values])=>[code,values?.[measure]])));}
  function partyValue(item,partyId,measure='0'){return aggregateMap(item.values?.[measure]?.[partyId]||{});}
  function partyTotal(item,measure='0'){return aggregateMap(item.total?.[measure]||{});}
  function familyValue(item,familyId,code=null,measure='0'){
    const candidates=item.parties.filter(candidate=>candidate.family===familyId);
    if(code)return sum(candidates.map(candidate=>item.values?.[measure]?.[candidate.id]?.[code]));
    return sum(candidates.map(candidate=>partyValue(item,candidate.id,measure)));
  }
  function familyTotal(item,code=null){return code?item.total?.['0']?.[code]:partyTotal(item,'0');}
  function ratio(numerator,denominator){return Number.isFinite(numerator)&&Number.isFinite(denominator)&&denominator!==0?numerator/denominator*100:null;}
  function turnout(item,code=null){const values=code?item.participation?.[code]:null;return ratio(code?values?.['1']:participationValue(item,'1'),code?values?.['0']:participationValue(item,'0'));}
  function abstention(item,code=null){const values=code?item.participation?.[code]:null;return ratio(code?values?.['5']:participationValue(item,'5'),code?values?.['0']:participationValue(item,'0'));}
  function winner(item,code=null){
    const rows=item.parties.map(candidate=>({party:candidate,value:code?item.values?.['0']?.[candidate.id]?.[code]:partyValue(item,candidate.id)})).filter(row=>Number.isFinite(row.value));
    return rows.sort((a,b)=>b.value-a.value)[0]||null;
  }
  function familyShare(item,familyId,code=null){return ratio(familyValue(item,familyId,code),familyTotal(item,code));}
  function metricValue(item,code=null,metricId=state.metric){
    if(metricId==='turnout')return turnout(item,code);
    if(metricId==='results')return winner(item,code);
    const selectedParty=party(item);
    if(metricId==='party_share')return selectedParty?ratio(code?item.values?.['0']?.[selectedParty.id]?.[code]:partyValue(item,selectedParty.id),code?item.total?.['0']?.[code]:partyTotal(item)):null;
    if(metricId==='electorate_support')return selectedParty?ratio(code?item.values?.['0']?.[selectedParty.id]?.[code]:partyValue(item,selectedParty.id),code?item.participation?.[code]?.['0']:participationValue(item,'0')):null;
    if(metricId==='representatives')return selectedParty?(code?item.values?.['1']?.[selectedParty.id]?.[code]:partyValue(item,selectedParty.id,'1')):null;
    if(metricId==='comparison_family')return familyShare(item,state.family,code);
    return null;
  }
  function comparisonValue(code=null){const a=election(state.compareA),b=election(state.compareB),base=state.metric==='comparison_turnout'?'turnout':'comparison_family',av=metricValue(a,code,base),bv=metricValue(b,code,base);return Number.isFinite(av)&&Number.isFinite(bv)?bv-av:null;}
  function display(value,unit=metric().unit){
    if(state.metric==='results'&&value&&typeof value==='object')return value?.party?.short||'—';
    if(!Number.isFinite(value))return '—';
    if(unit==='%'||unit==='puntos porcentuales')return `${f1.format(value)}${unit==='%'?' %':' pp'}`;
    return `${f0.format(value)}${unit&&unit!=='candidatura'?` ${unit}`:''}`;
  }

  function resetType(type){
    state.type=type;state.metric='turnout';state.circ='all';state.selected=new Set(codes);
    state.election=typeData().elections[0].id;state.compareB=state.election;state.compareA=typeData().elections[Math.min(1,typeData().elections.length-1)].id;
    state.party=election().parties[0]?.id||'';state.family=party()?.family||'psoe';state.years=new Set(elections().map(item=>item.id));state.formations=defaultFormations();
  }
  function ensureState(){
    const items=elections();if(!items.some(item=>item.id===state.election))state.election=items[0].id;
    if(!items.some(item=>item.id===state.compareB))state.compareB=items[0].id;
    if(!items.some(item=>item.id===state.compareA))state.compareA=items[Math.min(1,items.length-1)].id;
    const current=election();if(!current.parties.some(item=>item.id===state.party))state.party=current.parties[0]?.id||'';
    if(!DATA.families[state.family])state.family=party()?.family||'psoe';
    const validYears=new Set(items.map(item=>item.id));state.years=new Set([...state.years].filter(id=>validYears.has(id)));
    const validFormations=new Set(formationIds());state.formations=new Set([...state.formations].filter(id=>validFormations.has(id)));
  }

  function renderNavigation(){
    $('elections-tabs').innerHTML=Object.entries(TYPE_INFO).map(([id,item])=>`<button type="button" data-type="${id}" class="${state.type===id?'active':''}" ${state.type===id?'aria-current="page"':''}>${esc(item.label)}</button>`).join('')+'<button type="button" data-methodology>Metodología</button>';
    $('elections-tabs').onclick=event=>{if(event.target.closest('[data-methodology]')){renderMethod();$('elections-method-dialog').showModal();return;}const button=event.target.closest('[data-type]');if(!button)return;resetType(button.dataset.type);history.replaceState(null,'',`#${state.type}`);render();};
  }
  function checkboxList(){
    $('elections-territories-list').innerHTML=DATA.municipalities.map(item=>`<label data-name="${esc(norm(item.name))}"><input type="checkbox" name="elections-municipalities" value="${item.code}" ${state.selected.has(item.code)?'checked':''}><span>${esc(item.name)}</span></label>`).join('');
    $('elections-territories-summary').textContent=selectedLabel();
    $('elections-years-list').innerHTML=[...elections()].reverse().map(item=>`<label><input type="checkbox" name="elections-years" value="${item.id}" ${state.years.has(item.id)?'checked':''}><span>${esc(item.label)}</span></label>`).join('');
    $('elections-years-summary').textContent=state.years.size===elections().length?'Todas':`${state.years.size} seleccionadas`;
    $('elections-formations-list').innerHTML=formationIds().map(id=>`<label><input type="checkbox" name="elections-formations" value="${id}" ${state.formations.has(id)?'checked':''}><span>${esc(DATA.families[id].label)}</span></label>`).join('');
    $('elections-formations-summary').textContent=`${state.formations.size} seleccionadas`;
  }
  function renderControls(){
    ensureState();const current=election(),isComparison=metric().comparison,isHistorical=metric().historical;
    $('elections-election').closest('label').hidden=isComparison||isHistorical;
    $('elections-election').innerHTML=elections().map(item=>option(item.id,item.label,state.election)).join('');
    $('elections-comparison-a-wrap').hidden=!isComparison;$('elections-comparison-b-wrap').hidden=!isComparison;
    $('elections-filter-years').hidden=!isHistorical;$('elections-filter-formations').hidden=!isHistorical;
    $('elections-comparison-a').innerHTML=elections().map(item=>option(item.id,item.label,state.compareA)).join('');
    $('elections-comparison-b').innerHTML=elections().map(item=>option(item.id,item.label,state.compareB)).join('');
    const circ=$('elections-circ-wrap');circ.hidden=state.type!=='autonomicas';
    if(state.type==='autonomicas')$('elections-circ').innerHTML=option('all','Todos los municipios',state.circ)+Object.entries(DATA.circumscriptions).map(([id,item])=>option(id,item.label,state.circ)).join('');
    $('elections-party-wrap').hidden=isHistorical||!metric().party||metric().family;$('elections-family-wrap').hidden=isHistorical||!metric().family;
    $('elections-party').innerHTML=current.parties.map(item=>option(item.id,item.label,state.party)).join('');
    $('elections-family').innerHTML=Object.entries(DATA.families).filter(([id])=>id!=='other').map(([id,item])=>option(id,item.label,state.family)).join('');
    $('elections-metric').innerHTML=METRICS.map(item=>option(item.id,item.label,state.metric)).join('');
    $('elections-scope-badge').textContent=selectedLabel();
    $('elections-filter-summary').textContent=isHistorical?'Convocatorias, territorio y formaciones':isComparison?'Convocatorias y territorio':'Convocatoria y territorio';
    $('elections-filter-note').textContent=isHistorical?'Se muestran por defecto seis formaciones relevantes. Seleccione en los filtros las convocatorias y formaciones que quiera comparar.':'Haz clic en el mapa para elegir un municipio. Usa Ctrl, Cmd o Mayús para seleccionar varios.';
  }

  function kpi(label,value,detail){return `<article class="primary-kpi"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(detail)}</small></article>`;}
  function renderKpis(){
    const item=metric().comparison?election(state.compareB):election(),census=participationValue(item,'0'),voters=participationValue(item,'1'),valid=participationValue(item,'2'),blank=participationValue(item,'3'),nullVotes=participationValue(item,'4');
    if(state.metric==='comparison_results'){
      const cards=[];[election(state.compareA),election(state.compareB)].forEach(current=>{const currentCensus=participationValue(current,'0'),currentVoters=participationValue(current,'1'),currentBlank=participationValue(current,'3'),currentNull=participationValue(current,'4'),year=current.year;cards.push(kpi(`Censo electoral · ${year}`,Number.isFinite(currentCensus)?f0.format(currentCensus):'—',current.label),kpi(`Participación · ${year}`,display(ratio(currentVoters,currentCensus),'%'),Number.isFinite(currentVoters)?`${f0.format(currentVoters)} votos emitidos`:'Sin dato'),kpi(`Blancos y nulos · ${year}`,Number.isFinite(currentBlank)||Number.isFinite(currentNull)?f0.format((currentBlank||0)+(currentNull||0)):'—',current.label));});
      $('elections-kpis').innerHTML=cards.join('');return;
    }
    const lead=winner(item),cards=[
      kpi('Censo electoral',Number.isFinite(census)?f0.format(census):'—',selectedLabel()),
      kpi('Participación',display(ratio(voters,census),'%'),Number.isFinite(voters)?`${f0.format(voters)} votos emitidos`:'Sin dato')
    ];
    if(state.metric!=='turnout')cards.push(kpi('Candidatura más votada',lead?.party?.short||'—',lead?`${f0.format(lead.value)} votos · ${display(ratio(lead.value,partyTotal(item)),'%')}`:'Resultados no disponibles'));
    cards.push(kpi('Blancos y nulos',Number.isFinite(blank)||Number.isFinite(nullVotes)?f0.format((blank||0)+(nullVotes||0)):'—',Number.isFinite(valid)?`${f0.format(valid)} votos a candidaturas`:'Sin dato'));
    if(metric().comparison){const delta=comparisonValue();cards[1]=kpi(metric().label,display(delta,'puntos porcentuales'),`${election(state.compareA).label} → ${election(state.compareB).label}`);}
    $('elections-kpis').innerHTML=cards.join('');
  }

  function renderLayout(){
    const participation=state.metric==='turnout',results=state.metric==='results',historical=state.metric==='historical',comparisonResults=state.metric==='comparison_results',overview=$('elections-overview'),donuts=$('elections-donuts'),lower=$('elections-lower'),ranking=$('elections-ranking-card'),representationTrend=$('elections-representation-trend-card'),resultCard=$('elections-results-card'),turnoutCard=$('elections-turnout-card'),electorateCard=$('elections-electorate-card');
    donuts.append(turnoutCard,resultCard,electorateCard);lower.append($('elections-trend-card'),ranking,representationTrend);
    root.classList.toggle('participation-layout',participation);root.classList.toggle('results-layout',results);root.classList.toggle('historical-layout',historical);root.classList.toggle('comparison-results-layout',comparisonResults);
    $('elections-kpis').hidden=historical;overview.hidden=historical||comparisonResults;donuts.hidden=historical||comparisonResults;lower.hidden=results||comparisonResults;$('elections-comparison-results').hidden=!comparisonResults;
    $('elections-table-card').hidden=participation||results;
    resultCard.hidden=participation;
    electorateCard.hidden=!results;
    representationTrend.hidden=!historical;
    if(participation)overview.append(ranking);
    if(results)overview.append(turnoutCard);
  }

  function niceStep(range,target=6){if(!Number.isFinite(range)||range<=0)return 1;const rough=range/target,power=10**Math.floor(Math.log10(rough)),scaled=rough/power;return (scaled<=1?1:scaled<=2?2:scaled<=5?5:10)*power;}
  function continuousScale(values,diverging=false){
    const valid=values.filter(Number.isFinite);if(!valid.length)return {color:()=>SCALE[0],bands:[]};
    if(diverging){const max=Math.max(...valid.map(Math.abs),1);const colors=['#9b3b45','#d98a8f','#f1d8d8','#d8e9e3','#79b6a7','#176f69'];return {color:value=>colors[Math.min(5,Math.max(0,Math.floor((value+max)/(2*max)*6)))],bands:[{color:colors[0],label:`≤ −${f1.format(max*.66)} pp`},{color:colors[2],label:'Descenso / estable'},{color:colors[3],label:'Estable / aumento'},{color:colors[5],label:`≥ ${f1.format(max*.66)} pp`} ]};}
    const min=Math.min(...valid),max=Math.max(...valid),span=max-min||1,step=niceStep(span,5);return {color:value=>SCALE[Math.min(5,Math.max(0,Math.floor((value-min)/span*6)))],bands:SCALE.map((color,index)=>({color,label:index===0?`≤ ${f1.format(min+span/6)}`:index===5?`> ${f1.format(min+span*5/6)}`:`${f1.format(min+span*index/6)}–${f1.format(min+span*(index+1)/6)}`}))};
  }
  function rowValue(code){return metric().comparison?comparisonValue(code):metricValue(election(),code);}
  function municipalRows(){return codes.map(code=>({code,value:rowValue(code)})).sort((a,b)=>state.metric==='results'?String(a.value?.party?.short||'').localeCompare(String(b.value?.party?.short||''),'es'):(b.value??-Infinity)-(a.value??-Infinity));}
  function renderMap(){
    const rows=municipalRows(),isWinner=state.metric==='results',scale=continuousScale(rows.map(row=>typeof row.value==='number'?row.value:null),metric().comparison),partial=state.selected.size<78,item=metric().comparison?election(state.compareB):election();
    $('elections-map').innerHTML=`<svg viewBox="${MAP.viewBox}" role="img" aria-label="Mapa electoral municipal"><defs><pattern id="elections-missing" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#e0e1df"/><path d="M0 7L7 0" stroke="#a9aaa8"/></pattern></defs>${MAP.paths.map(path=>{const value=rowValue(path.code),selected=state.selected.has(path.code),fill=isWinner?(value?.party?.color||'url(#elections-missing)'):(Number.isFinite(value)?scale.color(value):'url(#elections-missing)'),shown=display(value),tooltip=`${names[path.code]}|${metric().label}|${item.label}|${shown}`;return `<path data-code="${path.code}" tabindex="0" role="button" aria-pressed="${selected}" class="${selected?'selected':''} ${partial&&!selected?'dimmed':''}" data-tooltip="${esc(tooltip)}" d="${path.d}" transform="${path.transform||''}" fill="${fill}"><title>${esc(names[path.code])}: ${esc(shown)}</title></path>`;}).join('')}</svg>`;
    const choose=(event,path)=>{const code=path.dataset.code;if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(code)?state.selected.delete(code):state.selected.add(code);}else state.selected=new Set([code]);state.circ='custom';render();};
    qa('#elections-map path[data-code]').forEach(path=>{path.addEventListener('click',event=>choose(event,path));path.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();choose(event,path);}});});
    if(isWinner){const parties=[...new Map(rows.map(row=>row.value?.party).filter(Boolean).map(p=>[p.id,p])).values()];$('elections-legend').innerHTML=`<div class="legend-title">Candidatura ganadora<br><span>${esc(item.label)}</span></div>${parties.map(p=>`<div class="legend-row"><i class="legend-swatch" style="background:${p.color}"></i><span>${esc(p.short)}</span></div>`).join('')}<div class="legend-row"><i class="legend-swatch legend-missing"></i><span>Sin resultado</span></div>`;}
    else $('elections-legend').innerHTML=`<div class="legend-title">${esc(metric().unit)}<br><span>${esc(item.label)}</span></div>${scale.bands.map(b=>`<div class="legend-row"><i class="legend-swatch" style="background:${b.color}"></i><span>${esc(b.label)}</span></div>`).join('')}<div class="legend-row"><i class="legend-swatch legend-missing"></i><span>Sin dato</span></div>`;
    $('elections-map-title').textContent=isWinner?'Candidatura más votada':metric().label;$('elections-map-period').textContent=item.label;
  }
  function renderComparisonWinnerMap(item,suffix){
    const host=$(`elections-compare-map-${suffix}`),legend=$(`elections-compare-legend-${suffix}`),rows=codes.map(code=>({code,value:winner(item,code)})),partial=state.selected.size<78,parties=[...new Map(rows.map(row=>row.value?.party).filter(Boolean).map(candidate=>[candidate.id,candidate])).values()];
    host.innerHTML=`<svg viewBox="${MAP.viewBox}" role="img" aria-label="Candidatura más votada en ${esc(item.label)}"><defs><pattern id="elections-compare-missing-${suffix}" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#e0e1df"/><path d="M0 7L7 0" stroke="#a9aaa8"/></pattern></defs>${MAP.paths.map(path=>{const result=rows.find(row=>row.code===path.code)?.value,selected=state.selected.has(path.code),shown=result?.party?.short||'—';return `<path data-code="${path.code}" tabindex="0" role="button" aria-pressed="${selected}" class="${selected?'selected':''} ${partial&&!selected?'dimmed':''}" data-tooltip="${esc(`${names[path.code]}|Candidatura más votada|${item.label}|${shown}`)}" d="${path.d}" transform="${path.transform||''}" fill="${result?.party?.color||`url(#elections-compare-missing-${suffix})`}"><title>${esc(names[path.code])}: ${esc(shown)}</title></path>`;}).join('')}</svg>`;
    legend.innerHTML=`<div class="legend-title">Candidatura ganadora<br><span>${esc(item.label)}</span></div>${parties.map(candidate=>`<div class="legend-row"><i class="legend-swatch" style="background:${candidate.color}"></i><span>${esc(candidate.short)}</span></div>`).join('')}<div class="legend-row"><i class="legend-swatch legend-missing"></i><span>Sin resultado</span></div>`;
    const choose=(event,path)=>{const code=path.dataset.code;if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(code)?state.selected.delete(code):state.selected.add(code);}else state.selected=new Set([code]);state.circ='custom';render();};qa(`#elections-compare-map-${suffix} path[data-code]`).forEach(path=>{path.addEventListener('click',event=>choose(event,path));path.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();choose(event,path);}});});
    $(`elections-compare-map-${suffix}-title`).textContent=`Candidatura más votada · ${item.year}`;$(`elections-compare-map-${suffix}-note`).textContent=item.label;
  }
  function renderTable(){
    const rows=municipalRows();$('elections-table-unit').textContent=metric().unit;
    if(metric().comparison){$('elections-table').innerHTML=`<thead><tr><th>Municipio</th><th>${esc(election(state.compareA).year)}</th><th>${esc(election(state.compareB).year)}</th><th>Diferencia</th></tr></thead><tbody>${rows.map(row=>{const a=metricValue(election(state.compareA),row.code,state.metric==='comparison_turnout'?'turnout':'comparison_family'),b=metricValue(election(state.compareB),row.code,state.metric==='comparison_turnout'?'turnout':'comparison_family');return `<tr data-code="${row.code}" class="${state.selected.has(row.code)?'selected-row':''}"><td><button type="button" class="municipality-row-button">${esc(names[row.code])}</button></td><td>${esc(display(a,'%'))}</td><td>${esc(display(b,'%'))}</td><td>${esc(display(row.value,'puntos porcentuales'))}</td></tr>`;}).join('')}</tbody>`;}
    else $('elections-table').innerHTML=`<thead><tr><th>Municipio</th><th>Valor</th></tr></thead><tbody>${rows.map(row=>`<tr data-code="${row.code}" class="${state.selected.has(row.code)?'selected-row':''}"><td><button type="button" class="municipality-row-button">${esc(names[row.code])}</button></td><td>${esc(display(row.value))}</td></tr>`).join('')}</tbody>`;
    qa('#elections-table tr[data-code]').forEach(row=>row.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(row.dataset.code)?state.selected.delete(row.dataset.code):state.selected.add(row.dataset.code);}else state.selected=new Set([row.dataset.code]);state.circ='custom';render();}));
  }

  function donut(parts,center,sub,showCount=false){
    const valid=parts.filter(item=>Number.isFinite(item.value)&&item.value>0),total=sum(valid.map(item=>item.value));if(!total)return '<div class="empty-state">Sin datos para esta selección.</div>';
    let offset=0;const radius=62,circ=2*Math.PI*radius,segments=valid.map(item=>{const length=item.value/total*circ,start=offset;offset+=length;return `<circle cx="90" cy="90" r="${radius}" fill="none" stroke="${item.color}" stroke-width="28" stroke-dasharray="${length} ${circ-length}" stroke-dashoffset="${-start}" data-tooltip="${esc(`${item.label}|${f0.format(item.value)}|${f1.format(item.value/total*100)} %`)}"></circle>`;}).join('');
    return `<div class="elections-donut"><svg viewBox="0 0 180 180" role="img" aria-label="${esc(sub)}"><g transform="rotate(-90 90 90)">${segments}</g><text x="90" y="85" text-anchor="middle" class="donut-value">${esc(center)}</text><text x="90" y="105" text-anchor="middle" class="donut-sub">${esc(sub)}</text></svg><div class="elections-donut-legend">${valid.map(item=>`<div><i style="background:${item.color}"></i><span>${esc(item.label)}</span><strong>${showCount?`${f0.format(item.value)} · `:''}${f1.format(item.value/total*100)} %</strong></div>`).join('')}</div></div>`;
  }
  function candidateRows(item,normalizeToOfficial=false){
    const rows=item.parties.map(candidate=>({label:candidate.short,value:partyValue(item,candidate.id),color:candidate.color})).filter(row=>Number.isFinite(row.value)&&row.value>0).sort((a,b)=>b.value-a.value),official=partyTotal(item),rawTotal=sum(rows.map(row=>row.value)),factor=normalizeToOfficial&&Number.isFinite(official)&&rawTotal?official/rawTotal:1;
    return rows.map(row=>({...row,value:row.value*factor}));
  }
  function condensedRows(rows,limit=6){const top=rows.slice(0,limit),rest=sum(rows.slice(limit).map(row=>row.value));if(rest)top.push({label:'Otras',value:rest,color:'#aab2b7'});return top;}
  function turnoutDonut(item){const census=participationValue(item,'0'),voters=participationValue(item,'1'),abst=participationValue(item,'5');return donut([{label:'Participación',value:voters,color:'#176f69'},{label:'Abstención',value:abst,color:'#d8dedc'}],display(ratio(voters,census),'%'),'participación');}
  function votesDonut(item){return donut(condensedRows(candidateRows(item)),Number.isFinite(partyTotal(item))?f0.format(partyTotal(item)):'—','votos a candidaturas');}
  function electorateDonut(item){
    const census=participationValue(item,'0'),blank=participationValue(item,'3'),nullVotes=participationValue(item,'4'),abst=participationValue(item,'5'),parts=condensedRows(candidateRows(item,true));
    if(Number.isFinite(blank)||Number.isFinite(nullVotes))parts.push({label:'Blancos y nulos',value:(blank||0)+(nullVotes||0),color:'#88949a'});if(Number.isFinite(abst))parts.push({label:'Abstención',value:abst,color:'#d8dedc'});
    return donut(parts,Number.isFinite(census)?f0.format(census):'—','electores');
  }
  function renderDonuts(){
    const item=metric().comparison?election(state.compareB):election();
    $('elections-results-donut').innerHTML=votesDonut(item);$('elections-results-note').textContent=state.selected.size===78?'Asturias':selectedLabel();
    $('elections-results-title').textContent='Resultados · porcentaje de votos';
    if(state.metric==='results'){
      const representation=representationRows(item),label=state.type==='municipales'?'concejales':'diputados';
      $('elections-turnout-title').textContent=state.type==='municipales'?'Concejales':'Diputados';$('elections-turnout-note').textContent=representation.scope.label;
      $('elections-turnout-donut').innerHTML=representation.scope.valid?donut(representation.rows,Number.isFinite(representation.total)?f0.format(representation.total):'—',label,true):`<div class="empty-state">${esc(representation.scope.label)} para consultar la distribución de ${label}.</div>`;
      $('elections-electorate-donut').innerHTML=electorateDonut(item);$('elections-electorate-note').textContent=item.label;
      return;
    }
    $('elections-turnout-title').textContent='Participación';$('elections-turnout-donut').innerHTML=turnoutDonut(item);
    $('elections-turnout-note').textContent=item.label;
  }
  function renderComparisonResults(){
    if(state.metric!=='comparison_results')return;
    const a=election(state.compareA),b=election(state.compareB),representationLabel=state.type==='municipales'?'Concejales':'Diputados';
    renderComparisonWinnerMap(a,'a');renderComparisonWinnerMap(b,'b');
    [['a',a],['b',b]].forEach(([suffix,item])=>{
      $(`elections-compare-turnout-${suffix}-title`).textContent=`Participación · ${item.year}`;$(`elections-compare-turnout-${suffix}-note`).textContent=item.label;$(`elections-compare-turnout-${suffix}`).innerHTML=turnoutDonut(item);
      $(`elections-compare-votes-${suffix}-title`).textContent=`Porcentaje de votos · ${item.year}`;$(`elections-compare-votes-${suffix}-note`).textContent=item.label;$(`elections-compare-votes-${suffix}`).innerHTML=votesDonut(item);
      const representation=representationRows(item);$(`elections-compare-seats-${suffix}-title`).textContent=`${representationLabel} · ${item.year}`;$(`elections-compare-seats-${suffix}-note`).textContent=representation.scope.label;$(`elections-compare-seats-${suffix}`).innerHTML=representation.scope.valid?donut(representation.rows,Number.isFinite(representation.total)?f0.format(representation.total):'—',representationLabel.toLowerCase(),true):`<div class="empty-state">${esc(representation.scope.label)} para consultar la distribución de ${representationLabel.toLowerCase()}.</div>`;
    });
  }

  function lineChart(points,color='#176f69',unit='%'){
    const valid=points.map(point=>point.value).filter(Number.isFinite);if(!valid.length)return '<div class="empty-state">No hay convocatorias comparables con la selección actual.</div>';
    const width=720,height=300,p={l:62,r:22,t:24,b:58},min=Math.min(0,...valid),max=Math.max(...valid,min+1),x=i=>p.l+(width-p.l-p.r)*(points.length===1?.5:i/(points.length-1)),y=v=>p.t+(height-p.t-p.b)*(1-(v-min)/(max-min));
    const ticks=Array.from({length:5},(_,i)=>min+(max-min)*i/4),segments=[];let segment=[];points.forEach((point,index)=>{if(Number.isFinite(point.value))segment.push(`${x(index)},${y(point.value)}`);else if(segment.length){segments.push(segment);segment=[];}});if(segment.length)segments.push(segment);
    return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Evolución electoral">${ticks.map(t=>`<line class="grid" x1="${p.l}" x2="${width-p.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${p.l-8}" y="${y(t)+3}" text-anchor="end">${f1.format(t)}</text>`).join('')}${segments.map(s=>`<polyline class="line" style="stroke:${color}" points="${s.join(' ')}"/>`).join('')}${points.map((point,index)=>Number.isFinite(point.value)?`<circle class="dot" cx="${x(index)}" cy="${y(point.value)}" r="4" style="fill:${color}" data-tooltip="${esc(`${point.label}|${display(point.value,unit)}`)}"/>`:``).join('')}${points.map((point,index)=>`<text x="${x(index)}" y="${height-24}" text-anchor="middle">${esc(point.short)}</text>`).join('')}</svg>`;
  }
  function shortElection(item){return String(item.year)+(item.id.includes('2019-11')?' N':item.id.includes('2019-04')?' A':'');}
  function multiLineChart(items,formationIdsSelected,valueFor=(item,id)=>familyShare(item,id),unit='%',ariaLabel='Evolución histórica de las formaciones políticas'){
    const series=formationIdsSelected.map(id=>({id,label:DATA.families[id]?.label||id,color:DATA.families[id]?.color||'#66767b',points:items.map(item=>({label:item.label,short:shortElection(item),value:valueFor(item,id)}))})),valid=series.flatMap(item=>item.points.map(point=>point.value)).filter(Number.isFinite);
    if(!items.length||!series.length||!valid.length)return '<div class="empty-state">Seleccione al menos una convocatoria y una formación política.</div>';
    const width=720,height=330,p={l:62,r:22,t:24,b:58},max=Math.max(...valid,1),x=index=>p.l+(width-p.l-p.r)*(items.length===1?.5:index/(items.length-1)),y=value=>p.t+(height-p.t-p.b)*(1-value/max),ticks=Array.from({length:5},(_,index)=>max*index/4);
    const paths=series.map(item=>{const segments=[];let segment=[];item.points.forEach((point,index)=>{if(Number.isFinite(point.value))segment.push(`${x(index)},${y(point.value)}`);else if(segment.length){segments.push(segment);segment=[];}});if(segment.length)segments.push(segment);return `${segments.map(segment=>`<polyline class="line" style="stroke:${item.color}" points="${segment.join(' ')}"/>`).join('')}${item.points.map((point,index)=>Number.isFinite(point.value)?`<circle class="dot" cx="${x(index)}" cy="${y(point.value)}" r="3.5" style="fill:${item.color}" data-tooltip="${esc(`${item.label}|${point.label}|${display(point.value,unit)}`)}"/>`:'').join('')}`;}).join('');
    return `<div class="multi-line-key">${series.map(item=>`<span><i style="background:${item.color}"></i>${esc(item.label)}</span>`).join('')}</div><svg class="chart-svg historical-formations-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(ariaLabel)}">${ticks.map(tick=>`<line class="grid" x1="${p.l}" x2="${width-p.r}" y1="${y(tick)}" y2="${y(tick)}"/><text x="${p.l-8}" y="${y(tick)+3}" text-anchor="end">${unit==='%'?f1.format(tick):f0.format(tick)}</text>`).join('')}${paths}${items.map((item,index)=>`<text x="${x(index)}" y="${height-24}" text-anchor="middle">${esc(shortElection(item))}</text>`).join('')}</svg>`;
  }
  function trendPoints(){
    const familyId=state.metric.includes('family')?state.family:party()?.family||state.family,items=state.metric==='historical'?historicalElections():[...elections()].reverse();
    return items.map(item=>({label:item.label,short:shortElection(item),value:state.metric==='comparison_family'?familyShare(item,familyId):turnout(item)}));
  }
  function renderCharts(){
    if(state.metric==='historical'){
      const items=historicalElections(),formations=[...state.formations];
      $('elections-trend').innerHTML=lineChart(items.map(item=>({label:item.label,short:shortElection(item),value:turnout(item)})),'#176f69','%');$('elections-trend-title').textContent='Evolución de la participación';$('elections-trend-note').textContent=selectedLabel();
      $('elections-ranking').innerHTML=multiLineChart(items,formations);$('elections-ranking-title').textContent='Evolución de las formaciones · porcentaje de votos';$('elections-ranking-note').textContent=`${formations.length} formaciones seleccionadas`;
      const representationLabel=state.type==='municipales'?'concejales':'diputados',scope=representationScope();
      $('elections-representation-trend').innerHTML=scope.valid?multiLineChart(items,formations,(item,id)=>familyRepresentation(item,id),representationLabel,`Evolución histórica del número de ${representationLabel}`):`<div class="empty-state">${esc(scope.label)} para consultar la evolución del número de ${representationLabel}.</div>`;
      $('elections-representation-trend-title').textContent=`Evolución de las formaciones · número de ${representationLabel}`;$('elections-representation-trend-note').textContent=scope.label;
      return;
    }
    const points=trendPoints(),familyId=state.metric.includes('family')?state.family:null;
    $('elections-trend').innerHTML=lineChart(points,familyId?DATA.families[familyId]?.color:'#176f69','%');
    $('elections-trend-title').textContent=familyId&&state.metric.includes('family')?`Evolución · ${DATA.families[familyId]?.label||familyId}`:'Evolución de la participación';$('elections-trend-note').textContent=selectedLabel();
    const rows=municipalRows().filter(row=>Number.isFinite(row.value)).slice(0,20),max=Math.max(...rows.map(row=>Math.abs(row.value)),1);$('elections-ranking-title').textContent=metric().comparison?'Cambios por municipio':'Comparación municipal';$('elections-ranking-note').textContent=rows.length?'20 valores destacados':'Sin datos';
    $('elections-ranking').innerHTML=rows.length?`<div class="ranking-bars">${rows.map(row=>`<div class="ranking-row"><span title="${esc(names[row.code])}">${esc(names[row.code])}</span><div class="ranking-track"><i style="width:${Math.abs(row.value)/max*100}%;background:${metric().comparison&&row.value<0?'#b95d66':'#176f69'}"></i></div><strong>${esc(display(row.value))}</strong></div>`).join('')}</div>`:'<div class="empty-state">Sin valores municipales comparables.</div>';
  }

  function renderMethod(){
    const item=metric().comparison?election(state.compareB):election(),historical=state.metric==='historical'||state.metric.startsWith('comparison_'),turnoutMetric=state.metric.includes('turnout'),source=historical?typeData().sourcePage:(turnoutMetric?typeData().participationSource:(item.sourceUrl||typeData().sourcePage)),sourceLabel=historical?'SADEI · serie electoral':'SADEI · tabla electoral concreta',openList=state.type==='municipales'&&item.id==='2023-05-28'&&!['turnout','historical'].includes(state.metric),definition=state.metric==='turnout'?'<p><strong>Participación.</strong> Porcentaje de personas que emitieron su voto respecto del censo electoral.</p>':state.metric==='results'?'<p><strong>Resultado electoral.</strong> El mapa identifica la candidatura más votada en cada municipio. Se muestran los resultados sobre votos a candidaturas y sobre el censo completo, incluyendo blancos, nulos y abstención. La representación solo se ofrece cuando la selección permite reconstruir una circunscripción completa.</p>':state.metric==='comparison_results'?'<p><strong>Comparación de resultados.</strong> Contrasta dos convocatorias mediante mapas de candidatura ganadora, participación, porcentaje de voto y representación. Los concejales o diputados solo se muestran cuando la selección territorial permite reconstruir la circunscripción correspondiente.</p>':state.metric==='historical'?'<p><strong>Evolución histórica.</strong> Compara la participación, el porcentaje de voto y el número de concejales o diputados de las formaciones seleccionadas en las convocatorias elegidas. La representación autonómica o general solo se muestra para circunscripciones completas. Las agrupaciones históricas son una ayuda de lectura y conservan las denominaciones oficiales en los datos de origen.</p>':`<p><strong>${esc(metric().label)}</strong>.</p>`;
    const summary=`${definition}${openList?'<p><strong>Precaución:</strong> en Pesoz y Yernes y Tameza las listas fueron abiertas en 2023; la suma de votos a candidatos puede superar el número de votantes.</p>':''}<p class="source-links"><a href="${esc(source)}" target="_blank" rel="noopener noreferrer">${esc(sourceLabel)}</a><a href="${esc(DATA.meta.infoelectoral)}" target="_blank" rel="noopener noreferrer">Ministerio del Interior · descargas</a></p>`;
    $('elections-method-summary').innerHTML=summary;$('elections-method-content').innerHTML=`<p class="eyebrow">Fuente y metodología</p><h2>Elecciones</h2>${summary}<h3>Criterios de lectura</h3><ul><li>Se conservan las denominaciones oficiales de las candidaturas para cada convocatoria.</li><li>Las formaciones políticas históricas son una ayuda para la evolución y no implican identidad jurídica entre candidaturas.</li><li>Solo los resultados de circunscripción tienen carácter de escrutinio oficialmente proclamado. Los datos municipales son desgloses estadísticos elaborados por SADEI a partir de las fuentes electorales.</li><li>Los valores no publicados no se convierten en cero.</li><li>La asignación de los municipios a las tres circunscripciones autonómicas sigue el artículo 11 de la Ley 14/1986.</li></ul><p class="source-links"><a href="${esc(DATA.meta.methodology)}" target="_blank" rel="noopener noreferrer">Metodología del Ministerio del Interior</a><a href="${esc(DATA.meta.law)}" target="_blank" rel="noopener noreferrer">Ley electoral asturiana</a></p><h3>Pendiente de una fase posterior</h3><p>El detalle por mesa o sección electoral y los resultados del Senado no se incorporan todavía. Requieren un tratamiento específico de cartografía histórica, límites cambiantes y candidaturas personales.</p>`;
  }
  function csvCell(value){const text=String(value??'');return /[;"\n]/.test(text)?`"${text.replaceAll('"','""')}"`:text;}
  function exportData(){
    if(state.metric==='historical'){
      const header=['convocatoria','participacion_pct','formacion','porcentaje_voto','representantes'],rows=historicalElections().flatMap(item=>[...state.formations].map(id=>[item.label,turnout(item)??'',DATA.families[id]?.label||id,familyShare(item,id)??'',familyRepresentation(item,id)??''])),blob=new Blob(['\ufeff'+[header,...rows].map(row=>row.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`elecciones_${state.type}_evolucion_historica.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);return;
    }
    if(state.metric==='comparison_results'){
      const scope=representationScope(),header=['convocatoria','candidatura','votos','porcentaje_votos','representantes'],rows=[election(state.compareA),election(state.compareB)].flatMap(item=>item.parties.map(candidate=>{const votes=partyValue(item,candidate.id),representatives=scope.valid?sum(scope.codes.map(code=>item.values?.['1']?.[candidate.id]?.[code])):null;return [item.label,candidate.label,votes??'',ratio(votes,partyTotal(item))??'',representatives??''];})),blob=new Blob(['\ufeff'+[header,...rows].map(row=>row.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`elecciones_${state.type}_comparacion_resultados.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);return;
    }
    const item=metric().comparison?election(state.compareB):election(),header=metric().comparison?['codigo_ine','municipio','convocatoria_a','valor_a','convocatoria_b','valor_b','diferencia_pp']:['codigo_ine','municipio','convocatoria','indicador','valor','unidad'],rows=codes.map(code=>{if(metric().comparison){const base=state.metric==='comparison_turnout'?'turnout':'comparison_family';return [code,names[code],state.compareA,metricValue(election(state.compareA),code,base)??'',state.compareB,metricValue(election(state.compareB),code,base)??'',comparisonValue(code)??''];}const value=metricValue(item,code);return [code,names[code],item.id,metric().label,state.metric==='results'?(value?.party?.label||''):(value??''),metric().unit];});
    const blob=new Blob(['\ufeff'+[header,...rows].map(row=>row.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`elecciones_${state.type}_${state.metric}_${item.id}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }

  function render(){ensureState();renderNavigation();renderControls();checkboxList();renderLayout();$('elections-view-title').textContent=TYPE_INFO[state.type].title;$('elections-view-description').textContent=TYPE_INFO[state.type].description;renderKpis();renderMap();renderTable();renderDonuts();renderComparisonResults();renderCharts();renderMethod();window.OBS_CHART_TOOLTIP?.decorate(document);}
  $('elections-election').addEventListener('change',event=>{state.election=event.target.value;ensureState();render();});
  $('elections-comparison-a').addEventListener('change',event=>{state.compareA=event.target.value;render();});$('elections-comparison-b').addEventListener('change',event=>{state.compareB=event.target.value;render();});
  $('elections-metric').addEventListener('change',event=>{state.metric=event.target.value;render();});$('elections-party').addEventListener('change',event=>{state.party=event.target.value;state.family=party()?.family||state.family;render();});$('elections-family').addEventListener('change',event=>{state.family=event.target.value;render();});
  $('elections-circ').addEventListener('change',event=>{state.circ=event.target.value;state.selected=new Set(state.circ==='all'?codes:DATA.circumscriptions[state.circ].codes);render();});
  $('elections-reset').addEventListener('click',()=>{resetType(state.type);render();});$('elections-export').addEventListener('click',exportData);$('elections-method-button').addEventListener('click',()=>$('elections-method-dialog').showModal());
  $('elections-territories-list').addEventListener('change',event=>{if(event.target.type!=='checkbox')return;event.target.checked?state.selected.add(event.target.value):state.selected.delete(event.target.value);state.circ='custom';render();});
  $('elections-years-list').addEventListener('change',event=>{if(event.target.type!=='checkbox')return;event.target.checked?state.years.add(event.target.value):state.years.delete(event.target.value);render();});
  $('elections-formations-list').addEventListener('change',event=>{if(event.target.type!=='checkbox')return;event.target.checked?state.formations.add(event.target.value):state.formations.delete(event.target.value);render();});
  $('elections-territory-search').addEventListener('input',event=>{const term=norm(event.target.value);qa('#elections-territories-list label').forEach(label=>label.hidden=!label.dataset.name.includes(term));});
  qa('[data-territory-action]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.territoryAction==='done'){$('elections-filter-territories').open=false;return;}state.selected=new Set(button.dataset.territoryAction==='all'?codes:[]);state.circ=button.dataset.territoryAction==='all'?'all':'custom';render();}));
  qa('[data-years-action]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.yearsAction==='done'){$('elections-filter-years').open=false;return;}state.years=new Set(button.dataset.yearsAction==='all'?elections().map(item=>item.id):[]);render();}));
  qa('[data-formations-action]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.formationsAction==='done'){$('elections-filter-formations').open=false;return;}state.formations=button.dataset.formationsAction==='all'?new Set(formationIds()):button.dataset.formationsAction==='relevant'?defaultFormations():new Set();render();}));
  document.addEventListener('click',event=>qa('details.filter[open]').forEach(item=>{if(!item.contains(event.target))item.open=false;}));
  const initial=location.hash.slice(1);resetType(TYPE_INFO[initial]?initial:'municipales');render();
})();
