import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSettings,normalizeSettings} from '../src/store/themes.js';
import {matchStyleBand,STYLE_BANDS} from '../src/lib/style-band.js';
import {createPerformanceSession,renderEvent} from '../src/lib/performance.js';
import {PracticeEngine} from '../src/lib/audio.js';
import {StudioTrio,chooseRegion} from '../src/lib/studio.js';
import {guidePcs,voicingPool} from '../src/lib/comping.js';
import {parseChord,mod} from '../src/lib/band-theory.js';
import {bandConfig} from '../src/lib/band-config.js';
const song=(style='Medium Swing')=>({id:'modal',key:'D',tempo:136,style,chart:'T44*A'+Array(16).fill('D-7   ').join('|')+'Z'});
const plan=(style,opts={})=>createPerformanceSession(song(style),style,{choruses:2,countIn:0,takeSeed:11,...opts}).planAll();
test('automatic band changes once per style, respects the lock and reapplies on unlock',()=>{
 assert.equal(defaultSettings.keepBandInstruments,false);
 let s=matchStyleBand({...defaultSettings,bass:0,chords:.31,master:.51},'Medium Swing');assert.equal(s.bassTone,'acoustic');
 s={...s,bassTone:'fretless',tone:'bright'};
 assert.equal(matchStyleBand(s,'Medium Swing'),s,'same style retains customizations');
 const f=matchStyleBand(s,'Funk');assert.equal(f.bassTone,'jazz');assert.equal(f.pianoSound,'yamaha');assert.equal(f.bass,0);assert.equal(f.chords,.31);assert.equal(f.master,.51);
 const locked={...f,keepBandInstruments:true,bassTone:'sub',tone:'warm',takeSeed:99};assert.equal(matchStyleBand(locked,'Jazz Waltz'),locked);
 const unlocked=matchStyleBand({...locked,keepBandInstruments:false,bandStyleKey:''},'Jazz Waltz');assert.equal(unlocked.bassTone,'acoustic');assert.equal(unlocked.takeSeed,99);
 for(const [style,family] of [['Ballad','ballad'],['Rock','rock'],['Bossa Nova','bossa'],['Latin','latin'],['Shuffle','shuffle']])assert.equal(matchStyleBand(defaultSettings,style).bassTone,STYLE_BANDS[family].bassTone);
 const ballad=plan('Ballad',{...locked,choruses:1});assert.ok(!ballad.events.some(e=>e.bassSound==='precision'),'instrument lock prevents the old Ballad override');assert.ok(ballad.events.some(e=>e.instrument==='rim'));
});
test('minor shells have their written seventh, modal structures keep guide tones and vary inversions',()=>{
 const c=bandConfig(),ch=parseChord('D-7');for(const v of voicingPool(ch,[],.7,c))assert.ok(!v.notes.some(n=>mod(n)===1),'no C sharp over Dm7');
 const p=plan('Medium Swing'),attacks=p.bars.flatMap(b=>b.attacks);
 assert.ok(attacks.every(a=>guidePcs(ch).every(pc=>a.voicing.some(n=>mod(n)===pc))));
 assert.ok(attacks.some(a=>[5,9,0,4].every(pc=>a.voicing.some(n=>mod(n)===pc))),'Fmaj7 over D');
 assert.ok(new Set(attacks.map(a=>a.voicing.join())).size>5);
 assert.ok(attacks.some(a=>a.length>2)&&attacks.some(a=>a.length<.5));
});
test('drum ghosts keep standard frequency and level with delicate hierarchy and continuous time',()=>{
 for(const style of ['Medium Swing','Ballad','Bossa Nova','Latin','Jazz Waltz','Funk','Rock','Shuffle']){
  const p=plan(style,{drumsBreaks:0}),legacy=plan(style,{drumsGhosts:0,drumsGhostLevel:0});
  assert.deepEqual(legacy.events,p.events,'removed ghost preferences cannot silence the standard ghost strokes');
  for(const b of p.bars)assert.ok(p.events.some(e=>e.role==='drums'&&e.barId===b.id),style);
  for(const g of p.events.filter(e=>e.role==='drums'&&e.intent==='ghost'))assert.ok(g.velocity<=44);
  if(['Funk','Rock','Shuffle'].includes(style))assert.ok(p.events.some(e=>e.role==='drums'&&e.gesture==='backbeat'&&e.velocity>=70));
 }
 const calls=[],synth={settings:{drumsGhostLevel:0},drum:(...args)=>calls.push(args)};
 renderEvent(synth,{role:'drums',instrument:'snare',intent:'ghost',velocity:32},10);assert.equal(calls[0][2],1);
 const n=normalizeSettings({bassGhostLevel:9,drumsGhostLevel:-1,drumsGhosts:2});assert.equal(n.bassGhostLevel,1);assert.ok(!Object.hasOwn(n,'drumsGhostLevel'));assert.ok(!Object.hasOwn(n,'drumsGhosts'));
});
// Small Web Audio probe: captures the active renderer's source/envelope graph.
function audioProbe(){
 const nodes=[],sources=[],param=()=>({value:0,calls:[],setValueAtTime(...x){this.calls.push(['set',...x]);},linearRampToValueAtTime(...x){this.calls.push(['linear',...x]);},exponentialRampToValueAtTime(...x){this.calls.push(['exp',...x]);},setTargetAtTime(...x){this.calls.push(['target',...x]);},cancelScheduledValues(){}});
 const node=()=>{const n={connections:[],connect(target){this.connections.push(target);},disconnect(){},gain:param(),frequency:param(),delayTime:param(),Q:param(),pan:param(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()};nodes.push(n);return n;};
 const ctx={currentTime:0,sampleRate:1000,destination:node(),createGain:node,createDelay:node,createOscillator(){return {...node(),start(){},stop(){}};},createBiquadFilter:node,createStereoPanner:node,createDynamicsCompressor:node,createConvolver:node,createBuffer(channels,length,rate){const data=Array.from({length:channels},()=>new Float32Array(length));return {duration:length/rate,numberOfChannels:channels,sampleRate:rate,getChannelData:i=>data[i]};},createBufferSource(){const n={...node(),playbackRate:{value:1},start(t){this.started=t;},stop(t){this.stopped=t;}};sources.push(n);return n;}};
 return {ctx,nodes,sources};
}
test('upright ghosts use damped recorded attacks, alternate real takes and respect mute',()=>{
 const {ctx,sources,nodes}=audioProbe(),buffers=new Map();
 for(const [file,hz] of [['a',73],['b',79]]){const buffer=ctx.createBuffer(1,1000,1000),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.sin(i/1000*hz*Math.PI*2)*Math.exp(-i/180);buffers.set(file,buffer);}
 const synth=new StudioTrio(ctx,{...defaultSettings,bassGhostLevel:.75},{instruments:{bass:['a','b'].map((file,rr)=>({file,root:38,velocity:38,rr}))},buffers});
 renderEvent(synth,{role:'bass',intent:'ghost',midi:38,velocity:46,seconds:.08},1);
 assert.equal(sources.length,1);assert.equal(sources[0].playbackRate.value,1);assert.ok(sources[0].buffer.duration<.1);assert.ok(nodes.some(n=>n.gain.calls.some(x=>x[0]==='linear'&&x[1]===0)));
 const wave=[...sources[0].buffer.getChannelData(0)];renderEvent(synth,{role:'bass',intent:'ghost',midi:38,velocity:46,seconds:.08},2);assert.notDeepEqual([...sources[1].buffer.getChannelData(0)],wave,'uses different real upright takes');
 synth.update({...defaultSettings,bassGhostLevel:0});renderEvent(synth,{role:'bass',intent:'ghost',midi:38,velocity:46,seconds:.08},3);assert.equal(sources.length,2,'zero ghost level stays silent');
 synth.disconnect();
});
test('legacy short piano samples loop before the recorded decay ends, and stabs do not loop',()=>{
 const {ctx,sources}=audioProbe(),buffer=ctx.createBuffer(1,4000,1000);buffer.getChannelData(0).fill(.1);
 const bank={instruments:{piano:[{file:'p',root:60,velocity:65}]},buffers:new Map([['p',buffer]])},synth=new StudioTrio(ctx,defaultSettings,bank);
 synth.sample('piano',60,65,1,2.5,1,synth.filters.chords,.45);assert.equal(sources[0].loop,true);assert.ok(sources[0].loopEnd<buffer.duration);assert.ok(sources[0].stopped>3.9);
 synth.sample('piano',64,65,5,.2,1,synth.filters.chords,.055);assert.ok(!sources[1].loop);assert.ok(sources[1].stopped<5.3);synth.disconnect();
});
test('instrument edits enter on a future bar, keeping current voices and user levels',()=>{
 const e=new PracticeEngine(),p=plan('Medium Swing'),calls=[];e.ctx={currentTime:0};e.epoch=0;e.performance=p;e.plan=p.bars;e.queue=e.makeQueue(p);e.cursor=0;e.config=bandConfig();e.settings={...defaultSettings};e.synth={bank:(()=>{const instruments=JSON.parse(readFileSync(new URL('../public/audio/studio-v1/manifest.json',import.meta.url))).instruments;const extra=JSON.parse(readFileSync(new URL('../public/audio/studio-v2/manifest.json',import.meta.url))).instruments;if(extra.grandSteinwayD)instruments.grandSteinwayD=extra.grandSteinwayD;return {instruments,buffers:new Map(Object.values(instruments).flat().map(r=>[r.file,{}]))};})(),settings:{...defaultSettings},update(s,t){this.settings=s;calls.push({s,t});},tone(){},drum(){},silence(){throw Error('Instrument changes must not silence held voices');}};e.timer=1;
 e.update({...defaultSettings,bassTone:'acoustic',tone:'bright',bass:0});assert.equal(e.synth.settings.bassTone,'acoustic');assert.equal(e.synth.settings.bass,0);assert.ok(e.soundChange.time>0);
 const boundary=e.soundChange.time;e.ctx.currentTime=boundary-.1;e.cursor=e.queue.findIndex(x=>x.time>=boundary);e.tick();assert.equal(e.synth.settings.bassTone,'acoustic');assert.equal(calls.at(-1).t,boundary);clearInterval(e.timer);e.timer=null;
});

test('repeated sample attacks keep the chosen velocity layer when no round robin exists',()=>{const layers=[{root:60,velocity:40,file:'soft'},{root:60,velocity:90,file:'loud'}];assert.equal(chooseRegion(layers,60,42,1,'soft'),layers[0]);assert.equal(chooseRegion(layers,60,88,1,'loud'),layers[1]);});

test('long grand recordings keep their natural decay instead of looping the first second',()=>{
 const {ctx,sources}=audioProbe(),buffer=ctx.createBuffer(1,10000,1000);buffer.getChannelData(0).fill(.1);
 const bank={instruments:{grandYamaha:[{file:'natural',root:60,velocity:72,naturalDecay:true,gain:1}]},buffers:new Map([['natural',buffer]])},synth=new StudioTrio(ctx,{...defaultSettings,pianoSound:'yamaha'},bank);
 synth.tone(60,1,3,'chords',1,72,.45);assert.ok(!sources[0].loop);assert.equal(sources[0].buffer,buffer);assert.ok(sources[0].stopped>4.4);synth.disconnect();
});

test('the active renderer applies smooth tone shelves to every instrument while preserving mixer levels',()=>{
 const {ctx}=audioProbe(),synth=new StudioTrio(ctx,defaultSettings,{instruments:{},buffers:new Map()});
 const volume=()=>Object.fromEntries(Object.entries(synth.parts).map(([role,node])=>[role,node.gain.calls.at(-1)[1]]));
 const standardVolumes=volume();
 for(const part of ['bass','chords','drums','harmony']){
  const eq=synth.toneFilters[part];assert.equal(eq.low.type,'lowshelf');assert.equal(eq.high.type,'highshelf');
  assert.equal(synth.filters[part].connections[0],eq.low);assert.equal(eq.low.connections[0],eq.high);assert.equal(eq.high.connections[0],synth.parts[part]);
  assert.equal(eq.low.gain.calls.at(-1)[1],0);assert.equal(eq.high.gain.calls.at(-1)[1],0);
 }
 synth.update({...defaultSettings,bassColor:0,pianoColor:0,drumsColor:0});
 for(const eq of Object.values(synth.toneFilters)){assert.equal(eq.low.gain.calls.at(-1)[1],3);assert.equal(eq.high.gain.calls.at(-1)[1],-6);assert.equal(eq.low.gain.calls.at(-1)[0],'target');}
 assert.deepEqual(volume(),standardVolumes);
 synth.update({...defaultSettings,bassColor:1,pianoColor:1,drumsColor:1});
 for(const eq of Object.values(synth.toneFilters)){assert.equal(eq.low.gain.calls.at(-1)[1],-3);assert.equal(eq.high.gain.calls.at(-1)[1],6);}
 assert.deepEqual(volume(),standardVolumes);synth.disconnect();
});

test('piano reverb and chorus sends are isolated from the drum room',()=>{const {ctx}=audioProbe(),synth=new StudioTrio(ctx,defaultSettings,{instruments:{},buffers:new Map()});assert.ok(synth.parts.chords.connections.includes(synth.pianoEffects.verb));assert.ok(!synth.parts.chords.connections.includes(synth.verb));assert.ok(synth.parts.drums.connections.includes(synth.verb));assert.ok(!synth.parts.drums.connections.includes(synth.pianoEffects.verb));assert.notEqual(synth.pianoEffects.verb.buffer,synth.verb.buffer);assert.ok(synth.pianoEffects.verb.buffer.duration>synth.verb.buffer.duration);synth.disconnect();});
