import React from 'react';

export default function MixerRange({value,min=0,max=1,style,...props}){
 const span=Number(max)-Number(min),progress=span>0?Math.max(0,Math.min(100,(Number(value)-Number(min))/span*100)):0;
 return <input {...props} type="range" min={min} max={max} value={value} style={{...style,'--range-progress':progress+'%'}}/>;
}
