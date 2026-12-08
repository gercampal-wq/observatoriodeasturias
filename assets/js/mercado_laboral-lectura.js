(() => {
  'use strict';
  const DATA=window.OBS_LABOR, MAP=window.OBS_MAP, COMP=window.OBS_COMPARISONS;
  const root=document.querySelector('.labor-dashboard');
  if(!DATA||!MAP||!root){document.body.innerHTML='<main class="empty-state">No se encontraron los datos generados. Ejecute el pipeline.</main>';return;}
  const $=id=>document.getElementById(id), qa=s=>[...document.querySelectorAll(s)];
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const fmt0=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0}),fmt1=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}),fmt2=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
  const codes=DATA.codes, municipalCodes=codes.filter(code=>code!=='33000'), names=Object.fromEntries(codes.map((code,index)=>[code,DATA.names[index]]));
  const state={view:'employment',indicator:'employment',selected:new Set(municipalCodes),period:null,classification:'r4',condition:null,affiliationMode:'simple',breakdown:'total',collective:'total',analysis:'total',multi:{}};
  const cache=new Map();
  const MAP_COLORS=['#edf5f2','#c9e1db','#8fc1b6','#4e9b8d','#176f69','#0c4848'];
  const SERIES_COLORS=['#176f69','#3d78a2','#d6a331','#b85f45','#7e6a92','#5e8265','#397f95','#995e77','#6d8f4a','#5368a2','#9a7345','#c17d2d'];
  const VIEWS={
    employment:{label:'Empleo',description:'Empleo localizado, peso sectorial e índice de especialización.',indicators:[['employment','Empleo'],['employment_share','Peso de la rama en el empleo municipal'],['employment_specialization','Índice de especialización laboral']]},
    affiliation:{label:'Afiliación',description:'Afiliaciones a la Seguridad Social y peso del trabajo autónomo.',indicators:[['affiliations','Afiliaciones a la Seguridad Social'],['reta_share','% afiliación RETA']]},
    unemployment:{label:'Paro registrado',description:'Paro registrado mensual y a diciembre, y paro de larga duración en media anual.',indicators:[['unemployment','Paro registrado en diciembre'],['monthly_unemployment','Paro registrado mensual'],['long_unemployment','Paro de larga duración']]},
    contracts:{label:'Contratación',description:'Contratos registrados por tipo, sector y colectivo.',indicators:[['contracts','Contratos'],['permanent_share','% contratos indefinidos'],['temporary_share','% contratos temporales']]},
    activity:{label:'Actividad y tasas',description:'Relación con la actividad y tasas censales municipales.',indicators:[['active','Población activa'],['occupied','Población ocupada'],['census_unemployed','Población parada'],['inactive','Población inactiva'],['activity_rate','Tasa de actividad'],['employment_rate','Tasa de empleo'],['unemployment_rate','Tasa de paro']]},
    occupations:{label:'Ocupaciones y estructura profesional',description:'Ocupados residentes por ocupación o rama e índice de especialización.',indicators:[['occupation','Ocupados por ocupación'],['resident_branch','Ocupados por rama de actividad'],['professional_specialization','Índice de especialización profesional']]}
  };

  function cube(id){
    if(cache.has(id))return cache.get(id);
    const raw=DATA.cubes[id], byCodePeriod=new Map(), labels={}, ids={};
    raw.dimensions.forEach(dim=>{labels[dim]=Object.fromEntries(raw.dimensionValues[dim]);ids[dim]=Object.fromEntries(raw.dimensionValues[dim].map((item,index)=>[item[0],index]));});
    raw.records.forEach(packed=>{
      const row={code:codes[packed[0]],period:raw.periods[packed[1]],dims:{}};
      raw.dimensions.forEach((dim,index)=>{const value=raw.dimensionValues[dim][packed[2+index]];row.dims[dim]=value?.[0]??'';});
      row.value=packed[2+raw.dimensions.length];row.status=DATA.states[packed[3+raw.dimensions.length]];row.original=packed[4+raw.dimensions.length]||'';
      const key=`${row.code}|${row.period}`;if(!byCodePeriod.has(key))byCodePeriod.set(key,[]);byCodePeriod.get(key).push(row);
    });
    const result={...raw,byCodePeriod,labels,ids};cache.set(id,result);return result;
  }
  function dimValues(cubeId,dim){return DATA.cubes[cubeId]?.dimensionValues?.[dim]||[];}
  function findDim(cubeId,dim,text){const target=norm(text),values=dimValues(cubeId,dim);return values.find(([,label])=>norm(label)===target)?.[0]||values.find(([,label])=>norm(label).includes(target))?.[0]||null;}
  function totalDim(cubeId,dim){return findDim(cubeId,dim,'total')||findDim(cubeId,dim,'ambos sexos')||null;}
  function defaultCriterion(cubeId,dim){if(dim==='colectivo')return totalDim(cubeId,dim)||dimValues(cubeId,dim)[0]?.[0]||'*';return totalDim(cubeId,dim)||'*';}
  function mergeStatus(rows){if(!rows.length)return {value:null,status:'sin_dato'};if(rows.some(row=>row.status==='censurado'))return {value:null,status:'censurado',original:rows.find(row=>row.status==='censurado')?.original||''};if(rows.every(row=>row.status==='no_aplicable'))return {value:null,status:'no_aplicable'};if(rows.some(row=>row.status!=='observado'))return {value:null,status:'sin_dato'};return {value:rows.reduce((sum,row)=>sum+row.value,0),status:'observado'};}
  function query(cubeId,code,period,criteria={}){
    const c=cube(cubeId), rows=(c.byCodePeriod.get(`${code}|${period}`)||[]).filter(row=>c.dimensions.every(dim=>{const wanted=criteria[dim]??defaultCriterion(cubeId,dim);return wanted==='*'||(Array.isArray(wanted)?wanted.includes('*')||wanted.includes(row.dims[dim]):wanted instanceof Set?wanted.has('*')||wanted.has(row.dims[dim]):row.dims[dim]===wanted);}));
    return mergeStatus(rows);
  }
  function combine(data){return mergeStatus(data);}
  function option(value,label,selected){return `<option value="${esc(value)}" ${String(value)===String(selected)?'selected':''}>${esc(label)}</option>`;}
  function dimensionOptions(cubeId,dim,includeAll=true){const values=dimValues(cubeId,dim).filter(([id])=>id!=='');return [...(includeAll?[['*','Todos']]:[]),...values];}
  function isTotalLabel(label){return ['total','ambos sexos','todos'].includes(norm(label));}
  function meaningfulDefault(cubeId,dim,key){
    if(state.multi[key] instanceof Set)return;
    const candidate=dimensionOptions(cubeId,dim,false).find(([,label])=>!isTotalLabel(label));
    if(candidate){state[key]=candidate[0];state.multi[key]=new Set([candidate[0]]);}
  }
  function selectedLabel(){const list=[...state.selected];return list.length===municipalCodes.length?'Todos':!list.length?'Ninguno':list.length===1?names[list[0]]:`${list.length} seleccionados`;}
  function format(value,unit){if(!Number.isFinite(value))return '—';const abs=Math.abs(value),number=unit==='índice'?fmt2:abs>=1000?fmt0:fmt1;return number.format(value)+(unit==='%'?' %':unit==='índice'?'':unit?` ${unit}`:'');}
  function censoredLabel(datum){const original=String(datum?.original||'').trim().replace(/^>=\s*/, '≥ ');return original?`Mínimo publicado: ${original}`:'Valor censurado';}
  function statusLabel(datum){if(datum.status==='censurado')return censoredLabel(datum);if(datum.status==='no_aplicable')return 'No aplicable';if(datum.status==='sin_dato')return 'Sin dato';return datum.value===0?'Cero observado':'Observado';}
  function currentCube(){return context().cube;}
  function contextPeriods(ctx){return ctx.periods||cube(ctx.cube).periods;}
  function ensurePeriod(ctx){const periods=contextPeriods(ctx);if(!periods.includes(String(state.period)))state.period=periods.at(-1);return String(state.period);}
  function stateValue(key,values,preferred=null){if(values.some(([id])=>id===state[key]))return state[key];const wanted=preferred&&values.find(([,label])=>norm(label).includes(norm(preferred)))?.[0];state[key]=wanted||values[0]?.[0]||'*';return state[key];}

  function context(){
    let ctx={cube:'empleo_r4',title:'Empleo',unit:'personas',kind:'raw',dimension:'actividad',controls:[]};
    if(state.view==='employment'){
      const cubeId=state.classification==='cnae93'?'empleo_cnae93':state.classification==='cnae2009'?'empleo_cnae2009':'empleo_r4';
      const activities=dimensionOptions(cubeId,'actividad',false),conditions=dimensionOptions(cubeId,'condicion_laboral',false);
      stateValue('activity',activities,'total');stateValue('condition',conditions,'total');
      if(state.indicator!=='employment')meaningfulDefault(cubeId,'actividad','activity');
      ctx={cube:cubeId,title:VIEWS.employment.indicators.find(x=>x[0]===state.indicator)[1],unit:state.indicator==='employment'?'personas':state.indicator==='employment_share'?'%':'índice',kind:state.indicator==='employment'?'raw':state.indicator==='employment_share'?'share':'specialization',dimension:'actividad',criteria:{actividad:state.activity,condicion_laboral:state.condition},controls:[virtual('classification','Clasificación',[['r4','R4 · serie larga'],['cnae93','CNAE-93 · 2000–2008'],['cnae2009','CNAE-2009 · 2009–2025']]),dimControl(cubeId,'condicion_laboral','condition','Condición laboral',false),dimControl(cubeId,'actividad','activity','Actividad',false)]};
    }else if(state.view==='affiliation'){
      if(state.indicator==='companies'){
        const id='empresas_dirce';stateValue('activity',dimensionOptions(id,'actividad',false),'total');ctx={cube:id,title:'Empresas activas',unit:'empresas',kind:'raw',dimension:'actividad',criteria:{actividad:state.activity},controls:[dimControl(id,'actividad','activity','Actividad',false)],note:'La empresa se asigna al municipio de su sede.'};
      }else if(state.indicator==='reta_share'){
        ctx={cube:'afiliacion_regimen',title:'% afiliación RETA',unit:'%',kind:'reta',dimension:'regimen',criteria:{},controls:[],note:'RETA no equivale exactamente a la categoría de empleo no asalariado de SADEI.'};
      }else{
        const id=state.affiliationMode==='detailed'?'afiliacion_detallada':'afiliacion_regimen',controls=[virtual('affiliationMode','Nivel de detalle',[['simple','Serie histórica por régimen'],['detailed','Actividad, régimen y sexo']])],criteria={};
        if(id==='afiliacion_regimen'){stateValue('regime',dimensionOptions(id,'regimen',false),'total');controls.push(dimControl(id,'regimen','regime','Régimen',false));criteria.regimen=state.regime;}
        else {['regimen','actividad','sexo'].forEach(dim=>{const key=dim==='regimen'?'regime':dim,values=dimensionOptions(id,dim,false);stateValue(key,values);controls.push(dimControl(id,dim,key,dim==='regimen'?'Régimen':dim==='actividad'?'Actividad':'Sexo',false));criteria[dim]=state[key];});}
        ctx={cube:id,title:'Afiliaciones a la Seguridad Social',unit:'afiliaciones',kind:'raw',dimension:id==='afiliacion_regimen'?'regimen':'actividad',criteria,controls,note:id==='afiliacion_detallada'?'Las celdas <5 permanecen censuradas y no se agregan como cero.':'Serie histórica municipal por régimen disponible de 2003 a 2025.'};
      }
    }else if(state.view==='unemployment'){
      if(state.indicator==='monthly_unemployment'){
        const id='paro_total_sexo_mes';stateValue('sex',dimensionOptions(id,'sexo',false),'ambos sexos');
        ctx={cube:id,title:'Paro registrado mensual',unit:'personas',kind:'raw',dimension:'sexo',criteria:{sexo:state.sex},controls:[dimControl(id,'sexo','sex','Sexo',false)],note:'Serie mensual independiente; la serie histórica de diciembre se conserva sin cambios.'};
      }else if(state.indicator==='long_unemployment')ctx={cube:'paro_larga_duracion',title:'Paro de larga duración',unit:'personas',kind:'raw',dimension:null,criteria:{},controls:[],note:'Serie municipal en media anual; no se compara con el paro registrado de diciembre.'};
      else if(state.collective==='foreign'||state.collective==='spanish'){
        state.breakdown='total';state.sex='ambos_sexos';
        const collectiveValues=[['total','Total'],['spanish','Españoles'],['foreign','Extranjeros']],commonControls=[virtual('collective','Colectivo',collectiveValues)];
        ctx=state.collective==='foreign'
          ?{cube:'paro_extranjeros',title:'Paro registrado de extranjeros',unit:'personas',kind:'raw',dimension:null,criteria:{},controls:commonControls,note:'Referencia temporal: diciembre.'}
          :{cube:'paro_extranjeros',periods:cube('paro_extranjeros').periods,title:'Paro registrado de españoles',unit:'personas',kind:'spanish_unemployment',dimension:null,criteria:{},controls:commonControls,note:'Españoles: cálculo derivado como paro registrado total menos paro registrado de extranjeros. Ambas series tienen referencia a 31 de diciembre.'};
      }
      else {
        const map={total:['paro_total_sexo',null],age:['paro_sexo_edad','edad'],sector:['paro_sexo_sector','actividad'],studies:['paro_sexo_estudios','estudios'],occupation:['paro_sexo_ocupacion','ocupacion']},[id,dim]=map[state.breakdown]||map.total;
        stateValue('sex',dimensionOptions(id,'sexo',false),'ambos sexos');const criteria={sexo:state.sex},controls=[dimControl(id,'sexo','sex','Sexo',false),virtual('collective','Colectivo',[['total','Total'],['spanish','Españoles'],['foreign','Extranjeros']]),virtual('breakdown','Desglose',[['total','Total'],['age','Edad'],['sector','Sector de actividad'],['studies','Nivel de estudios'],['occupation','Ocupación']])];
        if(dim){const key=dim==='actividad'?'activity':dim;stateValue(key,dimensionOptions(id,dim,false),'total');meaningfulDefault(id,dim,key);criteria[dim]=state[key];controls.push(dimControl(id,dim,key,dim==='actividad'?'Sector':dim==='edad'?'Edad':dim==='estudios'?'Estudios':'Ocupación',false));}
        ctx={cube:id,title:'Personas en paro registrado',unit:'personas',kind:'raw',dimension:dim||'sexo',criteria,controls,note:'Paro registrado a diciembre.'};
      }
    }else if(state.view==='contracts'){
      const shareIndicator=state.indicator==='permanent_share'||state.indicator==='temporary_share';
      if(shareIndicator){
        state.collective='total';state.breakdown='type';const id='contratos_sexo_tipo',criteria={};stateValue('sex',dimensionOptions(id,'sexo',false),'ambos sexos');criteria.sexo=state.sex;
        const kind=state.indicator==='permanent_share'?'permanent':'temporary';ctx={cube:id,title:VIEWS.contracts.indicators.find(x=>x[0]===state.indicator)[1],unit:'%',kind,dimension:'tipo_contrato',criteria,controls:[dimControl(id,'sexo','sex','Sexo',false)],note:'Porcentaje calculado sobre el total de contratos del sexo seleccionado. El tipo de contrato forma parte del cálculo y no se presenta como filtro independiente.'};
      }else if(state.collective==='foreign')ctx={cube:'contratos_extranjeros',title:'Contratos de extranjeros',unit:'contratos',kind:'raw',dimension:null,criteria:{},controls:[virtual('collective','Colectivo',[['total','Total'],['foreign','Extranjeros']])],note:'Serie anual completa desde 2012; 2011 no se presenta como anual.'};
      else {
        const id=state.breakdown==='sector'?'contratos_sector':'contratos_sexo_tipo',controls=[virtual('collective','Colectivo',[['total','Total'],['foreign','Extranjeros']]),virtual('breakdown','Desglose',[['type','Tipo de contrato'],['sector','Sector de actividad']])],criteria={};
        if(id==='contratos_sexo_tipo'){stateValue('sex',dimensionOptions(id,'sexo',false),'ambos sexos');stateValue('contractType',dimensionOptions(id,'tipo_contrato',false),'total');criteria.sexo=state.sex;criteria.tipo_contrato=state.contractType;controls.push(dimControl(id,'sexo','sex','Sexo',false),dimControl(id,'tipo_contrato','contractType','Tipo de contrato',false));}
        else {stateValue('activity',dimensionOptions(id,'actividad',false),'total');meaningfulDefault(id,'actividad','activity');criteria.actividad=state.activity;controls.push(dimControl(id,'actividad','activity','Sector',false));}
        ctx={cube:id,title:VIEWS.contracts.indicators.find(x=>x[0]===state.indicator)[1],unit:'contratos',kind:'raw',dimension:id==='contratos_sector'?'actividad':'tipo_contrato',criteria,controls,note:'No se crean cruces entre tipo de contrato y sector.'};
      }
    }else if(state.view==='activity'){
      if(state.indicator.endsWith('_rate')){
        const detailed=state.analysis!=='total',id=detailed?'tasas_censales_sexo_edad':'tasas_censales',rate=state.indicator==='activity_rate'?'actividad':state.indicator==='employment_rate'?'empleo':'paro',rateId=findDim(id,'tasa',`tasa de ${rate}`),criteria={tasa:rateId},controls=[virtual('analysis','Análisis',[['total','Total'],['sex','Sexo'],['age','Edad']])];
        if(state.analysis==='sex'){const values=dimensionOptions(id,'sexo',false);stateValue('sex',values);criteria.sexo=state.sex;criteria.edad='';controls.push(virtual('sex','Sexo',values));}
        if(state.analysis==='age'){const values=dimensionOptions(id,'edad',false);stateValue('age',values);criteria.edad=state.age;criteria.sexo='';controls.push(virtual('age','Edad',values));}
        ctx={cube:id,title:`Tasa de ${rate}`,unit:'%',kind:'raw',dimension:state.analysis==='sex'?'sexo':state.analysis==='age'?'edad':'tasa',criteria,controls,note:'Tasa oficial municipal. El cubo no cruza sexo y edad.'};
      }else{
        const labels={active:'poblaci',occupied:'ocupado',census_unemployed:'parado',inactive:'inactiva'},target=labels[state.indicator],id='actividad_censal';ctx={cube:id,title:VIEWS.activity.indicators.find(x=>x[0]===state.indicator)[1],unit:'personas',kind:'raw',dimension:'situacion_actividad',criteria:{situacion_actividad:findDim(id,'situacion_actividad',target)},controls:[],note:state.indicator==='census_unemployed'?'Población parada censal; no equivale al paro registrado.':''};
      }
    }else {
      const id=state.indicator==='resident_branch'?'ocupados_rama_residentes':'ocupados_cno11',dim=id==='ocupados_cno11'?'ocupacion':'actividad',key=dim==='actividad'?'activity':'occupation';stateValue(key,dimensionOptions(id,dim,false),'total');if(state.indicator==='professional_specialization')meaningfulDefault(id,dim,key);ctx={cube:id,title:VIEWS.occupations.indicators.find(x=>x[0]===state.indicator)[1],unit:state.indicator==='professional_specialization'?'índice':'personas',kind:state.indicator==='professional_specialization'?'specialization':'raw',dimension:dim,criteria:{[dim]:state[key]},controls:[dimControl(id,dim,key,dim==='ocupacion'?'Ocupación':'Rama de actividad',false)],note:id==='ocupados_rama_residentes'?'Ocupados residentes; no son empleos localizados en el municipio.':''};
    }
    ctx.criteria={...ctx.criteria,colectivo:totalDim(ctx.cube,'colectivo')};
    ctx.controls.filter(control=>control.type==='dimension').forEach(control=>{
      const valid=new Set(control.values.map(([id])=>id)),fallback=String(ctx.criteria[control.dim]??state[control.key]??control.values[0]?.[0]??'*'),hadSelection=state.multi[control.key] instanceof Set;let selected=state.multi[control.key];
      if(!hadSelection)selected=new Set([fallback]);selected=new Set([...selected].filter(id=>valid.has(id)));if(!selected.size&&!hadSelection)selected.add(valid.has(fallback)?fallback:control.values[0]?.[0]||'*');state.multi[control.key]=selected;ctx.criteria[control.dim]=[...selected];
    });
    ensurePeriod(ctx);ctx.additive=(ctx.kind==='raw'||ctx.kind==='spanish_unemployment')&&cube(ctx.cube).aggregation==='suma';ctx.official=ctx.kind==='spanish_unemployment'||Boolean(cube(ctx.cube).officialAsturias);return ctx;
  }
  function virtual(key,label,values){return {key,label,values,type:'virtual'};}
  function dimControl(cubeId,dim,key,label,includeAll){return {key,label,dim,cubeId,values:dimensionOptions(cubeId,dim,includeAll),type:'dimension'};}

  function totalCategory(ctx){return ctx.dimension?totalDim(ctx.cube,ctx.dimension):null;}
  function datum(code,period=state.period,ctx=context()){
    if(ctx.kind==='spanish_unemployment'){
      const total=query('paro_total_sexo',code,period,{sexo:findDim('paro_total_sexo','sexo','ambos sexos'),colectivo:totalDim('paro_total_sexo','colectivo')}),foreign=query('paro_extranjeros',code,period,{colectivo:totalDim('paro_extranjeros','colectivo')});
      if(total.status!=='observado'||foreign.status!=='observado')return {value:null,status:total.status==='censurado'||foreign.status==='censurado'?'censurado':'sin_dato'};
      const value=total.value-foreign.value;return value<0?{value:null,status:'sin_dato'}:{value,status:'observado'};
    }
    if(ctx.kind==='raw')return query(ctx.cube,code,period,ctx.criteria);
    let numeratorCriteria={...ctx.criteria},denominatorCriteria={...ctx.criteria};
    if(ctx.kind==='share'||ctx.kind==='specialization'){denominatorCriteria[ctx.dimension]=totalCategory(ctx);}
    if(ctx.kind==='reta'){numeratorCriteria.regimen=findDim(ctx.cube,'regimen','autonom');denominatorCriteria.regimen=findDim(ctx.cube,'regimen','total');}
    if(ctx.kind==='permanent'||ctx.kind==='temporary'){numeratorCriteria.tipo_contrato=findDim(ctx.cube,'tipo_contrato',ctx.kind==='permanent'?'indefinid':'temporal');denominatorCriteria.tipo_contrato=findDim(ctx.cube,'tipo_contrato','total');}
    const numerator=query(ctx.cube,code,period,numeratorCriteria),denominator=query(ctx.cube,code,period,denominatorCriteria);
    if(numerator.status==='censurado'||denominator.status==='censurado')return {value:null,status:'censurado'};
    if(numerator.status!=='observado'||denominator.status!=='observado'||!denominator.value)return {value:null,status:'sin_dato'};
    const share=numerator.value/denominator.value;
    if(ctx.kind!=='specialization')return {value:share*100,status:'observado'};
    const regNum=query(ctx.cube,'33000',period,numeratorCriteria),regDen=query(ctx.cube,'33000',period,denominatorCriteria);
    if(regNum.status!=='observado'||regDen.status!=='observado'||!regDen.value||!regNum.value)return {value:null,status:'sin_dato'};
    return {value:share/(regNum.value/regDen.value),status:'observado'};
  }
  function selectionDatum(period=state.period,ctx=context()){
    const rows=[...state.selected].map(code=>datum(code,period,ctx));if(state.selected.size===1)return rows[0]||{value:null,status:'sin_dato'};
    if(state.selected.size===municipalCodes.length&&ctx.official){const official=datum('33000',period,ctx);if(official.status==='observado')return official;}
    if(ctx.additive)return combine(rows);
    if(ctx.kind==='raw')return {value:null,status:rows.some(row=>row.status==='censurado')?'censurado':'sin_dato'};
    let numeratorCriteria={...ctx.criteria},denominatorCriteria={...ctx.criteria};
    if(ctx.kind==='share'||ctx.kind==='specialization')denominatorCriteria[ctx.dimension]=totalCategory(ctx);
    if(ctx.kind==='reta'){numeratorCriteria.regimen=findDim(ctx.cube,'regimen','autonom');denominatorCriteria.regimen=findDim(ctx.cube,'regimen','total');}
    if(ctx.kind==='permanent'||ctx.kind==='temporary'){numeratorCriteria.tipo_contrato=findDim(ctx.cube,'tipo_contrato',ctx.kind==='permanent'?'indefinid':'temporal');denominatorCriteria.tipo_contrato=findDim(ctx.cube,'tipo_contrato','total');}
    const aggregateCriteria=criteria=>combine([...state.selected].map(code=>query(ctx.cube,code,period,criteria))),numerator=aggregateCriteria(numeratorCriteria),denominator=aggregateCriteria(denominatorCriteria);
    if(numerator.status==='censurado'||denominator.status==='censurado')return {value:null,status:'censurado'};
    if(numerator.status!=='observado'||denominator.status!=='observado'||!denominator.value)return {value:null,status:'sin_dato'};
    const share=numerator.value/denominator.value;if(ctx.kind!=='specialization')return {value:share*100,status:'observado'};
    const regNum=query(ctx.cube,'33000',period,numeratorCriteria),regDen=query(ctx.cube,'33000',period,denominatorCriteria);if(regNum.status!=='observado'||regDen.status!=='observado'||!regNum.value||!regDen.value)return {value:null,status:'sin_dato'};return {value:share/(regNum.value/regDen.value),status:'observado'};
  }
  function regionDatum(period=state.period,ctx=context()){return ctx.official?datum('33000',period,ctx):{value:null,status:'sin_dato'};}
  function niceStep(range,target=6){if(!Number.isFinite(range)||range<=0)return 1;const rough=range/target,power=10**Math.floor(Math.log10(rough)),scaled=rough/power;return (scaled<=1?1:scaled<=2?2:scaled<=5?5:10)*power;}
  function mapScale(values){return window.OBS_MAP_BREAKS.equalScale(values,MAP_COLORS,{externalZero:true,signed:values.some(v=>v<0)});}

  function renderNavigation(){
    $('labor-tabs').innerHTML=Object.entries(VIEWS).map(([id,view])=>`<button type="button" data-view="${id}" class="${state.view===id?'active':''}" ${state.view===id?'aria-current="page"':''}>${esc(view.label)}</button>`).join('')+'<button type="button" data-methodology>Metodología</button>';
    $('labor-tabs').onclick=event=>{const methodology=event.target.closest('[data-methodology]');if(methodology){renderMethod(context());$('labor-method-dialog').showModal();return;}const button=event.target.closest('[data-view]');if(!button)return;state.view=button.dataset.view;state.indicator=VIEWS[state.view].indicators[0][0];state.period=null;state.selected=new Set(municipalCodes);state.collective='total';state.analysis='total';state.breakdown=state.view==='contracts'?'type':'total';state.multi={};history.replaceState(null,'',`#${state.view}`);render();};
  }
  function renderTerritories(){const host=$('labor-territories-list');if(!host.childElementCount)host.innerHTML=municipalCodes.map(code=>`<label data-name="${esc(norm(names[code]))}"><input type="checkbox" value="${code}"><span>${esc(names[code])}</span></label>`).join('');qa('#labor-territories-list input').forEach(input=>input.checked=state.selected.has(input.value));$('labor-territories-summary').textContent=selectedLabel();}
  function renderControls(ctx){
    $('labor-view-title').textContent=VIEWS[state.view].label;$('labor-view-description').textContent=VIEWS[state.view].description;
    $('labor-indicator').innerHTML=VIEWS[state.view].indicators.map(([id,label])=>option(id,label,state.indicator)).join('');
    const period={key:'period',label:'Periodo',values:[...contextPeriods(ctx)].reverse().map(value=>[value,value])};
    $('labor-dynamic-filters').innerHTML=[...ctx.controls,period].map(control=>{
      if(control.type!=='dimension')return `<label class="primary-select"><span>${esc(control.label)}</span><select data-key="${control.key}">${control.values.map(([id,label])=>option(id,label,state[control.key],)).join('')}</select></label>`;
      const selected=state.multi[control.key]||new Set(),summary=selected.size===control.values.length?'Todas':selected.size===1?(control.values.find(([id])=>selected.has(id))?.[1]||'1 opción'):`${selected.size} opciones`;
      return `<details class="filter wide labor-dimension-filter" data-key="${control.key}"><summary><span>${esc(control.label)}</span><strong>${esc(summary)}</strong></summary><div class="filter-popover"><div class="filter-actions"><button type="button" data-multi-action="all">Todas</button><button type="button" data-multi-action="none">Ninguna</button></div><div class="check-list">${control.values.map(([id,label])=>`<label><input type="checkbox" data-group="labor-${esc(control.key)}" value="${esc(id)}" ${selected.has(id)?'checked':''}><span>${esc(label)}</span></label>`).join('')}</div><div class="filter-done"><button type="button" data-multi-action="done">Hecho</button></div></div></details>`;
    }).join('');
    qa('#labor-dynamic-filters select').forEach(select=>select.addEventListener('change',()=>{const key=select.dataset.key;state[key]=select.value;if(['classification','affiliationMode','breakdown','analysis'].includes(key))state.multi={};if(key==='collective'&&select.value!=='total'){state.breakdown='total';state.sex='ambos_sexos';state.multi={};}select.blur();render();}));
    qa('#labor-dynamic-filters .labor-dimension-filter').forEach(details=>{
      const key=details.dataset.key,control=ctx.controls.find(item=>item.key===key),totalIds=new Set(control.values.filter(([id,label])=>isTotalLabel(label)||id==='*').map(([id])=>id));
      details.addEventListener('change',event=>{if(event.target.type!=='checkbox')return;const selected=new Set(state.multi[key]||[]),id=event.target.value;if(event.target.checked){if(totalIds.has(id))selected.clear();else totalIds.forEach(total=>selected.delete(total));selected.add(id);}else selected.delete(id);state.multi[key]=selected;render();});
      details.querySelectorAll('[data-multi-action]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.multiAction==='done'){details.open=false;return;}state.multi[key]=new Set(button.dataset.multiAction==='all'?control.values.filter(([id])=>!totalIds.has(id)).map(([id])=>id):[]);if(button.dataset.multiAction==='all'&&!state.multi[key].size)state.multi[key]=new Set(control.values.map(([id])=>id));render();}));
    });
  }
  function kpi(label,value,detail){return `<article class="primary-kpi"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(detail||'')}</small></article>`;}
  function renderKpis(ctx){
    const current=selectionDatum(state.period,ctx),regional=regionDatum(state.period,ctx),firstPeriod=contextPeriods(ctx)[0],first=selectionDatum(firstPeriod,ctx),parts=[kpi(ctx.title,current.status==='observado'?format(current.value,ctx.unit):statusLabel(current),`${selectedLabel()} · ${state.period}`)];
    if(!ctx.additive&&ctx.kind==='raw'&&state.selected.size>1){const available=[...state.selected].map(code=>datum(code,state.period,ctx)).filter(row=>row.status==='observado').length;parts[0]=kpi(ctx.title,`${available} municipios con dato`,`${selectedLabel()} · ${state.period} · indicador no sumable`);}
    if(ctx.official&&regional.status==='observado')parts.push(kpi('Asturias',format(regional.value,ctx.unit),'Referencia oficial compatible'));
    if(ctx.additive&&current.status==='observado'&&regional.status==='observado'&&regional.value)parts.push(kpi('Peso sobre Asturias',format(current.value/regional.value*100,'%'),'Selección / total oficial'));
    else if(!ctx.additive&&current.status==='observado'&&regional.status==='observado')parts.push(kpi('Diferencia con Asturias',format(current.value-regional.value,ctx.unit),ctx.unit==='índice'?'Asturias = 1':'Comparación directa'));
    if(current.status==='observado'&&first.status==='observado'&&first.value)parts.push(kpi(`Variación desde ${firstPeriod}`,format((current.value/first.value-1)*100,'%'),'Sin interpolar periodos'));
    $('labor-kpis').innerHTML=parts.join('')+(ctx.note?`<div class="note-strip">${esc(ctx.note)}</div>`:'');
  }
  function renderMap(ctx){
    const rows=new Map(municipalCodes.map(code=>[code,datum(code,state.period,ctx)])),values=[...rows.values()].filter(row=>row.status==='observado').map(row=>row.value).filter(Number.isFinite),scale=mapScale(values),hasSelection=state.selected.size<municipalCodes.length;
    $('labor-map').innerHTML=`<svg viewBox="${MAP.viewBox}" role="img" aria-label="Mapa de ${esc(ctx.title)}"><defs><pattern id="labor-na" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#969c9d"/><path d="M0 7L7 0" stroke="#747b7c"/></pattern><pattern id="labor-censored" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#eadfcf"/><path d="M0 6L6 0" stroke="#a46d3d"/></pattern></defs>${MAP.paths.map(path=>{const row=rows.get(path.code)||{value:null,status:'sin_dato'},display=row.status==='observado'?format(row.value,ctx.unit):statusLabel(row),fill=row.status==='censurado'?'url(#labor-censored)':row.status==='no_aplicable'?'url(#labor-na)':row.status==='sin_dato'?'#d8ddda':row.value===0?'#f9fbf8':scale.color(row.value),selected=state.selected.has(path.code),classes=[selected?'selected':'',hasSelection&&!selected?'dimmed':''].filter(Boolean).join(' ');return `<path tabindex="0" role="button" aria-pressed="${selected}" data-code="${path.code}" data-tooltip="${esc(`${names[path.code]}|${ctx.title}|${state.period}|${display}`)}" class="${classes}" d="${path.d}" transform="${path.transform||''}" fill="${fill}"><title>${esc(names[path.code])}: ${esc(display)}</title></path>`;}).join('')}</svg>`;
    qa('#labor-map path[data-code]').forEach(path=>{const choose=event=>{const code=path.dataset.code;if(event.ctrlKey||event.metaKey||event.shiftKey){state.selected.has(code)?state.selected.delete(code):state.selected.add(code);}else state.selected=new Set([code]);render();};path.addEventListener('click',choose);path.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();choose(event);}});});
    const special=`${[...rows.values()].some(row=>row.status==='observado'&&row.value===0)?'<div class="legend-row"><i class="legend-swatch legend-zero"></i><span>Cero observado</span></div>':''}${[...rows.values()].some(row=>row.status==='sin_dato')?'<div class="legend-row"><i class="legend-swatch legend-missing"></i><span>Sin dato</span></div>':''}${[...rows.values()].some(row=>row.status==='no_aplicable')?'<div class="legend-row"><i class="legend-swatch legend-na"></i><span>No aplicable</span></div>':''}${[...rows.values()].some(row=>row.status==='censurado')?'<div class="legend-row"><i class="legend-swatch legend-censored"></i><span>Censurado</span></div>':''}`;
    $('labor-legend').innerHTML=`<div class="legend-title">Unidad: ${esc(ctx.unit)}<br><span>${esc(state.period)}</span></div>${scale.bands.map(band=>`<div class="legend-row"><i class="legend-swatch" style="background:${band.color}"></i><span>${esc(band.label)}</span></div>`).join('')}${special}`;
    $('labor-map-title').textContent=ctx.title;$('labor-map-period').textContent=state.period;
  }
  function municipalityRows(ctx){return municipalCodes.map(code=>({code,...datum(code,state.period,ctx)})).sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity));}
  function displayDatum(row,unit){return row.status==='observado'?format(row.value,unit):row.status==='no_aplicable'?'No aplicable':row.status==='censurado'?censoredLabel(row):'—';}
  function renderMunicipalTable(ctx){const regional=regionDatum(state.period,ctx),rows=municipalityRows(ctx);$('labor-table-unit').textContent=ctx.unit;$('labor-municipal-table').innerHTML=`<thead><tr><th>Municipio</th><th>Valor</th>${ctx.additive&&regional.status==='observado'?'<th>% Asturias</th>':''}</tr></thead><tbody>${rows.map(row=>`<tr data-code="${row.code}" class="${state.selected.has(row.code)?'selected-row':''}"><td><button type="button" class="municipality-row-button">${esc(names[row.code])}</button></td><td>${esc(displayDatum(row,ctx.unit))}</td>${ctx.additive&&regional.status==='observado'?`<td>${row.status==='observado'&&regional.value?esc(format(row.value/regional.value*100,'%')):'—'}</td>`:''}</tr>`).join('')}</tbody>`;qa('#labor-municipal-table tr[data-code]').forEach(row=>row.addEventListener('click',()=>{state.selected=new Set([row.dataset.code]);render();}));}
  function categoryData(ctx,codeOrSelection){
    if(!ctx.dimension)return [];
    return dimValues(ctx.cube,ctx.dimension).filter(([id,label])=>!norm(label).startsWith('total')).map(([id,label])=>{const next={...ctx,kind:'raw',criteria:{...ctx.criteria,[ctx.dimension]:id}},row=codeOrSelection==='region'?datum('33000',state.period,next):selectionDatum(state.period,next);return {id,label,...row};});
  }
  function pairedCategoryBars(ctx){const selected=categoryData(ctx,'selection'),regional=ctx.official?categoryData(ctx,'region'):[],valid=selected.filter(row=>row.status==='observado');if(!valid.length)return '<div class="empty-state">Sin distribución exacta para esta selección.</div>';const max=Math.max(...valid.map(row=>row.value),...regional.filter(row=>row.status==='observado').map(row=>row.value),1);return `<div class="labor-category-compare">${selected.map((row,index)=>{const reg=regional[index],s=row.status==='observado'?row.value:null,r=reg?.status==='observado'?reg.value:null;return `<div class="labor-category-row"><span title="${esc(row.label)}">${esc(row.label)}</span><div><i class="selection" style="width:${s==null?0:s/max*100}%" data-tooltip="${esc(`${row.label}|Selección|${format(s,ctx.unit)}|${state.period}`)}"></i><i class="region" style="width:${r==null?0:r/max*100}%" data-tooltip="${esc(`${row.label}|Asturias|${format(r,ctx.unit)}|${state.period}`)}"></i></div><strong>${s==null?'—':esc(format(s,ctx.unit))}</strong></div>`;}).join('')}<div class="labor-category-key"><span><i class="selection"></i>Selección</span><span><i class="region"></i>Asturias</span></div></div>`;}
  function renderSummary(ctx){
    const selected=selectionDatum(state.period,ctx),regional=regionDatum(state.period,ctx),donutValid=ctx.additive&&ctx.official&&selected.status==='observado'&&regional.status==='observado'&&selected.value<=regional.value;
    if(donutValid)$('labor-donut').innerHTML=COMP.donut({selection:selected.value,total:regional.value,reference:'Asturias',format:value=>format(value,ctx.unit)});
    else if(!ctx.additive&&regional.status==='observado'){
      const rows=[...state.selected].map(code=>({label:names[code],...datum(code,state.period,ctx)})).filter(row=>row.status==='observado').map(row=>({label:row.label,value:row.value}));rows.push({label:'Asturias',value:regional.value});$('labor-donut').innerHTML=rows.length>1?COMP.bars(rows,value=>format(value,ctx.unit)):'<div class="empty-state">No hay municipios con dato para esta selección.</div>';
    }
    else if(selected.status==='observado'&&regional.status==='observado'){const max=Math.max(Math.abs(selected.value),Math.abs(regional.value),1),row=(label,value,color)=>`<div class="compare-row"><strong>${label}</strong><div class="compare-track"><div class="compare-fill" style="width:${Math.abs(value)/max*100}%;background:${color}"></div></div><span>${esc(format(value,ctx.unit))}</span></div>`;$('labor-donut').innerHTML=`<div class="compare-bars">${row('Selección',selected.value,'#197d83')}${row('Asturias',regional.value,'#7b8f8b')}</div>`;}
    else $('labor-donut').innerHTML='<div class="empty-state">No existe una referencia regional comparable para esta combinación de filtros.</div>';
    $('labor-donut-note').textContent=`${state.period} · ${selectedLabel()}`;
  }
  function lineChart(lines,periods,ctx){
    const values=lines.flatMap(line=>line.values).filter(Number.isFinite);if(!values.length)return '<div class="empty-state">Sin serie exacta para la selección.</div>';
    const width=680,height=290,p={l:62,r:22,t:24,b:48},min=Math.min(0,...values),max=Math.max(...values,min+1),x=i=>p.l+(width-p.l-p.r)*(periods.length===1?.5:i/(periods.length-1)),y=value=>p.t+(height-p.t-p.b)*(1-(value-min)/(max-min)),ticks=Array.from({length:5},(_,i)=>min+(max-min)*i/4);
    const series=lines.map(line=>{const segments=[];let current=[];line.values.forEach((value,index)=>{if(Number.isFinite(value))current.push(`${x(index)},${y(value)}`);else if(current.length){segments.push(current);current=[];}});if(current.length)segments.push(current);return segments.map(segment=>`<polyline class="line" stroke="${line.color}" points="${segment.join(' ')}"/>`).join('')+line.values.map((value,index)=>Number.isFinite(value)?`<circle class="dot" cx="${x(index)}" cy="${y(value)}" r="3.2" fill="${line.color}" data-tooltip="${esc(`${line.label}|${periods[index]}|${format(value,ctx.unit)}`)}"/>`:'').join('');}).join('');
    return `<div class="multi-line-key">${lines.map(line=>`<span><i style="background:${line.color}"></i>${esc(line.label)}</span>`).join('')}</div><svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(ctx.title)}">${ticks.map(t=>`<line class="grid" x1="${p.l}" x2="${width-p.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${p.l-8}" y="${y(t)+3}" text-anchor="end">${esc(fmt1.format(t))}</text>`).join('')}${series}${periods.map((period,index)=>(index%Math.max(1,Math.ceil(periods.length/9))===0||index===periods.length-1)?`<text x="${x(index)}" y="${height-20}" text-anchor="middle">${esc(period)}</text>`:'').join('')}</svg>`;
  }
  function renderTrend(ctx){
    const periods=contextPeriods(ctx),regional={label:'Asturias',color:'#7b8f8b',values:periods.map(period=>{const row=regionDatum(period,ctx);return row.status==='observado'?row.value:null;})};let lines;
    if(ctx.additive)lines=[{label:`Total selección · ${selectedLabel()}`,color:SERIES_COLORS[0],values:periods.map(period=>{const row=selectionDatum(period,ctx);return row.status==='observado'?row.value:null;})},regional];
    else {const selected=[...state.selected];lines=selected.map((code,index)=>({label:names[code],color:selected.length<=SERIES_COLORS.length?SERIES_COLORS[index%SERIES_COLORS.length]:`hsl(${Math.round(index*337/Math.max(1,selected.length))} 48% 42%)`,values:periods.map(period=>{const row=datum(code,period,ctx);return row.status==='observado'?row.value:null;})}));lines.push(regional);}
    $('labor-trend').innerHTML=lineChart(lines,periods,ctx);$('labor-trend-title').textContent=`Evolución · ${ctx.title}`;$('labor-trend-note').textContent=`${ctx.additive?'Total seleccionado y Asturias':'Municipios seleccionados y Asturias'} · ${periods[0]}–${periods.at(-1)} · sin interpolación`;$('labor-detail-unit').textContent=ctx.unit;
    $('labor-detail-table').innerHTML=`<thead><tr><th>Periodo</th><th>${ctx.additive?'Selección':'Rango municipal seleccionado'}</th><th>Asturias</th></tr></thead><tbody>${periods.map(period=>{const selection=selectionDatum(period,ctx),region=regionDatum(period,ctx),municipal=[...state.selected].map(code=>datum(code,period,ctx)).filter(row=>row.status==='observado').map(row=>row.value),range=municipal.length?`${format(Math.min(...municipal),ctx.unit)}–${format(Math.max(...municipal),ctx.unit)}`:'—';return `<tr><td>${esc(period)}</td><td>${ctx.additive?esc(displayDatum(selection,ctx.unit)):esc(range)}</td><td>${esc(displayDatum(region,ctx.unit))}</td></tr>`;}).join('')}</tbody>`;
  }
  function renderMethod(ctx){const c=cube(ctx.cube),source=DATA.sources[c.source]||{},ruptures=(c.ruptures||[]).map(id=>DATA.ruptures[id]).filter(Boolean),censured=c.records.some(row=>DATA.states[row[3+c.dimensions.length]]==='censurado'),periods=contextPeriods(ctx),sourceLabel=ctx.kind==='spanish_unemployment'?`${c.source} + paro_total_sexo`:c.source,sourceLink=source.url?`<p class="source-links">Fuente: <a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">consultar publicación oficial</a>.</p>`:'';const text=`<p><strong>${esc(source.organism||c.source)}</strong> · ${esc(source.title||c.name)}</p><p>Unidad: ${esc(ctx.unit)} · Cobertura: ${esc(periods[0])}–${esc(periods.at(-1))} · Referencia temporal: ${esc(c.periodTypes.join(', ')||'según fuente')}.</p>${ctx.note?`<p>${esc(ctx.note)}</p>`:''}${c.classifications.length?`<p>Clasificación: ${esc(c.classifications.join(', '))}.</p>`:''}${ruptures.map(item=>`<p class="rupture-note"><strong>Ruptura metodológica:</strong> ${esc(item.descripcion)}</p>`).join('')}${censured?'<p><strong>Censura:</strong> los valores &lt;5, &lt;=5 o “..” se conservan sin cifra, no se estiman ni se tratan como cero.</p>':''}${sourceLink}`;$('labor-method-summary').innerHTML=text;$('labor-method-content').innerHTML=`<p class="eyebrow">Fuente y metodología</p><h2>${esc(ctx.title)}</h2>${text}<dl class="method-details"><div><dt>Cubo</dt><dd>${esc(ctx.kind==='spanish_unemployment'?'paro_total_sexo − paro_extranjeros':ctx.cube)}</dd></div><div><dt>Agregación</dt><dd>${esc(c.aggregation)}</dd></div><div><dt>Fuente</dt><dd>${esc(sourceLabel)}</dd></div><div><dt>Referencia Asturias</dt><dd>${ctx.official?'Dato oficial o cálculo sobre totales oficiales':'No disponible en este cubo'}</dd></div></dl>`;}
  function csvValue(value){const text=String(value??'');return /[;"\n]/.test(text)?`"${text.replaceAll('"','""')}"`:text;}
  function exportData(ctx){const rows=[...state.selected].map(code=>{const row=datum(code,state.period,ctx),region=regionDatum(state.period,ctx),share=ctx.additive&&row.status==='observado'&&region.status==='observado'&&region.value?row.value/region.value*100:null,cubeLabel=ctx.kind==='spanish_unemployment'?'paro_total_sexo - paro_extranjeros':ctx.cube,sourceLabel=ctx.kind==='spanish_unemployment'?'sadei_03060212 + trabajastur_extranjeros':cube(ctx.cube).source;return [ctx.title,cubeLabel,code,names[code],ctx.dimension?(cube(ctx.cube).labels[ctx.dimension]?.[ctx.criteria[ctx.dimension]]||'Todos'):'Total',state.period,row.status==='observado'?String(row.value).replace('.',','):'',ctx.unit,row.status,sourceLabel,share==null?'':String(share).replace('.',',')];});const header=['indicador','cubo','codigo_ine','territorio','categoria','periodo','valor','unidad','estado','fuente','porcentaje_asturias'];const blob=new Blob(['\ufeff'+[header,...rows].map(row=>row.map(csvValue).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`mercado_laboral_${state.view}_${state.period}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);}
  function socialCard(id,title,intro,body,note=''){
    const el=$(id);if(!el)return;el.hidden=false;
    el.setAttribute('aria-labelledby',id+'-heading');
    el.innerHTML=`<p class="obs-social__eyebrow">Lectura del indicador</p><h3 id="${id}-heading">${esc(title)}</h3><p class="obs-social__intro">${esc(intro)}</p>${body}${note?`<p class="obs-social__note">${note}</p>`:''}`;
  }
  function socialKpis(items){
    return `<div class="obs-social__grid">${items.map(([label,value,note])=>`<div class="obs-social__kpi"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(note||'')}</small></div>`).join('')}</div>`;
  }
  function socialTable(headers,rows,caption){
    return `<div class="obs-social__tbl"><table><caption class="sr-only">${esc(caption)}</caption><thead><tr>${headers.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(([head,...rest])=>`<tr><th scope="row">${esc(head)}</th>${rest.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  function socialSource(url,label='Fuente oficial'){return url&&/^https:\/\//.test(url)?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`:'';}
  function renderSocialInsight(ctx){
    const id='labor-social-insight';
    if(state.view!=='unemployment'){$(id).hidden=true;return;}
    const monthly=state.indicator==='monthly_unemployment',yearly=state.indicator==='unemployment';
    const frequency=`<label class="obs-social__freq" for="labor-insight-frequency">Frecuencia <select id="labor-insight-frequency">${[['monthly_unemployment','Mensual'],['unemployment','Anual · diciembre'],['long_unemployment','Anual · media de larga duración']].map(([value,label])=>`<option value="${value}" ${value===state.indicator?'selected':''}>${esc(label)}</option>`).join('')}</select></label>`;
    const period=String(state.period),sameMonth=monthly?period.slice(4):'',previous=`${Number(period.slice(0,4))-1}${sameMonth}`;
    const shown=selectionDatum(period,ctx),prior=selectionDatum(previous,ctx);
    const valid=shown.status==='observado'&&prior.status==='observado'&&Number.isFinite(shown.value)&&Number.isFinite(prior.value);
    const months=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
    const periodLabel=p=>monthly?`${months[Number(p.slice(5))-1]} de ${p.slice(0,4)}`:yearly?`diciembre de ${p}`:`media de ${p}`;
    const formatted=x=>x.status==='observado'?format(x.value,'personas'):statusLabel(x);
    const diff=valid?shown.value-prior.value:null, pct=valid&&prior.value!==0?diff/prior.value*100:null;
    const signed=(n,f)=>Number.isFinite(n)?`${n>0?'+':''}${f.format(n).replace(/^-/, '−')}`:'—';
    const observed=[shown,prior].filter(item=>item.status==='observado'&&Number.isFinite(item.value));
    const max=Math.max(1,...observed.map(item=>item.value));
    const sex=ctx.controls.find(x=>x.key==='sex'),sexIds=state.multi.sex;
    const selectionText=state.selected.size===municipalCodes.length?'Asturias':selectedLabel();
    const bars=`<div role="group" aria-label="Comparación de personas en paro">${[[period,shown],[previous,prior]].map(([p,item])=>`<div class="obs-social__barrow"><span>${esc(periodLabel(p))}</span><span class="obs-social__rail" aria-hidden="true">${item.status==='observado'?`<i style="width:${item.value/max*100}%"></i>`:''}</span><strong>${esc(formatted(item))}</strong></div>`).join('')}</div>`;
    const intro=`${selectionText}${sex&&sexIds?.size?' · '+sex.values.filter(([value])=>sexIds.has(value)).map(([,label])=>label).join(', '):''}. ${monthly?'Compara el mismo mes de dos años para evitar confundir estacionalidad con tendencia.':yearly?'Compara diciembre con diciembre, sin mezclar el indicador con la serie mensual.':'Compara medias anuales del paro de larga duración; no son los recuentos de diciembre.'}`;
    const direction=valid?(diff>0?'Más personas en paro':diff<0?'Menos personas en paro':'Sin cambio'):'Comparación no disponible';
    const headline=socialKpis([['Cambio interanual', valid?signed(diff,fmt0)+' personas':'—',direction],['Variación porcentual',Number.isFinite(pct)?signed(pct,fmt1)+' %':'—',!valid?'Se necesitan dos datos observados':prior.value===0?'El periodo anterior fue cero':'Respecto al mismo periodo anterior']]);
    socialCard(id,monthly?'Paro registrado: el mismo mes de dos años':yearly?'Paro registrado: diciembre de dos años':'Paro de larga duración: medias anuales',intro,frequency+bars+headline,`Se mantienen la selección territorial y los filtros activos. ${socialSource(DATA.sources[cube(ctx.cube).source]?.url)}`);
    $('labor-insight-frequency').addEventListener('change',event=>{
      state.indicator=event.target.value;history.replaceState(null,'',state.indicator==='monthly_unemployment'?'#paro-mensual':'#unemployment');state.period=null;state.multi={};state.collective='total';state.breakdown='total';state.sex=null;render();
      $('labor-insight-frequency')?.focus({preventScroll:true});
    });
  }
  function render(){renderNavigation();let ctx=context();renderControls(ctx);ctx=context();renderTerritories();renderKpis(ctx);renderMap(ctx);renderMunicipalTable(ctx);renderSummary(ctx);renderTrend(ctx);renderMethod(ctx);renderSocialInsight(ctx);window.OBS_CHART_TOOLTIP?.decorate(document);window.OBS_REFRESH_MUNICIPAL_DETAIL?.();window.OBS_REFRESH_SOURCE_LINKS?.();}

  $('labor-indicator').addEventListener('change',event=>{state.indicator=event.target.value;state.period=null;state.multi={};event.target.blur();render();});
  $('labor-reset').addEventListener('click',()=>{state.selected=new Set(municipalCodes);state.period=null;state.classification='r4';state.affiliationMode='simple';state.breakdown=state.view==='contracts'?'type':'total';state.collective='total';state.analysis='total';state.multi={};render();});
  $('labor-territories-list').addEventListener('change',event=>{if(event.target.type!=='checkbox')return;event.target.checked?state.selected.add(event.target.value):state.selected.delete(event.target.value);render();});
  $('labor-territory-search').addEventListener('input',event=>{const term=norm(event.target.value);qa('#labor-territories-list label').forEach(label=>label.hidden=!label.dataset.name.includes(term));});
  qa('#labor-filter-territories [data-action]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.action==='done'){$('labor-filter-territories').open=false;return;}state.selected=new Set(button.dataset.action==='all'?municipalCodes:[]);render();}));
  $('labor-export').addEventListener('click',()=>exportData(context()));$('labor-method-button').addEventListener('click',()=>{$('labor-method-dialog').showModal();});
  document.addEventListener('click',event=>qa('details.filter[open]').forEach(item=>{if(!item.contains(event.target))item.open=false;}));document.addEventListener('keydown',event=>{if(event.key==='Escape')qa('details.filter[open]').forEach(item=>item.open=false);});
  const initial=location.hash.slice(1);if(VIEWS[initial])state.view=initial;if(initial==='paro-mensual')state.view='unemployment';state.indicator=initial==='paro-mensual'?'monthly_unemployment':VIEWS[state.view].indicators[0][0];state.breakdown=state.view==='contracts'?'type':'total';render();
})();
