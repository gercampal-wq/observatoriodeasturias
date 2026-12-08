/* Intervalos municipales de igual amplitud, con límites enteros de la serie 1–2–5. */
(() => {
  'use strict';
  const int=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0});
  const reds=['#f8e3df','#efbdb5','#df968a','#c86b61','#a74441','#772b31'];
  const neutral='#fcf5dd', missing='#d9dedc';
  const steps=Array.from({length:15},(_,i)=>[1,2,5].map(x=>x*10**i)).flat();
  const hex=s=>s.match(/^#([0-9a-f]{6})$/i)?[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)):null;
  const shade=(colors,ratio)=>{
    const p=ratio*(colors.length-1),a=Math.floor(p),b=Math.ceil(p);
    if(a===b)return colors[a];
    const start=hex(colors[a]),end=hex(colors[b]);
    return start&&end?'#'+start.map((v,k)=>Math.round(v+(end[k]-v)*(p-a)).toString(16).padStart(2,'0')).join(''):colors[Math.round(p)];
  };
  function equalScale(values,palette,options={}){
    const {signed=false,externalZero=false,maxBands=16,upperLimit=null}=options;
    const valid=values.filter(Number.isFinite);
    const zeroCount=valid.filter(v=>v===0).length;
    const separateZero=externalZero||signed;
    const data=separateZero?valid.filter(v=>v!==0):valid;
    const key=(value,width)=>value===upperLimit&&Number.isInteger(upperLimit/width)
      ? Math.floor(value/width)-1
      : Math.floor(value/width);
    function groups(width){
      const m=new Map();
      for(const value of data){
        const bin=key(value,width);
        m.set(bin,(m.get(bin)||0)+1);
      }
      return m;
    }
    const empty={bands:[],width:1,breaks:[],color:v=>Number.isFinite(v)?(v===0&&signed?neutral:palette[0]):missing};
    if(!data.length) return signed&&!externalZero&&zeroCount?{...empty,bands:[{kind:'zero',label:'0 · Sin variación',count:zeroCount,color:neutral}]}:empty;
    let width=1,m;
    for(const step of steps){
      width=step;m=groups(step);
      if(m.size<=maxBands)break;
    }
    const ranges=[...m.keys()].sort((a,b)=>a-b);
    const negatives=ranges.filter(i=>i<0), positives=ranges.filter(i=>i>=0);
    const shades=(order,colors)=>{
      const total=order.reduce((n,k)=>n+m.get(k),0);
      let seen=0;
      return order.map((k,i)=>{
        const fraction=(seen+m.get(k)/2)/total;
        seen+=m.get(k);
        const ratio=order.length===1?.7:.55*i/(order.length-1)+.45*fraction;
        return [k,shade(colors,ratio)];
      });
    };
    const colors=new Map(signed?[...shades([...negatives].reverse(),reds),...shades(positives,palette)]:shades(ranges,palette));
    const bands=ranges.map(i=>{
      const lo=i*width,hi=(i+1)*width;
      const inclusive=hi===upperLimit,color=colors.get(i);
      const label=`${int.format(lo)} a ${inclusive?'≤':'<'} ${int.format(hi)}`;
      return {kind:'interval',lo,hi,width,inclusive,count:m.get(i),color,label};
    });
    const byKey=new Map(ranges.map((x,i)=>[x,bands[i]]));
    const intervalFor=v=>Number.isFinite(v)?byKey.get(key(v,width)):undefined;
    if(signed&&!externalZero&&zeroCount){
      const idx=bands.findIndex(b=>b.lo>=0);
      bands.splice(idx===-1?bands.length:idx,0,{kind:'zero',label:'0 · Sin variación',count:zeroCount,color:neutral});
    }
    return {bands,width,breaks:ranges.map(i=>(i+1)*width),intervalFor,color:v=>!Number.isFinite(v)?missing:v===0&&separateZero?neutral:intervalFor(v)?.color||missing};
  }
  window.OBS_MAP_BREAKS={...window.OBS_MAP_BREAKS,equalScale};
})();
