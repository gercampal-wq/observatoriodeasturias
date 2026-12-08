(() => {
  'use strict';
  const DATA=window.OBS_PROFILE;if(!DATA)return;
  const $=id=>document.getElementById(id),esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const fmt0=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0}),fmt2=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
  const names=Object.fromEntries(DATA.municipalities.map(item=>[item.code,item.name]));
  const params=new URLSearchParams(location.search),requested=(params.get('c')||'').split(',').filter(code=>names[code]);
  const selected=new Set(requested.length?requested:DATA.municipalities.slice(0,3).map(item=>item.code));
  const areaOrder=DATA.meta?.areas||[...new Set(DATA.indicators.map(item=>item.area))],requestedArea=params.get('area')||'';
  let activeArea=areaOrder.includes(requestedArea)?requestedArea:'';
  const colors=['#075866','#b77764','#7e9b73','#8e7da1','#d09a34','#3e78a4','#8d5d43','#446f68'];
  const SOURCES={
    ine:{label:'Datos INE ↗',url:'https://www.ine.es/dyngs/INEbase/operacion.htm?c=Estadistica_C&cid=1254736177010&menu=resultados&idp=1254735572981'},
    sadeiUnits:{label:'Datos SADEI ↗',url:'https://www.sadei.es/sadei/pxweb/es/01/02__12/021208.px/'},
    sitpaMunicipalities:{label:'Datos Principado de Asturias ↗',url:'https://sig.asturias.es/servicios/rest/services/UnidadesAdministrativas/MapServer/2'},
    sitpaUrban:{label:'Datos Principado de Asturias ↗',url:'https://sig.asturias.es/servicios/rest/services/CubiertaTerrestre/MapServer/4'},
    sitpaProtected:{label:'Fuente general: Principado de Asturias ↗',url:'https://sig.asturias.es/servicios/rest/services/EspaciosProtegidos/MapServer'},
    cnig:{label:'Datos IGN / CNIG ↗',url:'https://centrodedescargas.cnig.es/CentroDescargas/mdt25-segunda-cobertura'},
    eiel:{label:'Datos EIEL ↗',url:'https://mptmd.gob.es/portal/politica-territorial/local/coop_econom_local_estado_fondos_europeos/eiel.html'},
    seteleco:{label:'Datos SETELECO ↗',url:'https://digital.gob.es/telecomunicaciones-infraestructuras-digitales/areas-interes/banda-ancha/informacion-cobertura/mapas-cobertura-agregada'}
  };

  function indicatorSources(indicator){
    if(indicator.sourceUrl)return [{label:indicator.sourceLabel||`Datos ${indicator.source||'fuente oficial'} ↗`,url:indicator.sourceUrl}];
    if(['population','change5','change10','change20','old','ageing','foreign'].includes(indicator.id))return [SOURCES.ine];
    if(indicator.id==='density')return [SOURCES.ine,SOURCES.sitpaMunicipalities];
    if(indicator.id==='surface')return [SOURCES.sitpaMunicipalities];
    if(['parishes','entities'].includes(indicator.id))return [SOURCES.sadeiUnits];
    if(['altitude','slope'].includes(indicator.id))return [SOURCES.cnig];
    if(indicator.id==='urban')return [SOURCES.sitpaUrban];
    if(indicator.id==='protected')return [SOURCES.sitpaProtected];
    if(['water','sewer','accessible'].includes(indicator.id))return [SOURCES.eiel];
    if(['ftth','broadband100','fiveg'].includes(indicator.id))return [SOURCES.seteleco];
    return [];
  }
  function sourceFooter(indicators){
    const sources=[...new Map(indicators.flatMap(indicatorSources).map(source=>[source.url,source])).values()];
    return sources.length?`<div class="obs-source-links" data-obs-manual-source="true">${sources.map(source=>`<a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.label)}</a>`).join('')}</div>`:'';
  }

  function format(value,unit){if(value==null||!Number.isFinite(Number(value)))return '—';const n=Number(value),text=Math.abs(n)>=1000?fmt0.format(n):fmt2.format(n);return unit==='%'?`${text} %`:unit==='personas'?text:`${text} ${unit}`;}
  function visibleIndicators(){return activeArea?DATA.indicators.filter(indicator=>indicator.area===activeArea):DATA.indicators;}
  function updateUrl(){const search=new URLSearchParams(location.search);if(selected.size)search.set('c',[...selected].join(','));else search.delete('c');if(activeArea)search.set('area',activeArea);else search.delete('area');history.replaceState(null,'',`${location.pathname}?${search}`);}
  function checks(){
    $('profile-municipalities').innerHTML=DATA.municipalities.map(item=>`<label data-name="${esc(item.name.toLocaleLowerCase('es'))}"><input type="checkbox" value="${item.code}" ${selected.has(item.code)?'checked':''}><span>${esc(item.name)}</span></label>`).join('');
    $('profile-municipalities').addEventListener('change',event=>{if(!event.target.matches('input'))return;event.target.checked?selected.add(event.target.value):selected.delete(event.target.value);render();});
  }
  function table(){
    const codes=[...selected].sort((a,b)=>names[a].localeCompare(names[b],'es')),indicators=visibleIndicators();
    $('profile-table').innerHTML=`<thead><tr><th>Indicador</th><th>Periodo</th>${codes.map(code=>`<th>${esc(names[code])}</th>`).join('')}<th>Fuente</th></tr></thead><tbody>${indicators.map(ind=>`<tr><td><strong>${esc(ind.label)}</strong><small>${esc(ind.area)}</small></td><td>${esc(ind.period)}</td>${codes.map(code=>`<td>${format(ind.values[code],ind.unit)}</td>`).join('')}<td>${esc(ind.source)}</td></tr>`).join('')}</tbody>`;
    const card=$('profile-table').closest('.table-card');card.querySelector(':scope > .obs-source-links')?.remove();card.insertAdjacentHTML('beforeend',sourceFooter(indicators));
  }
  function charts(){
    const codes=[...selected].sort((a,b)=>names[a].localeCompare(names[b],'es')),featuredIds=new Set(['surface','change10','labor_employment','economy_vab_per_capita','primary_livestock_farms','industry_employment_share','tourism_beds','water','education_students','health_primary','elections_turnout']),featured=visibleIndicators().filter(ind=>featuredIds.has(ind.id));
    $('profile-charts').innerHTML=featured.map(ind=>{const values=codes.map(code=>Number(ind.values[code])).filter(Number.isFinite),max=Math.max(...values.map(Math.abs),1);return `<article class="chart-card profile-chart"><div class="card-title"><h3>${esc(ind.label)}</h3><span>${esc(ind.period)} · ${esc(ind.unit)}</span></div><div class="profile-bars">${codes.map((code,index)=>{const value=ind.values[code],width=Number.isFinite(Number(value))?Math.abs(Number(value))/max*100:0;return `<div class="profile-bar-row"><span>${esc(names[code])}</span><i><b style="width:${width}%;background:${colors[index%colors.length]}"></b></i><strong>${format(value,ind.unit)}</strong></div>`;}).join('')}</div>${sourceFooter([ind])}</article>`;}).join('');
  }
  function areaTabs(){
    $('profile-area-tabs').innerHTML=['',...areaOrder].map(area=>`<button type="button" role="tab" data-area="${esc(area)}" aria-selected="${area===activeArea?'true':'false'}">${esc(area||'Todas')}</button>`).join('');
    $('profile-area-tabs').addEventListener('click',event=>{const button=event.target.closest('button[data-area]');if(!button)return;activeArea=button.dataset.area;$('profile-area-tabs').querySelectorAll('button').forEach(item=>item.setAttribute('aria-selected',String(item===button)));$('profile-area-title').textContent=activeArea||'Indicadores principales';render();});
    $('profile-area-title').textContent=activeArea||'Indicadores principales';
  }
  function render(){
    document.querySelectorAll('#profile-municipalities input').forEach(input=>input.checked=selected.has(input.value));
    $('profile-summary').textContent=selected.size?`${selected.size} concejo${selected.size===1?'':'s'} seleccionado${selected.size===1?'':'s'}`:'Ningún concejo seleccionado';
    $('profile-empty').hidden=!!selected.size;$('profile-output').hidden=!selected.size;if(selected.size){table();charts();}updateUrl();
  }
  function csv(){const codes=[...selected],rows=[['indicador','area','periodo','unidad','fuente',...codes.map(code=>names[code])],...visibleIndicators().map(ind=>[ind.label,ind.area,ind.period,ind.unit,ind.source,...codes.map(code=>ind.values[code]??'')])],cell=value=>`"${String(value).replace(/"/g,'""')}"`,blob=new Blob(['\ufeff'+rows.map(row=>row.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`comparador_municipios_${activeArea?activeArea.toLocaleLowerCase('es').replace(/\s+/g,'_'):'todas_las_areas'}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

  checks();areaTabs();$('profile-search').addEventListener('input',event=>{const query=event.target.value.trim().toLocaleLowerCase('es');document.querySelectorAll('#profile-municipalities label').forEach(label=>label.hidden=!label.dataset.name.includes(query));});
  $('profile-all').addEventListener('click',()=>{DATA.municipalities.forEach(item=>selected.add(item.code));render();});$('profile-none').addEventListener('click',()=>{selected.clear();render();});$('profile-csv').addEventListener('click',csv);render();
})();
