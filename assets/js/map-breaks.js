/* Límites cartográficos legibles y comparables. Sin dependencias. */
(() => {
  'use strict';
  function quantile(sorted,p){return sorted[Math.min(sorted.length-1,Math.max(0,Math.ceil(p*sorted.length)-1))];}
  function roundingStep(value){
    const magnitude=Math.abs(value);
    if(magnitude<1)return .1;
    if(magnitude<=10)return 1;
    if(magnitude<50)return 5;
    if(magnitude<100)return 10;
    if(magnitude<500)return 50;
    if(magnitude<1000)return 100;
    const power=10**Math.floor(Math.log10(magnitude));
    return power/2;
  }
  function cleanValue(value){const step=roundingStep(value);return Number((Math.round(value/step)*step).toPrecision(12));}
  function cleanBreaks(values,count=5){
    const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
    if(!sorted.length)return [];
    const max=sorted.at(-1),raw=Array.from({length:count},(_,index)=>quantile(sorted,(index+1)/(count+1)));
    const cleaned=[];
    raw.map(cleanValue).forEach(value=>{if(value<=max&&(cleaned.length===0||value>cleaned.at(-1)))cleaned.push(value);});
    if(!cleaned.length)cleaned.push(cleanValue(max));
    return cleaned;
  }
  function paletteFor(count,palette){
    if(count<=1)return [palette.at(-1)];
    return Array.from({length:count},(_,index)=>palette[Math.round(index*(palette.length-1)/(count-1))]);
  }
  function scale(values,palette,format){
    const breaks=cleanBreaks(values),colors=paletteFor(breaks.length+1,palette);
    const color=value=>{const index=breaks.findIndex(limit=>value<=limit);return colors[index<0?colors.length-1:index];};
    const bands=colors.map((bandColor,index)=>({color:bandColor,label:index===0?`Hasta ${format(breaks[0])}`:index===breaks.length?`Más de ${format(breaks.at(-1))}`:`${format(breaks[index-1])}–${format(breaks[index])}`}));
    return {breaks,color,bands};
  }
  window.OBS_MAP_BREAKS={cleanBreaks,cleanValue,scale};
})();
