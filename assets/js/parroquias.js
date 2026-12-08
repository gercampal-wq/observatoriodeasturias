/* V18 · vistas parroquiales vinculadas a la selección municipal de Demografía. */
(() => {
  'use strict';
  const DATA=window.OBS_PARISHES;
  if(!DATA)return;
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
  const fmt0=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0});
  const fmt2=new Intl.NumberFormat('es-ES',{minimumFractionDigits:0,maximumFractionDigits:2});
  const metrics={
    population:{label:'Población parroquial',column:'Población',unit:'personas',source:'INE · 1 de enero de 2025'},
    surface:{label:'Superficie parroquial',column:'Superficie',unit:'km²',source:'SADEI'},
    density:{label:'Densidad parroquial',column:'Densidad',unit:'hab./km²',source:'INE / SADEI'}
  };
  const format=(value,metric)=>value==null?'—':metric==='population'?fmt0.format(value):`${fmt2.format(value)} ${metrics[metric].unit}`;
  const kpi=(label,value,note)=>`<article class="primary-kpi"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(note)}</small></article>`;

  function renderWidget(host,rows){
    const metric=host.dataset.metric||'population',meta=metrics[metric];
    if(!meta)return;
    const get=role=>host.querySelector(`[data-role="${role}"]`),table=get('table'),ranking=get('ranking'),kpis=get('kpis');
    if(!table||!ranking||!kpis)return;
    const values=rows.map(row=>row[metric]).filter(Number.isFinite);
    const population=rows.reduce((sum,row)=>sum+row.population,0),surface=rows.reduce((sum,row)=>sum+row.surface,0);
    const aggregate=metric==='population'?population:metric==='surface'?surface:(surface?population/surface:null);
    const average=values.length?values.reduce((sum,value)=>sum+value,0)/values.length:null;
    kpis.innerHTML=kpi('Parroquias seleccionadas',fmt0.format(rows.length),'Filtro parroquial')+kpi(meta.label,format(aggregate,metric),metric==='density'?'Densidad agregada':meta.source)+kpi(metric==='density'?'Media parroquial':'Valor medio',format(average,metric),`${fmt0.format(rows.length)} unidades con dato`);
    get('table-note').textContent=`${fmt0.format(rows.length)} parroquias`;
    table.innerHTML=rows.length?`<thead><tr><th>Parroquia</th><th>Concejo</th><th>${esc(meta.column)}</th></tr></thead><tbody>${rows.map(row=>`<tr><td>${esc(row.name)}</td><td>${esc(row.municipality)}</td><td>${format(row[metric],metric)}</td></tr>`).join('')}</tbody>`:'<tbody><tr><td>No hay parroquias seleccionadas.</td></tr></tbody>';
    const ranked=[...rows].filter(row=>Number.isFinite(row[metric])).sort((a,b)=>b[metric]-a[metric]).slice(0,25),max=Math.max(...ranked.map(row=>row[metric]||0),1);
    get('ranking-title').textContent=meta.label;
    ranking.innerHTML=ranked.length?`<div class="ranking-bars">${ranked.map(row=>`<div class="ranking-row parish-ranking-row"><span title="${esc(`${row.name} · ${row.municipality}`)}">${esc(row.name)}</span><div class="ranking-track"><i style="width:${Math.max(0,row[metric])/max*100}%;background:#176f69"></i></div><strong>${format(row[metric],metric)}</strong></div>`).join('')}</div>`:'<div class="empty-state">No hay parroquias que coincidan con la selección.</div>';
  }

  function initDemography(){
    const widgets=[...document.querySelectorAll('[data-demography-view][data-parish-widget]')];
    const filter=document.getElementById('filter-parishes'),list=document.getElementById('parishes-list'),summary=document.getElementById('parishes-summary'),search=document.getElementById('parish-filter-search');
    if(!widgets.length||!filter||!list||!summary||!search)return;
    let eligible=[],selected=new Set(),municipalities=new Set(),query='',ready=false;
    const selectedRows=()=>eligible.filter(row=>selected.has(row.code));
    const renderWidgets=()=>{const rows=selectedRows();widgets.forEach(widget=>renderWidget(widget,rows));};
    const visibleEligible=()=>{const term=norm(query);return term?eligible.filter(row=>norm(`${row.name} ${row.municipality}`).includes(term)):eligible;};
    function renderFilter(){
      const visible=visibleEligible();
      list.innerHTML=visible.map(row=>`<label><input type="checkbox" value="${esc(row.code)}" ${selected.has(row.code)?'checked':''}><span>${esc(row.name)} <small>· ${esc(row.municipality)}</small></span></label>`).join('')||'<p class="filter-help">No hay parroquias para los municipios seleccionados.</p>';
      summary.textContent=!eligible.length?'Sin municipios':selected.size===eligible.length?`Todas (${fmt0.format(eligible.length)})`:selected.size===1?'1 seleccionada':`${fmt0.format(selected.size)} seleccionadas`;
      list.querySelectorAll('input').forEach(input=>input.addEventListener('change',()=>{input.checked?selected.add(input.value):selected.delete(input.value);renderFilter();renderWidgets();}));
    }
    function syncMunicipalities(codes){
      const nextMunicipalities=new Set(codes),nextEligible=DATA.parishes.filter(row=>nextMunicipalities.has(row.municipalityCode)),nextCodes=new Set(nextEligible.map(row=>row.code));
      if(!ready){selected=new Set(nextCodes);ready=true;}
      else{
        const addedMunicipalities=[...nextMunicipalities].filter(code=>!municipalities.has(code));
        selected=new Set([...selected].filter(code=>nextCodes.has(code)));
        nextEligible.filter(row=>addedMunicipalities.includes(row.municipalityCode)).forEach(row=>selected.add(row.code));
      }
      municipalities=nextMunicipalities;eligible=nextEligible;renderFilter();renderWidgets();
    }
    search.addEventListener('input',event=>{query=event.target.value.trim();renderFilter();});
    filter.querySelectorAll('[data-parish-action]').forEach(button=>button.addEventListener('click',()=>{
      const action=button.dataset.parishAction;
      if(action==='done'){filter.open=false;return;}
      const targets=visibleEligible();
      if(action==='all')targets.forEach(row=>selected.add(row.code));else targets.forEach(row=>selected.delete(row.code));
      renderFilter();renderWidgets();
    }));
    window.addEventListener('obs:demography-change',event=>syncMunicipalities(event.detail?.municipalities||[]));
    syncMunicipalities(window.OBS_DEMOGRAPHY_UI?.getState().municipalities||[]);
  }

  function initStandalone(host){
    if(host.hasAttribute('data-demography-view'))return;
    const municipality=host.querySelector('[data-role="municipality"]'),search=host.querySelector('[data-role="search"]');
    if(!municipality||!search)return;
    let municipalityCode='',term='';
    municipality.insertAdjacentHTML('beforeend',DATA.municipalities.map(item=>`<option value="${item.code}">${esc(item.name)}</option>`).join(''));
    const render=()=>renderWidget(host,DATA.parishes.filter(row=>(!municipalityCode||row.municipalityCode===municipalityCode)&&(!term||norm(`${row.name} ${row.municipality}`).includes(norm(term)))));
    municipality.addEventListener('change',event=>{municipalityCode=event.target.value;render();});
    search.addEventListener('input',event=>{term=event.target.value.trim();render();});
    render();
  }

  function build(){initDemography();document.querySelectorAll('[data-parish-widget]').forEach(initStandalone);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})();
