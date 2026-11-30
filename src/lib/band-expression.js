import {clamp,rngFor,swingRatio} from './band-config.js';

// Offsets lead into an existing bass arrival. Sparse lines can fit the longer
// answers; a walking quarter usually has room for a single or a tight double.
const ghostPhrases=[
 {id:'offbeat-pickup',offsets:[-.5],weight:1.5},
 {id:'late-pickup',offsets:[-.25],grid:'sixteenth',weight:1},
 {id:'double-pickup',offsets:[-.5,-.25],grid:'sixteenth',weight:1.5},
 {id:'spaced-double',offsets:[-1,-.5],weight:.8},
 {id:'triplet-double',offsets:[-2/3,-1/3],weight:1,triplet:true},
 {id:'triplet-burst',offsets:[-1,-2/3,-1/3],weight:.6,triplet:true},
 {id:'three-sixteenths',offsets:[-.75,-.5,-.25],grid:'sixteenth',weight:.6},
 {id:'short-long-answer',offsets:[-.75,-.5],grid:'sixteenth',weight:.8},
 {id:'long-short-answer',offsets:[-.75,-.25],grid:'sixteenth',weight:.8},
 {id:'syncopated-answer',offsets:[-1.5,-.75],grid:'sixteenth',weight:.7},
 {id:'syncopated-three',offsets:[-1.25,-.5,-.25],grid:'sixteenth',weight:.4}
];

export function bassGhostNotes(events,bar,options,c,state={}){
 const amount=clamp(options.bassGhosts??.3,0,1);
 if(!events.length||amount<=0||bar.isSection)return events;
 const d=c.expression,activity=clamp(bar.activity?.bass??.5,0,1);
 const r=rngFor(bar.roleSeeds?.bass??bar.phraseSeed,'bass','ghost-pickup',bar.absolute);
 // Keep breaths between statements. Frequency chooses how often a phrase
 // happens; it does not turn every gap into another run of dead notes.
 if(bar.phraseBar%2===0||r()>Math.min(1,amount*(.5+activity)))return events;
 const jazz=['swing','waltz','shuffle'].includes(bar.family),tempo=bar.tempo??120;
 const ratio=jazz?swingRatio(tempo,c,options.swingOverride||0):1,offbeat=ratio/(1+ratio);
 const performed=at=>Math.abs(at%1-.5)<.001?Math.floor(at)+offbeat:at;
 const gridPosition=(at,grid)=>{
  if(!jazz||grid!=='sixteenth')return at;
  const beat=Math.floor(at),fraction=at-beat;
  // Split the long and short halves of a swung beat; the ordinary eighth
  // at .5 is swung by the planner itself.
  if(Math.abs(fraction-.25)<.001)return beat+offbeat/2;
  if(Math.abs(fraction-.75)<.001)return beat+(1+offbeat)/2;
  return at;
 };
 const looseness=options.looseness??c.human.looseness;
 const jitter=2*(c.human.bassMs+c.human.sharedMs+c.human.gmdLimitMs*c.human.gmdTimingMix)*looseness*Math.min(1,120/tempo)/1000;
 const minStrikeGap=(.07+jitter)*tempo/60,ordered=[...events].sort((a,b)=>a.at-b.at),candidates=[];
 const spanAt=at=>bar.spans?.findLast(s=>s.beat<=at+.001);
 for(let index=0;index<ordered.length;index++){
  const previous=ordered[index],following=ordered[index+1],arrival=following?.at??bar.beats;
  if(previous.intent==='ghost'||following?.intent==='ghost'||!following&&bar.hasNext===false)continue;
  for(const phrase of ghostPhrases){
   const positions=phrase.offsets.map(offset=>gridPosition(arrival+offset,phrase.grid));
   const first=performed(positions[0]),last=performed(positions.at(-1)),end=performed(arrival);
   const firstGap=phrase.offsets.length>1?Math.min(d.ghostMinGap,1/3):d.ghostMinGap;
   if(positions[0]<=previous.at||positions.at(-1)>=arrival||first-performed(previous.at)+1e-6<firstGap||end-last<minStrikeGap)continue;
   if(positions.some((at,i)=>at<=0||at>=bar.beats||i>0&&performed(at)-performed(positions[i-1])<minStrikeGap))continue;
   // A rest or harmonic change without a pitched arrival stays a rest.
   if(bar.spans&&positions.some(at=>spanAt(at)!==spanAt(previous.at)||spanAt(at)?.chord?.kind!=='chord'))continue;
   const count=positions.length,complexity=count===1?1:count===2?.45+activity:activity*.8;
   const style=bar.family==='ballad'?(count===1?1.5:.3):phrase.triplet?(jazz?1.5:.5):1;
   const placement=following?1:bar.phraseEnd?1.8:1.3;
   const weight=phrase.weight*complexity*style*placement;
   if(weight>0)candidates.push({phrase,positions,index,weight});
  }
 }
 if(!candidates.length)return events;
 // Choose singles versus subdivisions before phrase memory, so anti-repeat
 // selection cannot accidentally turn most ordinary ghosts into doubles.
 const variety=clamp(options.bassGhostVariety??.3,0,1),singles=candidates.filter(x=>x.positions.length===1),subdivided=candidates.filter(x=>x.positions.length>1);
 const group=r()<variety&&subdivided.length?subdivided:singles.length?singles:[];
 if(!group.length)return events;
 const recent=state.ghostHistory||[],fresh=group.filter(x=>!recent.slice(-2).includes(x.phrase.id));
 const pool=fresh.length?fresh:group;
 let draw=r()*pool.reduce((sum,x)=>sum+x.weight,0);
 const chosen=pool.find(x=>(draw-=x.weight)<=0)||pool.at(-1);
 const {phrase,positions,index}=chosen,result=ordered.map(e=>({...e})),previous=result[index];
 previous.length=Math.min(previous.length,positions[0]-previous.at-d.ghostReleaseGap);
 for(let step=0;step<positions.length;step++){
  const at=positions[step],next=positions[step+1]??ordered[index+1]?.at??bar.beats;
  const accent=positions.length===1?0:step===positions.length-1?2:step===0?-3:-5;
  result.push({...previous,at,length:Math.min(d.ghostLength,(performed(next)-performed(at)-d.ghostReleaseGap)/(1+c.human.lengthSpread*looseness)),
   velocity:clamp(d.ghostVelocity+r()*d.ghostVelocitySpread+accent,1,d.bassGhostCeiling),velocityMax:d.bassGhostCeiling,
   intent:'ghost',gesture:'muted-'+phrase.id,ghostPhrase:phrase.id,ghostPhraseStep:step,ghostPhraseSize:positions.length,
   articulation:'dead-note',release:d.ghostRelease});
 }
 state.ghostHistory=[...recent,phrase.id].slice(-3);
 return result.sort((a,b)=>a.at-b.at);
}
