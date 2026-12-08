(() => {
  'use strict';
  const page=location.pathname.split('/').pop().replace(/\.html$/,'');
  const C={
    territorio:{p:'territory',sels:['territory-indicator'],source:['territory-method-content','territory-method']},
    economia:{p:'economy',sels:['economy-indicator']},
    comercio_servicios:{p:'commerce',sels:['commerce-indicator']},
    industria:{p:'industry',sels:['industry-indicator']},
    sanidad:{p:'health',sels:['health-indicator']},
    turismo:{p:'tourism',sels:['tourism-metric']},
    educacion:{p:'education',sels:['education-indicator']},
    mercado_laboral:{p:'labor',sels:['labor-indicator'],table:'labor-municipal-table'},
    sector_primario:{p:'primary',sels:['primary-indicator'],note:'Comprueba que el cultivo, la categoría y el periodo coinciden antes de comparar; los registros agrarios tienen ámbitos distintos.'},
    elecciones:{p:'elections',sels:['elections-metric'],note:'El porcentaje de voto y la participación tienen bases distintas. No interpretes un porcentaje de votos como porcentaje de representantes.'},
    infraestructuras:{p:'infra',sels:['infra-metric','connectivity-metric'],source:['infra-methodology'],note:'El cero observado no equivale a «sin dato». La cobertura depende del inventario y de su ámbito territorial.'}
  }[page];
  if(!C)return;
  const cat=(window.OBS_CATALOG||[]).filter(x=>x.id.startsWith(page+':'));
  const $=id=>document.getElementById(id), txt=e=>e?.textContent?.replace(/\s+/g,' ').trim()||'';
  const by=key=>$(C.p+'-'+key);
  const esc=s=>String(s??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
  // Only count the active table’s identifiable concejo rows when value column and missing states are unambiguous.
  const townCoverage=table=>{
    if(!table||table.closest('[hidden]'))return '';
    const cells=[...(table.tHead?.rows[0]?.cells||[])];
    const col=cells.findIndex(cell=>/^valor$/i.test(txt(cell)));
    if(col<0)return '';
    const rows=[...table.querySelectorAll('tbody tr[data-code]')].filter(row=>/^33\d{3}$/.test(row.dataset.code));
    if(!rows.length||new Set(rows.map(r=>r.dataset.code)).size!==rows.length)return '';
    const observed=rows.filter(r=>/^[−+–-]?\s*\d+(?:[.,\s]\d+)*(?:\s*[%‰€])?$/.test(txt(r.cells[col]))&&!r.cells[col]?.matches('.missing,.censurado')).length;
    return observed+' de '+rows.length+' concejos de la tabla con cifra';
  };
  const cur=m=>m?.selectedOptions?.[0]?.textContent.trim();
  const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const escValue=x=>esc(x||'');
  const designs=new Map();
  function render(){
    for(const id of C.sels){
      const select=$(id);if(!select)continue;
      let box=designs.get(select);
      if(!box){
        const wrap=select.closest('label,.metric-select-wrap,.field')||select.parentElement;
        const row=wrap.closest('.metric-select-wrap,.primary-controls,.chart-filters,.access-controls,.territory-toolbar');
        const anchor=row&&row.querySelector('select')?row:wrap;
        box=document.createElement('details');box.className='obs-reading obs-indicator-ficha';
        anchor.after(box);designs.set(select,box);
      }
      const option=cur(select), code=select.value;
      const isConnectivity=id==='connectivity-metric';
      const mapTitle=isConnectivity?'':txt(by('map-title'));
      const label=mapTitle||option;
      box.hidden=!option;
      if(box.hidden)continue;
      const match=cat.find(x=>x.id===page+':'+code)||cat.find(x=>norm(x.label)===norm(label));
      const sourceArea=(isConnectivity?document.querySelector('#connectivity-data .source-links'):null)||
        (C.source||[C.p+'-method-summary',C.p+'-method-content']).map($).find(e=>e&&txt(e));
      const sourceTitle=txt(sourceArea?.querySelector('p:first-of-type strong'));
      const description=match?.description||txt(sourceArea?.querySelector('p:nth-of-type(2)'));
      const links=[...(sourceArea?.querySelectorAll('a[href^="https:"]')||[])].filter(a=>txt(a)).slice(0,4);
      const table=$(isConnectivity?'connectivity-table':C.table||C.p+'-table');
      const coverage=townCoverage(table);
      const period=(isConnectivity?'':txt(by('map-period')))||cur(by('period'));
      const unit=(isConnectivity?'':txt(by('table-unit')))||match?.unit;
      const f=(t,v)=>v?'<div><dt>'+esc(t)+'</dt><dd>'+esc(v)+'</dd></div>':'';
      const html='<summary>Cómo leer el indicador</summary><h4>'+escValue(label)+'</h4>'+(description?'<p>'+esc(description)+'</p>':'')+
        '<dl>'+f('Unidad',unit)+f('Periodo de la vista',period)+f('Cobertura visible',coverage)+'</dl>'+
        (sourceTitle?'<p><strong>Fuente:</strong> '+esc(sourceTitle)+'</p>':'')+
        (links.length?'<p>'+links.map(x=>'<a href="'+esc(x.href)+'" target="_blank" rel="noopener noreferrer">'+esc(txt(x))+'</a>').join(' · ')+'</p>':'')+
        (C.note?'<p>'+esc(C.note)+'</p>':'')+
        (!description&&!links.length?'<p>La metodología de la sección detalla la definición y, en tasas, la población de referencia.</p>':'');
      if(box.dataset.lastRender!==html){box.innerHTML=html;box.dataset.lastRender=html;}
    }
  }
  let frame=0;
  const queue=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;render();});};
  addEventListener('change',queue,true);addEventListener('hashchange',queue);
  render();
  new MutationObserver(records=>{if(records.some(x=>!x.target.closest?.('.obs-indicator-ficha')))queue();}).observe(document.querySelector('main')||document.body,{childList:true,subtree:true,characterData:true});
})();
