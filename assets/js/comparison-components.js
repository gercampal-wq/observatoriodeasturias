/* Componentes compartidos: patrón visual de Infraestructuras. Sin dependencias. */
(() => {
  'use strict';
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const number=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
  function arcPath(cx,cy,r,start,end){const point=a=>[cx+r*Math.cos((a-90)*Math.PI/180),cy+r*Math.sin((a-90)*Math.PI/180)],a=point(start),b=point(end),large=end-start>180?1:0;return `M ${a[0]} ${a[1]} A ${r} ${r} 0 ${large} 1 ${b[0]} ${b[1]}`;}
  function shareValid(selection,total){return Number.isFinite(selection)&&Number.isFinite(total)&&selection>=0&&total>0&&selection<=total;}
  function donut({selection,total,reference='Asturias',format=number.format}){
    if(!shareValid(selection,total))return '<div class="empty-state">Sin reparto representable para esta selección y referencia.</div>';
    const share=selection/total,end=share*359.999;
    return `<div class="donut-wrap"><svg class="donut" viewBox="0 0 200 200" role="img" aria-label="${escape(number.format(share*100))} % del total de ${escape(reference)}"><circle cx="100" cy="100" r="66" fill="none" stroke="#dfe6e3" stroke-width="28"/>${end?`<path data-tooltip="${escape(`Selección|${number.format(share*100)} % de ${reference}|${format(selection)}`)}" d="${arcPath(100,100,66,0,end)}" fill="none" stroke="#197d83" stroke-width="28"/>`:''}<text x="100" y="96" class="donut-value">${number.format(share*100)} %</text><text x="100" y="116" class="donut-label">del total</text></svg><div class="donut-legend"><div><i style="background:#197d83"></i><span>Selección</span><strong>${escape(format(selection))}</strong></div><div><i style="background:#dfe6e3"></i><span>Resto del total</span><strong>${escape(format(total-selection))}</strong></div><div><i style="background:#123f4c"></i><span>Total ${escape(reference)}</span><strong>${escape(format(total))}</strong></div></div></div>`;
  }
  function bars(rows,format=number.format){
    const visible=[...rows].sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity)),max=Math.max(...visible.map(row=>Math.abs(row.value||0)),1);
    return '<div class="ranking-bars">'+visible.map(row=>`<div class="ranking-row"><span title="${escape(row.label)}">${escape(row.label)}</span><div class="ranking-track"><i style="width:${Math.abs(row.value||0)/max*100}%;background:${row.value<0?'#b85f45':'#197d83'}"></i></div><strong>${row.value==null?'—':escape(format(row.value))}</strong></div>`).join('')+'</div>';
  }
  window.OBS_COMPARISONS={arcPath,donut,bars,shareValid};
})();
