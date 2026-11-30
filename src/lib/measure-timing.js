// Shared by notation and the playback/export plan. Text padding is not a beat.
export function measureTiming(measure,meter=[4,4]){
 const events=measure.events||[];if(!events.length)return [];
 const first=events[0].cell,span=Math.max(1,measure.width-first);
 let starts=events.map(e=>(e.cell-first)/span);
 if(meter[0]===4&&meter[1]===4&&events.length<=4){
  let previous=-1;
  starts=events.map((e,i)=>{
   const slot=Math.max(previous+1,Math.min(4-events.length+i,Math.round((e.cell-first)/Math.max(4,span)*4)));
   previous=slot;return slot/4;
  });
 }
 return events.map((e,i)=>({...e,startFraction:starts[i],durationFraction:(starts[i+1]??1)-starts[i]}));
}
