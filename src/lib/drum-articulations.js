import {rngFor,bandConfig,clamp} from './band-config.js';

// Keep authored notes, pulse and dynamics; choose a playing technique per note.
// Unsupported techniques resolve to the selected kit's ordinary recording.
export function articulateDrums(plan,bar,c=bandConfig(),options={},state={}){
 const d=c.drumArticulation,crashes=clamp(options.drumsCrashes??.25,0,1);
 const canCrash=bar.absolute>0&&bar.absolute-(state.lastCrash??-99)>=2;
 const r=rngFor(bar.roleSeeds?.drums??bar.phraseSeed,'drum-touch',bar.absolute);
 const jazz=['swing','waltz'].includes(bar.family),electric=['rock','funk','shuffle'].includes(bar.family);
 const toms=plan.events.filter(e=>e.instrument==='tom').sort((a,b)=>a.at-b.at);
 const events=plan.events.map(e=>{
  let articulation;
  if(e.instrument==='snare'){
   if(bar.family==='ballad'&&e.intent==='ghost')articulation='snareBrush';
   else if(e.intent==='ghost')articulation=r()<(jazz?d.jazzGhostEdgeChance:d.ghostEdgeChance)?'snareEdge':'snare';
   else if(electric&&e.velocity>=d.rimshotMinVelocity&&r()<d.rimshotChance)articulation='snareRimshot';
   else if(jazz&&e.intent!=='fill'&&e.velocity<d.jazzEdgeMaxVelocity&&r()<d.jazzEdgeChance)articulation='snareEdge';
  }else if(e.instrument==='tom'){
   const i=toms.indexOf(e),progress=toms.length<=1?.8:i/(toms.length-1);
   articulation=progress<.34?'tomHigh':progress<.67?'tomMid':'tomLow';
  }else if(e.instrument==='hat'&&e.intent==='time'&&!Number.isInteger(e.at)&&electric&&bar.energy>d.looseHatMinEnergy&&r()<d.looseHatChance)articulation='looseHat';
  else if(e.instrument==='ride'&&e.at===0&&bar.isSection&&canCrash&&bar.energy>d.crashMinEnergy&&r()<Math.min(1,d.crashChance*crashes/.25))articulation='crash';
  return articulation?{...e,articulation}:e;
 });
 // The default keeps the existing section accents. Higher settings also let
 // the drummer punctuate phrase lifts and resolve fills, using a separate
 // random stream so other playing techniques stay unchanged.
 const extra=clamp((crashes-.25)/.75,0,1),energy=bar.energy??.5;
 if(extra>0&&canCrash&&!plan.drumBreak&&!events.some(e=>e.articulation==='crash')){
  const resolution=state.crashAfterFill===bar.absolute;
  const structural=bar.isSection||resolution||bar.phraseBar===0;
  const lift=bar.phraseBar===2||bar.phraseEnd;
  const style=bar.family==='ballad'?.4:['bossa','latin','afro'].includes(bar.family)?.65:1;
  const chance=extra*style*(structural?.3+.6*energy:.1+.45*energy);
  const draw=rngFor(bar.roleSeeds?.drums??bar.phraseSeed,'crash-accent',bar.absolute)();
  if((structural||lift)&&energy>.45&&draw<chance){
   const at=structural?0:Math.floor(bar.beats/2);
   const cymbal=events.findIndex(e=>['ride','rideBell','hat','openHat'].includes(e.instrument)&&e.at===at);
   // Replace a cymbal stroke rather than doubling it; the pulse stays intact.
   if(cymbal>=0)events[cymbal]={...events[cymbal],articulation:'crash',velocity:Math.max(events[cymbal].velocity,Math.round(66+energy*20))};
  }
 }
 if(events.some(e=>e.articulation==='crash'))state.lastCrash=bar.absolute;
 state.crashAfterFill=plan.fill&&!plan.drumBreak?bar.absolute+1:-1;
 return {...plan,events};
}

export const DRUM_EXTRAS={
 rusty:{snareEdge:'rustySnareEdge',snareRimshot:'rustySnareRimshot',snareBrush:'rustySnareBrush',looseHat:'rustyLooseHat',tomHigh:'rustyTomHigh',tomMid:'rustyTomMid',tomLow:'rustyTomLow',crash:'rustyCrash'},
 virtuosity:{snareEdge:'jazzSnareEdge',snareRimshot:'jazzSnareRimshot',snareBrush:'jazzSnareBrush',looseHat:'jazzLooseHat',tomHigh:'jazzTomHigh',tomMid:'jazzTomMid',tomLow:'jazzTomLow',crash:'jazzCrash'}
};
