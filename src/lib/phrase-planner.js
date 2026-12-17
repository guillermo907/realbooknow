import {shapePianoAttack} from './piano-attack.js';
import {articulateDrums} from './drum-articulations.js';
import {shapeDrums} from './drum-dynamics.js';
import {balladBass} from './ballad-band.js';
import {bassGhostNotes} from './band-expression.js';
import {applyDrumBreaks} from './drum-breaks.js';
import {buildPlan} from './plan.js';import {transposeChord,parseChord} from './chords.js';
import {bandConfig,rngFor,swingRatio,clamp} from './band-config.js';import {styles,styleFamily} from './styles/index.js';
import {makeBassState,contourShape,barWaypoint,generateBassBar} from './walking.js';
import {makeCompState,chooseCompBar,voicingPool} from './comping.js';import {makeDrumState,planDrumBar,reactDrums,drumMidi} from './drummer.js';import {humanize} from './band-humanize.js';
export const ACTIVE_ENGINE='phrase-band-v3';
const deepFreeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);for(const v of Object.values(o))deepFreeze(v);}return o;};
const fixedCache=new Map(),liveRegistry=new Map();
const musicalKey=(song,opts,seed)=>JSON.stringify([song.chart,song.style,song.tempo,song.transpose,song.meter,opts.choruses||1,opts.range||null,opts.start||0,opts.practiceTempo||0,opts.practiceTranspose||0,seed,opts.bassFeel||'auto',opts.intensity,opts.looseness,opts.aliveness,opts.swingOverride,opts.bandTuning||{},opts.phraseSeeds||{},opts.countIn,opts.metronome,opts.performanceMode||'fixed',opts.bandVersion||'new',opts.rhythmSectionOnly!==false,opts.bassActivity,opts.pianoActivity,opts.drumsActivity,opts.bassVariation,opts.pianoVariation,opts.drumsVariation,opts.drumsBreaks,opts.bassGhosts,opts.bassGhostVariety,opts.bassExpression,opts.pianoExpression,opts.pianoAttack,opts.drumsExpression,opts.balladPrecision,opts.balladSlaps,opts.bassTone,opts.keepBandInstruments,opts.drumsCrashes]);
function freshSeed(){const a=new Uint32Array(1);if(globalThis.crypto?.getRandomValues){crypto.getRandomValues(a);return a[0];}return Math.floor(Math.random()*4294967295);}
export function initialBandState(c){return {bass:makeBassState(c),comp:makeCompState(),drums:makeDrumState(),energy:c.variation.openingEnergy,lastPhrase:null};}
export class PhraseSession{
 constructor(song,style,options={},seed=options.takeSeed,retained=null,preview=false){this.song=typeof song==='string'?{chart:song,style,tempo:options.tempo||120,key:'C'}:song;this.style=style||this.song.style;this.options={...options};this.config=bandConfig(options.bandTuning);this.seed=seed??this.config.seed;this.mode=options.performanceMode||'fixed';this.ledger={...(options.phraseSeeds||{})};this.events=[];this.fragments=[];this.states=[];this.nextBar=0;this.state=initialBandState(this.config);this.revision=0;this.metrics={phraseTimes:[]};this.countTicks=0;this.prepareBars();
  if(retained){this.events=retained.events.map(e=>({...e}));this.nextBar=retained.nextBar;this.state=structuredClone(retained.state);this.states=retained.states.map(s=>structuredClone(s));for(const [k,v] of Object.entries(retained.ledger))if(!(k in this.ledger))this.ledger[k]=v;this.retainedBars=retained.bars;for(let i=0;i<this.nextBar;i++)this.bars[i]=structuredClone(retained.bars[i]);let tick=this.nextBar?this.bars[this.nextBar-1].tick+this.bars[this.nextBar-1].beats*this.config.ppq:this.countTicks,seconds=this.nextBar?this.bars[this.nextBar-1].seconds+this.bars[this.nextBar-1].beats*60/this.bars[this.nextBar-1].tempo:this.countSeconds;for(let i=this.nextBar;i<this.bars.length;i++){this.bars[i].tick=tick;this.bars[i].seconds=seconds;tick+=this.bars[i].beats*this.config.ppq;seconds+=this.bars[i].beats*60/this.bars[i].tempo;}this.duration=seconds;this.lastVoices=new Map();for(const e of this.events)this.lastVoices.set(e.role==='bass'?'bass':e.role+':'+e.midi,e);}
  if(!preview)this.activate();
 }
 activate(){
  liveRegistry.set(musicalKey(this.song,this.options,this.seed),this);if(liveRegistry.size>this.config.phrase.cacheTakes)liveRegistry.delete(liveRegistry.keys().next().value);
 }
 seedFor(id){if(this.ledger[id]===undefined)this.ledger[id]=this.mode==='live'?freshSeed():Math.floor(rngFor(this.seed,id,'phrase')()*4294967295);return this.ledger[id];}
 prepareBars(){const c=this.config,visits=buildPlan(this.song,{choruses:this.options.choruses||this.song.choruses||1,range:this.options.range||null,start:this.options.start||0});if(!visits.length)throw Error('There are no playable bars.');const count=this.options.countIn==='auto'?(this.song.tempo>140?2:1):Number(this.options.countIn)||0;this.countTicks=Math.round(count*visits[0].beats*c.ppq);this.countSeconds=this.countTicks/c.ppq*60/this.song.tempo;let tick=this.countTicks,seconds=this.countSeconds,section='A',instance=-1,sectionBar=0,last=visits[0].priorSymbol||null;
 this.bars=visits.map((v,i)=>{const isSection=i===0||v.chorus!==visits[i-1].chorus||!!v.measure.section||v.index!==visits[i-1].index+1;if(isSection){instance++;section=v.measure.section||section;sectionBar=0;}const transpose=(this.song.transpose||0)+v.chorus*(this.options.practiceTranspose||0),tempo=clamp(this.song.tempo+v.chorus*(this.options.practiceTempo||0),c.tempoMin,c.tempoMax),spans=v.events.map(e=>{if(e.type==='nc')last=null;else if(e.symbol)last=e.symbol;const symbol=last?transposeChord(last,transpose,'C','sharps'):null;return {...e,symbol,chord:symbol?parseChord(symbol):null};});const b={id:`${i}:${v.index}:${v.chorus}`,absolute:i,writtenBar:v.index,chorus:v.chorus,section,sectionInstance:instance,sectionBar:sectionBar++,isSection,meter:v.meter,beats:v.beats,tick,seconds,tempo,transpose,spans,family:styleFamily(this.style,v.meter),style:this.style,engine:ACTIVE_ENGINE};tick+=Math.round(v.beats*c.ppq);seconds+=v.beats*60/tempo;return b;});
 let previousShape=null;
 for(let i=0;i<this.bars.length;i++){const b=this.bars[i],prev=this.bars[i-1],next=this.bars[i+1];b.hasNext=!!next;b.harmonicStart=!prev||prev.spans.at(-1)?.symbol!==b.spans[0]?.symbol;b.harmonicEnd=!next||b.spans.at(-1)?.symbol!==next.spans[0]?.symbol;b.sectionEnd=!next||next.isSection;b.phraseEnd=b.sectionEnd||(b.sectionBar+1)%c.phrase.bars===0;b.phraseBar=b.sectionBar%c.phrase.bars;b.phraseId=`${b.chorus}:${b.sectionInstance}:${Math.floor(b.sectionBar/c.phrase.bars)}`;b.phraseSeed=this.seedFor(b.phraseId);b.activity={bass:this.options.bassActivity??.5,comp:this.options.pianoActivity??.5,drums:this.options.drumsActivity??.5};b.roleSeeds={};for(const [role,setting] of [['bass','bassVariation'],['comp','pianoVariation'],['drums','drumsVariation']]){const v=this.options[setting]??1;b.roleSeeds[role]=v>=1?b.phraseSeed:Math.floor(rngFor(this.seed,role,'variation',Math.floor(b.absolute/c.phrase.bars*v))()*4294967295);}b.phraseArc=c.piano.arcTypes[Math.floor(rngFor(b.phraseSeed,'comp','arc')()*c.piano.arcTypes.length)];
 let start=i,end=i;while(start>0&&this.bars[start-1].spans.at(-1)?.symbol===b.spans[0]?.symbol&&this.bars[start-1].chorus===b.chorus)start--;while(end+1<this.bars.length&&this.bars[end+1].spans[0]?.symbol===b.spans[0]?.symbol&&this.bars[end+1].chorus===b.chorus)end++;b.spanLength=end-start+1;b.spanBar=i-start;b.sustainEndTick=this.bars[end].tick+this.bars[end].beats*c.ppq;
 const shapeState={shapes:previousShape?[previousShape]:[]};if(b.phraseBar===0){b.contour=contourShape(shapeState,Math.floor(i/c.phrase.bars),rngFor(b.phraseSeed,'bass','shape'),c);previousShape=b.contour.name;}else b.contour=this.bars[i-1].contour;
 b.waypoint=barWaypoint(b,next,b.contour,b.phraseBar,this.state.bass,c);b.anticipated=i>0&&b.harmonicStart&&rngFor(this.seed,'comp','anticipation',i)()<c.piano.pushProbability;const dr=rngFor(this.seed,'bass','deviation',b.chorus,b.sectionInstance,Math.floor(b.sectionBar/c.walking.deviationWindowBars));b.deviationSlot=dr()<Math.min(1,c.walking.deviationProbability*2)?2+Math.floor(dr()*4):-1;b.supportState=(b.chorus+instance)%c.drums.supportStates;
 }this.duration=seconds;
 for(let t=0;t<this.countTicks;t+=c.ppq)this.events.push({role:'click',instrument:'click',midi:37,authoredTick:t,performedTick:t,duration:c.ppq/16,velocity:80,barId:'count-in',intent:'countIn',gesture:'clock',shape:'clock',seed:this.seed,time:t/c.ppq*60/this.song.tempo,seconds:60/this.song.tempo/16,engine:ACTIVE_ENGINE});
 }
 timeAt(tick){if(tick<this.countTicks)return tick/this.config.ppq*60/this.song.tempo;let lo=0,hi=this.bars.length-1;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(this.bars[mid].tick<=tick)lo=mid;else hi=mid-1;}const b=this.bars[lo];return b.seconds+(tick-b.tick)/this.config.ppq*60/b.tempo;}
 emit(raw,bar){const c=this.config,authored=bar.tick+Math.round(raw.at*c.ppq),duration=Math.max(1,Math.round(raw.length*c.ppq)),r=rngFor(bar.phraseSeed,raw.role,'expression',bar.absolute,raw.attackId??raw.at,raw.role==='comp'?'cluster':raw.midi),shared=(rngFor(bar.phraseSeed,'pulse',bar.absolute,Math.floor(raw.at))()*2-1)*c.human.sharedMs;let e={...raw,position:raw.at,authoredTick:authored,performedTick:authored,duration,barId:bar.id,phraseId:bar.phraseId,section:bar.section,sectionInstance:bar.sectionInstance,chorus:bar.chorus,seed:bar.phraseSeed,engine:ACTIVE_ENGINE};e=humanize(e,e.instrument,bar.family,r,{config:c,tempo:bar.tempo,looseness:this.options.looseness??c.human.looseness,sharedMs:shared,phraseBar:bar.phraseBar,expression:this.options[raw.role==='comp'?'pianoExpression':raw.role+'Expression']??.65});
 e=shapePianoAttack(e,bar,this.options,c);
 // Export the actual crash articulation while retaining the pulse instrument
 // for recorded-kit playback and fallback when an extra sample is absent.
 if(raw.role==='drums'&&raw.articulation==='crash')e.midi=49;
 const ratio=['swing','waltz','shuffle'].includes(bar.family)?swingRatio(bar.tempo,c,this.options.swingOverride||0):1;if(Math.abs(raw.at%1-.5)<.001)e.performedTick+=Math.round((ratio/(1+ratio)-.5)*c.ppq);
 if(raw.role==='comp'){const swung=authored+(Math.abs(raw.at%1-.5)<.001?Math.round((ratio/(1+ratio)-.5)*c.ppq):0),ms=(e.performedTick-swung)*60000/bar.tempo/c.ppq;e.performedTick=swung+Math.round(clamp(ms,c.piano.behindMinMs,c.piano.behindMaxMs)*bar.tempo*c.ppq/60000)+Math.round((raw.rollOffsetMs||0)*bar.tempo*c.ppq/60000);}
 e.performedTick=Math.max(0,e.performedTick);if(raw.role==='bass'&&raw.length<1.1)e.duration=clamp(e.duration,Math.round(Math.min(raw.length,c.walking.noteMin)*c.ppq),Math.round(Math.min(raw.length,c.walking.noteMax)*c.ppq));
 if(['bass','comp','harmony'].includes(raw.role)){const at=raw.at,spanEnd=raw.intent==='anticipation'?bar.beats+(this.bars[bar.absolute+1]?.spans[1]?.beat??this.bars[bar.absolute+1]?.beats??0):bar.spans.find(s=>s.beat>at+.001)?.beat??bar.beats;const limit=raw.role==='comp'&&bar.spans.length===1&&raw.intent!=='anticipation'?bar.sustainEndTick:bar.tick+Math.round(spanEnd*c.ppq);e.duration=Math.max(1,Math.min(e.duration,limit-e.performedTick-c.human.retriggerGapTicks));}
 const key=raw.role==='bass'?'bass':raw.role+':'+raw.midi,prev=this.lastVoices?.get(key);this.lastVoices??=new Map();if(prev&&prev.performedTick+prev.duration>=e.performedTick){prev.duration=Math.max(1,e.performedTick-prev.performedTick-c.human.retriggerGapTicks);prev.seconds=this.timeAt(prev.performedTick+prev.duration)-prev.time;}if(prev&&e.performedTick<=prev.performedTick)e.performedTick=prev.performedTick+c.human.retriggerGapTicks;this.lastVoices.set(key,e);e.time=this.timeAt(e.performedTick);e.seconds=this.timeAt(e.performedTick+e.duration)-e.time;this.events.push(e);return e;
 }
 planNext(){if(this.nextBar>=this.bars.length)return null;const started=performance.now(),start=this.nextBar,c=this.config;let end=start+1;while(end<this.bars.length&&end-start<c.phrase.bars&&!this.bars[end].isSection&&this.bars[end].phraseId===this.bars[start].phraseId)end++;
 const beginEvent=this.events.length;
 for(let i=start;i<end;i++){const b=this.bars[i],next=this.bars[i+1],future=this.bars[i+c.walking.lookahead],rng=role=>rngFor(b.roleSeeds[role]??b.phraseSeed,role,'decision',b.absolute);const form=.15+.4*b.chorus/Math.max(1,(this.options.choruses||1)-1)+.15*b.phraseBar/4;this.state.energy=clamp(this.state.energy+(rng('energy')()*2-1)*c.phrase.energyStep,.15,1);b.energy=clamp(form+this.state.energy*.45+((this.options.intensity??.5)-.5),.1,1);b.supportState=(b.chorus+b.section.charCodeAt(0))%c.drums.supportStates;
 let drums=planDrumBar(b,this.state.drums,this.options,rng('drums'),c),bass=generateBassBar(b,next,future,this.state.bass,b.contour,b.waypoint,next?.waypoint??b.waypoint,this.options,rng('bass'),c),piano=chooseCompBar(b,next,this.state.comp,drums,styles[b.family],this.options,rng('comp'),c,bass.events[0]?.midi);reactDrums(drums,b,this.options.rhythmSectionOnly!==false?[]:piano.attacks.map(a=>a.at),rng('drum-answer'),c);drums=shapeDrums(drums,b,this.options,c);drums=applyDrumBreaks(drums,b,this.state.drums,this.options,c);drums=articulateDrums(drums,b,c,this.options,this.state.drums);b.drumBreak=drums.drumBreak;
 b.bassMode=bass.mode;b.deviation=bass.deviation;b.bassShape=bass.shape;b.compGesture=piano.gesture;b.drumEnergy=drums.energy;b.drumDynamic=drums.dynamic;b.drumGesture='pulse-'+drums.index;b.attacks=piano.attacks;b.fill=drums.fill;
 for(const raw of [...balladBass(bassGhostNotes(bass.events,b,this.options,c,this.state.bass),b,this.options,c),...piano.events,...drums.events])this.emit(raw,b);for(const span of b.spans){if(!span.chord||span.chord.kind!=='chord')continue;const v=voicingPool(span.chord,[],.5,c)[0];for(const midi of v?.notes||[])this.emit({role:'harmony',instrument:'piano',midi,at:span.beat,length:span.duration??(b.spans.find(s=>s.beat>span.beat)?.beat??b.beats)-span.beat-.03,velocity:55,intent:'reference-harmony',gesture:'harmony',shape:'hold'},b);}
 if(this.options.metronome)for(let beat=0;beat<b.beats;beat++)this.events.push({role:'click',instrument:'click',midi:37,authoredTick:b.tick+beat*c.ppq,performedTick:b.tick+beat*c.ppq,duration:c.ppq/16,velocity:80,barId:b.id,intent:'metronome',gesture:'clock',shape:'clock',seed:b.phraseSeed,time:b.seconds+beat*60/b.tempo,seconds:60/b.tempo/16,engine:ACTIVE_ENGINE});
 if(drums.relaxBand??drums.fill)this.state.energy=Math.max(.1,this.state.energy-c.phrase.afterFillRelax);this.states[i]=structuredClone(this.state);
 }this.nextBar=end;this.revision++;const elapsed=performance.now()-started;this.metrics.phraseTimes.push(elapsed);const fragment=deepFreeze({id:this.bars[start].phraseId,startBar:start,endBar:end,seed:this.bars[start].phraseSeed,events:this.events.slice(beginEvent).map(e=>({...e})),stateAfter:structuredClone(this.state),planningMs:elapsed});this.fragments.push(fragment);return fragment;
 }
 planUntil(bar){while(this.nextBar<Math.min(this.bars.length,bar))this.planNext();return this.snapshot();}
 planAll(){return this.planUntil(this.bars.length);}
 snapshot(){if(this.cachedSnapshot&&this.cachedRevision===this.revision)return this.cachedSnapshot;this.cachedRevision=this.revision;
 // Only newly planned bars acquire performance metadata. A later attack
 // can still shorten an earlier note, so compare its release before reuse.
 const previous=this.cachedSnapshot;
 const bars=this.bars.map((b,i)=>previous&&(i<previous.plannedBars||i>=this.nextBar)
  ?previous.bars[i]:structuredClone(b));
 this.eventCopies??=[];
 const events=this.events.map((event,i)=>{
  const old=this.eventCopies[i];
  if(old&&old.duration===event.duration&&old.seconds===event.seconds)return old;
  return this.eventCopies[i]={...event};
 });
 return this.cachedSnapshot=deepFreeze({version:3,engine:ACTIVE_ENGINE,mode:this.mode,ppq:this.config.ppq,seed:this.seed,phraseSeeds:{...this.ledger},style:this.style,options:{bassFeel:this.options.bassFeel||'auto',bandVersion:this.options.bandVersion||'new'},bars,events:events.sort((a,b)=>a.performedTick-b.performedTick||a.midi-b.midi),duration:this.duration,totalTicks:Math.round(this.bars.at(-1).tick+this.bars.at(-1).beats*this.config.ppq),countTicks:this.countTicks,plannedBars:this.nextBar,metrics:{phraseTimes:[...this.metrics.phraseTimes]}});}
 fork(options,fromBar,song=this.song){
 const prefix=this.bars.slice(0,fromBar);
 const phrases=new Set(prefix.map(b=>b.phraseId));
 const positions=new Map(this.bars.map((b,i)=>[b.id,i]));
 const retained={nextBar:fromBar,state:fromBar?this.states[fromBar-1]:initialBandState(this.config),states:this.states.slice(0,fromBar),ledger:Object.fromEntries(Object.entries(this.ledger).filter(([id])=>phrases.has(id))),bars:this.bars,events:this.events.filter(e=>{const i=positions.get(e.barId)??-1;return e.barId==='count-in'||i<fromBar;})};return new PhraseSession(song,song.style||this.style,options,options.takeSeed??this.seed,retained);}
}
const takeReference=new Map();
function reference(song,style,options,seed){const key=JSON.stringify([song.chart,style||song.style,song.tempo,song.transpose]);if(!takeReference.has(key)){if(takeReference.size>=8)takeReference.delete(takeReference.keys().next().value);takeReference.set(key,{options:structuredClone(options),seed});}const saved=takeReference.get(key);return options.bandVersion==='original'?{...saved,options:{...saved.options,range:options.range,start:options.start,choruses:options.choruses,bandVersion:'original',performanceMode:'fixed'}}:{options,seed};}
export function createPerformanceSession(song,style,options={},seed=options.takeSeed,prepared=null){
 if(typeof song==='string')song={chart:song,style,tempo:options.tempo||120};
 const take=reference(song,style,options,seed);
 if(prepared&&prepared.mode==='fixed'&&take.options.bandVersion!=='original'&&
    prepared.song.key===song.key&&prepared.song.id===song.id&&prepared.style===style&&
    prepared.options.click===take.options.click&&
    musicalKey(prepared.song,prepared.options,prepared.seed)===musicalKey(song,take.options,take.seed??prepared.config.seed)){
  prepared.activate();
  return prepared;
 }
 return new PhraseSession(song,style,take.options,take.seed);
}
export function planPerformance(song,style,options={},seed=options.takeSeed){if(typeof song==='string')song={chart:song,style,tempo:options.tempo||120};const take=reference(song,style,options,seed),key=musicalKey(song,take.options,take.seed);const active=liveRegistry.get(key);if(active)return active.planAll();if(!fixedCache.has(key)){if(fixedCache.size>=8)fixedCache.delete(fixedCache.keys().next().value);fixedCache.set(key,new PhraseSession(song,style,take.options,take.seed).planAll());}return fixedCache.get(key);}
export function devPerformance(plan){return JSON.stringify(plan,null,2);}
export function renderEvent(synth,e,time){if(e.role==='drums')synth.drum(e.instrument,time,1,e.velocity,e);else if(e.role==='click')synth.drum(e.instrument,time,e.level??.6,e.velocity);else synth.tone(e.midi,time,e.seconds,e.role==='bass'?'bass':e.role==='harmony'?'harmony':'chords',1,e.velocity,e.release,e.role==='bass'?{ghost:e.intent==='ghost',slap:e.articulation==='slap',bassSound:e.bassSound}:undefined);}
export const voicingCandidates=(ch,prev,energy,c)=>voicingPool(ch,prev,energy,c).map(v=>v.notes);
