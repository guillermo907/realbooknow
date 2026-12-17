import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeHarmony} from '../src/lib/harmony-insights.js';
import {learningAnalysis} from '../src/lib/harmony-learning.js';
import {harmonyBarIndex} from '../src/lib/harmony-presentation.js';

const chart=(chart,key='C',displayTranspose=0)=>analyzeHarmony({chart,key,meter:[4,4],style:'Swing'},{displayTranspose});
test('descending ii–subV, applied cadences and approaches to V have distinct destinations',()=>{
 for(let t=0;t<12;t++){
  const direct=chart('E-7 |Eb7 |D-7 |','C',t);
  assert.equal(direct.events[0].interpretation.function,'predominant');
  assert.equal(direct.events[1].interpretation.label,'subV7/ii');
  assert.equal(direct.events[2].interpretation.function,'tonic');
  assert.equal(direct.progressions[0].label,'ii–subV–i');
  const approach=learningAnalysis(chart('G-7 Db7 C7 |F6 |','F',t),'intermediate');
  assert.equal(approach.events[1].interpretation.label,'subV7/V');
  assert.equal(approach.events[1].sharedTonality.collection,'lydianDominant');
  assert.equal(approach.progressions[0].label,'ii–subV/V–V–I');
  assert.equal(approach.progressions[0].key,approach.key);
 }
 assert.equal(chart('D-7 |Db7 |').progressions[0].closed,false);
 assert.equal(chart('D-7 |n |Db7 |C^7 |').progressions.length,0);
 assert.ok(chart('Ab-7 |Db7 |C^7 |').progressions.some(p=>p.kind==='tritone-cadence'));
});
test('repeated local ii–V and delayed secondary dominant retain their targets',()=>{
 const view=learningAnalysis(chart('C-7 F7 |C-7 F7 |Bb^7 |G7 |x |G-7 |C7 Db7 C7 |F^7 |','F'),'intermediate');
 for(const e of view.events.slice(0,5))assert.equal(e.sharedTonality.id,'Bb:ionian');
 for(const e of view.events.slice(5,7))assert.equal(e.interpretation.label,'V7/V');
 assert.equal(view.events[5].nextChord,'G-7');
 assert.ok(view.progressions.some(p=>p.label==='ii–V–subV/V–V–I'));
});
test('local scales cover changes, slash continuations and repeat symbols without inventing harmony over rests',()=>{
 const raw=chart('C^7#5 |E+ |Fo |G7b9sus |A7b13 |G9b5 |D-b6 W/C |G7susadd3 |G7alt C^7 |x |n |');
 for(const level of ['simple','beginner','intermediate','advanced']){
  const view=learningAnalysis(raw,level),bars=harmonyBarIndex(view);
  for(const e of view.events){
   const groups=bars.get(e.measure).scales.filter(g=>g.eventIds.includes(e.eventId));
   assert.ok(groups.length,e.symbol);
   if(e.type==='nc'){assert.ok(groups[0].tonality.reference);assert.equal(e.sharedTonality,null);continue;}
   assert.ok(e.sharedTonality?.notes.length,e.symbol);
   if(level!=='simple')assert.ok(e.chord.requiredTones.every(t=>e.sharedTonality.notes.some(n=>n.pc===t.pc)),e.symbol);
  }
  assert.equal(view.byEvent['m6:e1'][0].chord.root,'D');
  assert.equal(view.byEvent['m6:e1'][0].chord.bass,'C');
  assert.equal(bars.get(9).chords.length,2);
 }
});
test('written-only recovery preserves playback diagnostics and does not append visits',()=>{
 const raw=chart('C^7 |D-7 |G7<D.S. al Fine> |');
 assert.match(raw.error,/Segno/);
 const view=learningAnalysis(raw,'beginner');
 assert.equal(view.events.length,0);
 assert.equal(harmonyBarIndex(view).size,3);
 assert.ok(view.byEvent['m1:e0'][0].sharedTonality);
});
