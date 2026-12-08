(() => {
  'use strict';
  const colors=['#146763','#416e99','#a45a29','#823e5e','#6b6335','#785093','#277482','#66764d','#5f6570'];
  const f=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2}),num=n=>Number.isFinite(n)?f.format(n):'Sin dato';
  const codesExample=['33018','33041','33077'];
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeURL=v=>{try {const u=new URL(v);return u.protocol==='https:'?esc(u.href):null;}catch{return null;}};
  const link=(url,caption)=>safeURL(url)?`<a href="${safeURL(url)}">${esc(caption)}</a>`:esc(caption);
  const fmt=(n,u='')=>Number.isFinite(n)?num(n)+(u?' '+u:''):'Sin dato';
  const cell=(n,u)=>esc(fmt(n,u));
  function panel(anchor,key,title,period,lead,body,notes){
    if(!anchor)return;
    const id='obs-productiva-'+key;
    let host=document.getElementById(id);
    if(!title){if(host)host.hidden=true;return;}
    if(!host){host=document.createElement('section');host.id=id;host.className='obs-productiva';host.dataset.preview=key;host.setAttribute('aria-labelledby',id+'-heading');}
    if(anchor.nextElementSibling!==host)anchor.after(host);
    const restore=host.querySelector('details')?.open;
    host.hidden=false;
    host.innerHTML=`<div class="obs-productiva-kicker"><span>Lectura conjunta</span><span>${esc(period)}</span></div><h3 id="${id}-heading">${esc(title)}</h3><p>${esc(lead)}</p>${body}${notes?'<p class="obs-productiva-note">'+notes+'</p>':''}`;
    if(restore&&host.querySelector('details'))host.querySelector('details').open=true;
  }
  function metrics(rows){return '<div class="obs-productiva-metrics">'+rows.map(([k,n,u,sub])=>`<div class="obs-productiva-metric"><span>${esc(k)}</span><strong>${cell(n,u)}</strong>${sub?'<small>'+esc(sub)+'</small>':''}</div>`).join('')+'</div>'}
  function table(head,rows,label='Ver tabla de valores'){
    return `<details><summary>${esc(label)}</summary><table><thead><tr>${head.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')}</tr></thead><tbody>${rows.map(([row,...values])=>'<tr><th scope="row">'+esc(row)+'</th>'+values.map(value=>'<td>'+esc(value)+'</td>').join('')+'</tr>').join('')}</tbody></table></details>`;
  }
  function choice(selected,all,names,fallback=codesExample){
    const sel=[...selected];return sel.length===all.length?{rows:fallback,example:true}:{rows:sel,example:false};
  }
  function bars(rows,labels,units){
    const max=[1,2].map(i=>Math.max(1,...rows.map(row=>Number.isFinite(row[i])?row[i]:0)));
    return `<div class="obs-productiva-bars" role="group" aria-label="Comparación en dos escalas independientes"><div class="obs-productiva-barrow obs-productiva-chartlabel"><span>Territorio</span>${labels.map(l=>'<span>'+esc(l)+'</span>').join('')}</div>`+rows.map(([name,...nums])=>'<div class="obs-productiva-barrow"><span>'+esc(name)+'</span>'+nums.map((n,i)=>'<div class="obs-productiva-pair"><strong>'+cell(n,units[i])+'</strong>'+(Number.isFinite(n)?'<i aria-hidden="true"><b style="width:'+Math.max(0,n/max[i]*100)+'%"></b></i>':'')+'</div>').join('')+'</div>').join('')+'</div>';
  }
  function economy({state,DATA,names,municipalCodes,anchor}){
    const mode={business:['Volumen y densidad empresarial','empresas_activas','empresas_por_1000','Empresas activas','Por 1.000 hab.','empresas','/1.000 hab.','Empresas según el concejo de la sede; la densidad usa población residente de referencia.'],
       production:['Producción total y por residente','vab_total','vab_por_habitante','VAB total','Por habitante','miles de €','€/hab.','El VAB mide producción, no renta ni ingresos de los hogares.'],
       finance:['Presencia y densidad de oficinas','oficinas_bancarias','oficinas_bancarias_por_10000','Oficinas abiertas','Por 10.000 hab.','oficinas','/10.000 hab.','Separa el número de oficinas abiertas al público de la tasa sobre residentes.'],
       'local-finance':['Gasto municipal e inversión real','gasto_total_por_habitante','inversion_real_por_habitante','Gasto liquidado','Inversión real','€/hab.','€/hab.','Son datos presupuestarios de los ayuntamientos: la inversión es parte del gasto y no se suma al total.']}[state.view];
    if(!mode)return;
    const [title,m1,m2,l1,l2,u1,u2,definition]=mode,period=state.period,i1=DATA.indicators[m1],i2=DATA.indicators[m2];
    const get=(i,c)=>i?.values?.[period]?.[c]??null;
    const selected=[...state.selected];
    const sameYear=i1.periods.includes(period)&&i2.periods.includes(period);
    const scope=state.selected.size===municipalCodes.length?'Todos los concejos':selected.length===1?names[selected[0]]:selected.length+' concejos';
    const overview=sameYear?[...(selected.length===1?selected:[]),'33000'].flatMap(c=>[[l1, get(i1,c),u1,names[c]],[l2,get(i2,c),u2,names[c]]]):[];
    const ex=choice(state.selected,municipalCodes,names),allRows=selected.map(c=>[names[c],fmt(get(i1,c),u1),fmt(get(i2,c),u2)]);
    const chartRows=ex.rows.length>8||ex.rows.length<2?[]:ex.rows.map(c=>[names[c],get(i1,c),get(i2,c)]);
    const coverage=municipalCodes.map(c=>[get(i1,c),get(i2,c)]).filter(row=>row.every(Number.isFinite)).length;
    const lead=!selected.length?'Selecciona al menos un concejo.':!sameYear?'No hay datos de ambas medidas para el periodo seleccionado.':ex.example?'La referencia de Asturias figura arriba; las barras comparan tres concejos de ejemplo.':selected.length>8?'Consulta los concejos seleccionados en la tabla. Para ver las barras, reduce la selección a ocho o menos.':selected.length===1?'El concejo y la referencia de Asturias se muestran por separado.':'Las barras comparan los mismos concejos; cada columna usa su propia escala.';
    const content=!selected.length||!sameYear?'':(selected.length===1||ex.example?metrics(overview):'')+(chartRows.length?bars(chartRows,[l1,l2],[u1,u2]):'')+table(['Territorio',l1,l2],[...allRows,['Asturias',fmt(get(i1,'33000'),u1),fmt(get(i2,'33000'),u2)]]);
    panel(anchor,'economia',title,period+' · '+scope,lead,content,esc(definition)+' '+(sameYear?coverage+' de '+municipalCodes.length+' concejos con ambas cifras. ':'')+'Fuente: '+link(i1.url,i1.source)+(i1.source!==i2.source?' · '+link(i2.url,i2.source):'')+'. Valores ausentes no son cero.');
  }
  function niceStep(max,idealCount=4) {
    if(!(max>0))return 1;
    const raw=max/idealCount,mag=10**Math.floor(Math.log10(raw)),a=raw/mag;
    return (a<=1?1:a<=2?2:a<=2.5?2.5:a<=5?5:10)*mag;
  }
  function scatter(rows,chosen,asturias){
    if(!rows.length&&!asturias)return '';
    const extents=axis=>{
      const values=[...rows,...(asturias?[asturias]:[])].map(v=>v[axis]);
      const step=niceStep(Math.max(...values)),lo=Math.floor(Math.min(0,...values)/step)*step,hi=Math.max(step,Math.ceil(Math.max(...values)/step)*step);
      return [lo,hi,Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>lo+i*step)];
    };
    const [xmin,xmax,xt]=extents('x'),[ymin,ymax,yt]=extents('y');
    const x=n=>75+(n-xmin)/(xmax-xmin)*566,y=n=>248-(n-ymin)/(ymax-ymin)*218;
    const dots=(items,klass)=>items.map(row=>`<circle cx="${x(row.x)}" cy="${y(row.y)}" r="${klass==='asturias'?5.8:klass==='sel'?5.3:3.3}" fill="${klass==='asturias'?'#9a552b':klass==='sel'?'#146763':'#a9bfc2'}" stroke="${klass==='other'?'#527579':'white'}" stroke-width="${klass==='other'?'.8':'1.4'}"><title>${esc(row.name)}: ${esc(num(row.x))} %; ${esc(num(row.y))} €/empleo</title></circle>`).join('');
    return `<p class="obs-productiva-axis">VAB por empleo industrial · €/empleo</p><svg class="obs-productiva-svg" viewBox="0 0 660 275" role="img" aria-label="Gráfico de dispersión. Los valores exactos figuran en la tabla de debajo."><g stroke="#cbdadb">${yt.map(v=>`<path d="M75 ${y(v)}H641"/>`).join('')}${xt.map(v=>`<path d="M${x(v)} 30V248"/>`).join('')}</g><g fill="#203f47" font-size="16" font-family="system-ui">${yt.map(v=>`<text x="69" y="${y(v)+5}" text-anchor="end">${num(v)}</text>`).join('')}${xt.map(v=>`<text x="${x(v)}" y="270" text-anchor="middle">${num(v)}</text>`).join('')}</g>${dots(rows.filter(row=>!chosen.has(row.code)),'other')}${dots(rows.filter(row=>chosen.has(row.code)),'sel')}${asturias?dots([asturias],'asturias'):''}</svg><p class="obs-productiva-axis">Empleo industrial sobre el empleo localizado · %</p><ul class="obs-productiva-legend"><li><i style="--swatch:#146763" aria-hidden="true"></i>Selección</li><li><i style="--swatch:#a9bfc2" aria-hidden="true"></i>Otros concejos</li><li><i style="--swatch:#9a552b" aria-hidden="true"></i>Asturias</li></ul>`;
  }
  function industry({state,DATA,names,municipalCodes,anchor}){
    if(state.view==='environment'){
      panel(anchor,'industria','Registro ambiental PRTR',state.period,'Estas declaraciones solo abarcan las instalaciones y actividades obligadas a informar. No describen el conjunto del tejido industrial.','', 'Un cero significa que el registro no recoge una declaración en el ámbito correspondiente, no que la industria o las emisiones sean inexistentes.');
      return;
    }
    const a=DATA.indicators.industrial_employment_share,b=DATA.indicators.industrial_productivity,period=state.period;
    if(!['activity','employment'].includes(state.view)){panel(anchor,'industria');return;}
    const valid=a.periods.includes(period)&&b.periods.includes(period);
    const point=code=>({code,name:names[code],x:a.values.total?.[period]?.[code]??null,y:b.values.total?.[period]?.[code]??null});
    const rows=valid?municipalCodes.map(point):[],complete=rows.filter(o=>Number.isFinite(o.x)&&Number.isFinite(o.y));
    const ast=point('33000'),regional=Number.isFinite(ast.x)&&Number.isFinite(ast.y)?ast:null;
    const selection=[...state.selected],selectedRows=selection.map(point),picked=selection.length===municipalCodes.length?new Set(codesExample):state.selected;
    const focus=selection.length===municipalCodes.length?'Vista general, con Coaña, Navia y Villayón destacados como ejemplo.':'Los concejos seleccionados se resaltan en el gráfico.';
    const expl=!valid?'No coincide el año de publicación de ambos indicadores.':!selection.length?'Selecciona algún concejo para destacar sus resultados.':focus;
    const body=valid&&selection.length?scatter(complete,picked,regional)+table(['Concejo','Peso del empleo industrial','VAB por empleo industrial'],[...selectedRows,point('33000')].map(r=>[r.name,fmt(r.x,'%'),fmt(r.y,'€/empleo')]),'Ver el dato de cada concejo seleccionado'):'';
    panel(anchor,'industria','Empleo y productividad industrial',period+' · Total industria',expl,body,(valid?complete.length+' de '+municipalCodes.length+' concejos tienen ambos datos en el mismo año. ':'')+'Empleo industrial / empleo municipal localizado; productividad aparente = VAB industrial / empleo industrial. No es el salario de los trabajadores. Fuentes: '+link(a.url,a.source)+' y '+link(b.url,'VAB industrial (SADEI)')+'.');
  }
  function commerce({state,DATA,names,municipalCodes,anchor}){
    if(state.view!=='employment'){
      const kind=state.view==='activity'?['Licencias del IAE','Son licencias de actividades registradas, no recuentos directos de empresas ni empleos.']:state.view==='business'?['Empresas activas en servicios','DIRCE cuenta empresas por sede y agrupación de actividad. Una empresa y sus licencias no son la misma unidad.']:['Producción y valor añadido','El VAB mide producción. Las empresas, los empleos y las licencias pertenecen a otros subapartados y no se suman entre sí.'];
      panel(anchor,'comercio',kind[0],state.period,kind[1],'','Para comparar la estructura del empleo, abre el subapartado «Empleo en comercio y servicios».');
      return;
    }
    const m=DATA.indicators.employment,period=state.period,selected=[...state.selected],ex=choice(state.selected,municipalCodes,names);
    const cats=m.categories, valuesFor=code=>cats.map(item=>m.values[item.id]?.[period]?.[code]??null);
    const all=selected.length===municipalCodes.length,ready=all||selected.length>0&&selected.length<=3;
    const complete=municipalCodes.filter(code=>valuesFor(code).every(v=>Number.isFinite(v)&&v>=0)).length;
    const groups=ready?[...ex.rows,'33000'].map(c=>{const values=valuesFor(c),full=values.every(v=>Number.isFinite(v)&&v>=0);return {name:names[c],values,total:full?values.reduce((a,b)=>a+b,0):null}}):[];
    const isCurrentSubset=state.indicator!=='employment';
    const description=all?'Compara Coaña, Navia y Villayón como ejemplo, junto a Asturias.':!selected.length?'Selecciona uno, dos o tres concejos.':selected.length>3?'Reduce la selección a tres concejos o menos para comparar sus composiciones.':'Los porcentajes se calculan sobre la suma de las nueve ramas publicadas en esta sección.';
    const legend='<ul class="obs-productiva-legend">'+cats.map((c,i)=>`<li><i aria-hidden="true" style="--swatch:${colors[i]}"></i>${esc(c.label)}</li>`).join('')+'</ul>';
    const charts='<div class="obs-productiva-stackgroup">'+groups.map(g=>`<div><div class="obs-productiva-stackhead"><strong>${esc(g.name)}</strong><span>${g.total===null?'Ramas incompletas':cell(g.total,'empleos')}</span></div>${g.total>0?'<div class="obs-productiva-stack" aria-hidden="true">'+g.values.map((n,i)=>`<span style="width:${n/g.total*100}%;background:${colors[i]}" title="${esc(cats[i].label)}: ${num(n/g.total*100)} %"></span>`).join('')+'</div>':g.total===0?'<p class="obs-productiva-subnote">Sin porcentaje: total cero.</p>':'<p class="obs-productiva-subnote">Sin porcentaje: faltan datos en una o más ramas.</p>'}</div>`).join('')+'</div>';
    const rows=cats.map((c,i)=>[c.label,...groups.map(g=>fmt(g.values[i],'')+(g.total>0?' · '+num(g.values[i]/g.total*100)+' %':''))]);
    panel(anchor,'comercio','¿En qué ramas se concentra el empleo?',period+' · Empleo localizado',description,(isCurrentSubset?'<p class="obs-productiva-subnote">La comparación usa empleo total por rama; no cambia con el desglose de asalariados o autónomos.</p>':'')+(ready?charts+legend+table(['Rama',...groups.map(g=>g.name)],rows,'Ver empleos y porcentajes por rama'):''),'Denominador: empleo localizado en las nueve ramas mostradas, no todo el empleo municipal ni todos los servicios. '+complete+' de '+municipalCodes.length+' concejos cuentan con las nueve ramas. Fuente: '+link(m.url,'SADEI')+'.');
  }
  function cropTrends(periods,selectedPeriod,rows,labels,units){
    return '<div class="obs-productiva-crop-trends" role="group" aria-label="Evolución del cultivo en tres escalas independientes">'+labels.map((label,j)=>{
      const values=rows.map(r=>r[j]),max=Math.max(1,...values.filter(Number.isFinite));
      const x=i=>24+i*222/Math.max(1,periods.length-1),y=v=>81-v*60/max;
      const lines=values.slice(1).map((v,i)=>Number.isFinite(v)&&Number.isFinite(values[i])?`<path d="M${x(i)} ${y(values[i])}L${x(i+1)} ${y(v)}"/>`:'').join('');
      const visible=values.some(Number.isFinite), highlight=periods.indexOf(selectedPeriod);
      return '<div><strong>'+esc(label)+'</strong><span> · '+esc(units[j])+'</span>'+(visible?`<svg viewBox="0 0 270 105" class="obs-productiva-mini-svg" role="img" aria-label="${esc(label)}. ${esc(periods.map((p,i)=>p+': '+fmt(values[i],units[j])).join(' · '))}"><path stroke="#b6c8c8" d="M24 81H246"/>${highlight>=0?`<path stroke="#738e8c" stroke-dasharray="3 3" d="M${x(highlight)} 19V81"/>`:''}<g fill="none" stroke="#146763" stroke-width="2">${lines}</g>${values.map((v,i)=>Number.isFinite(v)?`<circle cx="${x(i)}" cy="${y(v)}" r="${i===highlight?4.6:2.7}" fill="#146763"><title>${periods[i]}: ${esc(fmt(v,units[j]))}</title></circle>`:'').join('')}<g font-family="system-ui" fill="#354d57" font-size="12">${periods.map((p,i)=>`<text x="${x(i)}" y="99" text-anchor="middle">${esc(p)}</text>`).join('')}</g></svg>`:'<p class="obs-productiva-subnote">Sin observaciones publicadas para la selección.</p>')+'</div>';
    }).join('')+'</div>';
  }
  function crops({embedded,scope,state,I,UI,names,municipalCodes,anchor,raw,aggregate,region}){
    if(embedded)return;
    const isPAC=state.indicator==='pac_declared_crop_area';
    if(state.block!=='agriculture'||state.sub!=='crops'){panel(anchor,'cultivos');return;}
    const [area,prod]=['agriculture_surface','agriculture_production'],period=state.period;
    const cats=[...(state.categories||[])],selected=[...state.selected];
    const current=I[state.indicator],source=UI.sources[current.f],regular=I[area].p.includes(period)&&I[prod].p.includes(period)&&!isPAC;
    const ref=c=>[region(area,c,period),region(prod,c,period)];
    const related=(s,c,p=period)=>{const a=aggregate(area,c,p,s),b=aggregate(prod,c,p,s);return [a,b,a>0&&Number.isFinite(b)?b/a:null];};
    const labels=['Superficie','Producción','Rendimiento'],units=['ha','t','t/ha'],all=selected.length===municipalCodes.length;
    const title='Superficie, producción y rendimiento';
    const sourceLabel=source?.organismo||source?.nombre||'SADEI';
    if(isPAC){panel(anchor,'cultivos','Superficie declarada de la PAC',period,'No se calcula rendimiento con la superficie de la PAC: procede de una serie distinta y no se combina con la producción de la estadística agraria.','','Fuente: '+link(source?.url,sourceLabel)+'.');return;}
    if(!regular||!selected.length||!cats.length){panel(anchor,'cultivos',title,period,'Selecciona un grupo de cultivo, un concejo y un año con observaciones comparables.','','No se interpolan datos ni se mezclan series.');return;}
    const rows=cats.map(c=>{const a=all?[...ref(c)]:related(selected,c),b=[...ref(c)];
      b.push(b[0]>0&&Number.isFinite(b[1])?b[1]/b[0]:null);
      if(all)a.push(b[2]);return {name:I[area].c.find(i=>i[0]===c)?.[1]||c,a,b,complete:municipalCodes.filter(code=>Number.isFinite(raw(area,c,code,period))&&Number.isFinite(raw(prod,c,code,period))).length};
    });
    const lead=(all?'Asturias · referencia oficial.':selected.length===1?names[selected[0]]+'.':selected.length+' concejos seleccionados.')+' Comparamos el mismo cultivo y el mismo año. No se calcula un rendimiento cuando la superficie es cero o falta uno de los valores.';
    const common=I[area].p.filter(p=>I[prod].p.includes(p));
    const histories=rows.length===1?common.map(p=>related(all?['33000']:selected,cats[0],p)):[];
    const body=rows.length===1?metrics(labels.map((label,i)=>[label,rows[0].a[i],units[i],rows[0].name]))+
      cropTrends(common,period,histories,labels,units)+'<p class="obs-productiva-subnote">Escalas independientes desde cero. Los puntos son observaciones publicadas; no se imputan los años intermedios.</p>':'';
    const lines=rows.flatMap(r=>[...(all?[]:[[r.name+' · selección',...r.a.map((n,i)=>fmt(n,units[i]))]]),[r.name+' · Asturias',...r.b.map((n,i)=>fmt(n,units[i]))]]);
    panel(anchor,'cultivos',title,period+' · Estadística agraria',lead,body+table(['Cultivo y ámbito',...labels],lines,'Ver la selección frente a Asturias'),'Rendimiento = toneladas producidas / hectáreas cultivadas. '+(rows.length===1?rows[0].complete+' de '+municipalCodes.length+' concejos tienen ambas cifras. ':'')+'La suma municipal no se calcula con datos parciales. Fuente: '+link(source?.url,sourceLabel)+'.');
  }
  window.OBS_PRODUCTIVE_RENDER=Object.freeze({economy,industry,commerce,crops});
})();
