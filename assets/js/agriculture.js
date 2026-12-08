/* Reorganización C7. Usa las observaciones y metadatos normalizados de V11. */
(() => {
  'use strict';
  const disjoint=new Set(['agriculture_surface','agriculture_production','pac_declared_crop_area','machinery_current_register','machinery_net_registrations','manager_sex','manager_training','livestock_farms','livestock_heads','bovine_aptitude','forest_cuts','fishing_vessels','fish_weight','fish_value','sector_employment','sector_vab','agrofood_aid_operations','agrofood_aid_paid']);
  const singleSelectIndicators=new Set(['pac_historical_beneficiaries','pac_historical_amount','pac_historical_amount_per_beneficiary']);
  const isTotal=label=>/^(total|ambos sexos|todas las edades|total formaciones)$/i.test(label.trim());
  function canCombine(meta,id,categories){
    if(categories.length===1)return true;
    return categories.length>1&&meta.a==='suma'&&(disjoint.has(id)||window.OBS_RENEWAL?.measures.some(m=>m[0]===id))&&!categories.some(cat=>isTotal(meta.c.find(x=>x[0]===cat)?.[1]||cat));
  }
  function strictSum(values){return values.length&&values.every(Number.isFinite)?values.reduce((a,b)=>a+b,0):null;}
  function csvCell(value){let s=typeof value==='number'?String(value).replace('.',','):String(value??'');if(/^[=+@\t\r]/.test(s)||(/^-[^\d]/.test(s)))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
  function csv(rows){return '\ufeff'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n')+'\r\n';}
  function create(context){
    const {scope,el,q,qa,embedded,I,state,aggregate,raw,status,region,names,codes,esc,format,render,compositionBar}=context;
    const shared=window.OBS_COMPARISONS;
    const indicatorLabel=el('primary-indicator').closest('label'),categoryLabel=el('primary-category').closest('label'),periodLabel=el('primary-period').closest('label'),seriesLabel=el('primary-surface-series').closest('label'),seriesSelect=el('primary-surface-series');
    let identity='';state.categories=state.categories||new Set();let categories=state.categories;
    const main=scope,feature=el('primary-feature');
    const mapCard=el('primary-map').closest('article'),tableCard=el('primary-table').closest('article'),trendCard=el('primary-trend').closest('article'),methodCard=el('primary-reading').closest('article');
    const originalGrid=mapCard.parentElement,originalDetail=tableCard.parentElement;
    const controls=q('.primary-controls');
    const defaultHeading=q('.primary-default-heading');
    const agricultureHeading=document.createElement('header');agricultureHeading.className='panel-heading primary-subsection-heading primary-agriculture-heading';agricultureHeading.hidden=true;agricultureHeading.innerHTML='<div><h2>Cultivos</h2><div class="subsection-actions"></div></div>';controls.after(agricultureHeading);
    const layout=document.createElement('section');layout.className='agriculture-layout';layout.hidden=true;feature.after(layout);
    const charts=document.createElement('section');charts.className='chart-grid agriculture-summary';
    const comparison=document.createElement('article');comparison.className='chart-card agriculture-comparison';
    const detail=document.createElement('article');detail.className='table-card agriculture-category-detail';
    const filter=document.createElement('details');filter.className='filter wide agriculture-categories';filter.innerHTML='<summary><span>Cultivos</span><strong></strong></summary><div class="filter-popover"><input class="filter-search category-search" type="search" placeholder="Buscar categoría" aria-label="Buscar categoría"><div class="filter-actions"><button type="button" data-action="all">Todos</button><button type="button" data-action="none">Ninguno</button></div><div class="check-list"></div><p class="filter-help">Los totales y sus componentes se comparan por separado. No se suman categorías solapadas.</p><div class="filter-done"><button type="button" data-action="done">Hecho</button></div></div>';
    q('.primary-controls .filter-grid').append(filter);
    const exportButton=document.createElement('button');exportButton.type='button';exportButton.className='method-button';exportButton.textContent='Exportar datos';q('.primary-controls .filter-heading').append(exportButton);
    seriesSelect.addEventListener('change',event=>{state.surfaceSeries=event.target.value;state.indicator=state.surfaceSeries==='pac'?'pac_declared_crop_area':'agriculture_surface';state.category=null;state.period=null;categories=state.categories=new Set();identity='';event.target.blur();render();});
    filter.addEventListener('change',event=>{if(event.target.type!=='checkbox')return;const m=I[state.indicator],available=availableCategories(),cat=event.target.value,label=available.find(x=>x[0]===cat)?.[1]||cat,single=singleSelectIndicators.has(state.indicator)||m.a!=='suma';if(event.target.checked){if(single||isTotal(label))categories=new Set([cat]);else{available.filter(([,text])=>isTotal(text)).forEach(([total])=>categories.delete(total));categories.add(cat);}}else categories.delete(cat);state.categories=categories;state.category=[...categories][0]||null;render();});
    filter.querySelector('.category-search').addEventListener('input',event=>{const term=event.target.value.trim().toLocaleLowerCase('es');filter.querySelectorAll('.check-list label').forEach(label=>label.hidden=!label.textContent.toLocaleLowerCase('es').includes(term));});
    filter.querySelector('[data-action="all"]').addEventListener('click',()=>{const m=I[state.indicator],available=availableCategories().filter(([,label])=>!isTotal(label)).map(([cat])=>cat);categories=state.categories=new Set(m.a==='suma'?available:[state.category||available[0]]);state.category=[...categories][0];render();});
    filter.querySelector('[data-action="none"]').addEventListener('click',()=>{categories=state.categories=new Set();state.category=null;render();});
    filter.querySelector('[data-action="done"]').addEventListener('click',()=>{filter.open=false;});
    exportButton.addEventListener('click',()=>{const blob=new Blob([csv(exportRows())],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`agricultura_${state.indicator}_${state.period}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
    function semanticLabel(){return state.sub==='crops'?'Cultivos':state.sub==='machinery'?'Tipo de maquinaria':state.sub==='renewal'?(state.renewalChapter==='improvement'?'Tipo de actuación':'Línea PAC'):state.indicator==='manager_sex'?'Sexo':state.indicator==='manager_training'?'Formación':state.indicator.startsWith('manager_age')?'Edad':'Categorías';}
    function availableCategories(){
      const m=I[state.indicator];
      if(state.indicator!=='pac_declared_crop_area')return m.c;
      return m.c.filter(([cat])=>raw(state.indicator,cat,'33000',state.period)!=null||codes.some(code=>raw(state.indicator,cat,code,state.period)!=null));
    }
    function sync(){
      const active=state.block==='agriculture';filter.hidden=!active;exportButton.hidden=!active;layout.hidden=!active;main.classList.toggle('agriculture-active',active);
      main.classList.toggle('crop-view-active',active&&state.sub==='crops');
      if(!active){agricultureHeading.hidden=true;defaultHeading.hidden=false;seriesLabel.hidden=true;periodLabel.before(categoryLabel);defaultHeading.after(indicatorLabel);indicatorLabel.classList.remove('primary-select','crop-indicator-select');indicatorLabel.classList.add('metric-select-wrap','subsection-indicator-select');indicatorLabel.hidden=context.indicators().length<2;trendCard.hidden=false;originalGrid.append(mapCard,trendCard);originalDetail.append(tableCard,methodCard);originalGrid.hidden=false;originalDetail.hidden=false;return;}
      categoryLabel.remove();
      defaultHeading.hidden=true;
      agricultureHeading.hidden=false;
      agricultureHeading.querySelector('h2').textContent=context.viewLabel();
      agricultureHeading.querySelector('.subsection-actions').innerHTML='';
      const m=I[state.indicator],renewal=state.sub==='renewal',improvement=renewal&&state.renewalChapter==='improvement',surfaceView=state.sub==='crops'&&['agriculture_surface','pac_declared_crop_area'].includes(state.indicator);
      if(surfaceView)state.surfaceSeries=state.indicator==='pac_declared_crop_area'?'pac':'statistical';
      seriesSelect.value=state.surfaceSeries||'statistical';seriesLabel.hidden=!surfaceView;
      if(renewal){
        agricultureHeading.querySelector('.subsection-actions').innerHTML=['pac','improvement'].map(ch=>'<button type="button" class="chapter-button '+((state.renewalChapter||'pac')===ch?'active':'')+'" data-renewal-chapter="'+ch+'">'+(ch==='pac'?'PAC':'RELEVO Y MEJORA')+'</button>').join('');
        qa('[data-renewal-chapter]').forEach(button=>button.addEventListener('click',()=>{state.renewalChapter=button.dataset.renewalChapter;state.indicator=state.renewalChapter==='pac'?window.OBS_RENEWAL.pac[0]:window.OBS_RENEWAL.measures[0][0];state.category=null;state.period=null;state.selected=new Set(codes);identity='';render();}));
      }
      const available=availableCategories(),key=state.sub+'|'+state.indicator+(state.indicator==='pac_declared_crop_area'?'|'+state.period:''),changed=identity!==key;
      if(changed||(categories.size&&![...categories].every(cat=>available.some(([candidate])=>candidate===cat)))){if(changed)filter.querySelector('.category-search').value='';identity=key;const initial=available.some(([cat])=>cat===state.category)?state.category:available[0]?.[0];categories=state.categories=new Set(initial?[initial]:[]);state.category=initial||null;}
      const semantic=semanticLabel();
      filter.querySelector('summary span').textContent=semantic;
      filter.querySelector('strong').textContent=categories.size===available.length?'Todos':categories.size===0?'Ninguno':`${categories.size} seleccionados`;
      filter.querySelector('.check-list').innerHTML=available.map(([cat,label])=>`<label><input type="checkbox" value="${esc(cat)}" ${categories.has(cat)?'checked':''}><span>${esc(label)}</span></label>`).join('');
      const single=singleSelectIndicators.has(state.indicator)||m.a!=='suma';filter.querySelector('[data-action="all"]').hidden=single;
      filter.querySelector('.filter-help').textContent=single?'Este indicador admite una sola categoría porque sus valores no se pueden agregar de forma homogénea.':'El total es excluyente: no se suma con sus componentes.';
      if(improvement){
        const available=window.OBS_RENEWAL.periods(I,state.indicator,[...categories]);
        if(!available.includes(state.period))state.period=available.at(-1);
        el('primary-period').innerHTML=[...available].reverse().map(p=>'<option value="'+p+'" '+(p===state.period?'selected':'')+'>'+p+'</option>').join('');
      }
      filter.hidden=available.length<2;el('primary-category').closest('label').hidden=true;periodLabel.hidden=el('primary-period').options.length<2;
      agricultureHeading.after(indicatorLabel);
      indicatorLabel.classList.remove('primary-select');
      indicatorLabel.classList.add('metric-select-wrap','subsection-indicator-select');
      indicatorLabel.classList.toggle('crop-indicator-select',state.sub==='crops');
      indicatorLabel.hidden=new Set(context.indicators().map(id=>id==='pac_declared_crop_area'?'agriculture_surface':id)).size<2;
      periodLabel.before(filter);
      el('primary-view-title').textContent='Filtros del apartado';
      el('primary-view-summary').textContent=`Territorio${surfaceView?', serie':''}, ${semantic.toLowerCase()} y periodo`;

      layout.append(mapCard,tableCard,charts,comparison,trendCard,detail,methodCard);trendCard.classList.add('agriculture-trend');originalGrid.hidden=true;originalDetail.hidden=true;
    }
    function value(selection,period=state.period){
      const id=state.indicator,m=I[id],cats=[...categories];if(!canCombine(m,id,cats))return null;
      if(cats.length===1)return aggregate(id,cats[0],period,selection);
      return strictSum(cats.map(cat=>aggregate(id,cat,period,selection)));
    }
    function datum(code,period=state.period){const cats=[...categories],states=cats.map(cat=>status(state.indicator,cat,code,period));return {value:value([code],period),status:states.length&&states.every(s=>s==='no_aplicable')?'no_aplicable':value([code],period)==null?'sin_dato':'observado'};}
    function partAllowed(period=state.period){
      const id=state.indicator,m=I[id];if(m.a!=='suma'||!m.ref||!canCombine(m,id,[...categories]))return false;
      // Un saldo negativo no representa una parte positiva de un total.
      if(codes.some(code=>[...categories].some(cat=>{const v=raw(id,cat,code,period);return v!=null&&v<0;})))return false;
      return value(['33000'],period)>0;
    }
    function share(selection,period=state.period){const v=value(selection,period),r=value(['33000'],period);return partAllowed(period)&&v!=null?v/r*100:null;}
    function display(value,st){return st==='no_aplicable'?'No aplicable':value==null?'—':value===0?'0':format(value,I[state.indicator].u);}
    function renderTable(){
      const hasShare=partAllowed(),rows=codes.map(code=>({code,...datum(code)})).sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity));
      el('primary-table').innerHTML='<thead><tr><th>Municipio</th><th>Valor</th>'+(hasShare?'<th>% sobre Asturias</th>':'')+'</tr></thead><tbody>'+rows.map(row=>`<tr class="${state.selected.has(row.code)?'selected-row':''}" data-code="${row.code}"><td><button class="municipality-row-button" type="button">${esc(names[row.code])}</button></td><td>${esc(display(row.value,row.status))}</td>${hasShare?'<td>'+esc(format(share([row.code]),'%').replace('Sin dato','—'))+'</td>':''}</tr>`).join('')+`<tr class="total-row"><td>Selección (${state.selected.size})</td><td>${esc(display(value([...state.selected])))}</td>${hasShare?'<td>'+esc(format(share([...state.selected]),'%').replace('Sin dato','—'))+'</td>':''}</tr></tbody>`;
      qa('#primary-table tr[data-code]').forEach(row=>row.addEventListener('click',event=>{const code=row.dataset.code;if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(code)?state.selected.delete(code):state.selected.add(code);}else state.selected=new Set([code]);render();}));
    }
    function renderExtra(){
      if(state.block!=='agriculture')return;
      const id=state.indicator,m=I[id],cats=[...categories],selection=[...state.selected],selected=value(selection),reference=m.ref?value(['33000']):null,combines=canCombine(m,id,cats),label=cats.length===1?m.c.find(x=>x[0]===cats[0])[1]:`${cats.length} ${state.sub==='renewal'?(state.renewalChapter==='improvement'?'actuaciones':'líneas PAC'):state.sub==='crops'?'cultivos':'categorías'}`;
      if(!selection.length||!cats.length){const message=!selection.length?'Selecciona al menos un territorio para mostrar datos.':`Selecciona al menos una opción de ${semanticLabel().toLowerCase()} para mostrar datos.`;feature.innerHTML=`<p class="empty-state">${esc(message)}</p>`;el('primary-table').innerHTML=`<tbody><tr><td>${esc(message)}</td></tr></tbody>`;charts.hidden=true;charts.innerHTML='';comparison.hidden=true;comparison.innerHTML='';trendCard.hidden=false;el('primary-trend').innerHTML=`<p class="empty-state">${esc(message)}</p>`;detail.innerHTML=`<p class="empty-state">${esc(message)}</p>`;return;}
      const isNA=selection.every(code=>datum(code).status==='no_aplicable'),nonAdditiveTerritories=m.a!=='suma'&&m.a!=='ratio_recalculado'&&selection.length>1,dataCount=selection.filter(code=>datum(code).status==='observado').length;
      feature.innerHTML=`<div class="primary-kpis"><article class="primary-kpi"><span>${esc(m.n)}</span><strong>${nonAdditiveTerritories?esc(`${dataCount} municipios con dato`):esc(display(selected,isNA?'no_aplicable':''))}</strong><small>${esc(selection.length===1?names[selection[0]]:`${selection.length} concejos`)} · ${esc(state.period)}</small></article><article class="primary-kpi"><span>Asturias · ${esc(label)}</span><strong>${m.ref?esc(display(reference)):'No comparable'}</strong><small>Referencia oficial · ${esc(state.period)}</small></article>${partAllowed()?`<article class="primary-kpi"><span>% sobre Asturias</span><strong>${esc(format(share(selection),'%').replace('Sin dato','—'))}</strong><small>Selección / total oficial × 100</small></article>`:''}</div>`;
      if(!combines)feature.insertAdjacentHTML('beforeend','<p class="note-strip">Estas categorías no tienen una suma conjunta definida o incluyen un total junto con sus componentes. Consulte cada categoría por separado en el gráfico y la tabla; no se calcula un total combinado.</p>');
      if(nonAdditiveTerritories)feature.insertAdjacentHTML('beforeend','<p class="note-strip">Las medias municipales no se suman ni se promedian sin ponderación. Se muestran por municipio y se comparan por separado con la referencia oficial de Asturias.</p>');
      if(!isNA&&selected==null&&combines)feature.insertAdjacentHTML('beforeend','<p class="note-strip">Sin dato para la selección completa. Los valores ausentes no se sustituyen por cero ni se calcula una suma parcial.</p>');
      const cropNote=id==='pac_declared_crop_area'?'Superficie declarada por las personas solicitantes de ayudas PAC, 2016–2022. El año se elige antes que el cultivo y la lista muestra solo los productos publicados en esa campaña. No es una prolongación homogénea de la estadística agraria.':'Estadística agraria municipal, 2006–2016, en años alternos. No se interpola ni se enlaza con la serie administrativa PAC.';
      const notes={crops:cropNote,structure:'Censos agrarios: 1999, 2009 y 2020 son observaciones discretas con cambios de universo y definiciones. Edad, sexo y formación: 2020.',machinery:id==='machinery_current_register'?'Maquinaria que figura en el registro publicado, corte 29/09/2026. El fichero no contiene campo de baja o estado.':'Movimientos netos 2003–2010 (altas − bajas). No representan parque registrado y no se acumulan para reconstruirlo.',renewal:'Se conservan las denominaciones administrativas. Solicitudes no equivale a incorporaciones. PAC: falta 2019; convocatorias de primera instalación y mejora: solo años publicados.'};
      feature.insertAdjacentHTML('beforeend','<p class="note-strip">'+esc(notes[state.sub]||'')+'</p>');
      if(state.sub==='crops'&&id!=='pac_declared_crop_area'&&cats.length===1){
        const cat=cats[0],area=aggregate('agriculture_surface',cat,state.period,selection),production=aggregate('agriculture_production',cat,state.period,selection),totalArea=strictSum(I.agriculture_surface.c.map(([c])=>aggregate('agriculture_surface',c,state.period,selection))),regionalArea=region('agriculture_surface',cat,state.period),regionalTotal=strictSum(I.agriculture_surface.c.map(([c])=>region('agriculture_surface',c,state.period))),yieldValue=area>0&&production!=null?production/area:null,special=area!=null&&totalArea>0&&regionalArea>0&&regionalTotal>0?(area/totalArea)/(regionalArea/regionalTotal):null;
        feature.querySelector('.primary-kpis').insertAdjacentHTML('beforeend',`<article class="primary-kpi"><span>Producción</span><strong>${esc(format(production,'t'))}</strong><small>${esc(state.period)}</small></article><article class="primary-kpi"><span>Rendimiento</span><strong>${esc(format(yieldValue,'t/ha'))}</strong><small>Superficie y producción compatibles</small></article><article class="primary-kpi"><span>Especialización</span><strong>${esc(format(special,''))}</strong><small>1 = mismo peso que Asturias</small></article>`);
      }
      renderTable();
      const donut=partAllowed()&&shared.shareValid(selected,reference);
      const municipalityRows=selection.map(code=>({label:names[code],value:value([code])}));
      if(m.a!=='suma'&&m.ref&&cats.length===1)municipalityRows.push({label:'Asturias',value:reference});
      const cropRows=cats.map(cat=>({label:m.c.find(x=>x[0]===cat)[1],value:aggregate(id,cat,state.period,selection)}));
      const chartItems=[];
      if(donut)chartItems.push(`<article class="chart-card"><div class="card-title"><h3>Selección frente al total de Asturias</h3><span>${esc(state.period)} · ${esc(label)}</span></div>${shared.donut({selection:selected,total:reference,format:v=>format(v,m.u)})}</article>`);
      if(municipalityRows.length>1)chartItems.push(`<article class="chart-card scroll-card"><div class="card-title"><h3>${m.a==='suma'?'Distribución por municipios':'Municipios seleccionados y Asturias'}</h3><span>${esc(m.u)} · ${esc(state.period)}</span></div>${shared.bars(municipalityRows,v=>format(v,m.u))}</article>`);
      if(cropRows.length>1&&combines)chartItems.push(`<article class="chart-card scroll-card"><div class="card-title"><h3>Distribución por ${esc(semanticLabel().toLowerCase())}</h3><span>${esc(m.u)} · ${esc(state.period)}</span></div>${shared.bars(cropRows,v=>format(v,m.u))}</article>`);
      charts.hidden=!chartItems.length;charts.innerHTML=chartItems.join('');
      charts.classList.toggle('one-column',chartItems.length===1);charts.classList.toggle('without-donut',!donut&&chartItems.length>1);
      comparison.hidden=true;comparison.innerHTML='';
      detail.innerHTML=`<div class="card-title"><h3>Detalle de la selección</h3><span>${esc(state.period)} · ${esc(m.u)}</span></div><div class="table-scroll"><table><thead><tr><th>Municipio</th><th>${esc(semanticLabel())}</th><th>Valor</th>${partAllowed()?'<th>% sobre Asturias</th>':''}</tr></thead><tbody>`+selection.flatMap(code=>cats.map(cat=>{const v=raw(id,cat,code,state.period),r=region(id,cat,state.period),pct=partAllowed()&&v!=null&&r>0?v/r*100:null;return `<tr><td>${esc(names[code])}</td><td>${esc(m.c.find(x=>x[0]===cat)[1])}</td><td>${esc(display(v,status(id,cat,code,state.period)))}</td>${partAllowed()?'<td>'+esc(pct==null?'—':format(pct,'%'))+'</td>':''}</tr>`;})).join('')+'</tbody></table></div>';
      const noTrend=id==='machinery_current_register'||m.p.length<2;detail.classList.toggle('full-width',noTrend);
      if(noTrend){trendCard.hidden=true;} else {trendCard.hidden=false;const periods=m.p,series=[{label:selection.length===1?names[selection[0]]:'Selección municipal',rows:periods.map(period=>({period,value:value(selection,period)}))}];if(m.ref)series.push({label:'Asturias',rows:periods.map(period=>({period,value:value(['33000'],period)}))});el('primary-trend').innerHTML=combines?multiLineChart(series,m.u):'<p class="empty-state">Seleccione una categoría para ver su evolución sin combinar magnitudes no agregables.</p>';el('primary-trend-title').textContent='Evolución · '+m.n;el('primary-trend-note').textContent=`${periods[0]}–${periods.at(-1)} · selección${m.ref?' y Asturias':''} · el periodo del filtro corresponde al mapa y a la comparación`;}
      if(state.sub==='renewal'&&state.renewalChapter==='improvement'){
        const series=cats.map(cat=>({label:m.c.find(x=>x[0]===cat)[1],rows:context.lineData(id,cat)}));
        el('primary-trend').innerHTML=renewalLines(series,m.u);
        el('primary-trend-title').textContent='Evolución · '+m.n;
        el('primary-trend-note').textContent='Una línea por actuación · huecos sin interpolación';
      }
      methodCard.querySelector('h3').textContent='Fuente y metodología';
      const source=context.UI.sources[m.f],ruptures=(m.r||[]).map(id=>context.UI.ruptures[id]).filter(Boolean);
      el('primary-reading').innerHTML=`<dl class="reading-list"><div><dt>Fuente</dt><dd>${esc(source?.organismo||source?.nombre||m.f)}</dd></div><div><dt>Unidad</dt><dd>${esc(m.u)}</dd></div><div><dt>Cobertura</dt><dd>${esc(m.p[0])}–${esc(m.p.at(-1))}</dd></div><div><dt>Actualización</dt><dd>${esc(m.updated||'No indicada')}</dd></div><div><dt>Definición</dt><dd>${esc(m.d||'No indicada')}</dd></div><div><dt>Notas</dt><dd>${esc(m.o||'Sin observaciones adicionales.')}</dd></div>${ruptures.map(r=>`<div><dt>Ruptura</dt><dd>${esc(r.nombre)}</dd></div>`).join('')}</dl>`;
      const sourcePanel=document.createElement('details');sourcePanel.className='feature-sources';sourcePanel.innerHTML='<summary>Consultar otras fuentes de esta subsección</summary>'+context.indicators().filter(key=>key!=='pac_declared_crop_area').map(key=>'<button type="button" data-source="'+key+'">'+esc(I[key].n)+'</button>').join('');methodCard.append(sourcePanel);
      sourcePanel.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{context.renderMethod(button.dataset.source);el('primary-method-dialog').showModal();}));
    }
    function exportRows(){
      if(state.sub==='renewal'&&state.renewalChapter==='improvement')return window.OBS_RENEWAL.exportSelection({I,id:state.indicator,categories:[...categories],selection:[...state.selected],period:state.period,names,raw,status,region});
      const id=state.indicator,m=I[id],cats=[...categories],rows=[['tipo','cod_ine','territorio','territorio_seleccionado','indicador_id','categoria_id','categoria','periodo','valor','unidad','estado_dato','porcentaje_sobre_asturias','total_asturias','fuente','regla_agregacion','categoria_seleccionada']];
      for(const period of [state.period]){
        const canShare=partAllowed(period),official=m.ref?value(['33000'],period):null;
        for(const code of [...state.selected]){
          const d=datum(code,period),pct=canShare&&d.value!=null?d.value/official*100:null;rows.push(['tabla_municipal',code,names[code],state.selected.has(code)?'sí':'no',id,cats.join('|'),cats.map(cat=>m.c.find(x=>x[0]===cat)[1]).join(' | '),period,d.value,m.u,d.status,pct,official,m.f,m.a,'sí']);
          for(const [cat,label] of m.c.filter(([cat])=>categories.has(cat))){const val=raw(id,cat,code,period),ref=m.ref?region(id,cat,period):null;rows.push(['categoria',code,names[code],'sí',id,cat,label,period,val,m.u,status(id,cat,code,period),cats.length===1&&cats[0]===cat?pct:null,ref,m.f,m.a,'sí']);}
        }
      }
      return rows;
    }
    function multiLineChart(series,unit){const rows=series[0]?.rows||[],values=series.flatMap(item=>item.rows.map(row=>row.value)).filter(Number.isFinite);if(!values.length)return '<p class="empty-state">Sin datos para la selección.</p>';const width=700,height=300,p={l:55,r:18,t:22,b:46},min=Math.min(...values,0),max=Math.max(...values,min+1),x=i=>p.l+(width-p.l-p.r)*(rows.length===1?.5:i/(rows.length-1)),y=v=>p.t+(height-p.t-p.b)*(1-(v-min)/(max-min||1));return `<div class="multi-line-key">${series.map((s,i)=>`<span><i style="background:${['#347c49','#2c78bd','#d09a34','#b85f45','#7552a0','#16756e','#9a7345','#397f95'][i%8]}"></i>${esc(s.label)}</span>`).join('')}</div><svg class="chart-svg primary-line" viewBox="0 0 ${width} ${height}" role="img" aria-label="Evolución de los cultivos seleccionados">${series.map((s,i)=>{const color=['#347c49','#2c78bd','#d09a34','#b85f45','#7552a0','#16756e','#9a7345','#397f95'][i%8],points=s.rows.map((r,j)=>r.value==null?'':`${x(j)},${y(r.value)}`).filter(Boolean).join(' ');return `<polyline style="stroke:${color}" points="${points}"/>${s.rows.map((r,j)=>r.value==null?'':`<circle style="stroke:${color}" cx="${x(j)}" cy="${y(r.value)}" r="3"><title>${esc(s.label)} · ${esc(r.period)}: ${esc(format(r.value,unit))}</title></circle>`).join('')}`}).join('')}<g class="axis-labels">${rows.map((r,i)=>`<text x="${x(i)}" y="${height-15}">${esc(r.period)}</text>`).join('')}</g></svg>`;}

    function renewalLines(series,unit){
      const rows=series[0]?.rows||[],values=series.flatMap(s=>s.rows.map(r=>r.value)).filter(Number.isFinite);
      if(!values.length)return '<p class="empty-state">Sin datos para la selección.</p>';
      const w=700,h=300,p={l:65,r:20,t:20,b:40},max=Math.max(1,...values),x=i=>p.l+(w-p.l-p.r)*(rows.length===1?.5:i/(rows.length-1)),y=v=>h-p.b-(h-p.t-p.b)*v/max,colors=['#347c49','#2c78bd'];
      return '<div class="multi-line-key">'+series.map((s,i)=>'<span><i style="background:'+colors[i]+'"></i>'+esc(s.label)+'</span>').join('')+'</div><svg class="chart-svg primary-line" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Evolución por tipo de actuación"><g class="grid">'+[0,.25,.5,.75,1].map(f=>'<line x1="'+p.l+'" x2="'+(w-p.r)+'" y1="'+y(max*f)+'" y2="'+y(max*f)+'"/><text x="'+(p.l-8)+'" y="'+(y(max*f)+4)+'">'+esc(format(max*f,''))+'</text>').join('')+'</g>'+series.map((s,i)=>{
        const segments=[];let segment=[];
        s.rows.forEach((r,j)=>{if(r.value==null){if(segment.length)segments.push(segment);segment=[];}else segment.push(x(j)+','+y(r.value));});
        if(segment.length)segments.push(segment);
        return segments.map(points=>'<polyline style="stroke:'+colors[i]+'" points="'+points.join(' ')+'"/>').join('')+s.rows.map((r,j)=>r.value==null?'':'<circle style="stroke:'+colors[i]+'" cx="'+x(j)+'" cy="'+y(r.value)+'" r="3"><title>'+esc(s.label)+' · '+esc(r.period)+': '+esc(format(r.value,unit))+'</title></circle>').join('');
      }).join('')+'<g class="axis-labels">'+rows.map((r,i)=>i%2===0||i===rows.length-1?'<text x="'+x(i)+'" y="'+(h-12)+'">'+esc(r.period)+'</text>':'').join('')+'</g></svg>';
    }
    return {sync,render:renderExtra,value,datum,categories:()=>[...categories],exportRows,reset:()=>{identity='';}};
  }
  window.OBS_AGRICULTURE={create,canCombine,strictSum,csv};
})();
