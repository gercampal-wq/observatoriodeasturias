(() => {
  'use strict';
  const data=window.OBS_DATA,ui=window.OBS_DEMOGRAPHY_UI;
  if(!data||!ui)return;
  const nf=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2}), n=v=>Number.isFinite(v)?nf.format(v):'Sin dato', sign=v=>Number.isFinite(v)?(v>0?'+':'')+n(v):'Sin dato';
  const esc=s=>String(s??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
  const codes=data.municipalities.map(x=>x.code), names=Object.fromEntries(data.municipalities.map(x=>[x.code,x.name]));
  const host={};
  const source=(year)=>year>=2023?'<a href="https://www.ine.es/jaxiT3/Tabla.htm?t=68542">INE, Censo anual de población</a>':'<a href="https://www.sadei.es/">SADEI, Padrón municipal</a>';
  const sourceNat=(year)=>year>=2023?'<a href="https://www.ine.es/jaxiT3/Tabla.htm?t=68535">INE, Censo anual por nacionalidad</a>':'<a href="https://www.sadei.es/">SADEI, Padrón municipal</a>';
  const migration='<a href="https://www.ine.es/jaxiT3/Tabla.htm?t=69767">INE, Estadística de Migraciones y Cambios de Residencia</a>';
  for(const section of ['population','density','evolution','age','nationality','dynamics']){
    const select=document.querySelector('#metric-'+section),wrap=select?.closest('.metric-select-wrap');
    if(!wrap)continue;
    const block=document.createElement('section');block.className='obs-reading';block.dataset.demogReading=section;block.hidden=true;wrap.after(block);host[section]=block;
  }
  const years=()=>[...document.querySelectorAll('#years-list input:checked')].map(e=>Number(e.value)).sort((a,b)=>a-b);
  const sex=()=>document.querySelector('#sex-list input:checked')?.value||'Total';
  function at(metric,code,year,s){const v=data.series[metric]?.[s]?.[code]?.[year];return v==null||!Number.isFinite(Number(v))?null:Number(v);}
  const full=(ms,selection,year,s)=>selection.filter(c=>ms.every(m=>at(m,c,year,s)!=null));
  const sum=(m,cs,y,s)=>cs.reduce((z,c)=>z+at(m,c,y,s),0);
  function bars(vals,signed=false,suffix=''){
    const valsOk=vals.filter(x=>Number.isFinite(x[1])),max=suffix===' %'?100:Math.max(1,...valsOk.map(x=>Math.abs(x[1]))),start=signed?50:0;
    return vals.map(([label,val])=>{
      const w=Number.isFinite(val)?Math.abs(val)/max*(signed?50:100):0;
      const left=val<0?start-w:start;
      return '<div class="read-bar-line"><span>'+esc(label)+'</span><div class="read-track" aria-hidden="true">'+(signed?'<i style="left:50%"></i>':'')+'<b class="'+(val<0?'negative':'')+'" style="left:'+left+'%;width:'+w+'%"></b></div><strong>'+esc(Number.isFinite(val)?(signed?sign(val):n(val))+suffix:'Sin dato')+'</strong></div>';
    }).join('');
  }
  function card(h,title,sub,content,coverage,foot){
    const details=h.querySelector('details')?.open;
    h.innerHTML='<span class="obs-reading-kicker">Claves de lectura</span><h3>'+esc(title)+'</h3><p>'+esc(sub)+'</p>'+content+'<p>'+esc(coverage)+'</p>'+(foot?'<details '+(details?'open':'')+'><summary>Fuente y cómo se calcula</summary>'+foot+'</details>':'');
  }
  function render(st){
    Object.entries(host).forEach(([k,h])=>h.hidden=k!==st.section);
    const h=host[st.section];if(!h)return;
    h.hidden=false;h.setAttribute('data-preview','');
    const chosen=st.municipalities, period=years(), sx=sex();
    const area=chosen.length===codes.length?'Asturias':chosen.length===1?names[chosen[0]]:chosen.length+' concejos';
    const parish=['poblacion_parroquial','densidad_parroquial'].includes(st.metric), pyramid=st.metric==='piramide_edad';
    if(parish){h.hidden=true;return;}
    if(pyramid){h.hidden=true;return;}
    if(!st.metric||!chosen.length||!period.length){card(h,'Sin datos para esta selección','Selecciona al menos un concejo, un año y un indicador.','','','');return;}
    let m, s=sx;
    if(st.section==='density'){m=['densidad_municipal'];s='Total';}
    else if(st.section==='age')m=['edad_0_14','edad_15_64','edad_65'];
    else if(st.section==='nationality')m=['nacionalidad_es','nacionalidad_ext'];
    else if(st.section==='dynamics'){
      if(!['saldo_migratorio','saldo_migratorio_interior','saldo_migratorio_exterior'].includes(st.metric)){h.hidden=true;return;}
      m=['saldo_migratorio_interior','saldo_migratorio_exterior'];s='Total';
    }else m=['poblacion_total'];
    const y=[...period].reverse().find(y=>full(m,codes,y,s).length);
    if(!y){card(h,'Sin datos comparables','No hay series compatibles en los años seleccionados.','','','');return;}
    const valid=full(m,chosen,y,s), all=full(m,codes,y,s);
    const subtitle=area+' · '+y+(s==='Total'?'':' · '+s), coverage=valid.length+' de '+chosen.length+' concejos seleccionados con todos los datos · '+all.length+' de '+codes.length+' en Asturias.';
    if(!valid.length){card(h,'Sin datos comparables',subtitle,'',coverage,'');return;}
    const v=k=>sum(k,valid,y,s);
    if(st.section==='age'){
      const total=m.reduce((z,k)=>z+v(k),0);
      if(!total){card(h,'Estructura por edad',subtitle,'<p>No se calcula una proporción con población total cero.</p>',coverage,'');return;}
      card(h,'¿Cómo se distribuye la población por edad?',subtitle,bars([['0 a 14 años',v(m[0])/total*100],['15 a 64 años',v(m[1])/total*100],['65 años o más',v(m[2])/total*100]],false,' %'),coverage,'<p>Cada grupo se divide por la suma de los tres. '+source(y)+'.</p>');
    }else if(st.section==='nationality'){
      const total=m.reduce((z,k)=>z+v(k),0);
      if(!total){card(h,'Nacionalidad',subtitle,'<p>No se calcula una proporción con población total cero.</p>',coverage,'');return;}
      card(h,'Nacionalidad española y extranjera',subtitle,bars([['Española',v(m[0])/total*100],['Extranjera',v(m[1])/total*100]],false,' %'),coverage,'<p>Cada categoría se divide por la suma de ambas. La nacionalidad no es el país de nacimiento. '+sourceNat(y)+'.</p>');
    }else if(st.section==='dynamics'){
      card(h,'¿De dónde viene el saldo migratorio?',subtitle,bars([['Interior',v(m[0])],['Exterior',v(m[1])]],true,' personas'),coverage,'<p>Saldo interior: entradas desde el resto de España menos salidas hacia el resto de España. Saldo exterior: entradas desde el extranjero menos salidas hacia el extranjero. '+migration+'.</p>');
    }else if(st.section==='density'){
      const ordered=all.map(c=>at('densidad_municipal',c,y,s)).sort((a,b)=>a-b);
      const mid=(ordered.length-1)/2,median=(ordered[Math.floor(mid)]+ordered[Math.ceil(mid)])/2;
      const aggregate=cs=>{const matched=cs.filter(c=>Number(data.meta.municipalAreas[c])>0&&at('poblacion_total',c,y,'Total')!=null);if(matched.length!==cs.length)return null;return sum('poblacion_total',matched,y,'Total')/matched.reduce((z,c)=>z+Number(data.meta.municipalAreas[c]),0);};
      const refs=chosen.length===codes.length?[['Asturias',aggregate(all)],['Mediana municipal',median]]:[['Selección',aggregate(valid)],['Asturias',aggregate(all)],['Mediana municipal',median]];
      const max=Math.max(1,...refs.map(r=>r[1]||0));
      const plot=refs.map(([label,value])=>'<div class="read-bar-line"><span>'+esc(label)+'</span><div class="read-track" aria-hidden="true" style="overflow:visible">'+(Number.isFinite(value)?'<b style="left:calc('+(value/max*100)+'% - 5px);width:10px;height:10px;top:1px;border-radius:50%"></b>':'')+'</div><strong>'+esc(Number.isFinite(value)?n(value)+' hab./km²':'Sin dato')+'</strong></div>').join('');
      card(h,'Densidad: selección, mediana y Asturias',subtitle,plot,coverage,'<p>Densidad de la selección y Asturias: habitantes divididos por la suma de sus superficies SITPA. La mediana es el valor central de los concejos, sin ponderar. '+source(y)+'.</p>');
    }else{
      const current=v('poblacion_total'),prevFull=full(m,chosen,y-1,s),pair=valid.length===chosen.length&&prevFull.length===chosen.length;
      const comparable=pair&&y!==2023,base=full(m,chosen,2001,s).length===chosen.length&&valid.length===chosen.length;
      const prev=pair?sum('poblacion_total',chosen,y-1,s):null,delta=comparable?current-prev:null,ratio=comparable&&prev?delta/prev*100:null;
      const baseValue=base?sum('poblacion_total',chosen,2001,s):null;
      const fmt=(label,val)=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(val)+'</dd></div>';
      let kpis=fmt('Población '+y,n(current))+fmt('Población '+(y-1),n(prev));
      if(st.metric==='indice_2001')kpis+=fmt('Índice 2001 = 100',baseValue?n(current/baseValue*100):'Sin dato');
      else kpis+=fmt('Cambio interanual',Number.isFinite(delta)?sign(delta)+' personas'+(Number.isFinite(ratio)?' · '+sign(ratio)+' %':''):y===2023?'Cambio de fuente':'Sin dato');
      const caution=y===2023?'<p>Padrón (2022) y Censo anual (2023): no se destaca el salto como cambio demográfico comparable.</p>':'';
      card(h,st.section==='population'?'Población y cambio respecto al año anterior':'Las cifras detrás de la evolución',subtitle,'<dl>'+kpis+'</dl>'+caution,coverage,'<p>Habitantes a 1 de enero. El cambio porcentual divide la diferencia por la población del año anterior. El índice divide la población del año mostrado por la de 2001. La serie cambia de fuente entre 2022 y 2023. '+source(y)+'.</p>');
    }
  }
  window.addEventListener('obs:demography-change',e=>render(e.detail));render(ui.getState());
})();
