"use strict";
let servicePoints=null,servicesFailed=false;
const serviceLabels={sanidad:'Sanidad',educacion:'Educación',banca:'Banca y efectivo',comercio:'Comercio y alimentación',transporte:'Transporte y movilidad',publicos:'Servicios públicos, sociales y cultura'};
const typeOrder={sanidad:['Atención primaria','Hospital','Farmacia','Botiquín'],educacion:['Escuela infantil','Colegio','Instituto','Educación especial','Educación de adultos','Otros centros educativos'],banca:['Oficina bancaria','Cajero automático'],comercio:['Supermercado','Tienda de alimentación','Panadería','Carnicería','Frutería','Mercado'],transporte:['Gasolinera','Estación de autobuses','Estación / apeadero de tren'],publicos:['Ayuntamiento','Oficina de Correos','Biblioteca','Centro de servicios sociales','Museo / espacio cultural']};
function distanceKm(lon,lat,x,y){const r=Math.PI/180,a=Math.sin((y-lat)*r/2)**2+Math.cos(lat*r)*Math.cos(y*r)*Math.sin((x-lon)*r/2)**2;return 6371*2*Math.asin(Math.min(1,Math.sqrt(a)))}
async function loadServices(){try{const [sitpa,osm]=await Promise.all([json('services-sitpa.json'),json('services-osm.json')]);servicePoints=[...sitpa.points,...osm.points];map.attributionControl.addAttribution('<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> (servicios)');if(selection)renderServices(selection)}catch(e){servicesFailed=true;console.error(e);if(selection)renderServices(selection)}}
function renderServices(sel){
 const el=$('serviceDetail');if(!el)return;
 const header='<h3>Servicios próximos</h3><div class="muted compactnote">Puntos cartografiados · distancia en línea recta</div>';
 if(!servicePoints){el.innerHTML=header+(servicesFailed?'<p class="muted">No se han cargado los servicios.</p>':'<p class="muted">Cargando servicios…</p>');return}
 let [lon,lat]=sel.r[2];let distances=servicePoints.map(p=>({...p,km:distanceKm(lon,lat,p.lon,p.lat)})).sort((a,b)=>a.km-b.km);
 el.innerHTML=header+Object.entries(serviceLabels).map(([group,label])=>{
  let matches=distances.filter(p=>p.group===group);
  let nearest=matches[0];
  let rows=typeOrder[group].map(t=>matches.find(p=>p.type===t)).filter(Boolean);
  return '<details class="servicedrop"><summary><b>'+esc(label)+'</b><span>'+ (nearest?esc(nearest.type)+' · '+fmt(nearest.km,2)+' km':'Sin datos')+'</span></summary><div class="serviceinner">'+(rows.length?rows.map(p=>'<div class="servicerow"><span><small>'+esc(p.type)+'</small><b>'+esc(p.name)+'</b></span><strong>'+fmt(p.km,2)+' km</strong></div>').join(''):'<span class="muted">No consta en las fuentes consultadas.</span>')+'</div></details>'
 }).join('');
}
window.addEventListener('beforeprint',()=>{document.querySelectorAll('#serviceDetail details:not([open])').forEach(d=>{d.dataset.printOpen='1';d.open=true})});
window.addEventListener('afterprint',()=>{document.querySelectorAll('#serviceDetail details[data-print-open]').forEach(d=>{d.open=false;delete d.dataset.printOpen})});
