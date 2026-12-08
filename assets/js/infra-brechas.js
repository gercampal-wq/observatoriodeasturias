(() => {
  const fmt0=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0});
  const fmt1=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1});
  const esc=val=>String(val??'').replace(/[<>&"']/g,key=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[key]));
  const percent=v=>v==null?'Sin dato':v>0&&v<.05?'<0,05 %':v<100&&v>99.95?'>99,95 %':fmt1.format(v)+' %';
  const labels={eiel:'Viviendas sin conexión a la red',digital:'Hogares sin cobertura digital'};
  const eielSource='https://mptmd.gob.es/portal/politica-territorial/local/coop_econom_local_estado_fondos_europeos/eiel.html',digitalSource='https://digital.gob.es/telecomunicaciones-infraestructuras-digitales/areas-interes/banda-ancha/informacion-cobertura/mapas-cobertura-agregada';

  function mount(id){
    const box=document.getElementById(id);
    if(!box)return ()=>{};
    const sort=box.querySelector('select'),visibleHead=box.querySelector('h3'),meta=box.querySelector('.od-meta'),counts=box.querySelector('.od-description'),rank=box.querySelector('.od-chart-data'),detail=box.querySelector('details'),tbody=detail.querySelector('tbody'),rowHead=detail.querySelector('thead tr');
    let current=null;
    sort.addEventListener('change',()=>paint(current));
    function paint(config){
      if(!config){box.hidden=true;return;}
      box.hidden=false;current=config;
      const {metric,selected,mode,names,data}=config,digital=mode==='digital';
      const fixed=digital&&['cobertura_ftth','cobertura_100_mbps','cobertura_1_gbps'].includes(metric);
      const label=digital?data.indicators[metric].label:metric==='INF-01'?'Red de abastecimiento':'Red de saneamiento';
      const byCount=sort.value==='count'&&(!digital||fixed);
      sort.options[0].disabled=digital&&!fixed;
      if(!byCount&&sort.value==='count')sort.value='share';
      visibleHead.textContent=labels[mode];
      meta.textContent=`${label} · ${digital?'30 de junio de 2025':'EIEL · fase '+data.meta.phase}`;
      const rows=selected.map(code=>{
        const item=data.series[metric]?.[code],households=data.bases?.[code]?.hogares;
        if(!digital&&Number.isFinite(item?.denominator)&&item.denominator>0&&Number.isFinite(item.numerator)&&item.numerator>=0&&item.numerator<=item.denominator){
          const count=item.denominator-item.numerator;return {code,name:names[code],count,base:item.denominator,share:100*count/item.denominator};
        }
        if(digital&&Number.isFinite(item)&&item>=0&&item<=100){
          const share=100-item,count=fixed&&Number.isFinite(households)&&households>0?Math.round(households*share/100):null;
          return {code,name:names[code],count,base:households,share};
        }
        return {code,name:names[code],count:null,base:null,share:null};
      });
      const missing=rows.filter(v=>v.share==null),hasCount=!digital||fixed,baseUnit=digital?'hogares':'viviendas';
      const available=rows.filter(v=>v.share!=null).sort((a,b)=>(byCount?(b.count??-1)-(a.count??-1):b.share-a.share)||a.name.localeCompare(b.name,'es'));
      const first=available.slice(0,8),value=v=>byCount?(v.count??0):v.share,max=byCount?Math.max(1,...first.map(value)):100;
      const countTxt=v=>v.count==null?'—':(fixed?'≈ ':'')+fmt0.format(v.count);
      const scope=digital?'Ámbito: 78 concejos (SETELECO).':'Ámbito EIEL: 74 concejos. Avilés, Gijón, Oviedo y Siero están fuera del ámbito y no cuentan como ceros.';
      const method=digital?(fixed?'El número es estimado a partir del porcentaje publicado y los hogares base de Catastro (enero de 2024). No es un recuento publicado.':'La fuente de 5G da el porcentaje de hogares cubiertos; no mostramos un recuento de hogares sin cobertura.'):'Sin conexión = viviendas del universo EIEL del indicador menos viviendas conectadas a la red. No mide la falta de soluciones individuales.';
      counts.innerHTML=`${esc(scope)} ${esc(method)} <a href="${digital?digitalSource:eielSource}">Fuente: ${digital?'SETELECO':'EIEL'}</a>.`;
      rank.innerHTML=first.length?first.map(row=>`<div class="od-rank-row" data-code="${esc(row.code)}"><span class="od-rank-name">${esc(row.name)}</span><div class="od-rank-track" aria-hidden="true"><span style="width:${100*value(row)/max}%"></span></div><strong class="od-rank-value">${hasCount?esc(countTxt(row))+' · ':''}${esc(percent(row.share))}</strong></div>`).join(''):'<p class="od-help">'+(selected.length?'No hay datos comparables para la selección.':'Selecciona al menos un concejo para ver su resultado.')+'</p>';
      detail.querySelector('summary').textContent=`Ver detalle · ${available.length}/${selected.length} con dato${missing.length?' · '+missing.length+' sin dato':''}`;
      rowHead.innerHTML=`<th scope="col">Concejo</th>${hasCount?`<th scope="col">Sin ${digital?'cobertura':'conexión'}${fixed?' (estim.)':''}</th>`:''}<th scope="col">Sin ${digital?'cobertura':'conexión'} (%)</th><th scope="col">Base de ${baseUnit}</th>`;
      tbody.innerHTML=[...available,...missing].map(row=>`<tr data-code="${esc(row.code)}"><th scope="row">${esc(row.name)}</th>${hasCount?`<td>${esc(countTxt(row))}</td>`:''}<td>${esc(percent(row.share))}</td><td>${row.base==null?'—':fmt0.format(row.base)}</td></tr>`).join('');
      detail.hidden=!selected.length;
    }
    return paint;
  }
  window.OBS_AREA_INFRA={eiel:mount('od-eiel-gap'),digital:mount('od-digital-gap')};
})();
