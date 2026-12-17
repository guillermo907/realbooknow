import {regionPool} from './sample-selection.js';
import {SAMPLE_MAP} from './sample-map.js';
import {StudioTrio} from './studio.js';
import {renderEvent} from './performance.js';
import {BAND_DEFAULTS} from './band-config.js';

// Trace the real renderer without creating Web Audio nodes or consuming a
// shuffle bag. Keep every take of every used layer for seeks and repeats.
export function songFiles(bank,settings,events){
 const files=new Set(),seen=new Set();
 function sample(instrument,midi,velocity){
  const map=SAMPLE_MAP[instrument];
  const part=bank.instruments[map.sample]?map.sample:map.fallback;
  const key=part+':'+midi+':'+velocity;
  if(seen.has(key))return;
  seen.add(key);
  for(const region of regionPool(bank.instruments[part],midi,velocity))files.add(region.file);
 }
 const trace={
  bank,settings:{...settings,rhythmSectionOnly:false},config:BAND_DEFAULTS,filters:{},sample,
  tone:StudioTrio.prototype.tone,
  drum(...args){if(args[0]!=='keynote')StudioTrio.prototype.drum.apply(this,args);},
  bassDeadNote(midi){sample('bass',midi,38);}
 };
 for(const event of events)renderEvent(trace,event,event.time);
 return files;
}

// Yield between phrases on slower CPUs. Large sets keep the streaming planner.
export async function completeTake(session,cancelled){
 let until=performance.now()+8;
 while(session.nextBar<session.bars.length){
  if(cancelled())return null;
  session.planNext();
  if(performance.now()>=until&&session.nextBar<session.bars.length){
   await new Promise(resolve=>setTimeout(resolve,0));
   until=performance.now()+8;
  }
 }
 return cancelled()?null:session.snapshot();
}
