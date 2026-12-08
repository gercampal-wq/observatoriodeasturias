/* Funciones transversales V26: panel lateral, fuentes, catálogo, impresión, CSV y tablas. */
(() => {
  'use strict';
  const catalog=window.OBS_CATALOG||[];
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');

  function identityAssets(){
    if(!document.querySelector('link[rel="icon"]')){const icon=document.createElement('link');icon.rel='icon';icon.type='image/svg+xml';icon.href='assets/logo-observatorio.svg?v=17.2';document.head.append(icon);}
    document.querySelectorAll('.v6-site-title').forEach(link=>{
      if(!link.querySelector('img')){link.setAttribute('aria-label','Observatorio de Asturias — Inicio');link.textContent='';const img=document.createElement('img');img.className='v17-section-wordmark';img.src='assets/logo-observatorio-interior.svg?v=17.4';img.alt='';const title=document.createElement('span');title.className='v17-section-title';title.textContent='Observatorio de Asturias';link.append(img,title);}
      const kicker=link.parentElement?.querySelector(':scope > .v6-brand-kicker'),title=link.querySelector('.v17-section-title');
      if(kicker&&title&&!link.contains(kicker))title.before(kicker);
    });
  }

  function ensureElectionNavigation(){
    const order=[['index.html','Portada','home'],['territorio.html','Territorio','territorio'],['demografia.html','Demografía','demografia'],['mercado_laboral.html','Mercado laboral','empleo'],['economia.html','Economía','economia'],['sector_primario.html','Sector primario','primario'],['pesca.html','Pesca','pesca'],['industria.html','Industria','industria'],['comercio_servicios.html','Comercio y servicios','comercio'],['mercado_inmobiliario.html','Mercado inmobiliario','vivienda'],['turismo.html','Turismo','turismo'],['infraestructuras.html','Infraestructuras','infraestructuras'],['educacion.html','Educación','educacion'],['sanidad.html','Sanidad','sanidad'],['elecciones.html','Elecciones','elecciones']];
    document.querySelectorAll('.v6-section-row nav').forEach(nav=>{
      const existing=new Map([...nav.querySelectorAll('a')].map(link=>[link.getAttribute('href')?.split(/[?#]/)[0],link]));
      nav.classList.add('area-switcher');
      order.forEach(([href,label,area])=>{
        let link=existing.get(href);
        if(!link){link=document.createElement('a');link.href=href;}
        link.classList.add('area-nav-card',`area-nav-${area}`);
        link.innerHTML=`<span class="area-nav-icon" aria-hidden="true"></span><span class="area-nav-label">${esc(label)}</span>`;
        nav.append(link);
      });
    });
  }

  function toolbar(){
    if(document.querySelector('.obs-tools'))return;
    const bar=document.createElement('nav');bar.className='obs-tools';bar.setAttribute('aria-label','Herramientas del observatorio');
    const home=document.body.classList.contains('home-v17');
    const reports=/reportes\.html$/i.test(location.pathname);
    if(home)bar.classList.add('obs-home-tools');
    bar.innerHTML=home?'<a href="index.html" class="obs-tool current" aria-current="page">Inicio</a><a href="#areas-title" class="obs-tool">Áreas</a><a href="perfil_concejos.html" class="obs-tool obs-profile-link">Comparador de Municipios</a><a href="reportes.html" class="obs-tool obs-reports-link">Crear informe</a><a href="accesibilidad.html" class="obs-tool obs-access-link">Accesibilidad</a><button class="obs-tool" id="obs-search-open" type="button">Indicadores</button><button class="obs-tool" id="obs-print" type="button">Imprimir / PDF</button>':'<a href="perfil_concejos.html" class="obs-tool obs-profile-link">Comparador de Municipios</a><a href="reportes.html" class="obs-tool obs-reports-link">Crear informe</a><a href="accesibilidad.html" class="obs-tool obs-access-link">Accesibilidad</a><button class="obs-tool" id="obs-search-open" type="button">Buscar indicadores</button><button class="obs-tool" id="obs-print" type="button">Imprimir / PDF</button>';
    if(reports){const link=bar.querySelector('.obs-reports-link');link?.classList.add('current');link?.setAttribute('aria-current','page');}
    if(location.pathname.endsWith('/accesibilidad.html')){
      const link=bar.querySelector('.obs-access-link');link.classList.add('current');link.setAttribute('aria-current','page');
    }
    const homeTopbar=home?document.querySelector('.v17-home-topbar'):null;
    if(homeTopbar)homeTopbar.append(bar);else document.body.prepend(bar);
    document.getElementById('obs-print').addEventListener('click',()=>window.print());
    document.getElementById('obs-search-open').addEventListener('click',openCatalog);
  }

  function catalogDialog(){
    if(document.getElementById('obs-catalog-dialog'))return;
    const dialog=document.createElement('dialog');dialog.id='obs-catalog-dialog';dialog.className='obs-dialog';
    dialog.innerHTML='<div class="obs-dialog-head"><div><span>Catálogo transversal</span><h2>Buscar indicadores</h2></div><button type="button" aria-label="Cerrar">×</button></div><div class="obs-search-row"><input type="search" placeholder="Ej.: densidad, paro, superficie, PAC…" aria-label="Buscar en el catálogo"><select aria-label="Filtrar por área"><option value="">Todas las áreas</option></select></div><p class="obs-result-count" aria-live="polite"></p><div class="obs-catalog-results"></div>';
    document.body.append(dialog);
    const area=dialog.querySelector('select'),areas=[...new Set(catalog.map(item=>item.area))];
    area.insertAdjacentHTML('beforeend',areas.map(value=>`<option>${esc(value)}</option>`).join(''));
    dialog.querySelector('.obs-dialog-head button').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
    dialog.querySelector('.obs-catalog-results').addEventListener('click',event=>{
      const link=event.target.closest('a[href]');if(!link||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      const target=new URL(link.href);if(target.origin!==location.origin||target.pathname!==location.pathname)return;
      event.preventDefault();dialog.close();
      target.searchParams.set('desde','indicadores');
      if(target.search===location.search)target.searchParams.delete('desde');
      location.assign(target);
    });
    dialog.querySelector('input').addEventListener('input',()=>renderCatalog(dialog));
    area.addEventListener('change',()=>renderCatalog(dialog));
    renderCatalog(dialog);
  }

  function filtered(dialog){
    const query=norm(dialog.querySelector('input').value.trim()),area=dialog.querySelector('select').value;
    return catalog.filter(item=>(!area||item.area===area)&&(!query||norm(`${item.label} ${item.area} ${item.group} ${item.description||''} ${item.unit||''}`).includes(query)));
  }

  function renderCatalog(dialog){
    const items=filtered(dialog),host=dialog.querySelector('.obs-catalog-results');
    dialog.querySelector('.obs-result-count').textContent=`${items.length} indicador${items.length===1?'':'es'}`;
    host.innerHTML=items.length?items.map(item=>`<a class="obs-catalog-item" href="${esc(item.url)}"><span>${esc(item.area)} · ${esc(item.group)}</span><strong>${esc(item.label)}</strong><small>${esc(item.unit||'')} ${item.description?'· '+esc(item.description):''}</small></a>`).join(''):'<div class="empty-state">No hay indicadores que coincidan con la búsqueda.</div>';
  }

  function openCatalog(){const dialog=document.getElementById('obs-catalog-dialog');dialog.showModal();setTimeout(()=>dialog.querySelector('input').focus(),20);}

  function csvCell(value){const text=String(value??'').replace(/\s+/g,' ').trim();return `"${text.replace(/"/g,'""')}"`;}
  function exportTable(table){
    const rows=[...table.rows].map(row=>[...row.cells].map(cell=>csvCell(cell.innerText)).join(';')).join('\r\n');
    const blob=new Blob(['\ufeff'+rows],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=`observatorio_${location.pathname.split('/').pop().replace('.html','')||'tabla'}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  function enhanceTables(){
    document.querySelectorAll('.table-card').forEach(card=>{
      const title=card.querySelector('.card-title'),table=card.querySelector('table');if(!title||!table||title.querySelector('.obs-table-export'))return;
      const button=document.createElement('button');button.type='button';button.className='obs-table-export';button.textContent='Descargar CSV';button.addEventListener('click',()=>exportTable(table));title.append(button);
    });
    if(document.documentElement.dataset.obsTableSort)return;
    document.documentElement.dataset.obsTableSort='true';
    document.addEventListener('click',event=>{
      const th=event.target.closest('.table-scroll th');if(!th||th.dataset.noSort)return;
      const table=th.closest('table'),body=table.tBodies[0],index=[...th.parentElement.cells].indexOf(th);if(!body)return;
      const rows=[...body.rows].filter(row=>!row.classList.contains('total-row')),totals=[...body.rows].filter(row=>row.classList.contains('total-row'));
      const direction=th.dataset.sort==='asc'?'desc':'asc';table.querySelectorAll('th').forEach(cell=>delete cell.dataset.sort);th.dataset.sort=direction;
      const number=value=>{const clean=value.replace(/[^\d,.-]/g,'').replace(/\./g,'').replace(',','.');return clean&&Number.isFinite(Number(clean))?Number(clean):null;};
      rows.sort((a,b)=>{const av=a.cells[index]?.innerText.trim()||'',bv=b.cells[index]?.innerText.trim()||'',an=number(av),bn=number(bv),cmp=an!=null&&bn!=null?an-bn:av.localeCompare(bv,'es',{numeric:true});return direction==='asc'?cmp:-cmp;});
      rows.concat(totals).forEach(row=>body.append(row));
    });
  }

  const municipalFullTables=new Set(['economy-table','industry-table','commerce-table','territory-table','infra-table','connectivity-table','labor-municipal-table','tourism-table','elections-table','education-table','health-table']);
  function parseNumber(text){
    const clean=String(text??'').replace(/\s/g,'').replace(/[^\d,.-]/g,'').replace(/\.(?=\d{3}(?:\D|$))/g,'').replace(',','.');
    const value=Number(clean);return clean&&Number.isFinite(value)?value:null;
  }
  function municipalDetailBars(){
    if(/sector_primario\.html$/i.test(location.pathname))return;
    document.querySelectorAll('.table-card').forEach(card=>{
      const heading=card.querySelector('.card-title h3'),table=card.querySelector('table'),scroll=card.querySelector('.table-scroll');
      if(!heading||!table||!scroll||(!card.querySelector(':scope > .municipal-detail-bars')&&!['detalle municipal','municipios seleccionados'].includes(norm(heading.textContent))))return;
      heading.textContent='Municipios seleccionados';
      let host=card.querySelector(':scope > .municipal-detail-bars');
      if(!host){host=document.createElement('div');host.className='municipal-detail-bars';scroll.insertAdjacentElement('beforebegin',host);scroll.classList.add('municipal-detail-source');}
      if(!scroll.hidden)scroll.hidden=true;
      const allRows=[...table.tBodies[0]?.rows||[]].filter(row=>!row.classList.contains('total-row'));
      const rows=municipalFullTables.has(table.id)?allRows.filter(row=>row.classList.contains('selected-row')):allRows;
      const headers=[...table.tHead?.rows[0]?.cells||[]].map(cell=>cell.textContent.trim());
      const data=rows.map(row=>{
        const cells=[...row.cells],values=cells.slice(1).map(cell=>parseNumber(cell.textContent)),index=values.findIndex(Number.isFinite);
        return {label:cells[0]?.textContent.trim()||'Municipio',value:index>=0?values[index]:1,details:cells.slice(1).map((cell,i)=>`${headers[i+1]||`Valor ${i+1}`}: ${cell.textContent.trim()||'—'}`)};
      });
      const signature=JSON.stringify(data);
      if(host.dataset.signature===signature)return;
      host.dataset.signature=signature;
      if(!data.length){host.innerHTML='<div class="empty-state">Seleccione al menos un municipio.</div>';return;}
      const max=Math.max(...data.map(item=>Math.abs(item.value)),1),formatter=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
      host.innerHTML=`<div class="municipal-detail-scroll">${data.map(item=>`<div class="municipal-detail-row" data-tooltip="${esc(`${item.label}|${item.details.join('|')}`)}"><span title="${esc(item.label)}">${esc(item.label)}</span><div class="municipal-detail-track"><i class="${item.value<0?'negative':''}" style="width:${Math.max(1,Math.abs(item.value)/max*100)}%"></i></div><strong>${esc(item.details[0]?.split(': ').slice(1).join(': ')||formatter.format(item.value))}</strong></div>`).join('')}</div>`;
      window.OBS_CHART_TOOLTIP?.decorate(host);
    });
  }
  window.OBS_REFRESH_MUNICIPAL_DETAIL=municipalDetailBars;

  function enhanceMaps(){
    document.querySelectorAll('.map-host svg path[data-code]').forEach(path=>{
      if(path.dataset.obsKeyboard)return;
      path.dataset.obsKeyboard='true';path.tabIndex=0;path.setAttribute('role','button');
      path.setAttribute('aria-pressed',path.classList.contains('selected')?'true':'false');
      const title=path.querySelector('title')?.textContent||path.dataset.tooltip?.replaceAll('|',': ');
      if(title)path.setAttribute('aria-label',title);
      path.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();path.dispatchEvent(new MouseEvent('click',{bubbles:true,ctrlKey:event.ctrlKey,metaKey:event.metaKey,shiftKey:event.shiftKey}));}});
    });
  }

  function homeCatalog(){
    if(!document.body.classList.contains('home-v6')||document.getElementById('catalogo-indicadores'))return;
    const main=document.querySelector('main');if(!main)return;
    const section=document.createElement('section');section.id='catalogo-indicadores';section.className='obs-home-catalog';
    section.innerHTML='<div class="v6-areas-heading v17-section-heading"><div><span class="v17-section-kicker">Acceso directo</span><h2>Elegir un indicador</h2></div><p>Busca o filtra por área para abrir el apartado del indicador.</p></div><div class="obs-home-search"><input type="search" placeholder="Buscar un indicador…" aria-label="Buscar un indicador"><button type="button">Buscador avanzado</button></div><div class="obs-home-tabs" role="tablist" aria-label="Filtrar indicadores por área"></div><p class="obs-home-count" aria-live="polite"></p><div class="obs-home-results"></div>';
    main.append(section);section.querySelector('button').addEventListener('click',openCatalog);
    const input=section.querySelector('input'),host=section.querySelector('.obs-home-results'),tabs=section.querySelector('.obs-home-tabs'),count=section.querySelector('.obs-home-count'),areas=[...new Set(catalog.map(item=>item.area))];let activeArea='';
    tabs.innerHTML=['',...areas].map(area=>`<button type="button" role="tab" data-area="${esc(area)}" aria-selected="${area===''?'true':'false'}">${esc(area||'Todos')}</button>`).join('');
    const draw=()=>{const query=norm(input.value.trim()),items=catalog.filter(item=>(!activeArea||item.area===activeArea)&&(!query||norm(`${item.label} ${item.area} ${item.group} ${item.unit||''}`).includes(query)));count.textContent=`${items.length} indicador${items.length===1?'':'es'}`;host.innerHTML=items.length?items.map(item=>`<a href="${esc(item.url)}"><span>${esc(item.area)}</span><strong>${esc(item.label)}</strong><small>${esc(item.group)}${item.unit?' · '+esc(item.unit):''}</small></a>`).join(''):'<div class="empty-state">No hay indicadores que coincidan con la búsqueda.</div>';};
    tabs.addEventListener('click',event=>{const button=event.target.closest('button[data-area]');if(!button)return;activeArea=button.dataset.area;tabs.querySelectorAll('button').forEach(item=>item.setAttribute('aria-selected',String(item===button)));draw();});
    input.addEventListener('input',draw);draw();
  }

  function dispatchLayoutResize(){
    window.dispatchEvent(new Event('resize'));
    document.querySelectorAll('.map-host svg,.chart-card svg').forEach(svg=>svg.getBoundingClientRect());
  }

  function sidebarLayout(){
    const main=document.querySelector('main.dashboard');
    if(!main||document.body.classList.contains('home-v6')||location.pathname.endsWith('perfil_concejos.html')||location.pathname.endsWith('reportes.html')||main.classList.contains('legal-page')||main.querySelector(':scope > .obs-workspace'))return;
    const intro=main.querySelector(':scope > .page-intro');
    const workspace=document.createElement('div');workspace.className='obs-workspace';
    const sidebar=document.createElement('aside');sidebar.className='obs-sidebar';sidebar.id='obs-sidebar';sidebar.setAttribute('aria-label','Apartados y filtros');
    const content=document.createElement('div');content.className='obs-main-content';
    const area=intro?.querySelector('h1')?.textContent.trim()||document.querySelector('.v6-section-identity')?.textContent.trim()||'Consulta';
    sidebar.innerHTML=`<div class="obs-sidebar-head"><div><span>Explorar</span><strong>${esc(area)}</strong></div><button class="obs-sidebar-collapse" type="button" aria-label="Plegar panel" aria-expanded="true" aria-controls="obs-sidebar-body"><span aria-hidden="true">‹</span></button></div><div class="obs-sidebar-body" id="obs-sidebar-body"><section class="obs-sidebar-section obs-sidebar-navigation" aria-label="Apartados"><h2>Apartados</h2></section><section class="obs-sidebar-section obs-sidebar-filters" aria-label="Filtros y controles"><h2>Filtros y controles</h2><div class="obs-sidebar-controls"></div></section></div>`;
    const mobileButton=document.createElement('button');mobileButton.type='button';mobileButton.className='obs-mobile-sidebar-toggle';mobileButton.setAttribute('aria-controls','obs-sidebar');mobileButton.setAttribute('aria-expanded','false');mobileButton.innerHTML='<span aria-hidden="true">☰</span> Apartados y filtros';
    const backdrop=document.createElement('button');backdrop.type='button';backdrop.className='obs-sidebar-backdrop';backdrop.setAttribute('aria-label','Cerrar apartados y filtros');
    const children=[...main.children].filter(node=>node!==intro);
    children.forEach(node=>content.append(node));workspace.append(sidebar,content);main.insertBefore(mobileButton,intro?.nextSibling||main.firstChild);main.insertBefore(workspace,mobileButton.nextSibling);main.append(backdrop);

    const navigation=sidebar.querySelector('.obs-sidebar-navigation');
    const controls=sidebar.querySelector('.obs-sidebar-controls');
    const filtersSection=sidebar.querySelector('.obs-sidebar-filters');
    content.querySelectorAll(':scope > .section-tabs').forEach(node=>navigation.append(node));
    content.querySelectorAll(':scope > .filters').forEach(node=>controls.append(node));

    const contextual=[];
    content.querySelectorAll('.parish-controls,.connectivity-sidebar-controls').forEach((node,index)=>{
      const owner=node.closest('.data-section,[id$="-data"],#profile-output')||content;
      contextual.push({node,owner,index});
      node.classList.add('obs-sidebar-context-control');
      controls.append(node);
    });
    if(!navigation.querySelector('.section-tabs'))navigation.hidden=true;
    if(!controls.children.length)filtersSection.hidden=true;

    const syncContextControls=()=>{
      contextual.forEach(({node,owner})=>{
        if(owner===content){node.hidden=false;return;}
        const hidden=owner.hidden||owner.getAttribute('aria-hidden')==='true'||(owner.classList.contains('data-section')&&!owner.classList.contains('active'));
        node.hidden=hidden;
      });
    };
    const setMobile=open=>{
      document.body.classList.toggle('obs-sidebar-open',open);
      mobileButton.setAttribute('aria-expanded',String(open));
      if(open)setTimeout(()=>sidebar.querySelector('button,select,input')?.focus(),20);
      dispatchLayoutResize();
    };
    const collapse=sidebar.querySelector('.obs-sidebar-collapse');
    const setCollapsed=collapsed=>{
      workspace.classList.toggle('obs-sidebar-collapsed',collapsed);
      collapse.setAttribute('aria-expanded',String(!collapsed));
      collapse.setAttribute('aria-label',collapsed?'Desplegar panel':'Plegar panel');
      collapse.querySelector('span').textContent=collapsed?'›':'‹';
      try{localStorage.setItem('obs-sidebar-collapsed',collapsed?'1':'0');}catch(_error){}
      setTimeout(dispatchLayoutResize,230);
    };
    collapse.addEventListener('click',()=>setCollapsed(!workspace.classList.contains('obs-sidebar-collapsed')));
    mobileButton.addEventListener('click',()=>setMobile(!document.body.classList.contains('obs-sidebar-open')));
    backdrop.addEventListener('click',()=>setMobile(false));
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&document.body.classList.contains('obs-sidebar-open'))setMobile(false);});
    navigation.addEventListener('click',event=>{if(event.target.closest('button,a')&&matchMedia('(max-width: 860px)').matches)setMobile(false);});
    try{setCollapsed(localStorage.getItem('obs-sidebar-collapsed')==='1');}catch(_error){}
    syncContextControls();
    new MutationObserver(()=>{syncContextControls();requestAnimationFrame(dispatchLayoutResize);}).observe(content,{attributes:true,subtree:true,attributeFilter:['class','hidden','aria-hidden']});
    if('ResizeObserver'in window)new ResizeObserver(dispatchLayoutResize).observe(content);
    document.body.classList.add('obs-sidebar-ready');
  }

  function sourceName(anchor){
    const text=norm(anchor.textContent),url=norm(anchor.href),haystack=`${text} ${url}`;
    if(haystack.includes('sadei'))return 'SADEI';
    if(haystack.includes('educastur'))return 'Educastur';
    if(haystack.includes('ine.es')||/(^|\s)ine(\s|,|$)/.test(text))return 'INE';
    if(haystack.includes('bde.es')||haystack.includes('banco de espana'))return 'Banco de España';
    if(haystack.includes('hacienda.gob.es')||haystack.includes('ministerio de hacienda'))return 'Ministerio de Hacienda';
    if(haystack.includes('infoelectoral')||haystack.includes('interior.gob.es'))return 'Ministerio del Interior';
    if(haystack.includes('digital.gob.es')||haystack.includes('seteleco'))return 'SETELECO';
    if(haystack.includes('seg-social.es')||haystack.includes('tesoreria general'))return 'Tesorería General de la Seguridad Social';
    if(haystack.includes('trabajastur'))return 'Trabajastur';
    if(haystack.includes('mptmd.gob.es')||haystack.includes('politica territorial'))return 'EIEL';
    if(haystack.includes('asturias.es')||haystack.includes('sitpa')||haystack.includes('ideas'))return 'Principado de Asturias';
    if(haystack.includes('mapa.gob.es')||haystack.includes('fega'))return 'MAPA / FEGA';
    if(haystack.includes('ign.es')||haystack.includes('cnig'))return 'IGN / CNIG';
    try{return new URL(anchor.href).hostname.replace(/^www\./,'');}catch(_error){return anchor.textContent.trim()||'fuente oficial';}
  }

  function sourceIsGeneral(anchor){
    if(anchor.dataset.sourceScope==='general')return true;
    const text=norm(anchor.textContent);
    if(text.includes('portal general')||text.includes('pagina general')||text.includes('sitio web'))return true;
    try{const url=new URL(anchor.href);return url.pathname==='/'||url.pathname.split('/').filter(Boolean).length<2;}catch(_error){return false;}
  }

  function currentSourceAnchors(){
    const preferred=[
      '.data-section.active .source-links a',
      '#economy-method-summary a[href^="http"]',
      '#labor-method-summary a[href^="http"]',
      '#tourism-method-summary a[href^="http"]',
      '#elections-method-summary a[href^="http"]',
      '#education-method-summary a[href^="http"]',
      '#health-method-summary a[href^="http"]',
      '#industry-method-summary a[href^="http"]',
      '#commerce-method-summary a[href^="http"]',
      '#territory-method a[href^="http"]',
      '#primary-reading a[href^="http"]',
      '#primary-method-content a[href^="http"]',
      '#connectivity-data:not([hidden]) .source-links a',
      '#infra-methodology:not([hidden]) .source-links a'
    ];
    for(const selector of preferred){const found=[...document.querySelectorAll(selector)];if(found.length)return found;}
    return [...document.querySelectorAll('.methodology .source-links a,.labor-methodology .source-links a,dialog .method-details a[href^="http"]')];
  }

  function visibleSourceLinks(){
    const anchors=currentSourceAnchors().filter(anchor=>/^https?:/i.test(anchor.href));
    const unique=[...new Map(anchors.map(anchor=>[anchor.href,anchor])).values()];
    document.querySelectorAll('.obs-main-content .map-card,.obs-main-content .chart-card,.obs-main-content .table-card').forEach(card=>{
      if(card.closest('.methodology,.labor-methodology,.primary-method-card,.territory-methodology'))return;
      const signature=unique.map(anchor=>anchor.href).join('|');
      let footer=card.querySelector(':scope > .obs-source-links');
      if(footer?.dataset.obsManualSource==='true')return;
      if(!unique.length){footer?.remove();card.dataset.obsSourceSignature='';return;}
      if(footer&&card.dataset.obsSourceSignature===signature)return;
      if(!footer){footer=document.createElement('div');footer.className='obs-source-links';card.append(footer);}
      footer.replaceChildren(...unique.map(anchor=>{
        const link=document.createElement('a');link.href=anchor.href;link.target='_blank';link.rel='noopener noreferrer';
        link.textContent=`${sourceIsGeneral(anchor)?'Fuente general':'Datos'} ${sourceName(anchor)} ↗`;
        return link;
      }));
      card.dataset.obsSourceSignature=signature;
    });
  }
  window.OBS_REFRESH_SOURCE_LINKS=visibleSourceLinks;

  function groupKey(input){return input.dataset.group||input.name||input.closest('[id]')?.id||'';}
  function restoreState(){
    if(document.querySelector('main[data-own-query]'))return;
    const params=new URLSearchParams(location.search);
    try{const selects=JSON.parse(decodeURIComponent(escape(atob(params.get('s')||''))));Object.entries(selects).forEach(([id,value])=>{const select=document.getElementById(id);if(select&&[...select.options].some(option=>option.value===value)){select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));}});}catch(_error){}
    const codes=new Set((params.get('c')||'').split(',').filter(code=>/^33\d{3}$/.test(code)));
    if(codes.size)document.querySelectorAll('main input[type="checkbox"]').forEach(input=>{if(!/^33\d{3}$/.test(input.value)||input.disabled)return;input.checked=codes.has(input.value);input.dispatchEvent(new Event('change',{bubbles:true}));});
    try{const filters=JSON.parse(decodeURIComponent(escape(atob(params.get('f')||''))));Object.entries(filters).forEach(([group,values])=>{document.querySelectorAll('main input').forEach(input=>{if(groupKey(input)!==group||/^33\d{3}$/.test(input.value))return;input.checked=values.includes(input.value);input.dispatchEvent(new Event('change',{bubbles:true}));});});}catch(_error){}
  }

  function persistState(){
    if(document.querySelector('main[data-own-query]')||document.body.classList.contains('home-v6')||location.pathname.endsWith('perfil_concejos.html')||location.pathname.endsWith('reportes.html'))return;
    let timer;
    document.addEventListener('change',()=>{clearTimeout(timer);timer=setTimeout(()=>{
      const params=new URLSearchParams(location.search),selects={};document.querySelectorAll('main select[id]').forEach(select=>selects[select.id]=select.value);
      const inputs=[...document.querySelectorAll('main input[type="checkbox"],main input[type="radio"]')],checked=inputs.filter(input=>input.checked&&/^33\d{3}$/.test(input.value)).map(input=>input.value),filters={};
      inputs.filter(input=>!/^33\d{3}$/.test(input.value)).forEach(input=>{const key=groupKey(input);if(!key)return;if(!filters[key])filters[key]=[];if(input.checked)filters[key].push(input.value);});
      if(Object.keys(selects).length)params.set('s',btoa(unescape(encodeURIComponent(JSON.stringify(selects)))));if(checked.length&&checked.length<78)params.set('c',checked.join(','));else params.delete('c');
      if(Object.keys(filters).length)params.set('f',btoa(unescape(encodeURIComponent(JSON.stringify(filters)))));else params.delete('f');
      history.replaceState(null,'',`${location.pathname}?${params}${location.hash}`);
    },120)},true);
  }

  function dataUpdateDate(){
    const iso='2026-12-05';
    const host=document.querySelector('.v17-hero-copy')||document.querySelector('.v6-section-header .v6-wrap');
    if(!host||host.querySelector('.obs-data-updated'))return;
    const note=document.createElement('p');note.className='obs-data-updated';
    const small=document.createElement('small'),date=document.createElement('time');
    date.dateTime=iso;
    date.textContent=new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(iso+'T00:00:00Z'));
    small.append('Última actualización de datos: ',date);note.append(small);
    note.style.cssText='font-size:.85rem;line-height:1.35;margin:.35rem 0 0';
    const ref=host.querySelector('.project-credit');
    if(ref)ref.before(note);else{const nav=host.querySelector('.v6-section-row');if(nav)nav.before(note);else host.append(note);}
  }
  function boot(){identityAssets();dataUpdateDate();ensureElectionNavigation();toolbar();catalogDialog();homeCatalog();restoreState();sidebarLayout();enhanceTables();municipalDetailBars();enhanceMaps();visibleSourceLinks();persistState();let sourceTimer,detailTimer;new MutationObserver(()=>{enhanceTables();enhanceMaps();clearTimeout(detailTimer);detailTimer=setTimeout(municipalDetailBars,20);clearTimeout(sourceTimer);sourceTimer=setTimeout(visibleSourceLinks,20);}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden']});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
