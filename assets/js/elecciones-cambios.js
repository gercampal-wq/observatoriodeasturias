(() => {
  const box=document.getElementById('od-vote-change'),data=window.OBS_ELECTIONS;
  if(!box||!data)return;
  const esc=val=>String(val??'').replace(/[<>&"']/g,key=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[key]));
  const fmt0=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0});
  const fmt1=new Intl.NumberFormat('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1});
  const pct=v=>fmt1.format(v)+' %',delta=v=>`${Math.abs(v)<.05?'':v>0?'+':'−'}${fmt1.format(Math.abs(v))} pp`;
  const meta=box.querySelector('.od-meta'),chart=box.querySelector('.od-result-spark'),method=box.querySelector('.od-description'),detail=box.querySelector('details'),body=detail.querySelector('tbody'),head=detail.querySelector('thead tr');
  const sums=arr=>arr.reduce((a,b)=>a+b,0);
  function checkedTotals(e,codes){
    const totals=e.total?.['0'];
    return codes.map(code=>{
      const total=totals?.[code];
      if(!Number.isFinite(total)||total<=0)return null;
      const all=e.parties.map(p=>e.values?.['0']?.[p.id]?.[code]).filter(Number.isFinite);
      return sums(all)===total?total:null;
    });
  }
  function count(e,codes,family){
    return sums(e.parties.filter(p=>p.family===family).flatMap(p=>codes.map(code=>e.values?.['0']?.[p.id]?.[code]??0)));
  }
  function dateLabel(e){return /^\d{4}-\d{2}-\d{2}$/.test(e.id)?e.id.slice(8)+'/'+e.id.slice(5,7)+'/'+e.id.slice(0,4):e.label;}
  function paint(config){
    box.hidden=!config;
    if(!config)return;
    const {a,b,codes,label,type}=config,scope=type==='municipales'?'Elecciones municipales':type==='autonomicas'?'Elecciones autonómicas':'Elecciones al Congreso';
    meta.textContent=`${scope} · ${label}`;
    method.innerHTML=`Porcentaje sobre los votos a candidaturas (no incluye votos blancos ni nulos). Se agrupan candidaturas según las familias del Observatorio; las coaliciones y las siglas pueden cambiar. La representación se muestra aparte, en ${type==='municipales'?'concejales':'diputados'}, no en puntos porcentuales. <a href="${esc(a.sourceUrl||data.meta.sourcePages[type])}">Fuente A</a> · <a href="${esc(b.sourceUrl||data.meta.sourcePages[type])}">Fuente B</a>.`;
    const empty=msg=>{chart.innerHTML='<p class="od-help">'+esc(msg)+'</p>';detail.hidden=true;body.innerHTML='';};
    if(!codes.length){empty('Selecciona al menos un concejo para comparar convocatorias.');return;}
    if(a.id===b.id){empty('Selecciona dos convocatorias distintas.');return;}
    const validA=checkedTotals(a,codes),validB=checkedTotals(b,codes);
    const comparable=codes.filter((code,i)=>validA[i]!=null&&validB[i]!=null);
    if(comparable.length!==codes.length){empty('No se puede comprobar el total de votos de ambas convocatorias para todo el ámbito seleccionado.');return;}
    const denomA=sums(validA),denomB=sums(validB),familiesA=new Set(a.parties.map(p=>p.family)),familiesB=new Set(b.parties.map(p=>p.family));
    // La codificación existente coloca algunas candidaturas con «IU» bajo «otras».
    // Si aportan votos aquí, no unir dos porcentajes que no tienen la misma cobertura.
    const mismatchedIU=e=>e.parties.filter(p=>p.family==='other'&&/(?:^|[\s_/-])IU(?:$|[\s_/-])/i.test(p.label)).some(p=>codes.some(code=>(e.values?.['0']?.[p.id]?.[code]??0)>0));
    const excludedIU=familiesA.has('iu')&&familiesB.has('iu')&&(mismatchedIU(a)||mismatchedIU(b));
    const eligible=Object.entries(data.families).filter(([id])=>id!=='other'&&familiesA.has(id)&&familiesB.has(id)&&!(excludedIU&&id==='iu'));
    if(excludedIU)method.insertAdjacentHTML('beforeend',' <strong>IU no se enlaza:</strong> alguna candidatura con esas siglas se clasifica como «otras» en el ámbito y las convocatorias elegidos.');
    const ranked=eligible.map(([id,item])=>{const nA=count(a,comparable,id),nB=count(b,comparable,id),vA=100*nA/denomA,vB=100*nB/denomB;return {name:item.label,nA,nB,vA,vB,delta:vB-vA};}).filter(v=>v.nA>0||v.nB>0).sort((x,y)=>Math.max(y.vA,y.vB)-Math.max(x.vA,x.vB)||x.name.localeCompare(y.name,'es'));
    if(!ranked.length){empty('No hay familias con votos en el ámbito y presentes en ambas convocatorias.');return;}
    const shortA=dateLabel(a),shortB=dateLabel(b);
    const max=Math.min(100,Math.max(10,Math.ceil(Math.max(...ranked.flatMap(v=>[v.vA,v.vB]))/10)*10)),y=v=>31-v/max*27;
    const chartRow=v=>{const changeClass=Math.abs(v.delta)<.05?'':v.delta>0?' od-vote-up':' od-vote-down',name=esc(v.name);
      return `<div class="od-vote-row"><strong class="od-vote-name">${name}</strong><div><svg class="od-vote-spark" viewBox="0 0 130 34" preserveAspectRatio="none" aria-hidden="true">
        <line x1="4" x2="126" y1="31" y2="31" stroke="#d1e4df" vector-effect="non-scaling-stroke"/><line x1="4" y1="${y(v.vA)}" x2="126" y2="${y(v.vB)}" stroke="#277570" stroke-width="2.2" vector-effect="non-scaling-stroke"/>
        <ellipse cx="4" cy="${y(v.vA)}" rx="3.1" ry="3" fill="#277570"/><ellipse cx="126" cy="${y(v.vB)}" rx="3.1" ry="3" fill="#277570"/>
      </svg><div class="od-vote-pair"><span>${pct(v.vA)}</span><span>${pct(v.vB)}</span></div></div><span class="od-vote-change${changeClass}">${delta(v.delta)}</span></div>`;};
    chart.innerHTML=`<div class="od-vote-row od-vote-head"><span>Formación</span><div class="od-vote-pair"><span>${esc(shortA)}</span><span>${esc(shortB)}</span></div><span class="od-vote-change">B − A</span></div>${ranked.slice(0,6).map(chartRow).join('')}<p class="od-help">Escala común: 0–${fmt0.format(max)} %. Se enlazan solo las formaciones presentes en ambas convocatorias.</p>`;
    detail.hidden=false;
    detail.querySelector('summary').textContent=`Ver datos de las ${ranked.length} formaciones comparables`;
    head.innerHTML=`<th scope="col">Formación</th><th scope="col">${esc(shortA)} · votos (%)</th><th scope="col">${esc(shortB)} · votos (%)</th><th scope="col">Diferencia B − A</th>`;
    const cell=(n,v)=>`${fmt0.format(n)} (${pct(v)})`;
    body.innerHTML=ranked.map(v=>`<tr><th scope="row">${esc(v.name)}</th><td>${cell(v.nA,v.vA)}</td><td>${cell(v.nB,v.vB)}</td><td>${delta(v.delta)}</td></tr>`).join('')+`<tr><th scope="row">Votos a candidaturas (denominador)</th><td>${fmt0.format(denomA)}</td><td>${fmt0.format(denomB)}</td><td>—</td></tr>`;
  }
  window.OBS_AREA_ELECCIONES={paint};
})();
