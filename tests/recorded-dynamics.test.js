import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RecordedTakeSelector,regionPool} from '../src/lib/sample-selection.js';
import {articulateDrums} from '../src/lib/drum-articulations.js';
import {bandConfig} from '../src/lib/band-config.js';
import {StudioTrio} from '../src/lib/studio.js';
import {renderEvent,createPerformanceSession} from '../src/lib/performance.js';
import {requiredInstrumentParts,instrumentsReady} from '../src/lib/instrument-library.js';

const rows=Array.from({length:4},(_,i)=>({root:40,velocity:70,rr:i,file:'take'+i}));
test('all alternate takes are used before reuse, independently of unrelated notes',()=>{
 const a=new RecordedTakeSelector(19),b=new RecordedTakeSelector(19),heard=[];
 for(let i=0;i<24;i++){
  const chosen=a.next('bass',rows,40,70).file;heard.push(chosen);
  b.next('bass',rows.map(r=>({...r,root:43,file:'other'+r.rr})),43,70);
  assert.equal(chosen,b.next('bass',rows,40,70).file);
  if(i)assert.notEqual(chosen,heard[i-1]);
 }
 for(let i=0;i<heard.length;i+=4)assert.equal(new Set(heard.slice(i,i+4)).size,4);
 a.reset();assert.equal(a.next('bass',rows,40,70).file,heard[0]);
});
test('recorded velocity zones and duplicate-file slots are respected',()=>{
 const bank=[{root:60,velocity:20,velLow:1,velHigh:26,file:'soft'},
 {root:60,velocity:30,velLow:27,velHigh:34,file:'medium'},
 {root:60,velocity:30,velLow:27,velHigh:34,file:'medium-copy',sha256:'same'},
 {root:60,velocity:30,velLow:27,velHigh:34,file:'duplicate',sha256:'same'}];
 assert.equal(regionPool(bank,60,26)[0].file,'soft');
 assert.equal(regionPool(bank,60,27)[0].file,'medium');
 assert.equal(regionPool(bank,60,30).length,2);
});
test('technique changes preserve the rhythm and keep ghost strokes delicate',()=>{
 const c=bandConfig({drumArticulation:{jazzGhostEdgeChance:1,rimshotChance:1}});
 const plan={events:[{instrument:'snare',at:.5,velocity:29,intent:'ghost'},
 {instrument:'snare',at:1,velocity:95,intent:'anchor'},
 ...[1.5,2,2.5].map(at=>({instrument:'tom',at,velocity:60,intent:'fill'}))]};
 const bar={family:'swing',phraseSeed:7,absolute:1,energy:.6};
 const jazz=articulateDrums(plan,bar,c);assert.equal(jazz.events[0].articulation,'snareEdge');
 assert.deepEqual(jazz.events.map(e=>[e.instrument,e.at,e.velocity,e.intent]),plan.events.map(e=>[e.instrument,e.at,e.velocity,e.intent]));
 assert.deepEqual(jazz.events.slice(2).map(e=>e.articulation),['tomHigh','tomMid','tomLow']);
 const funk=articulateDrums(plan,{...bar,family:'funk'},c);
 assert.equal(funk.events[1].articulation,'snareRimshot');
 assert.deepEqual(jazz,articulateDrums(plan,bar,c));
 assert.equal(plan.events[0].articulation,undefined);
});
test('available techniques reach playback; absent recordings retain the selected kit',()=>{
 const calls=[],synth={settings:{drumKit:'rusty'},config:bandConfig(),filters:{drums:{}},
 bank:{instruments:{rustySnareEdge:[{}]}},sample:(...args)=>calls.push(args)};
 StudioTrio.prototype.drum.call(synth,'snare',1,1,25,{articulation:'snareEdge'});
 StudioTrio.prototype.drum.call(synth,'snare',2,1,95,{articulation:'snareRimshot'});
 assert.equal(calls[0][0],'rustySnareEdge');assert.equal(calls[1][0],'rustySnare');
 const event={role:'drums',instrument:'snare',velocity:25,articulation:'snareEdge',intent:'ghost'};
 let received;renderEvent({settings:{},drum:(...args)=>received=args},event,3);
 assert.equal(received[4],event);
});
test('preload requirements include only selected instruments and kit',()=>{
 const required=requiredInstrumentParts({pianoSound:'yamaha',bassTone:'jazz',drumKit:'rusty'});
 assert.ok(required.includes('grandYamaha')&&required.includes('bassJazz'));
 assert.ok(!required.includes('grandSteinway')&&!required.includes('piano')&&!required.includes('snare'));
 const bank={instruments:Object.fromEntries(required.map(part=>[part,[{file:part}]])),buffers:new Map(required.map(part=>[part,{}]))};
 assert.equal(instrumentsReady(bank,{pianoSound:'yamaha',bassTone:'jazz',drumKit:'rusty'}),true);
 bank.instruments.rustySnareEdge=[{file:'edge'}];
 assert.equal(instrumentsReady(bank,{pianoSound:'yamaha',bassTone:'jazz',drumKit:'rusty'}),false);
});
test('expansion plan uses original snare layers and upstream Yamaha velocity zones',()=>{
 const plan=JSON.parse(readFileSync(new URL('../scripts/dynamic-sample-plan.json',import.meta.url)));
 const snare=plan.jobs.filter(j=>j.part==='rustySnare');
 assert.equal(snare.length,40);assert.equal(new Set(snare.map(j=>j.region.velocity)).size,10);
 assert.equal(new Set(snare.map(j=>j.region.rr)).size,4);
 const piano=plan.jobs.filter(j=>j.part==='grandYamaha'&&j.region.root===60);
 assert.equal(piano.length,16);
 for(let velocity=1;velocity<=127;velocity++)assert.equal(piano.filter(j=>velocity>=j.region.velLow&&velocity<=j.region.velHigh).length,1);
 const finger=plan.jobs.filter(j=>j.part==='bassFinger');
 assert.equal(new Set(finger.map(j=>j.region.root)).size,33);
 assert.equal(new Set(finger.map(j=>j.region.velocity)).size,4);
 assert.ok(plan.jobs.every(j=>/^[a-f0-9]{40}$/.test(j.sourceSha1)&&/^[a-f0-9]{40}$/.test(j.revision)));
});
test('fixed takes retain identical notes, timing and techniques',()=>{
 const song={key:'C',tempo:124,style:'Medium Swing',chart:'T44*AC^7   |A7   |D-7   |G7   Z'};
 const make=()=>createPerformanceSession(song,song.style,{choruses:3,countIn:0,takeSeed:123}).planAll();
 const a=make(),b=make();assert.deepEqual(a.events,b.events);
 assert.ok(a.events.some(e=>e.role==='drums'&&e.articulation));
});
