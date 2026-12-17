import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {samples} from '../src/lib/samples.js';
import {defaultSettings} from '../src/store/themes.js';
import {PracticeEngine} from '../src/lib/audio.js';
import {createPerformanceSession,renderEvent} from '../src/lib/performance.js';
import {StudioTrio} from '../src/lib/studio.js';
import {songFiles} from '../src/lib/song-samples.js';
import {matchStyleBand} from '../src/lib/style-band.js';
function audioProbe(){
 const nodes=[],sources=[],param=()=>({value:0,calls:[],setValueAtTime(...x){this.calls.push(['set',...x]);},linearRampToValueAtTime(...x){this.calls.push(['linear',...x]);},exponentialRampToValueAtTime(...x){this.calls.push(['exp',...x]);},setTargetAtTime(...x){this.calls.push(['target',...x]);},cancelScheduledValues(){}});
 const node=()=>{const n={connections:[],connect(target){this.connections.push(target);},disconnect(){},gain:param(),frequency:param(),delayTime:param(),Q:param(),pan:param(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()};nodes.push(n);return n;};
 const ctx={currentTime:0,sampleRate:1000,destination:node(),createGain:node,createDelay:node,createOscillator(){return {...node(),start(){},stop(){}};},createBiquadFilter:node,createStereoPanner:node,createDynamicsCompressor:node,createConvolver:node,createBuffer(channels,length,rate){const data=Array.from({length:channels},()=>new Float32Array(length));return {duration:length/rate,numberOfChannels:channels,sampleRate:rate,getChannelData:i=>data[i]};},createBufferSource(){const n={...node(),playbackRate:{value:1},start(t){this.started=t;},stop(t){this.stopped=t;}};sources.push(n);return n;}};
 return {ctx,nodes,sources};
}
const instruments=Object.assign({},...[1,2].map(v=>JSON.parse(readFileSync('public/audio/studio-v'+v+'/manifest.json')).instruments));
const song={...samples[0],transpose:0};
const options=matchStyleBand(defaultSettings,song.style,song.meter);

test('all recorded sounds, dynamics, count-ins and takes render from just the selected files',()=>{
 for(const [i,pianoSound] of ['grand','yamaha','steinway','grand'].entries()){
  const settings={...options,pianoSound,drumKit:i%2?'rusty':'virtuosity',bassTone:['acoustic','jazz','studioElectric','picked'][i],
   countIn:'2',click:i%2?'Keynote':'Rim',metronome:true,bassGhosts:1,drumsCrashes:1,practiceTranspose:5,practiceTempo:3,choruses:2};
  const plan=createPerformanceSession(song,song.style,settings).planAll();
  const {ctx}=audioProbe(),buffer=ctx.createBuffer(2,4000,1000);
  const files=songFiles({instruments},settings,plan.events);
  const bank={instruments,buffers:new Map([...files].map(file=>[file,buffer]))};
  const synth=new StudioTrio(ctx,settings,bank);
  for(const event of plan.events)renderEvent(synth,event,event.time);
  synth.silence();
  for(const event of plan.events.slice(70))renderEvent(synth,event,event.time);
  synth.disconnect();
 }
});

test('preparing a real chart fetches a subset, Play and resume require no more recordings',async t=>{
 const oldFetch=globalThis.fetch;
 const engine=new PracticeEngine(),{ctx}=audioProbe();
 let requests=0,bytes=0,decodes=0;
 ctx.resume=async()=>{};
 ctx.decodeAudioData=async()=>{decodes++;return ctx.createBuffer(2,1000,1000);};
 engine.ctx=ctx;
 t.after(()=>{engine.stop();globalThis.fetch=oldFetch;});
 globalThis.fetch=async url=>{
  const data=readFileSync('public'+url);
  if(!url.endsWith('.json')){requests++;bytes+=data.length;}
  return new Response(data);
 };
 await engine.preload(song,options);
 assert.ok(!engine.timer);
 assert.ok(decodes>0&&decodes<200);
 assert.ok(bytes<24000000);
 console.log({requests,bytes,decodes});
 const warmed={requests,bytes,decodes};
 const session=engine.prepared;
 assert.equal(await engine.play(song,options),true);
 assert.equal(engine.session,session);
 assert.equal(engine.performance.plannedBars,engine.performance.bars.length);
 assert.deepEqual({requests,bytes,decodes},warmed);
 engine.pause();
 await engine.resume();
 assert.deepEqual({requests,bytes,decodes},warmed);
 engine.setSong({...song,tempo:145},2);
 await engine.changing;
 assert.ok(engine.pending);
 engine.tick();
 assert.equal(engine.performance.bars.at(-1).tempo,145);
 engine.update({...options,pianoSound:'yamaha'});
 await engine.changing;
 assert.equal(engine.pending.sound.pianoSound,'yamaha');
 const boundary=engine.performance.bars[engine.pending.boundary];
 ctx.currentTime=engine.epoch+boundary.seconds+engine.planOffset-.05;
 engine.cursor=engine.queue.findIndex(e=>e.time+engine.epoch>=ctx.currentTime);
 engine.tick();
 assert.equal(engine.synth.settings.pianoSound,'yamaha');
 assert.ok(!engine.snapshot.error);
});

test('phone, tablet and desktop budgets prepare the same loop and reject a stale transposition',async t=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'navigator'),fetchBefore=globalThis.fetch;
 t.after(()=>{
  if(original)Object.defineProperty(globalThis,'navigator',original);
  else delete globalThis.navigator;
  globalThis.fetch=fetchBefore;
 });
 let downloads=0;
 globalThis.fetch=async url=>{downloads++;return new Response(readFileSync('public'+url));};
 let baseline;
 for(const hints of [{hardwareConcurrency:2,deviceMemory:2},{hardwareConcurrency:6,maxTouchPoints:5},{hardwareConcurrency:12,deviceMemory:16}]){
  Object.defineProperty(globalThis,'navigator',{value:hints,configurable:true});
  const engine=new PracticeEngine(),{ctx}=audioProbe();
  engine.ctx=ctx;
  ctx.resume=async()=>{};
  ctx.decodeAudioData=async()=>ctx.createBuffer(2,1000,1000);
  try{
   const range=[2,5];
   await engine.preload(song,options,range);
   const count=downloads;
   await engine.play(song,options,{range});
   assert.equal(downloads,count);
   assert.equal(engine.performance.bars.length,12);
   baseline??=engine.performance.events;
   assert.deepEqual(engine.performance.events,baseline);
   engine.stop();
   await engine.preload(song,options,range);
   const old=engine.prepared;
   await engine.play({...song,transpose:3},options,{range});
   assert.notEqual(engine.session,old);
   assert.equal(engine.performance.bars[0].transpose,3);
  }finally{engine.stop();}
 }
});
