/* C7.2: adaptador de lectura. No modifica las observaciones originales. */
(() => {
  'use strict';
  const actions=[['first_installation','Primera instalación','young_first_installation'],['farm_improvement','Planes de mejora','farm_improvement']];
  const measures=[['renewal_applications','Número de solicitudes','applications'],['renewal_investment','Inversión','investment'],['renewal_aid','Importe de las ayudas','aid']];
  const pac=['pac_historical_beneficiaries','pac_historical_amount','pac_historical_amount_per_beneficiary'];
  function source(id,action){const measure=measures.find(m=>m[0]===id),type=actions.find(a=>a[0]===action);return measure&&type?type[2]+'_'+measure[2]:null;}
  function install(I){
    for(const [id,label] of measures){
      const originals=actions.map(a=>I[source(id,a[0])]);
      I[id]={...originals[0],n:label,c:actions.map(a=>a.slice(0,2)),p:[...new Set(originals.flatMap(m=>m.p))].sort(),v:[],na:[],ref:originals.every(m=>m.ref),fs:[...new Set(originals.map(m=>m.f))],
        d:originals.map((m,i)=>actions[i][1]+': '+m.d).join(' '),
        o:originals.map((m,i)=>actions[i][1]+': '+m.o+' Periodos: '+m.p.join(', ')+'.').join(' ')+' Las solicitudes no equivalen a personas incorporadas; las actuaciones no identifican beneficiarios únicos.'};
    }
  }
  function periods(I,id,categories){return [...new Set(categories.flatMap(cat=>I[source(id,cat)]?.p||[]))].sort();}
  function exportSelection({I,id,categories,selection,period,names,raw,status,region}){
    const rows=[['indicador_id','indicador','cod_ine','territorio','tipo_actuacion_id','tipo_actuacion','periodo','valor','unidad','estado_dato','referencia_asturias','fuente']];
    for(const code of selection)for(const cat of categories){const original=source(id,cat),m=I[original];rows.push([id,I[id].n,code,names[code],cat,actions.find(a=>a[0]===cat)[1],period,raw(original,'total',code,period),m.u,status(original,'total',code,period),region(original,'total',period),m.f]);}
    return rows;
  }
  window.OBS_RENEWAL={actions,measures,pac,source,install,periods,exportSelection};
})();
