/* V18 · densidad municipal conectada a los filtros demográficos. */
(() => {
  'use strict';
  const DATA=window.OBS_TERRITORY,MAP=window.OBS_MAP,UI=window.OBS_DEMOGRAPHY_UI;
  if(!DATA||!MAP||!UI)return;
  const $=id=>document.getElementById(id),esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const fmt2=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
  const rows=DATA.observaciones.filter(row=>row.indicador_id==='densidad_poblacion'&&row.cod_ine!=='33000'&&row.estado_dato==='observado').map(row=>({code:row.cod_ine,name:row.territorio,value:Number(row.valor),year:row.periodo})).sort((a,b)=>b.value-a.value);
  if(!rows.length)return;
  const surfaces=Object.fromEntries(DATA.observaciones.filter(row=>row.indicador_id==='superficie_km2'&&row.cod_ine!=='33000'&&row.estado_dato==='observado').map(row=>[row.cod_ine,Number(row.valor)]));
  const byCode=Object.fromEntries(rows.map(row=>[row.code,row])),palette=['#edf5f2','#c9e1db','#8fc1b6','#4e9b8d','#176f69','#0c4848'];
  const values=rows.map(row=>row.value),min=Math.min(...values),max=Math.max(...values),step=(max-min)/6||1;
  const color=value=>palette[Math.min(5,Math.max(0,Math.floor((value-min)/step)))];
  const legend=palette.map((swatch,index)=>{const from=min+step*index,to=index===5?max:min+step*(index+1);return `<div class="legend-row"><i class="legend-swatch" style="background:${swatch}"></i><span>${fmt2.format(from)}–${fmt2.format(to)}</span></div>`;}).join('');
  const map=$('density-municipal-map'),table=$('density-municipal-table'),kpis=$('density-municipal-kpis');
  if(!map||!table||!kpis)return;
  const kpi=(label,value,note)=>`<article class="primary-kpi"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(note)}</small></article>`;
  function render(){
    const state=UI.getState(),selected=new Set(state.municipalities),chosen=rows.filter(row=>selected.has(row.code));
    map.innerHTML=`<svg viewBox="${MAP.viewBox}" role="img" aria-label="Mapa municipal de densidad de población">${MAP.paths.map(path=>{const row=byCode[path.code],active=selected.has(path.code);return `<path data-code="${path.code}" d="${path.d}" ${path.transform?`transform="${path.transform}"`:''} fill="${row?color(row.value):'#e6ebe9'}" class="${active?'selected':'dimmed'}"><title>${esc(row?`${row.name}: ${fmt2.format(row.value)} hab./km²`:path.code)}</title></path>`;}).join('')}</svg>`;
    map.querySelectorAll('path[data-code]').forEach(path=>path.addEventListener('click',event=>{const next=new Set(selected),code=path.dataset.code;if(event.ctrlKey||event.metaKey||event.shiftKey){next.has(code)?next.delete(code):next.add(code);}else{next.clear();next.add(code);}UI.setMunicipalities([...next]);}));
    $('density-municipal-legend').innerHTML=`<div class="legend-title">Densidad de población · ${esc(rows[0].year)}</div>${legend}`;
    table.innerHTML=chosen.length?`<thead><tr><th>Municipio</th><th>Densidad</th></tr></thead><tbody>${chosen.map(row=>`<tr><td>${esc(row.name)}</td><td>${fmt2.format(row.value)} hab./km²</td></tr>`).join('')}</tbody>`:'<tbody><tr><td>No hay municipios seleccionados.</td></tr></tbody>';
    const ordered=chosen.map(row=>row.value).sort((a,b)=>a-b),middle=Math.floor(ordered.length/2),medianValue=ordered.length?(ordered.length%2?ordered[middle]:(ordered[middle-1]+ordered[middle])/2):null;
    const area=chosen.reduce((sum,row)=>sum+(surfaces[row.code]||0),0),population=chosen.reduce((sum,row)=>sum+(surfaces[row.code]||0)*row.value,0),aggregate=area?population/area:null,highest=chosen[0];
    kpis.innerHTML=kpi(selected.size===rows.length?'Asturias':'Selección',aggregate==null?'—':`${fmt2.format(aggregate)} hab./km²`,`${chosen.length} concejos`)+kpi('Mayor densidad',highest?`${fmt2.format(highest.value)} hab./km²`:'—',highest?.name||'Sin selección')+kpi('Mediana municipal',medianValue==null?'—':`${fmt2.format(medianValue)} hab./km²`,`${chosen.length} concejos`);
  }
  window.addEventListener('obs:demography-change',render);render();
})();
