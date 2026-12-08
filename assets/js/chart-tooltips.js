/* Tooltip único para gráficos: ratón, teclado y pantallas táctiles. */
(() => {
  'use strict';
  const tip=document.createElement('div');
  tip.id='chart-tooltip';tip.className='tooltip chart-tooltip';tip.setAttribute('role','status');document.body.append(tip);
  let active=null,pinned=false;
  const clean=value=>String(value??'').trim();
  function titleText(node){return clean(node?.dataset?.tooltip||node?.querySelector?.(':scope > title')?.textContent||node?.getAttribute?.('title'));}
  function targetFrom(start){
    const explicit=start.closest?.('[data-tooltip]');if(explicit)return explicit;
    const shape=start.closest?.('svg circle,svg path,svg rect,svg polygon,svg ellipse,svg line');return titleText(shape)?shape:null;
  }
  function lines(text){
    if(text.includes('|'))return text.split('|').map(clean).filter(Boolean);
    return text.replace(/\s+·\s+/g,'|').replace(/:\s+/g,'|').split('|').map(clean).filter(Boolean);
  }
  function position(x,y){
    const margin=10,rect=tip.getBoundingClientRect(),left=Math.min(Math.max(margin,x+12),innerWidth-rect.width-margin),top=Math.min(Math.max(margin,y-rect.height-12),innerHeight-rect.height-margin);
    tip.style.left=`${left}px`;tip.style.top=`${top}px`;
  }
  function show(node,x,y,pin=false){
    const content=lines(titleText(node));if(!content.length)return;
    tip.replaceChildren();content.forEach((line,index)=>{const item=document.createElement(index===0?'strong':'span');item.textContent=line;tip.append(item);if(index<content.length-1)tip.append(document.createElement('br'));});
    active=node;pinned=pin;tip.classList.add('visible');position(x,y);
  }
  function hide(){active=null;pinned=false;tip.classList.remove('visible');}
  function elementCenter(node){const rect=node.getBoundingClientRect();return [rect.left+rect.width/2,rect.top+rect.height/2];}
  function decorate(root=document){
    const all=selector=>[...(root.matches?.(selector)?[root]:[]),...(root.querySelectorAll?.(selector)||[])];
    all('svg title').forEach(title=>{const node=title.parentElement;if(node&&!node.dataset.tooltip)node.dataset.tooltip=clean(title.textContent);});
    all('.ranking-row,.compare-row,.mini-row').forEach(row=>{const target=row.querySelector('.ranking-track i,.compare-fill,.mini-row i b'),label=row.querySelector('span,strong')?.textContent,value=row.querySelector(':scope > strong,:scope > span:last-child')?.textContent;if(target&&label&&value)target.dataset.tooltip=`${clean(label)}|${clean(value)}`;});
    all('.stacked-100 [title]').forEach(node=>{if(!node.dataset.tooltip)node.dataset.tooltip=clean(node.title).replace(/:\s*/,'|');});
    all('.donut-wrap').forEach(wrap=>{const rows=[...wrap.querySelectorAll('.donut-legend > div')],paths=[...wrap.querySelectorAll('svg path')];paths.forEach((path,index)=>{const row=rows[index];if(row&&!path.dataset.tooltip){const label=row.querySelector('span')?.textContent,value=row.querySelector('strong')?.textContent;path.dataset.tooltip=`${clean(label)}|${clean(value)}`;}});const base=wrap.querySelector('svg circle'),rest=rows[paths.length];if(base&&rest&&!base.dataset.tooltip){base.dataset.tooltip=`${clean(rest.querySelector('span')?.textContent)}|${clean(rest.querySelector('strong')?.textContent)}`;}});
  }
  decorate();
  new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1)decorate(node);}))).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('pointerover',event=>{if(event.pointerType==='touch')return;const node=targetFrom(event.target);if(node){const [x,y]=[event.clientX,event.clientY];show(node,x,y,false);}});
  document.addEventListener('pointermove',event=>{if(!pinned&&active)position(event.clientX,event.clientY);});
  document.addEventListener('pointerout',event=>{if(!pinned&&active&&!active.contains(event.relatedTarget))hide();});
  document.addEventListener('pointerdown',event=>{const node=targetFrom(event.target);if(event.pointerType==='touch'||event.pointerType==='pen'){if(node){const [x,y]=elementCenter(node);show(node,x,y,true);}else hide();}else if(pinned&&!node)hide();},true);
  document.addEventListener('focusin',event=>{const node=targetFrom(event.target);if(node){const [x,y]=elementCenter(node);show(node,x,y,true);}});
  document.addEventListener('focusout',event=>{if(active&&!active.contains(event.relatedTarget))hide();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape')hide();});
  window.OBS_CHART_TOOLTIP={decorate,hide};
})();
