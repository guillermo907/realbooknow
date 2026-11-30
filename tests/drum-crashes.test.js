import test from 'node:test';
import assert from 'node:assert/strict';
import {articulateDrums} from '../src/lib/drum-articulations.js';
import {bandConfig} from '../src/lib/band-config.js';
import {createPerformanceSession,planPerformance} from '../src/lib/performance.js';
import {defaultSettings,normalizeSettings} from '../src/store/themes.js';
import {PracticeEngine} from '../src/lib/audio.js';
import {StudioTrio} from '../src/lib/studio.js';
import {midiFromPerformance} from '../src/lib/band-midi.js';
import {readSMF} from '../scripts/accompaniment-eval/smf.mjs';

const song=style=>({key:'C',tempo:132,style,chart:'T44*A'+Array(8).fill('C^7   ').join('|')+'|*B'+Array(8).fill('D-7   ').join('|')+'Z'});
const options={choruses:3,countIn:0,takeSeed:123,rhythmSectionOnly:false};
const crashes=p=>p.events.filter(e=>e.role==='drums'&&e.articulation==='crash');

test('crash frequency persists with a restrained default and ignores removed drum ghost preferences',()=>{
 assert.equal(defaultSettings.drumsCrashes,.25);
 assert.equal(normalizeSettings({}).drumsCrashes,.25);
 assert.equal(normalizeSettings({drumsCrashes:.8}).drumsCrashes,.8);
 assert.equal(normalizeSettings({drumsCrashes:5}).drumsCrashes,1);
 assert.equal(normalizeSettings({drumsCrashes:-1}).drumsCrashes,0);
 assert.equal(normalizeSettings({drumsCrashes:NaN}).drumsCrashes,.25);
 const migrated=normalizeSettings({drumsGhosts:0,drumsGhostLevel:0});
 assert.equal(migrated.drumsCrashes,.25);
 assert.ok(!Object.hasOwn(migrated,'drumsGhosts'));
 assert.ok(!Object.hasOwn(migrated,'drumsGhostLevel'));
});

test('frequent crashes follow phrase energy, respect spacing and never add competing cymbal strokes',()=>{
 const c=bandConfig();
 function play(energy,amount,family='funk'){
  const state={},hits=[];
  for(let absolute=0;absolute<96;absolute++){
   const bar={absolute,energy,family,beats:4,phraseSeed:27,phraseBar:absolute%4,isSection:absolute%16===0,phraseEnd:absolute%4===3};
   const source={events:[0,1,2,3].flatMap(at=>[
    {role:'drums',instrument:'hat',midi:42,at,length:.1,velocity:60,intent:'time'},
    {role:'drums',instrument:'kick',midi:36,at,length:.1,velocity:65,intent:'anchor'}])};
   const before=structuredClone(source),p=articulateDrums(source,bar,c,{drumsCrashes:amount},state);
   assert.deepEqual(source,before,'planning must not mutate a retained bar');
   assert.deepEqual(p.events.map(({articulation,velocity,...e})=>e),source.events.map(({velocity,...e})=>e));
   const accents=p.events.filter(e=>e.articulation==='crash');
   assert.ok(accents.length<=1);
   if(accents.length){assert.ok(absolute>0);if(hits.length)assert.ok(absolute-hits.at(-1)>=2);hits.push(absolute);}
  }
  return hits;
 }
 const quiet=play(.2,1),energetic=play(.9,1),restrained=play(.9,.25);
 assert.equal(play(.9,0).length,0);
 assert.ok(energetic.length>quiet.length+10);
 assert.ok(energetic.length>restrained.length+10);
 assert.ok(play(.9,1,'ballad').length<energetic.length);
});

test('crash control changes the recorded cymbal articulation across styles while preserving the other musicians and groove',()=>{
 for(const style of ['Medium Swing','Jazz Waltz','Funk','Rock','Shuffle','Ballad','Bossa Nova','Latin']){
  const s=song(style),low=createPerformanceSession(s,style,{...options,drumsCrashes:0}).planAll();
  const high=createPerformanceSession(s,style,{...options,drumsCrashes:1}).planAll();
  assert.equal(crashes(low).length,0,style);
  assert.ok(crashes(high).length>0,style);
  assert.deepEqual(low.events.filter(e=>e.role!=='drums'),high.events.filter(e=>e.role!=='drums'),style);
  const groove=p=>p.events.filter(e=>e.role==='drums').map(e=>[e.instrument,e.authoredTick,e.performedTick,e.duration,e.intent]);
  assert.deepEqual(groove(low),groove(high),style);
  assert.ok(crashes(high).every(e=>e.intent!=='ghost'));
 }
});

test('crashes are deterministic, participate in caching and update only future bars during playback',()=>{
 const s=song('Medium Swing'),opts={...options,drumsCrashes:0};
 const low=planPerformance(s,s.style,opts),high=planPerformance(s,s.style,{...opts,drumsCrashes:1});
 assert.equal(crashes(low).length,0);assert.ok(crashes(high).length>0);
 const session=createPerformanceSession(s,s.style,opts);
 session.planAll();const boundary=8;
 const fork=session.fork({...opts,drumsCrashes:1},boundary).planAll();
 const past=p=>p.events.filter(e=>Number(e.barId.split(':')[0])<boundary);
 assert.deepEqual(past(fork),past(session.snapshot()));
 assert.ok(crashes(fork).length>0);
 assert.deepEqual(fork.events,session.fork({...opts,drumsCrashes:1},boundary).planAll().events);
 const engine=new PracticeEngine();let updates=0;
 engine.settings=opts;engine.song=s;engine.performance=low;engine.prepareChange=()=>updates++;
 engine.update({...opts,drumsCrashes:1});assert.equal(updates,1);
});

test('drum breaks stay silent and both recorded kits render their own crash with a cymbal tail',()=>{
 const c=bandConfig();
 const silent=articulateDrums({events:[],drumBreak:true},{absolute:8,beats:4,energy:1,isSection:true,phraseBar:0},c,{drumsCrashes:1},{});
 assert.equal(silent.events.length,0);
 for(const kit of ['rusty','virtuosity']){
  const part=kit==='rusty'?'rustyCrash':'jazzCrash',calls=[];
  const synth={config:c,settings:{drumKit:kit},filters:{drums:{}},bank:{instruments:{[part]:[{}]}},sample:(...args)=>calls.push(args)};
  StudioTrio.prototype.drum.call(synth,'hat',1,1,82,{articulation:'crash'});
  assert.equal(calls[0][0],part);assert.equal(calls[0][4],c.render.cymbalSeconds);
 }
});

test('MIDI exports the same crash strikes as recorded playback',async()=>{
 const s=song('Rock'),p=createPerformanceSession(s,s.style,{...options,drumsCrashes:1}).planAll();
 const accents=crashes(p);assert.ok(accents.length>0);assert.ok(accents.every(e=>e.midi===49));
 const midi=readSMF(new Uint8Array(await midiFromPerformance(p).arrayBuffer()));
 assert.deepEqual(midi.notes.filter(n=>n.pitch===49).map(n=>[n.on,n.velocity]).sort(),accents.map(e=>[e.performedTick,e.velocity]).sort());
});
