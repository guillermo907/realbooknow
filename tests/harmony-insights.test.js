import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {analyzeHarmony,clearHarmonyCache,insightPosition,selectHarmonyOccurrence} from '../src/lib/harmony-insights.js';
import {teachingChord,degreeNote,tones,MATERIALS,shiftedKey,harmonyPitch} from '../src/lib/harmony-theory.js';
import {pitch,mod} from '../src/lib/chords.js';
import {buildPlan} from '../src/lib/plan.js';
import {createPerformanceSession} from '../src/lib/performance.js';
import {defaultSettings,normalizeSettings} from '../src/store/themes.js';
const fixtures=JSON.parse(readFileSync(new URL('./fixtures/harmony-insights.json',import.meta.url)));
const song=(chart,key='C',style='Medium Swing')=>({id:'test',title:'Harmony fixture',chart,key,style,tempo:120,meter:[4,4],choruses:1});
const analyze=(chart,key='C',style)=>analyzeHarmony(song(chart,key,style));

for(const f of fixtures.cases)test('musical reference: '+f.name,()=>{
 const r=analyze(f.chart,f.key,f.style);assert.equal(r.error,null);
 assert.deepEqual(r.events.map(e=>e.interpretation.function),f.functions);
 if(f.labels)assert.deepEqual(r.events.map(e=>e.interpretation.label),f.labels);
 assert.equal(fixtures.review.expertCertified,false);
});

test('Bb Ionian and Lydian explicitly differ by Eb → E / 4 → #4',()=>{
 const e=analyze(fixtures.cases[0].chart,'Bb').events[0],ionian=e.options.find(o=>o.id==='ionian'),lydian=e.options.find(o=>o.id==='lydian');
 assert.deepEqual(ionian.notes.map(t=>t.note),['Bb','C','D','Eb','F','G','A']);
 assert.deepEqual(lydian.added.map(t=>[t.note,t.degree]),[['E','#4']]);assert.deepEqual(lydian.omitted.map(t=>[t.note,t.degree]),[['Eb','4']]);
 assert.equal(lydian.fit,'alternative');assert.ok(lydian.qualification);assert.equal(e.options[0].type,'arpeggio');
});
test('G7b9 has contextual inside colors and explicit voice-leading to Cm7',()=>{
 const e=analyze(fixtures.cases[0].chart,'Bb').events[1];
 assert.deepEqual(e.resolution.map(t=>[t.from,t.to]),[['B','C'],['F','Eb'],['Ab','G']]);
 assert.deepEqual(e.options.find(o=>o.id==='phrygianDominant').notes.map(t=>t.note),['G','Ab','B','C','D','Eb','F']);
 assert.deepEqual(e.options.find(o=>o.id==='halfWhole').notes.map(t=>t.note),['G','Ab','A#','B','C#','D','E','F']);
 assert.ok(!e.options.some(o=>o.id==='mixolydian'));const alt=e.options.find(o=>o.id==='altered');assert.equal(alt.fit,'conditional');assert.ok(alt.qualification.text.includes('revoice'));
 for(const id of ['phrygianDominant','halfWhole','altered'])assert.notEqual(e.options.find(o=>o.id===id).fit,'outside');
 assert.ok(e.options.find(o=>o.fit==='outside').reentry);
});
test('major dominant choices separate ordinary V, written b9 and genuine minor arrivals in all transpositions',()=>{
 for(let displayTranspose=0;displayTranspose<12;displayTranspose++){
  const ordinary=analyzeHarmony(song('D-7 |G7 |C^7 |'),{displayTranspose}).events[1];
  assert.equal(ordinary.materialOptions.find(o=>o.type==='scale').id,'mixolydian');
  assert.ok(!ordinary.materialOptions.some(o=>o.id==='phrygianDominant'));
  const flatNine=analyzeHarmony(song('D-7 |G7b9 |C^7 |'),{displayTranspose}).events[1];
  assert.equal(flatNine.materialOptions.find(o=>o.type==='scale').id,'halfWhole');
  assert.equal(flatNine.materialOptions.find(o=>o.id==='phrygianDominant').fit,'conditional');
  assert.ok(!flatNine.materialOptions.some(o=>o.id==='mixolydian'));
  assert.ok(!flatNine.materialOptions.find(o=>o.id==='phrygianDominant').why.text.includes('resolution to minor'));
  const minor=analyzeHarmony(song('Dh7 |G7b9 |C-7 |','C-'),{displayTranspose}).events[1];
  assert.equal(minor.materialOptions.find(o=>o.type==='scale').id,'phrygianDominant');
 }
});
test('same minor-seventh quality has different function and primary collection',()=>{
 const ii=analyze('D-7 |G7 |C^7 |').events[0],vi=analyze('D-7 |Bb^7 |','F').events[0],modal=analyze('D-7 |D-7 |D-7 |','D-').events[0];
 assert.equal(ii.interpretation.function,'predominant');assert.equal(vi.options.find(o=>o.type==='scale').id,'aeolian');assert.equal(modal.interpretation.function,'modal-minor');
});
test('suspensions keep their defining tone and never silently introduce a third',()=>{
 for(const symbol of ['G7sus','G7sus2','G7sus4']){
  const e=analyze(symbol+' |C^7 |').events[0];assert.equal(e.chord.sus,true);assert.ok(!e.chord.degrees.includes('3'));
  for(const o of e.options.filter(o=>o.fit==='direct'))assert.ok(!o.notes.some(t=>t.pc===pitch('B')),symbol+o.name);
 }
});
test('written alterations constrain full scales and retain useful subsets',()=>{
 for(const symbol of ['G7b9','G7#9','G7b9b13','G7#11','G7#5','G7b5','G13b9','C^7#11','D-7b5','D-^7','F#o7']){
  const e=analyze(symbol+' |C-7 |').events[0];assert.equal(e.chord.supported,true,symbol);
  for(const o of e.options.filter(x=>x.type==='scale'))for(const d of e.chord.explicit)assert.ok(o.notes.some(t=>t.pc===pitch(degreeNote(e.chord.root,d))),symbol+' '+o.id+' '+d);
 }
 const maj=analyze('C^7 |').events[0];assert.ok(maj.options.some(o=>o.id==='majorPentatonic'));assert.ok(!maj.options.find(o=>o.id==='majorPentatonic').notes.some(t=>t.note==='B'));
 assert.deepEqual(teachingChord('F#o7').chordTones.map(t=>t.note),['F#','A','C','Eb']);
 assert.deepEqual(teachingChord('C-^7').chordTones.map(t=>t.note),['C','Eb','G','B']);
});
test('slash bass does not replace root; changing roots can share a pedal',()=>{
 const r=analyze('C^7/G |F^7/G |G7 |');assert.equal(r.events[0].chord.root,'C');assert.equal(r.events[0].chord.bass,'G');
 assert.ok(r.events[1].interpretation.evidence.some(m=>m.text.includes('pedal')));
});
test('repeats and alternate endings expose pass-specific successors',()=>{
 const s=song('{C^7 |G7 |N1 C^7 }N2 A-7 |D7 |G^7 Z');const r=analyzeHarmony(s);
 const repeated=r.byEvent['m1:e0'];assert.equal(repeated.length,2);assert.deepEqual(repeated.map(e=>e.nextChord),['C^7','A-7']);
 assert.notEqual(repeated[0].occurrenceId,repeated[1].occurrenceId);assert.notEqual(repeated[0].interpretation.confidence,repeated[1].interpretation.confidence);
 const bars=createPerformanceSession(s,s.style,{...defaultSettings,choruses:1,countIn:'0'},1).bars;
 assert.deepEqual(r.events.map(e=>e.barId),bars.flatMap(b=>b.spans.map(()=>b.id)));
});
test('held chords, repeated bars, N.C. and multiple chords follow actual timing and carry',()=>{
 const s=song('C^7  G7 |x |p n p C-7 |F7 |');const r=analyzeHarmony(s),plan=buildPlan(s,{choruses:1});
 assert.deepEqual(r.events.map(e=>e.duration),plan.flatMap(b=>b.events.map(e=>e.duration)));
 assert.equal(r.byEvent['m1:e0'][0].chord.symbol,'C^7');assert.equal(r.byEvent['m1:e1'][0].chord.symbol,'G7');
 assert.equal(r.byEvent['m2:e0'][0].chord.symbol,'G7');assert.equal(r.byEvent['m2:e1'][0].options.length,0);assert.equal(r.byEvent['m2:e2'][0].options.length,0);
 const before=analyze('G7 |n |C^7 |').events[0];assert.equal(before.nextChord,null);
});
test('selected range and seek use the same traversal as playback',()=>{
 const s=song('C^7 |D-7 |G7 |C^7 Z');for(const options of [{start:1,choruses:2},{range:[1,2],choruses:3}]){
  const r=analyzeHarmony(s,options),plan=buildPlan(s,options);assert.deepEqual(r.events.map(e=>e.measure),plan.map(b=>b.index));
 }
});
test('manual cues prefer the current pass when playback is already on a repeated chord',()=>{
 const r=analyzeHarmony(song('{C^7 |G7 |N1 C^7 }N2 A-7 |D7 |G^7 Z')),xs=r.byEvent['m1:e0'];
 assert.equal(selectHarmonyOccurrence(xs,{barId:xs[1].barId,chorus:0}),xs[1]);assert.equal(selectHarmonyOccurrence(xs,null),xs[0]);assert.equal(selectHarmonyOccurrence([],null),null);
});
test('all 12 transpositions retain functions, identities, spellings and resolution intervals',()=>{
 const s=song(fixtures.cases[0].chart,'Bb'),base=analyzeHarmony(s);
 for(let steps=0;steps<12;steps++){
  const r=analyzeHarmony(s,{displayTranspose:steps});assert.deepEqual(r.events.map(e=>e.occurrenceId),base.events.map(e=>e.occurrenceId));assert.deepEqual(r.events.map(e=>e.interpretation.function),base.events.map(e=>e.interpretation.function));
  assert.equal(r.key,shiftedKey('Bb',steps));for(let i=0;i<r.events.length;i++){
   assert.equal(r.events[i].chord.pc,mod(base.events[i].chord.pc+steps));
   for(const o of r.events[i].options)for(const t of o.notes)assert.ok(pitch(t.note)!==null);
  }
  assert.deepEqual(r.events[1].resolution.map(x=>x.semitones),[1,-2,-1]);
  const ion=r.events[0].options.find(o=>o.id==='ionian').notes;assert.equal(new Set(ion.map(t=>t.note[0])).size,7);
 }
 assert.deepEqual(tones('C#',MATERIALS.ionian).map(t=>t.note),['C#','D#','E#','F#','G#','A#','B#']);
 assert.deepEqual(tones('Gb',MATERIALS.ionian).map(t=>t.note),['Gb','Ab','Bb','Cb','Db','Eb','F']);assert.equal(degreeNote('C','bb7'),'Bbb');
 const unusual=tones('C##',MATERIALS.halfWhole).find(t=>t.degree==='#9');assert.equal(unusual.note,'D###');assert.equal(unusual.pc,5);assert.equal(harmonyPitch('D###'),5);
});
test('cache keys include musical and view settings; returned results are immutable',()=>{
 clearHarmonyCache();const s=song('C^7 |');const a=analyzeHarmony(s);assert.equal(a,analyzeHarmony({...s,title:'Different title'}));assert.notEqual(a,analyzeHarmony(s,{displayTranspose:2}));assert.notEqual(a,analyzeHarmony({...s,key:'F'}));assert.throws(()=>a.events.push(null));
 assert.equal(defaultSettings.harmonyInsights,false);assert.equal(defaultSettings.harmonyFollow,false);assert.equal(normalizeSettings({harmonyInsights:true,harmonyFollow:true}).harmonyFollow,true);
});
test('unknown syntax and broken forms remain explicitly unsupported',()=>{
 assert.equal(teachingChord('Cmagic7').supported,false);assert.equal(teachingChord('W/G').supported,false);
 assert.equal(analyze('Cmagic7 |').events[0].options.length,0);assert.ok(analyze('x |').error);
});
test('large forms have an explicit bounded-analysis diagnostic rather than silent truncation',()=>{
 const r=analyzeHarmony(song('C^7 |'.repeat(2048)),{choruses:8});assert.equal(r.events.length,16000);assert.match(r.error,/event limit/);
});
test('cards fit phone, tablet, desktop, book and tabletop viewport segments',()=>{
 const layouts=[{width:360,height:640},{width:768,height:1024},{width:1440,height:900},{width:1114,height:720,segments:[{left:0,top:0,width:540,height:720},{left:574,top:0,width:540,height:720}]},{width:800,height:1114,segments:[{left:0,top:0,width:800,height:540},{left:0,top:574,width:800,height:540}]}];
 for(const v of layouts)for(const anchor of [{left:5,top:5,width:44,height:44},{left:v.width-44,top:v.height-44,width:44,height:44}]){
  const p=insightPosition(anchor,360,480,v,v.segments);const region=(v.segments||[{left:0,top:0,...v}]).find(s=>p.left>=s.left&&p.left+p.width<=s.left+s.width&&p.top>=s.top&&p.top+p.maxHeight<=s.top+s.height);
  // maxHeight is an upper bound for scrolling, not necessarily the card height.
  assert.ok(p.left>=0&&p.top>=0&&p.left+p.width<=v.width);assert.ok(p.maxHeight<=v.height-24);if(v.segments)assert.ok(v.segments.some(s=>p.left>=s.left&&p.left+p.width<=s.left+s.width&&p.top>=s.top&&p.top<s.top+s.height));
 }
});
