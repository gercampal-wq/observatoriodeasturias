(() => {
  'use strict';
  const DATA=window.OBS_CONNECTIVITY,MAP=window.OBS_MAP;
  if(!DATA||!MAP)return;
  const names=Object.fromEntries(DATA.municipalities.map(item=>[item.code,item.name]));
  const codes=DATA.municipalities.map(item=>item.code);
  const state={metric:'cobertura_ftth',selected:new Set(codes)};
  const fmt=new Intl.NumberFormat('es-ES',{minimumFractionDigits:0,maximumFractionDigits:2});
  const colors=['#edf5f2','#c9e1db','#8fc1b6','#4e9b8d','#176f69','#0c4848'];
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const value=code=>DATA.series[state.metric][code];
  const format=number=>Number.isFinite(number)?`${fmt.format(number)} %`:'n.d.';

  function build(){
    const select=document.getElementById('connectivity-metric');
    select.innerHTML=Object.entries(DATA.indicators).map(([key,item])=>`<option value="${key}">${esc(item.label)}</option>`).join('');
    const host=document.getElementById('connectivity-municipalities');
    host.innerHTML=DATA.municipalities.map(item=>`<label data-name="${esc(item.name.toLocaleLowerCase('es'))}"><input type="checkbox" value="${item.code}" checked><span>${esc(item.name)}</span></label>`).join('');
    select.addEventListener('change',event=>{state.metric=event.target.value;render();});
    host.addEventListener('change',event=>{if(event.target.type!=='checkbox')return;event.target.checked?state.selected.add(event.target.value):state.selected.delete(event.target.value);render();});
    document.getElementById('connectivity-search').addEventListener('input',event=>{const term=event.target.value.trim().toLocaleLowerCase('es');host.querySelectorAll('label').forEach(label=>label.hidden=!label.dataset.name.includes(term));});
    document.getElementById('connectivity-all').addEventListener('click',()=>setAll(true));
    document.getElementById('connectivity-none').addEventListener('click',()=>setAll(false));
    document.getElementById('connectivity-done').addEventListener('click',()=>{document.getElementById('connectivity-filter-municipalities').open=false;});
    render();
  }
  function setAll(checked){state.selected=new Set(checked?codes:[]);syncChecks();render();}
  function syncChecks(){document.querySelectorAll('#connectivity-municipalities input').forEach(input=>input.checked=state.selected.has(input.value));document.getElementById('connectivity-filter-summary').textContent=state.selected.size===codes.length?'Todos':`${state.selected.size} seleccionados`;}
  function toggle(code,event){
    if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(code)?state.selected.delete(code):state.selected.add(code);}else state.selected=new Set([code]);
    syncChecks();render();
  }
  function renderMap(){
    const host=document.getElementById('connectivity-map'),values=codes.map(value),scale=window.OBS_MAP_BREAKS.equalScale(values,colors,{upperLimit:100});
    host.innerHTML=`<svg viewBox="${MAP.viewBox}" role="img" aria-label="Mapa municipal de ${esc(DATA.indicators[state.metric].label)}">${MAP.paths.map(path=>{const number=value(path.code),selected=state.selected.has(path.code),dimmed=!selected&&state.selected.size<codes.length;return `<path data-code="${path.code}" data-tooltip="${esc(`${names[path.code]}|${DATA.indicators[state.metric].label}|${format(number)}`)}" class="${selected?'selected':''} ${dimmed?'dimmed':''}" d="${path.d}" transform="${path.transform||''}" fill="${scale.color(number)}"><title>${esc(names[path.code])}: ${format(number)}</title></path>`;}).join('')}</svg>`;
    host.querySelectorAll('path').forEach(path=>path.addEventListener('click',event=>toggle(path.dataset.code,event)));
    document.getElementById('connectivity-legend').innerHTML=`<div class="legend-title">% de hogares</div>${scale.bands.map(b=>`<div class="legend-row"><i class="legend-swatch" style="background:${b.color}"></i><span>${esc(b.label)} %</span></div>`).join('')}${values.some(v=>!Number.isFinite(v))?'<div class="legend-row"><i class="legend-swatch legend-missing"></i><span>Sin dato</span></div>':''}`;
  }
  function renderTable(){
    const rows=codes.map(code=>({code,number:value(code)})).sort((a,b)=>(b.number??-Infinity)-(a.number??-Infinity));
    const table=document.getElementById('connectivity-table');
    table.innerHTML=`<thead><tr><th>Concejo</th><th>${esc(DATA.indicators[state.metric].short)}</th><th>Hogares base</th></tr></thead><tbody>${rows.map(row=>`<tr data-code="${row.code}" class="${state.selected.has(row.code)?'selected-row':''}"><td>${esc(names[row.code])}</td><td>${format(row.number)}</td><td>${new Intl.NumberFormat('es-ES').format(DATA.bases[row.code].hogares)}</td></tr>`).join('')}</tbody>`;
    table.querySelectorAll('tbody tr').forEach(row=>row.addEventListener('click',event=>toggle(row.dataset.code,event)));
    document.getElementById('connectivity-table-note').textContent=`${state.selected.size} de 78 seleccionados`;
  }
  function weighted(selectedCodes){let numerator=0,denominator=0;selectedCodes.forEach(code=>{const households=Number(DATA.bases[code]?.hogares),coverage=value(code);if(Number.isFinite(households)&&Number.isFinite(coverage)){numerator+=coverage*households;denominator+=households;}});return denominator?numerator/denominator:null;}
  function renderComparison(){
    const host=document.getElementById('connectivity-comparison'),selected=codes.filter(code=>state.selected.has(code));
    if(!selected.length){host.innerHTML='<div class="empty-state">Seleccione al menos un municipio.</div>';return;}
    const local=weighted(selected),region=weighted(codes),max=Math.max(local||0,region||0,1),row=(label,number,color)=>`<div class="compare-row"><strong>${label}</strong><div class="compare-track"><div class="compare-fill" style="width:${number/max*100}%;background:${color}"></div></div><span>${format(number)}</span></div>`;
    host.innerHTML=`<div class="compare-bars">${row(`Selección (${selected.length})`,local,'#197d83')}${row('Asturias',region,'#7b8f8b')}</div><p class="eiel-scope-note">Cobertura agregada ponderada por el número de hogares base de cada municipio.</p>`;
    document.getElementById('connectivity-comparison-note').textContent=`${DATA.indicators[state.metric].short} · selección y Asturias`;
  }
  function render(){syncChecks();renderMap();renderTable();renderComparison();window.OBS_AREA_INFRA?.digital({mode:'digital',metric:state.metric,data:DATA,names,selected:codes.filter(code=>state.selected.has(code))});window.OBS_REFRESH_MUNICIPAL_DETAIL?.();window.OBS_REFRESH_SOURCE_LINKS?.();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})();
