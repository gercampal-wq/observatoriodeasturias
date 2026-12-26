/* Territorio V13. Interfaz offline sobre el modelo normalizado de Territorio. */
(() => {
  'use strict';
  const DATA=window.OBS_TERRITORY,MAP=window.OBS_MAP,COMP=window.OBS_COMPARISONS;
  if(!DATA||!MAP||!COMP)return;
  const $=id=>document.getElementById(id),qa=(selector,root=document)=>[...root.querySelectorAll(selector)];
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const fmt0=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0}),fmt1=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}),fmt2=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
  const COLORS=['#e5f2ee','#b9ddd3','#7ebcac','#3d9587','#0e625f'];
  const CATEGORY_COLORS=['#2f8278','#7aa25c','#d49a45','#796b9d','#b96255','#4d8bb1','#9d7655','#668b70','#b77aa2','#65737a','#c0a33e'];
  const SOURCE_URLS={
    sadeiUnits:'https://www.sadei.es/sadei/pxweb/es/01/02__12/021208.px/',
    sadeiSizes:'https://www.sadei.es/sadei/pxweb/es/01/02__12/021206.px/',
    sadeiSettlement:'https://www.sadei.es/sadei/pxweb/es/01/02__02__04/02020416.px/',
    sitpaMunicipalities:'https://sig.asturias.es/servicios/rest/services/UnidadesAdministrativas/MapServer/2',
    sitpaRivers:'https://sig.asturias.es/servicios/rest/services/Hidrografia/MapServer/4',
    sitpaBasins:'https://sig.asturias.es/servicios/rest/services/Hidrografia/MapServer/5',
    sitpaReservoirs:'https://sig.asturias.es/servicios/rest/services/Hidrografia/MapServer/1',
    sitpaLakes:'https://sig.asturias.es/servicios/rest/services/Hidrografia/MapServer/2',
    sitpaSea:'https://sig.asturias.es/servicios/rest/services/Hidrografia/MapServer/6',
    sitpaUrban:'https://sig.asturias.es/servicios/rest/services/CubiertaTerrestre/MapServer/4',
    sitpaProtected:'https://sig.asturias.es/servicios/rest/services/EspaciosProtegidos/MapServer',
    cnigRelief:'https://centrodedescargas.cnig.es/CentroDescargas/mdt25-segunda-cobertura'
  };
  const VIEWS={
    geography:{title:'Geografía y relieve',kicker:'Base territorial',description:'Superficie municipal y parroquial, altitud y pendiente de Asturias.',indicators:[
      ['surface','Superficie municipal'],['parish_surface','Superficie parroquial'],['alt_min','Altitud mínima'],['alt_mean','Altitud media'],['alt_max','Altitud máxima'],['alt_range','Amplitud altitudinal'],['slope','Pendiente media'],['altitude_bands','Distribución por intervalos de altitud']
    ]},
    settlement:{title:'Poblamiento y organización territorial',kicker:'Nomenclátor · 1 de enero',description:'Parroquias, entidades singulares y estructura del poblamiento entre 2001 y 2025.',indicators:[
      ['parishes','Número de parroquias'],['entities','Número de entidades singulares'],['entity_sizes','Entidades por tamaño'],['empty_entities','Entidades deshabitadas'],['empty_share','% de entidades deshabitadas'],['entity_density','Entidades por 100 km²'],['parish_density','Parroquias por 100 km²'],['entities_per_parish','Entidades por parroquia']
    ]},
    water:{title:'Hidrografía y costa',kicker:'Red hidrográfica',description:'Red fluvial, cuencas, masas de agua y relación de los concejos con la costa.',indicators:[
      ['river_length','Longitud de red fluvial'],['river_density','Densidad de red fluvial'],['basins','Superficie por cuenca'],['reservoirs','Embalses'],['lakes','Lagos y lagunas'],['coast','Costero / interior']
    ]},
    parcelario:{title:'Parcelario catastral',kicker:'Catastro · Padrón anual',description:'Número, superficie, tamaño medio y densidad de parcelas catastrales rústicas. Ejercicios 2019–2026 (datos a 31 de diciembre del año anterior).',indicators:[
      ['parcelas_rusticas','Número de parcelas rústicas'],['sup_rustica_ha','Superficie catastral rústica'],['tamano_parcela_rustica','Tamaño medio de parcela rústica'],['densidad_parcelas_rusticas','Parcelas por km² de suelo rústico']
    ]},
    cover:{title:'Cubierta y protección',kicker:'Usos y conservación',description:'Superficie urbanizada y espacios protegidos, evitando el doble conteo de figuras superpuestas.',indicators:[
      ['urban','Superficie urbanizada'],['urban_pct','% superficie urbanizada'],['protected','Superficie protegida total'],['protected_pct','% superficie protegida total'],['regional','Red Regional'],['natura','Red Natura 2000'],['biosphere','Reservas de la Biosfera'],['ramsar','Ramsar']
    ]}
  };
  const I={
    parcelas_rusticas:{cube:'parcelario_catastral',indicator:'parcelas_rusticas',unit:'número',additive:true,temporal:true},
    sup_rustica_ha:{cube:'parcelario_catastral',indicator:'sup_rustica_ha',unit:'ha',additive:true,temporal:true},
    tamano_parcela_rustica:{cube:'parcelario_catastral',indicator:'tamano_parcela_rustica',unit:'m²/parcela',ratio:'catastro_mean',temporal:true},
    densidad_parcelas_rusticas:{cube:'parcelario_catastral',indicator:'densidad_parcelas_rusticas',unit:'parcelas/km²',ratio:'catastro_density',temporal:true},
    surface:{cube:'superficie_municipal',indicator:'superficie_km2',unit:'km²',additive:true},
    population_density:{cube:'densidad_poblacion',indicator:'densidad_poblacion',unit:'hab./km²',ratio:'population_density'},
    alt_min:{cube:'relieve',indicator:'altitud_minima_m',unit:'m',aggregate:'min'},
    alt_mean:{cube:'relieve',indicator:'altitud_media_m',unit:'m',aggregate:'weighted'},
    alt_max:{cube:'relieve',indicator:'altitud_maxima_m',unit:'m',aggregate:'max'},
    alt_range:{cube:'relieve',indicator:'amplitud_altitudinal_m',unit:'m',aggregate:'range'},
    slope:{cube:'relieve',indicator:'pendiente_media_grados',unit:'grados',aggregate:'weighted'},
    altitude_bands:{cube:'superficie_por_intervalo_altitud',categoryLabel:'Intervalo altitudinal',measures:{surface:{label:'Superficie',indicator:'superficie_intervalo_altitud_km2',unit:'km²',additive:true},percentage:{label:'% del municipio',indicator:'porcentaje_intervalo_altitud',unit:'%',ratio:'altitude'}}},
    parishes:{cube:'poblamiento',indicator:'numero_parroquias',unit:'número',additive:true,temporal:true},
    entities:{cube:'poblamiento',indicator:'numero_entidades_singulares',unit:'número',additive:true,temporal:true},
    entity_sizes:{cube:'entidades_por_tamano',indicator:'numero_entidades_por_tamano',unit:'número',additive:true,temporal:true,categoryLabel:'Tamaño'},
    empty_entities:{cube:'poblamiento',indicator:'numero_entidades_singulares_deshabitadas',unit:'número',additive:true,temporal:true},
    empty_share:{cube:'poblamiento',indicator:'porcentaje_entidades_singulares_deshabitadas',unit:'%',ratio:'empty',temporal:true},
    entity_density:{cube:'poblamiento',indicator:'entidades_singulares_por_100_km2',unit:'entidades/100 km²',ratio:'entity_density',temporal:true},
    parish_density:{cube:'poblamiento',indicator:'parroquias_por_100_km2',unit:'parroquias/100 km²',ratio:'parish_density',temporal:true},
    entities_per_parish:{cube:'poblamiento',indicator:'entidades_por_parroquia',unit:'entidades/parroquia',ratio:'entities_parish',temporal:true},
    river_length:{cube:'hidrografia',indicator:'longitud_red_fluvial_km',unit:'km',additive:true},
    river_density:{cube:'hidrografia',indicator:'densidad_red_fluvial',unit:'km/km²',ratio:'river_density'},
    basins:{cube:'superficie_por_cuenca',categoryLabel:'Cuenca',measures:{surface:{label:'Superficie',indicator:'superficie_cuenca_km2',unit:'km²',additive:true},percentage:{label:'% del municipio',indicator:'porcentaje_superficie_cuenca',unit:'%',ratio:'basins'}}},
    reservoirs:{cube:'hidrografia',indicator:'superficie_embalses_ha',unit:'ha',additive:true},
    lakes:{cube:'hidrografia',indicator:'superficie_lagos_lagunas_ha',unit:'ha',additive:true},
    coast:{cube:'tipo_territorial',indicator:'tipo_territorial',unit:'clasificación',categorical:true},
    urban:{cube:'cubierta_urbana',indicator:'superficie_urbanizada_ha',unit:'ha',additive:true},
    urban_pct:{cube:'cubierta_urbana',indicator:'porcentaje_superficie_urbanizada',unit:'%',ratio:'urban'},
    protected:{cube:'espacios_protegidos',indicator:'superficie_protegida_total_ha',unit:'ha',additive:true},
    protected_pct:{cube:'espacios_protegidos',indicator:'porcentaje_superficie_protegida_total',unit:'%',ratio:'protected'},
    regional:{cube:'espacios_protegidos',measures:{surface:{label:'Superficie',indicator:'superficie_protegida_red_regional_ha',unit:'ha',additive:true},percentage:{label:'% del municipio',indicator:'porcentaje_superficie_protegida_red_regional',unit:'%',ratio:'regional'}}},
    natura:{cube:'espacios_protegidos',measures:{surface:{label:'Superficie',indicator:'superficie_protegida_red_natura_2000_ha',unit:'ha',additive:true},percentage:{label:'% del municipio',indicator:'porcentaje_superficie_protegida_red_natura_2000',unit:'%',ratio:'natura'}}},
    biosphere:{cube:'espacios_protegidos',measures:{surface:{label:'Superficie',indicator:'superficie_protegida_reserva_biosfera_ha',unit:'ha',additive:true},percentage:{label:'% del municipio',indicator:'porcentaje_superficie_protegida_reserva_biosfera',unit:'%',ratio:'biosphere'}}},
    ramsar:{cube:'espacios_protegidos',measures:{surface:{label:'Superficie',indicator:'superficie_protegida_ramsar_ha',unit:'ha',additive:true},percentage:{label:'% del municipio',indicator:'porcentaje_superficie_protegida_ramsar',unit:'%',ratio:'ramsar'}}}
  };
  const rows=DATA.observaciones,meta=DATA.meta||{};
  const names={},rowIndex=new Map();
  rows.forEach(row=>{
    if(row.cod_ine!=='33000')names[row.cod_ine]=row.territorio;
    const key=`${row.indicador_id}|${row.cod_ine}|${row.periodo}`;
    if(!rowIndex.has(key))rowIndex.set(key,[]);rowIndex.get(key).push(row);
  });
  const municipalCodes=Object.keys(names).sort((a,b)=>names[a].localeCompare(names[b],'es'));
  const state={view:'geography',indicator:'surface',selected:new Set(municipalCodes),periods:new Set(),categories:new Set(),measure:'surface'};

  function context(){const base={key:state.indicator,label:VIEWS[state.view].indicators.find(item=>item[0]===state.indicator)?.[1]||'',...I[state.indicator]};if(base.measures)Object.assign(base,base.measures[state.measure]||base.measures.surface);return base;}
  function indicatorRows(ctx){return rows.filter(row=>row.indicador_id===ctx.indicator);}
  function periodsFor(ctx){return [...new Set(indicatorRows(ctx).map(row=>String(row.periodo)))].sort((a,b)=>Number(a)-Number(b)||a.localeCompare(b,'es'));}
  function categoriesFor(ctx){const seen=new Map();indicatorRows(ctx).forEach(row=>{if(row.categoria_id)seen.set(row.categoria_id,row.categoria);});return [...seen].map(([id,label])=>({id,label}));}
  function currentPeriod(ctx){const periods=[...state.periods].filter(period=>periodsFor(ctx).includes(period));return periods.length?periods.sort((a,b)=>Number(a)-Number(b)||a.localeCompare(b,'es')).at(-1):periodsFor(ctx).at(-1);}
  function rawRows(indicator,code,period){return rowIndex.get(`${indicator}|${code}|${period}`)||[];}
  function datum(code,period,ctx,categorySet=state.categories){
    const available=rawRows(ctx.indicator,code,period),selected=ctx.categoryLabel?available.filter(row=>categorySet.has(row.categoria_id)):available;
    if(ctx.categorical){const row=selected[0]||available[0];return row?{value:1,status:row.estado_dato,label:row.categoria,row}:{value:null,status:'sin_dato',label:null};}
    const observed=selected.filter(row=>row.estado_dato==='observado'&&Number.isFinite(Number(row.valor)));
    if(!observed.length)return {value:null,status:selected[0]?.estado_dato||'sin_dato',row:selected[0]||available[0]};
    return {value:observed.reduce((sum,row)=>sum+Number(row.valor),0),status:'observado',row:observed[0]};
  }
  function direct(indicator,code,period,categories=null){const rs=rawRows(indicator,code,period).filter(row=>!categories||categories.has(row.categoria_id)).filter(row=>row.estado_dato==='observado'&&Number.isFinite(Number(row.valor)));return rs.length?rs.reduce((sum,row)=>sum+Number(row.valor),0):null;}
  function surface(code){return direct('superficie_km2',code,periodsFor(I.surface)[0]);}
  function selectionValue(ctx,codes=[...state.selected],period=currentPeriod(ctx)){
    if(!codes.length)return null;
    const region=datum('33000',period,ctx).value;if(codes.length===municipalCodes.length&&Number.isFinite(region))return region;
    if(ctx.additive)return codes.reduce((sum,code)=>sum+(datum(code,period,ctx).value??0),0);
    if(ctx.categorical)return null;
    const ratio=ctx.ratio;
    const sum=id=>codes.reduce((total,code)=>total+(direct(id,code,period)??0),0);
    if(ratio==='catastro_mean'||ratio==='catastro_density'){
      const count=sum('parcelas_rusticas'),area=sum('sup_rustica_ha');
      return ratio==='catastro_mean'?(count?area*10000/count:null):(area?count*100/area:null);
    }
    if(ratio==='empty'){const denominator=sum('numero_entidades_singulares');return denominator?sum('numero_entidades_singulares_deshabitadas')/denominator*100:null;}
    if(ratio==='entity_density'){const area=codes.reduce((total,code)=>total+(surface(code)||0),0);return area?sum('numero_entidades_singulares')/area*100:null;}
    if(ratio==='parish_density'){const area=codes.reduce((total,code)=>total+(surface(code)||0),0);return area?sum('numero_parroquias')/area*100:null;}
    if(ratio==='entities_parish'){const denominator=sum('numero_parroquias');return denominator?sum('numero_entidades_singulares')/denominator:null;}
    if(ratio==='river_density'){const area=codes.reduce((total,code)=>total+(surface(code)||0),0);return area?sum('longitud_red_fluvial_km')/area:null;}
    if(ratio==='population_density'){
      const area=codes.reduce((total,code)=>total+(surface(code)||0),0),values=codes.map(code=>({density:datum(code,period,ctx).value,area:surface(code)})).filter(item=>Number.isFinite(item.density)&&item.area>0);
      return area?values.reduce((total,item)=>total+item.density*item.area,0)/area:null;
    }
    if(ratio==='urban'||ratio==='protected'||['regional','natura','biosphere','ramsar'].includes(ratio)){
      const paired={urban:'superficie_urbanizada_ha',protected:'superficie_protegida_total_ha',regional:'superficie_protegida_red_regional_ha',natura:'superficie_protegida_red_natura_2000_ha',biosphere:'superficie_protegida_reserva_biosfera_ha',ramsar:'superficie_protegida_ramsar_ha'}[ratio],area=codes.reduce((total,code)=>total+(surface(code)||0),0);return area?sum(paired)/area:null;
    }
    if(ratio==='basins'||ratio==='altitude'){
      const paired=ratio==='basins'?'superficie_cuenca_km2':'superficie_intervalo_altitud_km2',numerator=codes.reduce((total,code)=>total+(direct(paired,code,period,state.categories)||0),0),denominator=codes.reduce((total,code)=>total+(surface(code)||0),0);return denominator?numerator/denominator*100:null;
    }
    const values=codes.map(code=>({value:datum(code,period,ctx).value,weight:surface(code)})).filter(item=>Number.isFinite(item.value));
    if(!values.length)return null;
    if(ctx.aggregate==='min')return Math.min(...values.map(item=>item.value));
    if(ctx.aggregate==='max')return Math.max(...values.map(item=>item.value));
    if(ctx.aggregate==='range'){
      const mins=codes.map(code=>direct('altitud_minima_m',code,period)).filter(Number.isFinite),maxs=codes.map(code=>direct('altitud_maxima_m',code,period)).filter(Number.isFinite);return mins.length&&maxs.length?Math.max(...maxs)-Math.min(...mins):null;
    }
    const totalWeight=values.reduce((sum,item)=>sum+(item.weight||0),0);return totalWeight?values.reduce((sum,item)=>sum+item.value*(item.weight||0),0)/totalWeight:values.reduce((sum,item)=>sum+item.value,0)/values.length;
  }
  function format(value,unit){if(value==null||!Number.isFinite(Number(value)))return '—';const n=Number(value);if(unit==='%')return `${fmt1.format(n)} %`;if(unit==='km²')return `${fmt2.format(n)} km²`;if(unit==='ha')return `${fmt1.format(n)} ha`;if(unit==='km')return `${fmt2.format(n)} km`;if(unit==='m')return `${fmt0.format(n)} m`;if(unit==='grados')return `${fmt1.format(n)}°`;if(unit==='km/km²')return `${fmt2.format(n)} km/km²`;if(unit.includes('/'))return fmt2.format(n);return fmt1.format(n);}
  function selectedLabel(){return state.selected.size===municipalCodes.length?'78 concejos':state.selected.size===1?names[[...state.selected][0]]:`${state.selected.size} concejos`;}
  function kpi(label,value,note){return `<article class="primary-kpi"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(note)}</small></article>`;}

  function populateMunicipalities(){
    $('territory-territories-list').innerHTML=municipalCodes.map(code=>`<label data-name="${esc(norm(names[code]))}"><input type="checkbox" value="${code}" checked><span>${esc(names[code])}</span></label>`).join('');
  }
  function populateIndicator(){const view=VIEWS[state.view];$('territory-indicator').innerHTML=view.indicators.map(([key,label])=>`<option value="${key}" ${key===state.indicator?'selected':''}>${esc(label)}</option>`).join('');}
  function updateControls(ctx){
    const periods=periodsFor(ctx),temporal=!!ctx.temporal;$('territory-filter-period').hidden=!temporal;
    if(!state.periods.size||![...state.periods].some(period=>periods.includes(period)))state.periods=new Set(temporal?periods:[periods.at(-1)]);
    $('territory-period-list').innerHTML=periods.map(period=>`<label><input type="checkbox" value="${esc(period)}" ${state.periods.has(period)?'checked':''}><span>${esc(period)}</span></label>`).join('');
    $('territory-period-summary').textContent=state.periods.size===periods.length?'Todos':state.periods.size===1?[...state.periods][0]:`${state.periods.size} periodos`;
    const categories=categoriesFor(ctx),categoryHost=$('territory-filter-category');categoryHost.hidden=!ctx.categoryLabel;
    if(ctx.categoryLabel){if(!state.categories.size||![...state.categories].some(id=>categories.some(cat=>cat.id===id)))state.categories=new Set(categories.map(cat=>cat.id));$('territory-category-label').textContent=ctx.categoryLabel;$('territory-category-list').innerHTML=categories.map(cat=>`<label><input type="checkbox" value="${esc(cat.id)}" ${state.categories.has(cat.id)?'checked':''}><span>${esc(cat.label)}</span></label>`).join('');$('territory-category-summary').textContent=state.categories.size===categories.length?'Todas':`${state.categories.size} seleccionadas`;}
    const measureWrap=$('territory-measure-wrap');measureWrap.hidden=!ctx.measures;if(ctx.measures){$('territory-measure').innerHTML=Object.entries(ctx.measures).map(([key,item])=>`<option value="${key}" ${key===state.measure?'selected':''}>${esc(item.label)}</option>`).join('');}
    $('territory-territories-summary').textContent=state.selected.size===municipalCodes.length?'Todos':`${state.selected.size} seleccionados`;
  }
  function renderHeading(){const view=VIEWS[state.view];$('territory-title').textContent=view.title;$('territory-kicker').textContent=view.kicker;$('territory-description').textContent=view.description;qa('#territory-tabs button').forEach(button=>button.classList.toggle('active',button.dataset.view===state.view));}
  function renderKpis(ctx){
    if(ctx.categorical){const selected=[...state.selected].map(code=>datum(code,currentPeriod(ctx),ctx).label),coast=selected.filter(label=>label==='Costero').length,inside=selected.filter(label=>label==='Interior').length;$('territory-kpis').innerHTML=kpi('Concejos costeros',fmt0.format(coast),selectedLabel())+kpi('Concejos interiores',fmt0.format(inside),selectedLabel())+kpi('Asturias','21 costeros · 57 interiores','Clasificación territorial');return;}
    const period=currentPeriod(ctx),selection=selectionValue(ctx),region=datum('33000',period,ctx).value,parts=[kpi(ctx.label,format(selection,ctx.unit),selectedLabel())];
    if(Number.isFinite(region))parts.push(kpi('Asturias',format(region,ctx.unit),'Referencia regional'));
    if(ctx.additive&&Number.isFinite(selection)&&region>0)parts.push(kpi('Peso sobre Asturias',format(selection/region*100,'%'),'Selección / total regional'));
    else if(!ctx.additive&&Number.isFinite(selection)&&Number.isFinite(region))parts.push(kpi('Diferencia con Asturias',format(selection-region,ctx.unit),'Comparación directa'));
    if(ctx.temporal){const periods=periodsFor(ctx),first=selectionValue(ctx,[...state.selected],periods[0]);if(Number.isFinite(first)&&Number.isFinite(selection)&&first!==0)parts.push(kpi(`Variación desde ${periods[0]}`,format((selection/first-1)*100,'%'),'Sin interpolar años'));}
    $('territory-kpis').innerHTML=parts.join('');
  }
  function mapScale(values){
    const finite=values.filter(Number.isFinite);if(!finite.length)return {breaks:[],color:()=>COLORS[0],bands:[]};
    return window.OBS_MAP_BREAKS.equalScale(finite,COLORS,{externalZero:true,signed:finite.some(v=>v<0)});
  }
  function renderMap(ctx){
    const period=currentPeriod(ctx),data=new Map(municipalCodes.map(code=>[code,datum(code,period,ctx)])),values=[...data.values()].map(item=>item.value).filter(Number.isFinite),scale=mapScale(values),partial=state.selected.size<municipalCodes.length;
    $('territory-map').innerHTML=`<svg viewBox="${MAP.viewBox}" role="img" aria-label="Mapa de ${esc(ctx.label)}">${MAP.paths.map(path=>{const item=data.get(path.code)||{value:null,status:'sin_dato'},selected=state.selected.has(path.code),classes=[selected?'selected':'',partial&&!selected?'dimmed':''].filter(Boolean).join(' '),fill=ctx.categorical?(item.label==='Costero'?'#2f8278':'#d8c38b'):item.status!=='observado'?'#d8ddda':item.value===0?'#fff':scale.color(item.value),display=ctx.categorical?(item.label||'Sin dato'):format(item.value,ctx.unit);return `<path tabindex="0" role="button" aria-pressed="${selected}" data-code="${path.code}" data-tooltip="${esc(`${names[path.code]}|${ctx.label}|${display}`)}" class="${classes}" d="${path.d}" transform="${path.transform||''}" fill="${fill}"><title>${esc(names[path.code])}: ${esc(display)}</title></path>`;}).join('')}</svg>`;
    qa('#territory-map path[data-code]').forEach(path=>{const choose=event=>{const code=path.dataset.code;if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(code)?state.selected.delete(code):state.selected.add(code);}else state.selected=new Set([code]);syncMunicipalities();render();};path.addEventListener('click',choose);path.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();choose(event);}});});
    if(ctx.categorical)$('territory-legend').innerHTML='<div class="legend-title">Tipo territorial</div><div class="legend-row"><i class="legend-swatch" style="background:#2f8278"></i><span>Costero</span></div><div class="legend-row"><i class="legend-swatch" style="background:#d8c38b"></i><span>Interior</span></div>';
    else {$('territory-legend').innerHTML=`<div class="legend-title">Unidad: ${esc(ctx.unit)}</div>${scale.bands.map(band=>`<div class="legend-row"><i class="legend-swatch" style="background:${band.color}"></i><span>${esc(band.label)}</span></div>`).join('')}${values.includes(0)?'<div class="legend-row"><i class="legend-swatch legend-zero"></i><span>Cero observado</span></div>':''}${[...data.values()].some(item=>item.status!=='observado')?'<div class="legend-row"><i class="legend-swatch legend-missing"></i><span>Sin dato</span></div>':''}`;}
    $('territory-map-title').textContent=ctx.label;$('territory-map-period').textContent=ctx.temporal?period:'Referencia actual';
  }
  function municipalityRows(ctx){const period=currentPeriod(ctx);return municipalCodes.map(code=>({code,...datum(code,period,ctx)})).sort((a,b)=>ctx.categorical?names[a.code].localeCompare(names[b.code],'es'):(b.value??-Infinity)-(a.value??-Infinity));}
  function renderTable(ctx){
    const region=datum('33000',currentPeriod(ctx),ctx),showShare=ctx.additive&&region.value>0,table=$('territory-table');
    table.innerHTML=`<thead><tr><th>Municipio</th><th>Valor</th>${showShare?'<th>% sobre Asturias</th>':''}</tr></thead><tbody>${municipalityRows(ctx).map(row=>`<tr data-code="${row.code}" class="${state.selected.has(row.code)?'selected-row':''}"><td><button type="button" class="municipality-row-button">${esc(names[row.code])}</button></td><td>${esc(ctx.categorical?(row.label||'—'):format(row.value,ctx.unit))}</td>${showShare?`<td>${Number.isFinite(row.value)?esc(format(row.value/region.value*100,'%')):'—'}</td>`:''}</tr>`).join('')}</tbody>`;
    qa('tr[data-code]',table).forEach(row=>row.addEventListener('click',event=>{const code=row.dataset.code;if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(code)?state.selected.delete(code):state.selected.add(code);}else state.selected=new Set([code]);syncMunicipalities();render();}));$('territory-table-unit').textContent=ctx.unit;
  }
  function categoryData(ctx,codes){
    if(ctx.categorical)return [{id:'costero',label:'Costero',value:codes.filter(code=>datum(code,currentPeriod(ctx),ctx).label==='Costero').length},{id:'interior',label:'Interior',value:codes.filter(code=>datum(code,currentPeriod(ctx),ctx).label==='Interior').length}];
    if(!ctx.categoryLabel)return [];
    return categoriesFor(ctx).map(category=>{const set=new Set([category.id]),local={...ctx};let value;if(ctx.additive)value=codes.reduce((sum,code)=>sum+(datum(code,currentPeriod(ctx),local,set).value??0),0);else {const saved=state.categories;state.categories=set;value=selectionValue(local,codes);state.categories=saved;}return {id:category.id,label:category.label,value};});
  }
  function renderCategoryBars(ctx){
    const card=$('territory-category-card'),selected=categoryData(ctx,[...state.selected]);card.hidden=!selected.length;if(!selected.length)return;
    const regional=categoryData(ctx,ctx.categorical?municipalCodes:['33000']),max=Math.max(...selected.map(row=>row.value||0),...regional.map(row=>row.value||0),1);
    $('territory-category-bars').innerHTML=`<div class="labor-category-compare">${selected.map((row,index)=>{const reg=regional[index];return `<div class="labor-category-row"><span title="${esc(row.label)}">${esc(row.label)}</span><div><i class="selection" style="width:${(row.value||0)/max*100}%" data-tooltip="${esc(`${row.label}|Selección|${format(row.value,ctx.categorical?'número':ctx.unit)}`)}"></i><i class="region" style="width:${(reg?.value||0)/max*100}%" data-tooltip="${esc(`${row.label}|Asturias|${format(reg?.value,ctx.categorical?'número':ctx.unit)}`)}"></i></div><strong>${esc(format(row.value,ctx.categorical?'número':ctx.unit))}</strong></div>`;}).join('')}<div class="labor-category-key"><span><i class="selection"></i>Selección</span><span><i class="region"></i>Asturias</span></div></div>`;
  }
  function renderSummary(ctx){
    const selected=selectionValue(ctx),region=datum('33000',currentPeriod(ctx),ctx).value,donutCard=$('territory-donut-card'),valid=ctx.additive&&Number.isFinite(selected)&&Number.isFinite(region)&&selected>=0&&selected<=region;donutCard.hidden=!ctx.additive;$('territory-donut').innerHTML=valid?COMP.donut({selection:selected,total:region,reference:'Asturias',format:value=>format(value,ctx.unit)}):'<div class="empty-state">Sin reparto representable para esta selección.</div>';$('territory-donut-note').textContent=ctx.additive?ctx.unit:'';
    renderCategoryBars(ctx);
  }
  function lineChart(ctx){
    const periods=periodsFor(ctx).filter(period=>state.periods.has(period)),selection=periods.map(period=>({period,value:selectionValue(ctx,[...state.selected],period)})),region=periods.map(period=>({period,value:datum('33000',period,ctx).value})),values=[...selection,...region].map(point=>point.value).filter(Number.isFinite);if(!values.length)return '<div class="empty-state">Sin serie disponible para la selección.</div>';
    const width=700,height=290,p={l:64,r:24,t:24,b:46},min=Math.min(0,...values),max=Math.max(...values,min+1),x=i=>p.l+(width-p.l-p.r)*(periods.length===1?.5:i/(periods.length-1)),y=value=>p.t+(height-p.t-p.b)*(1-(value-min)/(max-min)),ticks=Array.from({length:5},(_,i)=>min+(max-min)*i/4),path=series=>series.filter(point=>Number.isFinite(point.value)).map((point,index)=>`${index?'L':'M'} ${x(periods.indexOf(point.period))} ${y(point.value)}`).join(' ');
    return `<div class="multi-line-key"><span><i style="background:#197d83"></i>Selección</span><span><i style="background:#8b7654"></i>Asturias</span></div><svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Evolución de ${esc(ctx.label)}">${ticks.map(t=>`<line class="grid" x1="${p.l}" x2="${width-p.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${p.l-8}" y="${y(t)+3}" text-anchor="end">${esc(fmt1.format(t))}</text>`).join('')}<path class="line" d="${path(selection)}" stroke="#197d83"/><path class="line" d="${path(region)}" stroke="#8b7654"/>${selection.map((point,index)=>Number.isFinite(point.value)?`<circle class="dot" cx="${x(index)}" cy="${y(point.value)}" r="4" fill="#197d83" data-tooltip="${esc(`${ctx.label}|${selectedLabel()}|${point.period}|${format(point.value,ctx.unit)}`)}"/>`:'').join('')}${region.map((point,index)=>Number.isFinite(point.value)?`<circle class="dot" cx="${x(index)}" cy="${y(point.value)}" r="3.5" fill="#8b7654" data-tooltip="${esc(`${ctx.label}|Asturias|${point.period}|${format(point.value,ctx.unit)}`)}"/>`:'').join('')}${periods.map((period,index)=>(index%Math.max(1,Math.ceil(periods.length/9))===0||index===periods.length-1)?`<text x="${x(index)}" y="${height-18}" text-anchor="middle">${esc(period)}</text>`:'').join('')}</svg>`;
  }
  function renderTrend(ctx){
    const grid=$('territory-trend-grid');grid.hidden=!ctx.temporal;if(!ctx.temporal)return;const periods=periodsFor(ctx).filter(period=>state.periods.has(period));$('territory-trend').innerHTML=lineChart(ctx);$('territory-trend-title').textContent=`Evolución · ${ctx.label}`;$('territory-trend-note').textContent=`${selectedLabel()} · sin interpolación`;$('territory-detail-unit').textContent=ctx.unit;$('territory-detail-table').innerHTML=`<thead><tr><th>Periodo</th><th>Selección</th><th>Asturias</th></tr></thead><tbody>${periods.map(period=>`<tr><td>${esc(period)}</td><td>${esc(format(selectionValue(ctx,[...state.selected],period),ctx.unit))}</td><td>${esc(format(datum('33000',period,ctx).value,ctx.unit))}</td></tr>`).join('')}</tbody>`;
  }
  function sourceReference(ctx,sample){
    if(ctx.cube==='parcelario_catastral')return {url:'https://www.catastro.hacienda.gob.es/es-ES/estadisticas_7.html',label:'Dirección General del Catastro · Datos municipios (Rústica)'};
    if(sample.fuente_id==='ign_cnig_mdt25_cob2')return {url:SOURCE_URLS.cnigRelief,label:'MDT25 del IGN/CNIG'};
    if(sample.fuente_id==='sadei'){
      if(ctx.cube==='entidades_por_tamano')return {url:SOURCE_URLS.sadeiSizes,label:'tabla SADEI 021206'};
      if(['numero_parroquias','numero_entidades_singulares'].includes(ctx.indicator))return {url:SOURCE_URLS.sadeiUnits,label:'tabla SADEI 021208'};
      return {url:SOURCE_URLS.sadeiSettlement,label:'tabla SADEI 02020416'};
    }
    if(ctx.cube==='superficie_municipal'||ctx.cube==='densidad_poblacion')return {url:SOURCE_URLS.sitpaMunicipalities,label:'capa oficial de concejos'};
    if(ctx.cube==='superficie_por_cuenca')return {url:SOURCE_URLS.sitpaBasins,label:'capa oficial de cuencas'};
    if(ctx.indicator==='superficie_embalses_ha')return {url:SOURCE_URLS.sitpaReservoirs,label:'capa oficial de embalses'};
    if(ctx.indicator==='superficie_lagos_lagunas_ha')return {url:SOURCE_URLS.sitpaLakes,label:'capa oficial de lagos y lagunas'};
    if(ctx.cube==='tipo_territorial')return {url:SOURCE_URLS.sitpaSea,label:'capa oficial de mar'};
    if(ctx.cube==='hidrografia')return {url:SOURCE_URLS.sitpaRivers,label:'capa oficial de red fluvial'};
    if(ctx.cube==='cubierta_urbana')return {url:SOURCE_URLS.sitpaUrban,label:'capa oficial de zonas urbanizadas'};
    if(ctx.cube==='espacios_protegidos')return {url:SOURCE_URLS.sitpaProtected,label:'servicio oficial de espacios protegidos',general:true};
    return null;
  }
  function renderMethod(ctx){
    const sample=indicatorRows(ctx)[0]||{},definition=meta.indicadores?.[ctx.indicator]?.definicion||ctx.label,source=meta.fuentes?.[sample.fuente_id]||sample.fuente_id||'Fuente oficial',period=ctx.cube==='parcelario_catastral'?'Padrón de cada ejercicio 2019–2026; datos a 31 de diciembre del año anterior':ctx.temporal?'1 de enero de cada año, 2001–2025':'Referencia cartográfica actual',reference=sourceReference(ctx,sample),sourceLink=reference?`<p class="source-links">Fuente: <a href="${esc(reference.url)}" target="_blank" rel="noopener noreferrer"${reference.general?' data-source-scope="general"':''}>${esc(reference.label)}</a>.</p>`:'',extra=ctx.cube==='espacios_protegidos'?'<p><strong>Superposiciones:</strong> el total se obtiene mediante unión geométrica; cada hectárea se cuenta una sola vez.</p>':ctx.cube==='relieve'||ctx.cube==='superficie_por_intervalo_altitud'?'<p><strong>Relieve:</strong> MDT25 IGN/CNIG, segunda cobertura PNOA 2015–2021, resolución de 25 m. Se excluyen las celdas nodata.</p>':'';
    const text=`<p><strong>${esc(definition)}</strong> · Unidad: ${esc(ctx.unit)}.</p><p><strong>Fuente:</strong> ${esc(source)}</p><p><strong>Referencia:</strong> ${esc(period)} ${ctx.cube==='parcelario_catastral'?'': '· CRS de los cálculos espaciales: '+esc(meta.crs||'EPSG:25830')}.</p><p>${esc(sample.nota_metodologica||'Los valores municipales proceden de la fuente indicada o de un cálculo espacial reproducible documentado por el Observatorio.')}</p>${extra}${sourceLink}`;$('territory-method').innerHTML=text;$('territory-method-content').innerHTML=`<p class="eyebrow">Fuente y metodología</p><h2>${esc(ctx.label)}</h2>${text}`;$('territory-data-version').textContent=`Territorio ${meta.version||'V13'}`;
  }
  function csvCell(value){const text=String(value??'');return /[;"\n]/.test(text)?`"${text.replaceAll('"','""')}"`:text;}
  function exportCsv(ctx){
    const periods=ctx.temporal?periodsFor(ctx).filter(period=>state.periods.has(period)):periodsFor(ctx),out=[];[...state.selected].forEach(code=>periods.forEach(period=>rawRows(ctx.indicator,code,period).filter(row=>!ctx.categoryLabel||state.categories.has(row.categoria_id)).forEach(row=>out.push([ctx.label,row.cubo_id,row.cod_ine,row.territorio,row.categoria||'',row.periodo,row.estado_dato==='observado'?String(row.valor).replace('.',','):'',ctx.unit,row.estado_dato,row.fuente_id]))));
    const header=['indicador','cubo','codigo_ine','territorio','categoria','periodo','valor','unidad','estado_dato','fuente'],content='\ufeff'+[header,...out].map(row=>row.map(csvCell).join(';')).join('\r\n'),blob=new Blob([content],{type:'text/csv;charset=utf-8'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`territorio_${state.view}_${ctx.indicator}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  function syncMunicipalities(){qa('#territory-territories-list input').forEach(box=>box.checked=state.selected.has(box.value));}
  function territoryFilters(){return $('territory-filter-territories').closest('.filters');}
  function render(){renderHeading();const ctx=context();updateControls(ctx);renderKpis(ctx);renderMap(ctx);renderTable(ctx);renderSummary(ctx);renderTrend(ctx);renderMethod(ctx);$('od-territory-jump').hidden=state.view!=='geography';window.OBS_AREA_TERRITORIO?.paint(state);window.OBS_CHART_TOOLTIP?.decorate(document);window.OBS_REFRESH_MUNICIPAL_DETAIL?.();window.OBS_REFRESH_SOURCE_LINKS?.();}
  function showParishSurface(updateHash=true){
    territoryFilters().hidden=true;
    $('territory-municipal-panel').classList.remove('active');$('territory-parish-panel').classList.add('active');
    qa('#territory-tabs button').forEach(button=>button.classList.toggle('active',button.dataset.view==='geography'));
    if(updateHash)history.replaceState(null,'','#geography-parishes');
  }
  function changeIndicator(key){
    state.indicator=key;state.measure='surface';state.periods=new Set();state.categories=new Set();
    if(key==='parish_surface'){showParishSurface();return;}
    territoryFilters().hidden=false;
    $('territory-parish-panel').classList.remove('active');$('territory-municipal-panel').classList.add('active');
    if(state.view==='parcelario')history.replaceState(null,'',`#parcelario/${key}`);
    render();
  }
  function activateView(view,updateHash=true){
    if(!VIEWS[view])view='geography';territoryFilters().hidden=false;
    $('territory-parish-panel').classList.remove('active');$('territory-municipal-panel').classList.add('active');
    state.view=view;const allowed=VIEWS[view].indicators.map(item=>item[0]);if(!allowed.includes(state.indicator)||state.indicator==='parish_surface')state.indicator=allowed[0];state.periods=new Set();state.categories=new Set();populateIndicator();if(updateHash)history.replaceState(null,'',`#${view}`);render();}
  function filterActions(details,stateKey,allValues){qa('[data-action]',details).forEach(button=>button.addEventListener('click',()=>{if(button.dataset.action==='done'){details.open=false;render();return;}const values=button.dataset.action==='all'?allValues():[];state[stateKey]=new Set(values);qa('input[type=checkbox]',details).forEach(box=>box.checked=state[stateKey].has(box.value));render();}));}

  populateMunicipalities();
  $('territory-tabs').addEventListener('click',event=>{const methodology=event.target.closest('button[data-methodology]');if(methodology){renderMethod(context());$('territory-method-dialog').showModal();return;}const button=event.target.closest('button[data-view]');if(button)activateView(button.dataset.view);});
  $('territory-indicator').addEventListener('change',event=>{changeIndicator(event.target.value);event.target.blur();});
  $('territory-measure').addEventListener('change',event=>{state.measure=event.target.value;state.periods=new Set();state.categories=new Set();render();event.target.blur();});
  $('territory-territories-list').addEventListener('change',event=>{if(event.target.type==='checkbox'){event.target.checked?state.selected.add(event.target.value):state.selected.delete(event.target.value);$('territory-territories-summary').textContent=state.selected.size===municipalCodes.length?'Todos':`${state.selected.size} seleccionados`;render();}});
  $('territory-period-list').addEventListener('change',event=>{if(event.target.type==='checkbox'){event.target.checked?state.periods.add(event.target.value):state.periods.delete(event.target.value);render();}});
  $('territory-category-list').addEventListener('change',event=>{if(event.target.type==='checkbox'){event.target.checked?state.categories.add(event.target.value):state.categories.delete(event.target.value);render();}});
  $('territory-search').addEventListener('input',event=>{const term=norm(event.target.value);qa('#territory-territories-list label').forEach(label=>label.hidden=!label.dataset.name.includes(term));});
  filterActions($('territory-filter-territories'),'selected',()=>municipalCodes);
  filterActions($('territory-filter-period'),'periods',()=>periodsFor(context()));
  filterActions($('territory-filter-category'),'categories',()=>categoriesFor(context()).map(item=>item.id));
  $('territory-reset').addEventListener('click',()=>{state.selected=new Set(municipalCodes);state.periods=new Set();state.categories=new Set();state.measure='surface';syncMunicipalities();render();});
  $('territory-export').addEventListener('click',()=>exportCsv(context()));
  $('od-to-parishes').addEventListener('click',()=>{changeIndicator('parish_surface');$('territory-parish-panel').querySelector('h2').setAttribute('tabindex','-1');$('territory-parish-panel').querySelector('h2').focus();});
  $('parish-back').addEventListener('click',()=>activateView('geography'));
  document.addEventListener('click',event=>qa('details.filter[open]').forEach(item=>{if(!item.contains(event.target))item.open=false;}));document.addEventListener('keydown',event=>{if(event.key==='Escape')qa('details.filter[open]').forEach(item=>item.open=false);});
  const initial=location.hash.slice(1);
  const [initialView,initialMetric]=initial.split('/');
  activateView(VIEWS[initialView]?initialView:'geography',false);
  if(initialView==='parcelario'&&VIEWS.parcelario.indicators.some(([key])=>key===initialMetric)){state.indicator=initialMetric;populateIndicator();render();}
  if(initial==='geography-parishes'){state.indicator='parish_surface';populateIndicator();showParishSurface(false);}
})();
