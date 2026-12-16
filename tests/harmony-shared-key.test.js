import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeHarmony} from '../src/lib/harmony-insights.js';
import {MATERIALS,tones,shiftedKey,keyInfo} from '../src/lib/harmony-theory.js';
const song=(chart,key='C',style='Swing')=>({id:'shared',chart,key,style,meter:[4,4],tempo:120});

test('one C major map covers iii, vi, ii and a suspended V without replacing their modes',()=>{
 const r=analyzeHarmony(song('E-7 |A- |D-7 |Gsus4 |C^7 |'));
 assert.equal(r.sharedTonalityGroups.length,1);assert.equal(r.sharedTonalityGroups[0].endMeasure,4);
 for(const e of r.events){assert.equal(e.sharedTonality.root,'C');assert.equal(e.sharedTonality.name,'major');assert.deepEqual(e.sharedTonality.notes.map(n=>n.note),['C','D','E','F','G','A','B']);}
 assert.deepEqual(r.events.slice(0,3).map(e=>e.sharedTonality.equivalentMode),['Phrygian','Aeolian','Dorian']);
 const sus=r.events[3];assert.ok(sus.sharedTonality.suspended);assert.equal(sus.sharedTonality.equivalentMode,null);assert.match(sus.sharedTonality.caution.text,/Preserve the suspension/);assert.ok(!sus.chord.degrees.includes('3'));
 assert.ok(r.events[2].materialOptions.some(o=>o.id==='dorian'));
});

test('a chromatic defining tone splits the shared map rather than quietly ignoring it',()=>{
 const r=analyzeHarmony(song('D-7 |G7b9 |C^7 |'));
 assert.equal(r.events[1].sharedTonality,null);assert.equal(r.sharedTonalityGroups.length,2);
 assert.deepEqual(r.sharedTonalityGroups.map(g=>[g.startMeasure,g.endMeasure]),[[0,0],[2,2]]);
 for(const symbol of ['C^7#11','C^7/Db','G7alt','Cmagic7'])assert.equal(analyzeHarmony(song(symbol+' |')).events[0].sharedTonality,null,symbol);
});

test('secondary dominants can use their supported local parent, not the unchanged global scale',()=>{
 const r=analyzeHarmony(song('C^7 |D7 |G^7 |'));
 assert.equal(r.events[0].sharedTonality.root,'C');assert.equal(r.events[1].sharedTonality.root,'G');assert.equal(r.events[1].sharedTonality.scope,'local');
 assert.ok(r.events[1].sharedTonality.notes.some(n=>n.note==='F#'));assert.equal(r.sharedTonalityGroups[1].endMeasure,2);
});

test('minor maps distinguish natural minor from the harmonic-minor dominant collection',()=>{
 const r=analyzeHarmony(song('Dh7 |G7b9 |C-7 |','C-'));
 assert.equal(r.events[1].sharedTonality.collection,'harmonicMinor');assert.equal(r.events[2].sharedTonality.collection,'aeolian');
 assert.ok(r.events[1].sharedTonality.notes.some(n=>n.note==='B'));assert.ok(r.events[2].sharedTonality.notes.some(n=>n.note==='Bb'));
});
test('secondary dominants in a major key do not automatically become target harmonic-minor maps',()=>{
 for(const [chart,key,index] of [['C^7 |E7 |A-7 |','C',1],['Bb^7 |G7b9 |C-7 |F7 |','Bb',1]]){
  for(let displayTranspose=0;displayTranspose<12;displayTranspose++){
   const r=analyzeHarmony(song(chart,key),{displayTranspose});assert.equal(r.events[index].sharedTonality,null);
   assert.ok(r.events[index].materialOptions.some(o=>o.type==='scale'));
  }
 }
});

test('modal minor keeps its own center and does not promise a natural-minor equivalent',()=>{
 const e=analyzeHarmony(song('D-7 |D-7 |','D-','Modal')).events[0];
 assert.equal(e.sharedTonality.root,'D');assert.equal(e.sharedTonality.collection,'dorian');assert.ok(e.sharedTonality.notes.some(n=>n.note==='B'));
 const recurring=analyzeHarmony(song('A-7 |A-7 |A-7 |','C'));for(const event of recurring.events){assert.equal(event.sharedTonality.root,'C');assert.equal(event.sharedTonality.collection,'ionian');}
});

test('N.C. and unknown chords are boundaries; held harmony retains its valid map',()=>{
 const r=analyzeHarmony(song('C^7 |p |n |D-7 |Cmagic7 |G7 |'));
 const nc=r.events.find(e=>e.type==='nc');assert.ok(nc);assert.equal(nc.sharedTonality,null);
 assert.equal(r.events.find(e=>e.measure===1).sharedTonality.root,'C');
 assert.ok(!r.sharedTonalityGroups.some(g=>g.startMeasure<2&&g.endMeasure>2));
 assert.equal(r.events.find(e=>e.measure===4).sharedTonality,null);
});

test('shared maps transpose and respell with the displayed key in every semitone',()=>{
 const source=song('E-7 |A-7 |D-7 |G7 |C^7 |');
 for(let step=0;step<12;step++)for(const spelling of ['flats','sharps']){
  const r=analyzeHarmony(source,{displayTranspose:step,spelling}),root=keyInfo(shiftedKey('C',step,spelling)).root;
  for(const e of r.events){assert.equal(e.sharedTonality.root,root);assert.deepEqual(e.sharedTonality.notes,tones(root,MATERIALS.ionian));assert.ok(Object.isFrozen(e.sharedTonality));}
 }
});

test('repeats and choruses keep occurrence maps but deduplicate identical written summaries',()=>{
 const r=analyzeHarmony(song('{ C^7 |D-7 |G7 |C^7 }'),{choruses:2});
 assert.ok(r.events.length>4);assert.equal(r.sharedTonalityGroups.length,1);assert.equal(r.sharedTonalityGroups[0].eventIds.length,4);
 for(const e of r.events)assert.equal(e.sharedTonality.root,'C');
});

test('C major, F major cadence and borrowed F minor use three parent collections then return to C',()=>{
 const r=analyzeHarmony(song('D-7 |G7 |C^7 |G-7 |C7 |F^7 |F- |C^7 |'));
 assert.deepEqual(r.events.map(e=>e.sharedTonality?.id),['C:ionian','C:ionian','C:ionian','F:ionian','F:ionian','F:ionian','C:aeolian','C:ionian']);
 assert.equal(r.events[6].interpretation.function,'modal-interchange');assert.equal(r.events[6].sharedTonality.borrowed,true);assert.ok(r.events[6].sharedTonality.notes.some(n=>n.note==='Ab'));
 assert.equal(new Set(r.sharedTonalityGroups.map(g=>g.tonality.id)).size,3);
});
