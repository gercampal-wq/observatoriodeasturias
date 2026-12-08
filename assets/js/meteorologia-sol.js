'use strict';
(()=>{
const stations=new Set(['1249X','1283U','1183X','1207U']), solarCache=new Map();
const btn=$('sunChoice'), fmt=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1});
let active=false,generation=0;
document.head.insertAdjacentHTML('beforeend',`<style>
#sunChoice[hidden],#v3Daily[hidden],#v3Stats[hidden]{display:none!important}.solar-hero{margin:8px 0 14px;padding:13px 15px;border:1px solid #eddaae;border-radius:12px;background:#fff8e9;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}.solar-hero h3,.solar-hero p{margin:0}.solar-badge{display:inline-block;background:#fbebc0;color:#603900;border-radius:7px;padding:3px 8px;font-size:.81rem;white-space:nowrap}.solar-badge.neutral{background:#edf1ee;color:#37534e}.solar-lines{display:grid;gap:8px;margin:12px 0}.solar-row{display:grid;grid-template-columns:125px minmax(0,1fr) auto 106px;gap:7px;align-items:center;font-size:.86rem}.solar-track{height:12px;position:relative;background:#eaf0ea;border-radius:9px;overflow:hidden}.solar-track:after{content:'';position:absolute;left:80%;background:#63583f;width:2px;height:100%}.solar-track>i{display:block;height:100%;border-radius:8px;background:#b97828}.solar-row:first-child .solar-track>i{background:#21685a}.solar-totals{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:8px 0}.solar-totals>div{border:1px solid #ded5bb;border-radius:11px;background:#fff8e9;color:#543d19;padding:11px;min-width:0}.solar-totals strong,.solar-totals span{display:block}.solar-totals strong{font-size:1.55rem;line-height:1.1}.solar-totals span{font-size:.83rem;margin-top:3px}.solar-graph{margin:15px 0}.solar-graph figcaption{font-size:.9rem;font-weight:650;margin-bottom:3px}.solar-graph svg{width:100%;height:auto}.solar-graph text{font:12px system-ui;fill:#435c63}.solar-legend{display:flex;flex-wrap:wrap;gap:10px;font-size:.8rem;margin:3px 0}.solar-legend b:first-child{color:#21685a}.solar-legend b:last-child{color:#895417}@media(max-width:550px){.solar-row{grid-template-columns:minmax(0,1fr) auto auto;gap:4px}.solar-track{grid-column:1/-1;grid-row:2}.solar-totals>div{padding:7px}.solar-totals span{font-size:.73rem}}
</style>`);
function hours(s){if(!Number.isFinite(s))return '—';const m=Math.round(s/60);return Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'')}
const classSun=(v,l)=>Number.isFinite(v)&&Number.isFinite(l)&&l>0?v>=l*.8:null;
function badge(v,l){const c=classSun(v,l);return '<span class="solar-badge'+(c===true?'':' neutral')+'">'+(c===null?'Sin dato':c?'Día soleado':'No llega al 80 %')+'</span>'}
function row(title,v,l){return '<div class="solar-row"><strong>'+title+'</strong><div class="solar-track" aria-hidden="true"><i style="width:'+(l>0&&Number.isFinite(v)?Math.min(100,100*v/l):0)+'%"></i></div><b>'+hours(v)+'</b>'+badge(v,l)+'</div>'}
function plot(rows,period){
 if(rows.length<2)return '';
 let items;
 if(period===365){
  const groups=new Map();
  for(const [d,a,b] of rows){const key=d.slice(0,7);if(!groups.has(key))groups.set(key,[0,0,0]);const g=groups.get(key);g[0]+=a;g[1]+=b;g[2]++}
  items=[...groups].map(([d,[a,b,n]])=>({d,a:a/n,b:b/n,n}));
 }else items=rows.map(([d,a,b])=>({d,a,b,n:1}));
 const dayNumber=d=>Date.parse(d.length===7?d+'-01':d);
 const begin=dayNumber(items[0].d),end=dayNumber(items.at(-1).d);
 if(begin===end)return '';
 const W=650,H=180,X=45,T=12,R=14,B=29, ymax=16*3600, x=d=>X+(W-X-R)*(dayNumber(d)-begin)/(end-begin),y=s=>H-B-(H-B-T)*s/ymax;
 const axes=[0,4,8,12,16].map(h=>'<path d="M'+X+' '+y(h*3600)+'H'+(W-R)+'" stroke="#d7e1d8"/><text x="6" y="'+(y(h*3600)+4)+'">'+h+' h</text>').join('');
 const step=period===365?31:1, sections=[['a','#21685a','Medidas',''],['b','#895417','Previstas','5 4']].map(([k,col,name,dash])=>{
  let p='',last=null;
  for(const t of items){
   const now=dayNumber(t.d), join=last!==null&&now-last<=step*86400000;
   p+=(join?'L':'M')+x(t.d).toFixed(1)+' '+y(t[k]).toFixed(1)+' ';last=now;
  }
  return '<path d="'+p+'" stroke="'+col+'" '+(dash?'stroke-dasharray="'+dash+'"':'')+' fill="none" stroke-width="2.4"/>'+items.map(t=>'<circle cx="'+x(t.d)+'" cy="'+y(t[k])+'" r="'+(items.length>25?2:3)+'" fill="'+col+'"><title>'+t.d+' · '+name+': '+hours(t[k])+(period===365?' · '+t.n+' días comparables':'')+'</title></circle>').join('');
 }).join('');
 const label=d=>d.length===7?d.slice(5)+'/'+d.slice(0,4):d.slice(8)+'/'+d.slice(5,7);
 return '<figure class="solar-graph"><figcaption>'+(period===365?'Media mensual de horas de sol (días comparables)':'Horas de sol por día')+'</figcaption><div class="solar-legend"><b>● Medidas</b><b>┄ Previstas</b></div><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Horas de sol medidas y previstas en el periodo">'+axes+sections+'<text x="'+X+'" y="'+(H-6)+'">'+label(items[0].d)+'</text><text x="'+(W-R)+'" y="'+(H-6)+'" text-anchor="end">'+label(items.at(-1).d)+'</text></svg></figure>';
}
async function load(id){
 if(!solarCache.has(id)){
  const request=fetch('assets/data/sol-'+id.toLowerCase()+'.json?v=20261207-1').then(r=>{if(!r.ok)throw Error('sol');return r.json()}).then(b=>{if(b.station!==id||!b.days||!Array.isArray(b.horizons))throw Error('datos');return b}).catch(e=>{solarCache.delete(id);throw e});
  solarCache.set(id,request);
 }
 return solarCache.get(id);
}
function periodDisplay(o,d,h,p,source){
 const idx=o.horizons.indexOf(h), selected=o.days[d]||[],l=selected[1],a=selected[0];
 const from=day3(d,-(p-1)),start=from<o.start?o.start:from;
 const total=start<=d?1+Math.round((Date.parse(d)-Date.parse(start))/86400000):0;
 const paired=source&&idx>=0?Object.entries(o.days).filter(([k,v])=>k>=start&&k<=d&&Number.isFinite(v[0])&&Number.isFinite(v[2+idx])&&v[1]>0).sort(([a],[b])=>a.localeCompare(b)):[];
 let expected=0,actual=0,both=0;
 for(const [,v] of paired){const a=classSun(v[0],v[1]),f=classSun(v[2+idx],v[1]);expected+=Number(f);actual+=Number(a);both+=Number(f&&a)}
 const tile=(key,value,label)=>'<div><strong data-solar-count="'+key+'">'+(paired.length?value:'—')+'</strong><span>'+label+'</span></div>';
 $('v6Coverage').textContent=total?short(start)+'/'+start.slice(0,4)+' a '+short(d)+'/'+d.slice(0,4):'Sin fechas de insolación en el periodo';
 $('v3Chart').innerHTML='<div class="solar-hero"><div><h3>'+iconLabel('Horas de sol','sun')+'</h3><p class="small">'+(l?hours(l)+' de luz ese día':'Sin datos de insolación para ese día')+'</p></div>'+(classSun(a,l)?'<b class="solar-badge">☀ Día soleado observado</b>':'')+'</div><div class="solar-lines">'+row('Medición',a,l)+(source?o.horizons.map((n,j)=>row('Previsión a '+n+(n===1?' día':' días')+(n===h?' · activa':''),selected[2+j],l)).join(''):row('Previsión',null,l))+'</div>'+(!source?'<p class="small">La previsión de horas de sol se ofrece solo para ECMWF IFS.</p>':'')+plot(paired.map(([d,v])=>[d,v[0],v[2+idx]]),p);
 $('v7Period').innerHTML='<h3>Días soleados en el periodo</h3><p class="small" id="solarCoverage">'+paired.length+' de '+total+' días comparables</p><div class="solar-totals">'+tile('prev',expected,'Previstos')+tile('obs',actual,'Observados')+tile('hit',both,'Coincidieron en fecha')+'</div>'+(!paired.length?'<p class="small">No hay días con previsión y medición comparables para este periodo.</p>':'')+'<p class="small">Día soleado: al menos el 80 % de las horas de luz. La marca en la barra muestra el umbral. <button class="solar-method" type="button">Metodología</button></p>';
 $('v7Period').querySelector('.solar-method').onclick=()=>$('methodTab').click();
}
const old=render6;
render6=function(){
 const id=$('stationChoice').value, token=++generation;
 const use=stations.has(id);
 btn.hidden=!use;
 if(!use)active=false;
 btn.setAttribute('aria-pressed',String(active));
 $('v3Daily').hidden=active;
 if(!active)return old();
 const d=$('dayChoice').value||v6dates[id].at(-1), h=horizon,p=v6period;
 const source=$('forecastChoice').value!=='aemet';
 $('v3Info').textContent=date(d)+' · Horas de sol medidas por AEMET'+(source?' y previstas por ECMWF IFS.':'.');
 for(const b of document.querySelectorAll('[data-v6-period]'))b.setAttribute('aria-pressed',String(Number(b.dataset.v6Period)===p));
 for(const b of [$('tempChoice'),$('rainChoice')])b.setAttribute('aria-pressed','false');
 $('v3Chart').textContent='Cargando horas de sol…';$('v7Period').textContent='';$('v6Coverage').textContent='';
 load(id).then(o=>{if(token===generation&&active&&id===$('stationChoice').value)periodDisplay(o,d,h,p,source)}).catch(()=>{if(token===generation){$('v3Chart').innerHTML='<button id="solarRetry" type="button">No se cargaron las horas de sol. Volver a intentar</button>';$('solarRetry').onclick=()=>render6()}});
};
btn.onclick=()=>{if(!$('dayChoice').disabled){active=true;render6()}};
for(const name of ['tempChoice','rainChoice']){
 const el=$(name),prev=el.onclick;
 el.onclick=e=>{active=false;prev.call(el,e)};
}
})();
