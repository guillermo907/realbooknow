import test from 'node:test';
import assert from 'node:assert/strict';
import {bassGhostNotes} from '../src/lib/band-expression.js';
import {bandConfig} from '../src/lib/band-config.js';
import {createPerformanceSession,planPerformance} from '../src/lib/performance.js';
import {midiFromPerformance} from '../src/lib/band-midi.js';
import {readSMF} from '../scripts/accompaniment-eval/smf.mjs';
import {defaultSettings,normalizeSettings} from '../src/store/themes.js';

const c=bandConfig();
const notes=(positions=[0,2])=>positions.map((at,i)=>({role:'bass',instrument:'bass',midi:40+i*2,at,length:1.8,velocity:78,intent:'root-anchor'}));
const bar=(absolute=1,extra={})=>({absolute,beats:4,family:'swing',tempo:110,phraseBar:absolute%4,phraseSeed:absolute*17,activity:{bass:.7},hasNext:true,...extra});
const ghosts=events=>events.filter(e=>e.role==='bass'&&e.intent==='ghost');
const song=(style='Medium Swing',tempo=132)=>({key:'C',tempo,style,chart:'T44*A'+Array(8).fill('C^7   ').join('|')+'|*B'+Array(8).fill('D-7   ').join('|')+'Z'});
const opts={choruses:3,countIn:0,takeSeed:137,bassGhosts:1,rhythmSectionOnly:false};

test('ghost subdivisions default to mostly singles and can independently favor doubles',()=>{
 assert.equal(defaultSettings.bassGhostVariety,.3);
 assert.equal(normalizeSettings({bassGhostVariety:2}).bassGhostVariety,1);
 assert.equal(normalizeSettings({bassGhostVariety:-1}).bassGhostVariety,0);
 assert.equal(normalizeSettings({bassGhostVariety:.65}).bassGhostVariety,.65);
 const count=variety=>{
  const state={};let groups=0,multiple=0;
  for(let absolute=1;absolute<401;absolute+=2){
   const g=ghosts(bassGhostNotes(notes(),bar(absolute),{bassGhosts:1,bassGhostVariety:variety},c,state));
   if(g.length){groups++;if(g.length>1)multiple++;}
  }
  return multiple/groups;
 };
 assert.equal(count(0),0);assert.equal(count(1),1);
 assert.ok(count(.3)>.15&&count(.3)<.45,'ordinary singles remain the default');
});

test('bass ghost vocabulary includes distinct singles, subdivided doubles, triplets and syncopated replies',()=>{
 const seen=new Map(),state={};
 for(let absolute=1;absolute<241;absolute+=2){
  const source=notes(),before=structuredClone(source),events=bassGhostNotes(source,bar(absolute),{bassGhosts:1,bassGhostVariety:.7},c,state),g=ghosts(events);
  assert.deepEqual(source,before);
  assert.deepEqual(events.filter(e=>e.intent!=='ghost').map(e=>[e.at,e.midi,e.velocity]),source.map(e=>[e.at,e.midi,e.velocity]));
  assert.ok(g.length<=3&&g.length>0);
  assert.ok(g.every(e=>e.articulation==='dead-note'&&e.velocity<=50&&e.length>0));
  assert.ok(g.every((e,i)=>e.ghostPhraseStep===i&&e.ghostPhraseSize===g.length));
  seen.set(g[0].ghostPhrase,g.length);
 }
 assert.equal(seen.size,11);
 assert.equal(seen.get('double-pickup'),2);
 assert.equal(seen.get('triplet-burst'),3);
 assert.equal(seen.get('syncopated-answer'),2);
});

test('phrases avoid immediate repetition when another fitting phrase is available',()=>{
 const state={},history=[];
 for(let absolute=1;absolute<97;absolute+=2){
  const g=ghosts(bassGhostNotes(notes(),bar(absolute),{bassGhosts:1,bassGhostVariety:1},c,state));
  assert.ok(!history.slice(-2).includes(g[0].ghostPhrase));history.push(g[0].ghostPhrase);
 }
 assert.equal(state.ghostHistory.length,3);
});

test('frequency zero, section openings, full gaps and non-chord spans retain their space',()=>{
 const source=notes([0,.25,.5,.75,1,1.25,1.5,1.75,2,2.25,2.5,2.75,3,3.25,3.5,3.75]);
 assert.equal(bassGhostNotes(source,bar(),{bassGhosts:0},c),source);
 assert.equal(bassGhostNotes(source,bar(1,{isSection:true}),{bassGhosts:1},c),source);
 assert.equal(bassGhostNotes(source,bar(2),{bassGhosts:1},c),source);
 assert.equal(bassGhostNotes(source,bar(),{bassGhosts:1},c),source);
 const silence={spans:[{beat:0,chord:{kind:'nc'}}]};
 const sparse=notes();
 assert.equal(bassGhostNotes(sparse,bar(1,silence),{bassGhosts:1},c),sparse);
 for(let absolute=1;absolute<33;absolute+=2){
  const spans=[{beat:0,chord:{kind:'chord'}},{beat:1,chord:{kind:'nc'}},{beat:2,chord:{kind:'chord'}}];
  const g=ghosts(bassGhostNotes(sparse,bar(absolute,{spans}),{bassGhosts:1},c));
  assert.ok(g.every(e=>e.at<1||e.at>=2),'ghosts must leave the written rest clear');
 }
 const lastNote=notes([3]);
 assert.equal(bassGhostNotes(lastNote,bar(1,{hasNext:false}),{bassGhosts:1},c),lastNote);
});

test('swung doubles stay distinct at performance time, including after humanization and at faster tempos',()=>{
 for(const [style,tempo] of [['Medium Swing',132],['Medium Swing',180],['Funk',132],['Shuffle',112],['Jazz Waltz',144]]){
  const s=song(style,tempo),plan=createPerformanceSession(s,style,{...opts,bassFeel:'walk',looseness:1}).planAll();
  const bass=plan.events.filter(e=>e.role==='bass').sort((a,b)=>a.time-b.time);
  assert.ok(ghosts(bass).some(e=>e.ghostPhraseSize===2),style+' '+tempo+' needs double strokes');
  for(let i=1;i<bass.length;i++){
   const previous=bass[i-1],next=bass[i];
   if(previous.intent==='ghost')assert.ok(next.time-previous.time>.06,style+' '+tempo+' strokes must remain audible individually');
   assert.ok(previous.time+previous.seconds<=next.time+.002,'bass voices must not overlap');
  }
 }
});

test('ghost phrases leave pitched arrivals and the piano and drums unchanged, and render deterministically',()=>{
 for(const style of ['Medium Swing','Jazz Waltz','Funk','Rock','Bossa Nova','Ballad']){
  const s=song(style),without=createPerformanceSession(s,style,{...opts,bassGhosts:0}).planAll(),withGhosts=createPerformanceSession(s,style,opts).planAll();
  assert.deepEqual(withGhosts.events.filter(e=>e.role!=='bass'),without.events.filter(e=>e.role!=='bass'));
  const pitched=p=>p.events.filter(e=>e.role==='bass'&&e.intent!=='ghost').map(e=>[e.midi,e.authoredTick,e.performedTick,e.velocity]);
  assert.deepEqual(pitched(withGhosts),pitched(without));
  assert.deepEqual(withGhosts.events,createPerformanceSession(s,style,opts).planAll().events);
  assert.ok(ghosts(withGhosts.events).every(e=>e.velocity<=50&&e.articulation==='dead-note'));
  const cached=planPerformance(s,style,opts);assert.deepEqual(cached.events,withGhosts.events);
 }
});

test('higher ghost frequency adds phrases rather than changing existing pitched notes',()=>{
 const count=amount=>{
  let n=0;
  for(let absolute=1;absolute<241;absolute+=2)if(ghosts(bassGhostNotes(notes(),bar(absolute),{bassGhosts:amount},c)).length)n++;
  return n;
 };
 assert.equal(count(0),0);assert.ok(count(.8)>count(.3));
});

test('future-bar edits preserve phrase history and MIDI contains every subdivided ghost attack',async()=>{
 const s=song(),session=createPerformanceSession(s,s.style,opts);session.planAll();
 const boundary=8,fork=session.fork({...opts,bassGhosts:.6},boundary).planAll();
 const past=p=>p.events.filter(e=>Number(e.barId.split(':')[0])<boundary);
 assert.deepEqual(past(fork),past(session.snapshot()));
 assert.deepEqual(fork.events,session.fork({...opts,bassGhosts:.6},boundary).planAll().events);
 const midi=readSMF(new Uint8Array(await midiFromPerformance(fork).arrayBuffer()));
 const bass=fork.events.filter(e=>e.role==='bass');
 assert.deepEqual(midi.notes.filter(n=>n.channel===1).map(n=>[n.on,n.pitch,n.velocity,n.duration]).sort(),bass.map(e=>[e.performedTick,e.midi,e.velocity,e.duration]).sort());
});
