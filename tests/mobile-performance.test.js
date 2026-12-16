import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PracticeEngine,wav} from '../src/lib/audio.js';
import {studioBudget,warmRegions,retainInstruments} from '../src/lib/studio-resources.js';
import {requiredInstrumentParts,optionalInstrumentParts,instrumentsReady} from '../src/lib/instrument-library.js';
import {createPerformanceSession} from '../src/lib/performance.js';
import {samples} from '../src/lib/samples.js';
import {defaultSettings as settings} from '../src/store/themes.js';
const instruments={},origins={};
for(const version of ['studio-v1','studio-v2']){
 const manifest=JSON.parse(readFileSync('public/audio/'+version+'/manifest.json'));
 for(const [part,regions] of Object.entries(manifest.instruments))if(regions.length){instruments[part]=regions;origins[part]=version+'/';}
}
function rows(palette){
 const parts=[...requiredInstrumentParts(palette),...optionalInstrumentParts(palette)];
 return [...new Map(parts.flatMap(part=>(instruments[part]||[]).map(region=>[region.file,{region,base:origins[part]}]))).values()];
}
test('mobile background loading stays within its pack budget and full playback keeps all layers',()=>{
 const all=rows(settings);
 const small=studioBudget({hardwareConcurrency:4,deviceMemory:4});
 assert.equal(small.workers,2);
 assert.equal(studioBudget({hardwareConcurrency:2}).workers,1);
 assert.equal(studioBudget({maxTouchPoints:5,hardwareConcurrency:8}).workers,2);
 const big=studioBudget({deviceMemory:8,hardwareConcurrency:8});
 assert.equal(big.workers,4);
 assert.equal(warmRegions(all,big.warmBytes),all);
 const warm=warmRegions(all,small.warmBytes);
 const sizes=rows=>new Map(rows.map(({region:r,base})=>[base+r.pack.file,r.pack.total]));
 const packs=sizes(warm);
 const bytes=rows=>[...sizes(rows).values()].reduce((a,b)=>a+b,0);
 assert.ok(warm.length&&warm.length<all.length);
 assert.ok(bytes(warm)<=small.warmBytes);
 assert.equal(all.filter(({region:r,base})=>packs.has(base+r.pack.file)).length,warm.length);
 console.log('Default background pack bytes',bytes(all),'->',bytes(warm),'regions',all.length,'->',warm.length);
});
test('retirement protects both palettes during a switch, retains shared sounds and isolates offline export',()=>{
 const other={...settings,pianoSound:'yamaha',drumKit:'rusty'};
 const buffers=new Map([...rows(settings),...rows(other)].map(({region:r})=>[r.file,{}]));
 const bank={instruments,buffers},offline={instruments,buffers:new Map(buffers)};
 retainInstruments(bank,settings,other);
 assert.ok(instrumentsReady(bank,settings)&&instrumentsReady(bank,other));
 const held=buffers.get(instruments.grandSteinwayD[0].file);
 retainInstruments(bank,other);
 assert.ok(!instrumentsReady(bank,settings)&&instrumentsReady(bank,other));
 assert.ok(instrumentsReady(offline,settings));
 assert.equal(offline.buffers.get(instruments.grandSteinwayD[0].file),held);
 assert.equal(buffers.size,rows(other).length);
});
test('transport updates once per bar and marker tracks chord changes while progress keeps half beats',()=>{
 const e=new PracticeEngine(),transport=new Set(),marker=new Set(),progress=new Set();
 for(let i=0;i<32;i++){
  e.emit({state:'playing',barId:String(i>>3),measure:i>>3,beat:(i%8)/2,chord:i%8>=4?1:0,progress:i/32});
  transport.add(e.getTransport());marker.add(e.getMarker());progress.add(e.getSnapshot().progress);
 }
 assert.deepEqual([transport.size,marker.size,progress.size],[4,8,32]);
 e.stop();assert.equal(e.getMarker().state,'stopped');assert.equal(e.getTransport().state,'stopped');
});
test('incremental planning preserves every bar, note and retrigger across repeated snapshots',()=>{
 const song=samples[0],opts={...settings,choruses:3,practiceTranspose:5,practiceTempo:4};
 const session=createPerformanceSession(song,song.style,opts);
 let previous;
 while(session.nextBar<session.bars.length){
  session.planNext();
  const snapshot=session.snapshot();
  if(previous)assert.equal(previous.bars[0],snapshot.bars[0]);
  assert.deepEqual(snapshot.bars,session.bars);
  assert.deepEqual(snapshot.events,[...session.events].sort((a,b)=>a.performedTick-b.performedTick||a.midi-b.midi));
  previous=snapshot;
 }
});
test('refilling the lookahead preserves the scheduled prefix, offsets and event order',()=>{
 for(const exhausted of [true,false]){
  const e=new PracticeEngine(),song=samples[0];
  e.session=createPerformanceSession(song,song.style,settings);
  e.config=e.session.config;
  e.performance=e.session.planUntil(8);
  e.planOffset=.37;e.epoch=0;e.ctx={currentTime:e.performance.bars[6].seconds+.37};e.timer=1;
  const queue=plan=>e.makeQueue(plan).map(x=>({...x,time:x.time+e.planOffset}));
  e.queue=queue(e.performance);
  e.cursor=exhausted?e.queue.length:Math.floor(e.queue.length*.7);
  const past=e.queue.slice(0,e.cursor),boundary=e.queue[e.cursor]?.time;
  e.pump();
  assert.ok(e.performance.plannedBars>8);
  assert.deepEqual(e.queue,[...past,...queue(e.performance).filter(x=>exhausted?x.time>past.at(-1).time:x.time>=boundary)]);
 }
});
test('WAV reads each channel exactly once',()=>{
 let calls=0;
 wav({length:200,sampleRate:44100,numberOfChannels:2,getChannelData(){calls++;return new Float32Array(200);}});
 assert.equal(calls,2);
});

test('Stop during decoding prevents further batches and never starts playback',async t=>{
 const {loadInstrumentParts}=await import('../src/lib/studio.js');
 const original=globalThis.fetch;
 t.after(()=>{globalThis.fetch=original;});
 const parts=requiredInstrumentParts(settings);
 const manifest={instruments:Object.fromEntries(parts.map(part=>[part,Array.from({length:12},(_,i)=>({file:part+i+'.m4a'}))]))};
 globalThis.fetch=async url=>url.endsWith('manifest.json')?{ok:true,json:async()=>manifest}:{ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};
 const bank={instruments:{},buffers:new Map()};
 let stopped=false,count=0;
 const ctx={decodeAudioData:async()=>{count++;stopped=true;return {};}};
 await loadInstrumentParts(ctx,bank,settings,null,{cancelled:()=>stopped});
 assert.ok(count>0&&count<=studioBudget().workers);
 assert.equal(instrumentsReady(bank,settings),false);
 const notices=[];
 await loadInstrumentParts(ctx,bank,settings,p=>notices.push(p));
 assert.equal(instrumentsReady(bank,settings),true);
 assert.equal(notices[0].loaded,0);
 assert.equal(notices.at(-1).loaded,notices.at(-1).total);
 assert.ok(notices.length<notices.at(-1).total);
});
