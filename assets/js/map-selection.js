/* Tinte común para mantener el valor coroplético y señalar una selección parcial. */
(() => {
  'use strict';
  const NS='http://www.w3.org/2000/svg';let sequence=0;
  function ensureFilter(svg){
    if(svg.dataset.selectionTintFilter)return svg.dataset.selectionTintFilter;
    let defs=svg.querySelector(':scope > defs');if(!defs){defs=document.createElementNS(NS,'defs');svg.prepend(defs);}
    const id=`obs-selection-amber-${++sequence}`,filter=document.createElementNS(NS,'filter');
    filter.id=id;filter.setAttribute('x','-5%');filter.setAttribute('y','-5%');filter.setAttribute('width','110%');filter.setAttribute('height','110%');filter.setAttribute('color-interpolation-filters','sRGB');
    filter.innerHTML='<feFlood flood-color="#d58a28" flood-opacity=".22" result="tint"/><feComposite in="tint" in2="SourceGraphic" operator="in" result="overlay"/><feBlend in="SourceGraphic" in2="overlay" mode="multiply"/>';
    defs.append(filter);svg.dataset.selectionTintFilter=id;return id;
  }
  function decorate(svg){
    const municipalities=[...svg.querySelectorAll('path[data-code]')];
    if(!municipalities.length)return;
    const selected=municipalities.filter(path=>path.classList.contains('selected')||path.getAttribute('aria-pressed')==='true');
    municipalities.forEach(path=>path.style.removeProperty('filter'));
    if(!selected.length||selected.length>=municipalities.length)return;
    const id=ensureFilter(svg);selected.forEach(path=>path.style.filter=`url(#${id})`);
  }
  function scan(root=document){if(root.matches?.('.map-host svg'))decorate(root);root.querySelectorAll?.('.map-host svg').forEach(decorate);}
  scan();new MutationObserver(records=>records.forEach(record=>{
    if(record.type==='attributes'){const svg=record.target.closest?.('.map-host svg');if(svg)decorate(svg);return;}
    record.addedNodes.forEach(node=>{if(node.nodeType===1)scan(node);});
  })).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','aria-pressed']});
})();
