import {rngFor} from './band-config.js';

// One cycle per recorded pitch/layer. Unrelated notes cannot consume its takes.
export function regionPool(regions,midi,velocity){
 if(!regions?.length)throw Error('Missing recorded instrument');
 const pitched=regions.filter(r=>r.low===undefined||midi>=r.low&&midi<=r.high);
 const zoned=pitched.filter(r=>r.velLow===undefined||velocity>=r.velLow&&velocity<=r.velHigh);
 const eligible=zoned.length?zoned:pitched.length?pitched:regions;
 const best=eligible.reduce((a,b)=>Math.abs(a.root-midi)*100+Math.abs(a.velocity-velocity)<=Math.abs(b.root-midi)*100+Math.abs(b.velocity-velocity)?a:b);
 // Some upstream exports duplicate files across slots. They are one take.
 return [...new Map(eligible.filter(r=>r.root===best.root&&r.velocity===best.velocity).map((r,i)=>[r.sha256||r.file||i,r])).values()];
}

export class RecordedTakeSelector {
 constructor(seed=1783){this.seed=seed;this.cycles=new Map();this.lookups=new WeakMap();}
 next(part,regions,midi,velocity){
  // The manifest arrays are immutable. Reuse the ranked pool without
  // skipping any draws from the per-layer shuffle bag.
  let cache=this.lookups.get(regions);
  const note=midi*128+velocity;
  const cacheable=Number.isInteger(midi)&&Number.isInteger(velocity)&&velocity>=0&&velocity<128;
  let pool=cacheable&&cache?.get(note);
  if(!pool){
   pool=regionPool(regions,midi,velocity);
   if(cacheable){
    if(!cache){cache=new Map();this.lookups.set(regions,cache);}
    if(cache.size>=4096)cache.clear();
    cache.set(note,pool);
   }
  }
  const first=pool[0];
  if(pool.length===1)return first;
  const key=part+':'+first.root+':'+first.velocity+':'+pool.map(r=>r.file).join('|');
  let state=this.cycles.get(key);
  if(!state){state={round:0,bag:[],last:null};this.cycles.set(key,state);}
  if(!state.bag.length){
   const r=rngFor(this.seed,key,state.round++),bag=[...pool];
   for(let i=bag.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
   if(bag.length>1&&bag[0].file===state.last)[bag[0],bag[1]]=[bag[1],bag[0]];
   state.bag=bag;
  }
  const selected=state.bag.shift();state.last=selected.file;return selected;
 }
 reset(){this.cycles.clear();}
}
