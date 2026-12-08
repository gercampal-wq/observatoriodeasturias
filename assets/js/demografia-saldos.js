/* Piloto de lectura de saldos. No modifica la serie oficial ni el mapa municipal. */
(() => {
  'use strict';
  const data=window.OBS_DATA;
  const panel=document.getElementById('balance-pilot');
  if(!data||!panel)return;
  const scope=document.getElementById('balance-scope');
  const content=document.getElementById('balance-content');
  const guide=document.getElementById('balance-guide');
  const names=new Map(data.municipalities.map(x=>[x.code,x.name]));
  const all=[...names.keys()];
  const signed=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0,signDisplay:'exceptZero',useGrouping:'always'});
  const fmt=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2,useGrouping:'always'});
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const births='https://www.sadei.es/sadei/pxweb/es/01/02__08__06__06/0208060624.px/';
  const deaths='https://www.sadei.es/sadei/pxweb/es/01/02__08__10/02081002.px/';
  const rates='https://www.sadei.es/sadei/pxweb/es/01/02__08__04/02080408.px/';
  const migration='https://www.ine.es/jaxiT3/Tabla.htm?t=69767';
  const link=(url,caption)=>`<a href="${url}">${caption}</a>`;
  const naturalLinks=`${link(births,'SADEI: nacimientos')} · ${link(deaths,'SADEI: defunciones')}`;
  const migLink=link(migration,'INE: migraciones (EMCR)');
  const rateLink=link(rates,'SADEI: consultar estadísticas de movimiento natural');
  const dictionary={
    saldo_vegetativo:['Saldo vegetativo','Nacimientos menos defunciones de la población residente. Si es negativo, hubo más defunciones que nacimientos.',naturalLinks,'personas',''],
    saldo_migratorio:['Saldo migratorio total','Llegadas menos salidas del concejo por cambios de residencia. Incluye movimientos interiores y con el extranjero.',migLink,'personas',''],
    saldo_migratorio_interior:['Saldo migratorio interior','Llegadas menos salidas por cambios de residencia dentro de España, incluidos los movimientos entre concejos asturianos.',migLink,'personas',''],
    saldo_migratorio_exterior:['Saldo migratorio exterior','Llegadas desde el extranjero menos salidas al extranjero, según la residencia.',migLink,'personas',''],
    nacimientos:['Nacimientos','Nacidos vivos según la residencia de la madre, no el lugar del parto.',link(births,'SADEI: nacimientos'),'personas',''],
    defunciones:['Defunciones','Fallecimientos según el concejo de residencia, no el lugar de la defunción.',link(deaths,'SADEI: defunciones'),'personas',''],
    tasa_natalidad:['Tasa bruta de natalidad','Frecuencia de nacimientos en relación con la población de referencia. No equivale al número de nacimientos.',rateLink,'‰','Por cada 1.000 habitantes de la población de referencia de la serie.'],
    tasa_mortalidad:['Tasa bruta de mortalidad','Frecuencia de defunciones en relación con la población de referencia. No está ajustada por edad.',rateLink,'‰','Por cada 1.000 habitantes de la población de referencia de la serie.'],
    tasa_saldo_vegetativo:['Tasa de saldo vegetativo','Saldo entre nacimientos y defunciones expresado con respecto a la población de referencia.',rateLink,'‰','Por cada 1.000 habitantes de la población de referencia de la serie.']
  };
  const measure=(metric,code,year)=>{
    const x=data.series[metric]?.Total?.[code]?.[year];
    return typeof x==='number'&&Number.isFinite(x)?x:null;
  };
  const any=(k,y)=>all.some(code=>measure(k,code,y)!==null);
  const exact=(k,y,sel)=>{
    const observed=sel.map(code=>measure(k,code,y)).filter(v=>v!==null);
    return {n:observed.length,sum:observed.length===sel.length&&sel.length?observed.reduce((n,v)=>n+v,0):null};
  };
  const positive=v=>v===null?'Sin dato':signed.format(v).replace('-', '−');
  const axisLimit=mx=>{if(mx<1)return 1;const pow=10**Math.floor(Math.log10(mx));return [1,2,2.5,5,10].find(f=>f*pow>=mx)*pow;};
  const kinds=[['natural','Saldo vegetativo','saldo_vegetativo'],['migration','Saldo migratorio','saldo_migratorio']];
  let last='';
  function renderGuide(metric,ys,sel){
    const row=dictionary[metric];
    if(!row){guide.innerHTML='<p>Elige un indicador para consultar su definición, el año y la fuente.</p>';return;}
    const [label,definition,source,unit,denominator]=row;
    const year=[...ys].reverse().find(y=>any(metric,y));
    const valid=year==null?0:sel.filter(c=>measure(metric,c,year)!==null).length;
    const value=sel.length===1&&year!=null?measure(metric,sel[0],year):null;
    const unitLabel=unit==='‰'?'Por mil habitantes (‰)':unit;
    guide.innerHTML=`<p><strong>${label}</strong> · ${year??'sin año disponible'}</p><p>${definition}</p>${value===null?'':`<p><strong>${unit==='personas'?signed.format(value)+' personas':fmt.format(value)+' ‰'}</strong></p>`}<dl class="balance-pilot-facts"><div><dt>Unidad</dt><dd>${unitLabel}</dd></div>${denominator?`<div><dt>Base de cálculo</dt><dd>${denominator}</dd></div>`:''}<div><dt>Cobertura de la selección</dt><dd>${valid} de ${sel.length} con dato${year==null?'':` en ${year}`}</dd></div><div><dt>${unit==='‰'?'Referencia estadística':'Fuente estadística'}</dt><dd>${source}</dd></div></dl>`;
  }
  function render(st){
    if(st?.section!=='dynamics')return;
    panel.hidden=false;
    const inputs=[...document.querySelectorAll('#years-list input:checked')];
    const years=[...new Set(inputs.map(el=>Number(el.value)).filter(Number.isInteger))].sort((a,b)=>a-b);
    const sel=(st.municipalities||[]).filter(code=>names.has(code)).sort();
    const cache=JSON.stringify([st.metric,years,sel]);if(cache===last)return;last=cache;
    renderGuide(st.metric,years,sel);
    const yearsBoth=years.filter(y=>kinds.every(([,,key])=>any(key,y)));
    const region=sel.length===all.length?'Asturias · 78 concejos':sel.length===1?names.get(sel[0]):`${sel.length} concejos seleccionados`;
    const period=yearsBoth.length<=1?yearsBoth.join(''):yearsBoth.every((y,i)=>!i||y===yearsBoth[i-1]+1)?`${yearsBoth[0]}–${yearsBoth.at(-1)}`:yearsBoth.join(', ');
    scope.textContent=region+(period?` · ${period}`:'');
    if(!sel.length||!yearsBoth.length){content.innerHTML=`<p class="empty-state">${!sel.length?'Selecciona al menos un concejo.':'Ningún año seleccionado tiene las dos series publicadas.'}</p>`;return;}
    const rows=yearsBoth.map(year=>({year,amounts:kinds.map(([,,key])=>exact(key,year,sel))}));
    const max=Math.max(1,...rows.flatMap(r=>r.amounts.map(a=>Math.abs(a.sum??0))));
    const limit=axisLimit(max);
    const kpis=rows.at(-1).amounts.map(({sum,n},i)=>`<div class="balance-pilot-kpi" data-kind="${kinds[i][0]}"><span>${kinds[i][1]}</span><strong>${positive(sum)}</strong><small>${rows.at(-1).year} · ${sum===null?`${n}/${sel.length} concejos con dato`:'personas'}</small></div>`).join('');
    const bars=rows.map(({year,amounts})=>`<div class="balance-pilot-year" data-year="${year}"><strong>${year}</strong><div class="balance-pilot-tracks">${amounts.map(({sum:v},i)=>{
      if(v===null)return '<span class="balance-pilot-track"></span>';
      const width=Math.abs(v)/limit*50,x=v<0?50-width:50;
      return `<span class="balance-pilot-track"><i class="balance-pilot-bar ${kinds[i][0]}${v===0?' zero':''}" style="width:${v===0?'5px':width+'%'};left:${v===0?'calc(50% - 2px)':x+'%'}"></i></span>`;
    }).join('')}</div><div class="balance-pilot-values">${amounts.map(({sum},i)=>`<span class="${kinds[i][0]}">${sum===null?'—':positive(sum)}</span>`).join('')}</div></div>`).join('');
    const table=rows.map(({year,amounts})=>`<tr><th scope="row">${year}</th>${amounts.map(({sum,n})=>`<td>${sum===null?`Sin dato (${n}/${sel.length})`:positive(sum)}</td>`).join('')}</tr>`).join('');
    content.innerHTML=`<div class="balance-pilot-kpis">${kpis}</div><div class="balance-pilot-legend" aria-hidden="true">${kinds.map(([id,label])=>`<span><i class="balance-pilot-key ${id}"></i>${label}</span>`).join('')}</div><div class="balance-pilot-chart" aria-hidden="true"><div class="balance-pilot-axis"><span></span><div class="balance-pilot-scale"><span>${signed.format(-limit)}</span><span>0</span><span>${signed.format(limit)}</span></div><span>Personas</span></div>${bars}</div><details class="balance-pilot-details"><summary>Ver los valores por año</summary><table aria-label="Saldos por año, en personas"><thead><tr><th scope="col">Año</th><th scope="col">Vegetativo</th><th scope="col">Migratorio</th></tr></thead><tbody>${table}</tbody></table><p class="balance-pilot-caption">No se calcula un total si falta algún concejo de la selección.</p></details><p class="balance-pilot-caption">${naturalLinks} · ${migLink}</p>`;
  }
  window.addEventListener('obs:demography-change',e=>render(e.detail));
})();
