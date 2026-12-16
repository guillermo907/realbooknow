import {requiredInstrumentParts,optionalInstrumentParts} from './instrument-library.js';

// Hints only affect background work and concurrency, never the sound palette.
export function studioBudget(device=globalThis.navigator){
 const memory=device?.deviceMemory,cores=device?.hardwareConcurrency;
 const small=memory<=4||cores<=4||(!memory&&device?.maxTouchPoints>0);
 return {workers:cores<=2||memory<=2?1:small?2:4,warmBytes:small?6*1024*1024:Infinity};
}

// Stop speculative work at a pack boundary. Foreground play always waits for
// the complete selected set, even if the network disappears during playback.
export function warmRegions(regions,budget){
 if(!Number.isFinite(budget))return regions;
 const packs=new Set(),result=[];
 for(const row of regions){
  const {base,region}=row,pack=region.pack,key=base+(pack?.file||region.file);
  if(!packs.has(key)){
   const size=pack?.total??region.bytes??0;
   if(size>budget)continue;
   budget-=size;
   packs.add(key);
  }
  result.push(row);
 }
 return result;
}

export function retainInstruments(bank,...palettes){
 if(!bank?.buffers||!palettes.length)return;
 const keep=new Set();
 for(const settings of palettes){
  for(const part of [...requiredInstrumentParts(settings),...optionalInstrumentParts(settings)]){
   for(const region of bank.instruments[part]||[])keep.add(region.file);
  }
 }
 // Already scheduled Web Audio sources retain their own AudioBuffer references.
 for(const file of bank.buffers.keys())if(!keep.has(file))bank.buffers.delete(file);
}
