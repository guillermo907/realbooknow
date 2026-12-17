import {songFiles,completeTake} from './song-samples.js';
import {retainInstruments,studioBudget} from './studio-resources.js';
import {instrumentsReady} from './instrument-library.js';
import {matchStyleBand} from './style-band.js';
import {matchBandLoudness} from './band-loudness.js';
import {PhraseSession,planPerformance,createPerformanceSession,renderEvent,devPerformance} from './performance.js';
import {StudioTrio,loadStudio,loadInstrumentParts} from './studio.js';
import {bandConfig} from './band-config.js';
import {pitch} from './chords.js';

const EMPTY={state:'stopped',measure:-1,chord:-1,beat:0,chorus:0,tempo:120,transpose:0,progress:0,error:null,loaded:0,total:0};
const musicalKeys=['choruses','practiceTempo','practiceTranspose','takeSeed','bandTuning','looseness','intensity','bassFeel','swingOverride','bandVersion','metronome','countIn','performanceMode','phraseSeeds','aliveness','rhythmSectionOnly','bassActivity','pianoActivity','drumsActivity','bassVariation','pianoVariation','drumsVariation','drumsBreaks','bassGhosts','bassGhostVariety','bassExpression','pianoExpression','pianoAttack','drumsExpression','bassTone','keepBandInstruments','drumsCrashes'];
const instrumentKeys=['bassTone','tone','pianoSound','drumKit'];
const planKeys=[...new Set([...musicalKeys,...instrumentKeys,'click'])];
const maxPreparedBars=256;
const different=(a,b,keys)=>keys.some(k=>a[k]!==b[k]&&JSON.stringify(a[k])!==JSON.stringify(b[k]));
export class PracticeEngine {
 constructor(){this.snapshot=EMPTY;this.listeners=new Set();this.settings={};this.timeline=[];this.queue=[];this.cursor=0;this.timer=null;this.generation=0;this.cache=new Map();this.diagnostics={scheduled:0,maxLateMs:0};}
 subscribe=fn=>{this.listeners.add(fn);return()=>this.listeners.delete(fn);};getSnapshot=()=>this.snapshot;
 emit(patch){this.snapshot={...this.snapshot,...patch};for(const fn of this.listeners)fn();}
 // Keep the full half-beat timeline for progress, but publish stable
 // snapshots for the larger controls and for the chart position.
 getTransport=()=>{
  const p=this.snapshot,old=this.transport;
  if(!old||p.state!==old.state||p.error!==old.error||p.measure!==old.measure||
   p.chorus!==old.chorus||p.tempo!==old.tempo||p.loaded!==old.loaded||p.total!==old.total)this.transport=p;
  return this.transport;
 };
 getMarker=()=>{
  const p=this.snapshot,old=this.marker;
  if(!old||p.state!==old.state||p.measure!==old.measure||p.chord!==old.chord||
   p.barId!==old.barId||p.chorus!==old.chorus||p.beat===0&&p.state==='playing'&&old!==p)this.marker=p;
  return this.marker;
 };
 getPlan(song,settings,range=null,start=0){const opts={...settings,range,start},key=JSON.stringify([song.chart,song.style,song.tempo,song.transpose,opts]);if(!this.cache.has(key)){if(this.cache.size>4)this.cache.delete(this.cache.keys().next().value);this.cache.set(key,planPerformance(song,song.style,opts,settings.takeSeed));}return this.cache.get(key);}
 // Prepare only recordings the chart can play. No sound or autoplay permission
 // is needed here. Play always resumes the context in the gesture handler.
 async preload(song,settings,range=null,start=0,obsolete=()=>false){
  if(this.timer||this.recorder?.state==='recording'||!['stopped','completed'].includes(this.snapshot.state))return;
  this.prepared=null;
  const token=this.previewToken=Symbol();
  const cancelled=()=>this.previewToken!==token||obsolete()||!!this.timer;
  const opts={...matchStyleBand(settings,song.style,song.meter),range,start};
  const session=new PhraseSession(song,song.style,opts,opts.takeSeed,null,true);
  const plan=session.bars.length<=maxPreparedBars?await completeTake(session,cancelled):null;
  if(cancelled())return;
  if(plan&&session.mode==='fixed')this.prepared=session;
  this.ctx??=new AudioContext({latencyHint:'interactive'});
  await loadStudio(this.ctx,null,opts,{
   cancelled,warm:!plan,
   select:plan?bank=>{
    const files=songFiles(bank,opts,plan.events);
    // Browsing many charts must not accumulate a complete sample library.
    for(const file of bank.buffers.keys())if(!files.has(file))bank.buffers.delete(file);
    return files;
   }:undefined
  });
 }
 async ready(settings,onProgress,cancelled=()=>false,request=null){
  this.previewToken=null;
  this.ctx??=new AudioContext({latencyHint:'interactive'});
  await this.ctx.resume();
  if(cancelled())return;
  this.settings={...this.settings,...settings};
  if(this.synth&&!this.timer)retainInstruments(this.synth.bank,this.settings);
  while(!cancelled()){
   const current=this.settings;
   const session=request&&createPerformanceSession(request.song,request.song.style,
    {...current,range:request.range,start:request.start},current.takeSeed,this.prepared);
   this.prepared=null;
   const optimized=session&&session.bars.length<=maxPreparedBars;
   const stale=()=>cancelled()||different(current,this.settings,planKeys);
   const plan=optimized?await completeTake(session,stale):null;
   if(stale())continue;
   let files;
   const bank=await loadStudio(this.ctx,onProgress,current,{cancelled:stale,
    select:plan?bank=>(files=songFiles(bank,current,plan.events)):undefined});
   if(stale())continue;
   if(files){
    for(const file of files)if(!bank.buffers.has(file))throw Error('Missing recording '+file);
    if(Number.isFinite(studioBudget().warmBytes))for(const file of bank.buffers.keys())if(!files.has(file))bank.buffers.delete(file);
   }else if(!instrumentsReady(bank,current))throw Error('Incomplete instrument set');
   if(!this.synth)this.synth=new StudioTrio(this.ctx,this.settings,bank);
   else this.synth.update(this.settings);
   retainInstruments(bank,this.synth.settings,this.settings);
   return {session,plan};
  }
 }
 scheduleTrim(){
  clearTimeout(this.trimTimer);
  this.trimTimer=setTimeout(()=>{
   if(this.synth&&this.snapshot.state!=='loading'&&!this.previewToken){
    retainInstruments(this.synth.bank,this.synth.settings,this.settings,...(this.soundChange?[this.soundChange]:[]));
   }
  },600);
  this.trimTimer.unref?.();
 }
 update(settings){
  if(!this.config||settings.bandTuning!==this.settings.bandTuning)this.config=bandConfig(settings.bandTuning);
  const changed=different(settings,this.settings,musicalKeys);
  const paletteChanged=different(settings,this.settings,instrumentKeys);
  this.settings={...this.settings,...settings};const revision=this.instrumentRevision=(this.instrumentRevision||0)+1;
  if(this.selective&&this.synth&&(this.timer||this.snapshot.state==='paused')){
   const old=this.synth.settings;
   this.synth.update({...this.settings,bassTone:old.bassTone,tone:old.tone,pianoSound:old.pianoSound,drumKit:old.drumKit});
   if(changed||paletteChanged)this.prepareChange(!changed&&!this.pending&&!this.changing);
   return;
  }
  if(this.synth){
   if(this.timer){
    const old=this.synth.settings||this.settings;
    this.synth.update({...this.settings,bassTone:old.bassTone,tone:old.tone,pianoSound:old.pianoSound,drumKit:old.drumKit});
    if(['bassTone','tone','pianoSound','drumKit'].some(key=>old[key]!==this.settings[key])){
     const queue=()=>{if(revision!==this.instrumentRevision||!this.timer)return;const offset=this.planOffset||0,b=this.performance?.bars.find(b=>b.seconds+offset+this.epoch>this.ctx.currentTime+this.config.scheduler.lookaheadSeconds);if(b)this.soundChange={time:b.seconds+offset,bassTone:this.settings.bassTone,tone:this.settings.tone,pianoSound:this.settings.pianoSound,drumKit:this.settings.drumKit};};
     this.soundChange=null;
     if(instrumentsReady(this.synth.bank,this.settings))queue();
     else loadInstrumentParts(this.ctx,this.synth.bank,this.settings,undefined,{cancelled:()=>revision!==this.instrumentRevision}).then(queue).finally(()=>this.scheduleTrim()).catch(error=>{if(revision===this.instrumentRevision)this.emit({error:'Selected instrument could not load; the current sound is kept. '+error.message});});
    }else this.soundChange=null;
   }else if(instrumentsReady(this.synth.bank,this.settings)){
    this.synth.update(this.settings);
    this.scheduleTrim();
   }
  }
  if(changed&&this.song&&this.performance)this.prepareChange();
 }

 setSong(song,transpose){if(this.song?.id!==song.id)return;const next={...song,transpose};const changed=next.tempo!==this.song.tempo||next.transpose!==this.song.transpose||next.style!==this.song.style||next.chart!==this.song.chart;this.song=next;if(changed&&this.performance&&(this.timer||this.snapshot.state==='paused'))this.prepareChange();}
 prepareChange(onlySound=false){
  if(!this.timer&&this.snapshot.state!=='paused')return;
  if(this.selective){
   const token=this.changeToken=Symbol();
   this.pending=null;
   this.changing=this.prepareChartChange(token,onlySound).catch(error=>{
    if(token===this.changeToken)this.emit({error:'Selected instrument could not load; the current sound is kept. '+error.message});
   }).finally(()=>{if(token===this.changeToken)this.changing=null;});
   return;
  }
  const horizon=this.ctx.currentTime-this.epoch-(this.planOffset||0)+(this.config?.scheduler.lookaheadSeconds||.12),boundary=this.performance.bars.find(b=>b.seconds>horizon);
  if(!boundary)return;if(this.soundChange)this.soundChange.time=boundary.seconds+(this.planOffset||0);const options={...this.settings,range:this.range,start:this.start||0};
  const session=this.settings.bandVersion==='original'?createPerformanceSession(this.song,this.song.style,options):this.session?this.session.fork(options,boundary.absolute,this.song):createPerformanceSession(this.song,this.song.style,options);
  const plan=session.planUntil(boundary.absolute+session.config.phrase.aheadBars);this.pending={session,plan,queue:this.makeQueue(plan),boundary:boundary.absolute};
 }
 // A tempo, key or instrument edit may introduce different recordings.
 // Keep scheduling the previous take until its replacement is fully decoded.
 async prepareChartChange(token,onlySound){
  const cancelled=()=>this.changeToken!==token||(!this.timer&&this.snapshot.state!=='paused');
  const nextBoundary=()=>{
   const elapsed=this.timer?this.ctx.currentTime-this.epoch-(this.planOffset||0)+this.config.scheduler.lookaheadSeconds:this.pauseTime;
   return this.performance.bars.find(b=>b.seconds>elapsed);
  };
  const boundary=nextBoundary();
  if(!boundary)return;
  const settings=this.settings,options={...settings,range:this.range,start:this.start||0};
  const session=onlySound?this.session:settings.bandVersion==='original'?createPerformanceSession(this.song,this.song.style,options)
   :this.session.fork(options,boundary.absolute,this.song);
  const plan=onlySound?this.performance:await completeTake(session,cancelled);
  if(!plan||cancelled())return;
  await loadInstrumentParts(this.ctx,this.synth.bank,settings,undefined,{
   cancelled,select:bank=>songFiles(bank,settings,plan.events)
  });
  if(cancelled())return;
  const target=nextBoundary();
  if(!target)return;
  const sound=Object.fromEntries(instrumentKeys.map(key=>[key,settings[key]]));
  this.pending={session,plan,queue:this.makeQueue(plan),boundary:target.absolute,sound};
 }
 prepareNext(plan){this.pending={plan,queue:this.makeQueue(plan)};}
 pump(){if(!this.timer||!this.session||this.pending||!this.ctx)return;const elapsed=this.ctx.currentTime-this.epoch-(this.planOffset||0);
 const bars=this.session.bars;
 let lo=0,hi=bars.length;
 while(lo<hi){const mid=(lo+hi)>>>1;if(bars[mid].seconds<=elapsed)lo=mid+1;else hi=mid;}
 const current=bars[lo-1]?.absolute??0;if(this.session.nextBar<this.session.bars.length&&this.session.nextBar-current<=this.config.phrase.refillBars)this.session.planUntil(current+this.config.phrase.aheadBars);if(this.performance.plannedBars===this.session.nextBar)return;this.performance=this.session.snapshot();this.plan=this.performance.bars;const unscheduled=this.queue[this.cursor]?.time;
 const last=this.queue[this.cursor-1]?.time??-1;
 const offset=this.planOffset||0;
 const fresh=this.makeQueue(this.performance,time=>unscheduled===undefined?time+offset>last:time+offset>=unscheduled);
 if(offset)for(const item of fresh)item.time+=offset;
 this.queue.length=this.cursor;
 for(const item of fresh)this.queue.push(item);
 }
 keepTake(){return this.session?{takeSeed:this.session.seed,phraseSeeds:{...this.session.ledger},performanceMode:'fixed'}:{takeSeed:this.settings.takeSeed,performanceMode:'fixed'};}
 makeQueue(plan,include=null){
  const out=[];
  for(const event of plan.events)if(!include||include(event.time))out.push({time:event.time,event});
  for(const b of plan.bars){
   if(b.absolute>=(plan.plannedBars??plan.bars.length))continue;
   for(let beat=0;beat<b.beats;beat+=.5){
    const time=b.seconds+beat*60/b.tempo;
    if(include&&!include(time))continue;
    let chord=0;for(let i=0;i<b.spans.length;i++)if(b.spans[i].beat<=beat)chord=i;out.push({time,highlight:{measure:b.writtenBar,chord,beat,chorus:b.chorus,tempo:b.tempo,transpose:b.transpose,symbol:b.spans[chord]?.symbol,progress:(b.tick+beat*plan.ppq)/plan.totalTicks,barId:b.id}});}}return out.sort((a,b)=>a.time-b.time);}
 async play(song,settings,{range=null,start=0}={}){settings=matchStyleBand(settings,song.style,song.meter);this.stop();const generation=this.generation;this.emit({state:'loading',error:null});let prepared;try{prepared=await this.ready({...settings,keynoteFrequency:(settings.tuning||440)*2**(((pitch(song.key)||0)+60+(song.transpose||0)-69)/12)},p=>{if(generation===this.generation)this.emit(p);},()=>generation!==this.generation,{song,range,start});}catch(e){if(generation!==this.generation)return false;this.emit({state:'error',error:e.message});throw e;}if(generation!==this.generation)return false;settings={...settings,...this.settings};this.song=song;this.range=range;this.start=start;this.session=prepared.session;this.selective=!!prepared.plan;this.performance=prepared.plan||this.session.planUntil(this.session.config.phrase.aheadBars);this.synth.setMatchGain(1);this.plan=this.performance.bars;this.queue=this.makeQueue(this.performance);this.cursor=0;this.timeline=[];this.pending=null;this.planOffset=0;const c=bandConfig(settings.bandTuning);this.config=c;this.epoch=this.ctx.currentTime+c.scheduler.startSeconds;this.nextTime=this.epoch;this.emit({state:this.performance.countTicks?'count-in':'playing',measure:-1,chorus:0,tempo:song.tempo});this.timer=setInterval(()=>this.tick(),c.scheduler.intervalMs);this.phraseTimer=setInterval(()=>this.pump(),c.phrase.pumpMs);this.tick();return true;}
 tick(){if(!this.ctx||!this.timer)return;const c=this.config||bandConfig(this.settings.bandTuning),now=this.ctx.currentTime,horizon=now+c.scheduler.lookaheadSeconds;let safety=0;
  // A fully prepared replacement is swapped only at a future bar boundary.
  if(this.pending){const offset=this.planOffset||0,boundary=this.pending.boundary!==undefined?this.performance.bars[this.pending.boundary]:this.performance.bars.find(b=>b.seconds+offset+this.epoch>horizon);if(boundary){const replacement=this.pending.plan.bars.find(b=>b.id===boundary.id);if(replacement){
   if(this.pending.sound)this.soundChange={...this.pending.sound,time:boundary.seconds+offset};
   const oldEpoch=this.epoch;this.queue=this.queue.filter((x,i)=>i<this.cursor||x.time<boundary.seconds+offset);const fresh=this.pending.queue.filter(x=>x.time>=replacement.seconds);const shift=boundary.seconds+offset-replacement.seconds;this.queue.push(...fresh.map(x=>({...x,time:x.time+shift})));this.performance=this.pending.plan;if(this.pending.session)this.session=this.pending.session;this.synth?.setMatchGain?.(this.abLevels?.[this.settings.bandVersion||'new']??1);this.plan=this.performance.bars;this.planOffset=shift;this.epoch=oldEpoch;}}this.pending=null;}
  while(this.cursor<this.queue.length&&this.queue[this.cursor].time+this.epoch<horizon&&safety++<c.scheduler.safetyEvents){const item=this.queue[this.cursor++],time=item.time+this.epoch;this.nextTime=time;
   if(this.soundChange&&item.time>=this.soundChange.time){const {bassTone,tone,pianoSound,drumKit}=this.soundChange;this.synth.update({...this.synth.settings,bassTone,tone,pianoSound,drumKit},this.epoch+this.soundChange.time);this.soundChange=null;this.scheduleTrim();}
   if(item.event){const late=Math.max(0,(now-time)*1000);this.diagnostics.maxLateMs=Math.max(this.diagnostics.maxLateMs,late);this.diagnostics.scheduled++;if(late>c.scheduler.lateSeconds*1000){this.pause();this.emit({error:'Playback paused after a browser timing interruption.'});return;}renderEvent(this.synth,item.event,time);}
   if(item.highlight?.beat===0&&this.gainPending!==undefined){this.synth?.setMatchGain?.(this.gainPending,time);this.gainPending=undefined;}
   if(item.highlight)this.timeline.push({time,...item.highlight,state:'playing'});
  }
  let latest;while(this.timeline.length&&this.timeline[0].time+(this.settings.latency||0)/1000<=now)latest=this.timeline.shift();if(latest){const {time,...data}=latest;this.emit(data);}
  const endTime=(this.queue.at(-1)?.time||0)+this.epoch;
  if((!this.session||this.session.nextBar>=this.session.bars.length)&&this.cursor>=this.queue.length&&now>endTime+c.scheduler.tailSeconds&&!this.timeline.length){clearInterval(this.timer);clearInterval(this.phraseTimer);this.timer=null;this.synth.silence();this.emit({state:'completed',progress:1});if(this.settings.endBehavior==='loop')this.play(this.song,this.settings,{range:this.range,start:this.start}).catch(e=>this.emit({state:'error',error:e.message}));else if(this.settings.endBehavior==='next')this.onNext?.();}
 }
 pause(){if(!this.timer)return;const b=this.performance?.bars.find(x=>x.id===this.snapshot.barId);this.pauseTime=b?b.seconds+this.snapshot.beat*60/b.tempo:Math.max(0,this.ctx.currentTime-this.epoch-(this.planOffset||0));clearInterval(this.timer);this.timer=null;this.synth.silence();this.timeline=[];this.emit({state:'paused'});}
 async resume(){
  if(this.snapshot.state!=='paused')return;
  const generation=this.generation;
  await this.ctx.resume();
  if(this.selective){
   await this.changing;
  }else if(this.synth&&!instrumentsReady(this.synth.bank,this.settings)){
   await loadInstrumentParts(this.ctx,this.synth.bank,this.settings);
  }
  if(this.snapshot.state==='paused'&&generation===this.generation)this.seekTime(this.pauseTime||0);
 }
 seekTime(seconds){
  const sound=this.pending?.sound||this.soundChange;
  if(this.selective&&sound){
   const palette=Object.fromEntries(instrumentKeys.map(key=>[key,sound[key]]));
   this.synth.update({...this.synth.settings,...palette});
  }
  if(this.pending){this.session=this.pending.session||this.session;this.pending=null;}if(this.session){const index=this.session.bars.findLast(b=>b.seconds<=seconds)?.absolute??0;this.performance=this.session.planUntil(index+this.session.config.phrase.aheadBars);}this.planOffset=0;this.soundChange=null;this.synth?.silence();if(!this.selective&&this.synth&&instrumentsReady(this.synth.bank,this.settings))this.synth.update(this.settings);this.scheduleTrim();this.queue=this.makeQueue(this.performance);this.cursor=this.queue.findIndex(x=>x.time>=seconds);if(this.cursor<0)this.cursor=this.queue.length;this.timeline=[];const c=bandConfig(this.settings.bandTuning);this.epoch=this.ctx.currentTime+c.scheduler.resumeSeconds-seconds;if(this.timer)clearInterval(this.timer);this.emit({state:'playing'});this.timer=setInterval(()=>this.tick(),c.scheduler.intervalMs);this.tick();}
 seek(writtenBar,chorus=this.snapshot.chorus){const b=this.performance?.bars.find(b=>b.writtenBar===writtenBar&&b.chorus===chorus);if(b)this.seekTime(b.seconds);}
 exportIntents(){if(this.session){const plan=this.session.planAll();this.pump();return devPerformance(plan);}return this.performance?devPerformance(this.performance):'';}
 stop(){this.previewToken=null;this.changeToken=null;this.selective=false;this.changing=null;this.instrumentRevision=(this.instrumentRevision||0)+1;this.soundChange=null;clearInterval(this.phraseTimer);this.session=null;clearTimeout(this.matchTimer);this.matchRevision=(this.matchRevision||0)+1;this.gainPending=undefined;this.generation++;if(this.timer)clearInterval(this.timer);this.timer=null;this.pending=null;this.timeline=[];this.synth?.silence();this.emit({...EMPTY,state:'stopped'});}
 async record(){await this.ready(this.settings);const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false}});this.mic=stream;this.recordDestination=this.ctx.createMediaStreamDestination();this.synth.output.connect(this.recordDestination);this.input=this.ctx.createMediaStreamSource(stream);this.input.connect(this.recordDestination);const mime=['audio/mp4','audio/webm;codecs=opus','audio/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!mime){this.finishRecording();throw Error('This browser has no supported recording encoder.');}this.recorder=new MediaRecorder(this.recordDestination.stream,{mimeType:mime});this.chunks=[];this.recorder.ondataavailable=e=>{if(e.data.size)this.chunks.push(e.data);};this.recorder.start();return mime;}
 finishRecording(){return new Promise(resolve=>{if(!this.recorder||this.recorder.state==='inactive'){this.mic?.getTracks().forEach(t=>t.stop());resolve(null);return;}this.recorder.onstop=()=>{this.mic?.getTracks().forEach(t=>t.stop());this.input?.disconnect();try{this.synth.output.disconnect(this.recordDestination);}catch{}const mime=this.recorder.mimeType;resolve({blob:new Blob(this.chunks,{type:mime}),extension:mime.includes('mp4')?'m4a':'webm'});};this.recorder.stop();});}
}
export const engine=new PracticeEngine();
export function wav(buffer){const channels=buffer.numberOfChannels,length=buffer.length,bytes=new ArrayBuffer(44+length*channels*2),v=new DataView(bytes);const str=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));str(0,'RIFF');v.setUint32(4,36+length*channels*2,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,length*channels*2,true);const planes=Array.from({length:channels},(_,c)=>buffer.getChannelData(c));for(let i=0;i<length;i++)for(let c=0;c<channels;c++)v.setInt16(44+(i*channels+c)*2,Math.max(-1,Math.min(1,planes[c][i]))*32767,true);return new Blob([bytes],{type:'audio/wav'});}

export async function renderBacking(song,settings){
 settings=matchStyleBand(settings,song.style,song.meter);
 const performance=planPerformance(song,song.style,settings,settings.takeSeed),c=bandConfig(settings.bandTuning);
 if(performance.duration>c.scheduler.wavMaxSeconds)throw Error('WAV export is limited to ten minutes; reduce choruses.');
 const ctx=new OfflineAudioContext(2,Math.ceil((performance.duration+c.scheduler.tailSeconds)*c.scheduler.sampleRate),c.scheduler.sampleRate),bank=await loadStudio(ctx,undefined,settings,{offline:true}),synth=new StudioTrio(ctx,{...settings,keynoteFrequency:(settings.tuning||440)*2**(((pitch(song.key)||0)+60+(song.transpose||0)-69)/12)},bank);
 try{const match=await matchBandLoudness(song,settings,bank);synth.setMatchGain(match[settings.bandVersion||'new']);for(const e of performance.events)renderEvent(synth,e,c.scheduler.startSeconds+e.time);return wav(await ctx.startRendering());}finally{synth.disconnect();}
}
// Development-only probe; production exposes no global audio internals.
if(typeof window!=='undefined'&&process.env.NODE_ENV!=='production')window.__JAZZBOOK_BAND__={engine,planPerformance,renderBacking,StudioTrio,loadStudio};
