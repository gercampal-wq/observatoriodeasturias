(() => {
  const box=document.getElementById('od-surface-density'),data=window.OBS_TERRITORY;
  if(!box||!data)return;
  const esc=val=>String(val??'').replace(/[<>&"']/g,key=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[key]));
  const number=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2}),format=v=>number.format(v);
  const observed=data.observaciones.filter(v=>v.estado_dato==='observado'&&v.cod_ine!=='33000'&&Number.isFinite(v.valor)&&v.valor>=0);
  const surface=new Map(observed.filter(v=>v.indicador_id==='superficie_km2').map(v=>[v.cod_ine,v.valor]));
  const density=observed.filter(v=>v.indicador_id==='densidad_poblacion');
  const period=density.map(v=>String(v.periodo)).sort().at(-1);
  const records=density.filter(v=>String(v.periodo)===period&&surface.has(v.cod_ine)).map(v=>({code:v.cod_ine,name:v.territorio,area:surface.get(v.cod_ine),density:v.valor})).sort((a,b)=>a.name.localeCompare(b.name,'es'));
  const detail=box.querySelector('details'),body=detail.querySelector('tbody'),figure=box.querySelector('.od-graphic'),focus=box.querySelector('.od-focus'),meta=box.querySelector('.od-meta');
  const areaMax=Math.max(100,Math.ceil(Math.max(0,...records.map(v=>v.area))/100)*100);
  const referenceMax=Math.max(10,...records.map(v=>v.density));
  const densityUnit=10**Math.floor(Math.log10(referenceMax)),densityMax=Math.max(10,Math.ceil(referenceMax/densityUnit)*densityUnit);
  const densityTicks=[0,...Array.from({length:Math.floor(Math.log10(densityMax))+1},(_,i)=>10**i)].filter(v=>v===densityMax||v<=densityMax/2.5);
  if(densityTicks.at(-1)!==densityMax)densityTicks.push(densityMax);
  const width=640,height=290,edge={l:58,r:23,t:18,b:59},x=v=>edge.l+(width-edge.l-edge.r)*v/areaMax,y=v=>height-edge.b-(height-edge.b-edge.t)*Math.log10(1+v)/Math.log10(1+densityMax);
  function paint({selected,view,indicator}){
    box.hidden=view!=='geography'||indicator!=='surface';
    if(box.hidden)return;
    const all=selected.size===surface.size,active=records.filter(v=>selected.has(v.code)),selectedFirst=[...records].sort((a,b)=>Number(selected.has(a.code))-Number(selected.has(b.code)));
    meta.textContent=`Densidad: ${period??'sin periodo'} · ${active.length}/${selected.size} concejos seleccionados con ambas cifras · ${records.length}/${surface.size} en total`;
    if(!records.length){figure.textContent='No hay pares comparables de superficie y densidad.';body.innerHTML='';return;}
    figure.innerHTML=`<svg class="od-chart" viewBox="0 0 ${width} ${height}" role="group" aria-label="Gráfico de dispersión: superficie y densidad de población">
      ${densityTicks.map(v=>`<line class="od-grid" x1="${edge.l}" x2="${width-edge.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${edge.l-7}" y="${y(v)+4}" text-anchor="end">${format(v)}</text>`).join('')}
      ${Array.from({length:Math.floor(areaMax/100)+1},(_,i)=>i*100).map(v=>`<line class="od-grid" x1="${x(v)}" x2="${x(v)}" y1="${edge.t}" y2="${height-edge.b}"/><text x="${x(v)}" y="${height-edge.b+19}" text-anchor="middle">${format(v)}</text>`).join('')}
      <line class="od-axis" x1="${edge.l}" x2="${width-edge.r}" y1="${height-edge.b}" y2="${height-edge.b}"/><line class="od-axis" x1="${edge.l}" x2="${edge.l}" y1="${edge.t}" y2="${height-edge.b}"/>
      <text x="345" y="278" text-anchor="middle">Superficie municipal (km²)</text><text x="14" y="126" text-anchor="middle" transform="rotate(-90 14 126)">Densidad (hab./km²)</text>
      <g class="od-dots">${selectedFirst.map(v=>{const included=selected.has(v.code),tip=`${v.name}: ${format(v.area)} km² · ${format(v.density)} hab./km²`;return `<circle cx="${x(v.area)}" cy="${y(v.density)}" r="${included&&!all?5.8:4.5}" fill="${included?'#16796f':'#a7bfbb'}" tabindex="${included?'0':'-1'}" data-summary="${esc(tip)}" aria-label="${esc(tip)}"><title>${esc(tip)}</title></circle>`;}).join('')}</g></svg>`;
    focus.textContent=active.length===1?`${active[0].name}: ${format(active[0].area)} km² · ${format(active[0].density)} hab./km²`:active.length?'Señala o toca un punto para leer sus valores.':'No hay concejos seleccionados. Los puntos en gris son la referencia.';
    figure.querySelectorAll('circle').forEach(point=>['focus','mouseenter','click'].forEach(event=>point.addEventListener(event,()=>{focus.textContent=point.dataset.summary;})));
    body.innerHTML=(active.length?active:records).map(v=>`<tr data-code="${esc(v.code)}"><th scope="row">${esc(v.name)}</th><td>${format(v.area)}</td><td>${format(v.density)}</td></tr>`).join('');
  }
  window.OBS_AREA_TERRITORIO={paint};
})();
