import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeHarmony} from '../src/lib/harmony-insights.js';
import {learningAnalysis,learningMaterials,learningMelodicSuggestions,chordScaleSummary,dominantParentScale} from '../src/lib/harmony-learning.js';
import {normalizeSettings,defaultSettings} from '../src/store/themes.js';
import {harmonyLearningLevel} from '../src/lib/harmony-settings.js';
import {recommendationSources} from '../src/lib/harmony-sources.js';
const song={key:'Bb',chart:'Bb^7 |G7b9 |C-7 |F7 |',meter:[4,4],style:'Medium Swing'};
const base=analyzeHarmony(song);

test('beginner G7b9 offers C harmonic minor and preserves the exact chord mode, resolutions and citation',()=>{
 const e=learningAnalysis(base,'beginner').events[1],option=learningMaterials(e,'beginner')[0];
 assert.equal(option.type,'scale');assert.equal(option.root,'C');assert.equal(option.name,'Harmonic minor');
 assert.deepEqual(option.notes.map(n=>n.note),['C','D','Eb','F','G','Ab','B']);
 assert.equal(option.notes.at(-1).degree,'7');assert.equal(option.parentMode.root,'G');assert.equal(option.parentMode.name,'Phrygian dominant');
 assert.equal(option.parentMode.notes.find(n=>n.note==='B').degree,'3');assert.equal(option.parentMode.notes.find(n=>n.note==='Ab').degree,'b2');
 for(const pair of [['B','C'],['F','Eb'],['Ab','G']])assert.ok(option.targets.some(t=>t.from===pair[0]&&t.to===pair[1]));
 assert.deepEqual(option.parentCaution.params,{0:'C-7',1:'B',2:'Bb'});
 assert.equal(chordScaleSummary(e,'beginner').name,'Harmonic minor');assert.equal(chordScaleSummary(e,'beginner').singleChord,true);
 const source=recommendationSources(option.sourceMaterialId,option.rules)[0];assert.equal(source.id,'AEB-HANDBOOK');assert.match(source.locator,/p.16.*choice 7/);
 assert.equal(base.events[1].sharedTonality,null,'the detailed musical analysis is not mutated');
});

test('all twelve transpositions retain note-set equivalence, spelling and stable occurrence identity',()=>{
 for(let displayTranspose=0;displayTranspose<12;displayTranspose++){
  const r=analyzeHarmony(song,{displayTranspose}),e=r.events[1],view=learningAnalysis(r,'beginner'),parent=dominantParentScale(e),original=e.materialOptions.find(o=>o.id==='phrygianDominant');
  assert.equal(parent.root,r.events[2].chord.root);
  assert.deepEqual(parent.notes.map(n=>n.pc).sort((a,b)=>a-b),original.notes.map(n=>n.pc).sort((a,b)=>a-b));
  assert.equal(parent.notes.length,new Set(parent.notes.map(n=>n.note[0])).size,'harmonic minor is spelled with seven different letters');
  assert.equal(view.events[1].occurrenceId,e.occurrenceId);assert.equal(view.byOccurrence[e.occurrenceId],view.events[1]);
 }
});

test('parent naming never overrides explicit alterations, suspensions, major or unknown destinations',()=>{
 for(const chart of ['G7b9 |C^7 |','G7b913 |C-7 |','G7b9#9 |C-7 |','G7sus |C-7 |','G7b9/A |C-7 |','G7b9 |n |']){
  const e=analyzeHarmony({...song,chart}).events[0];assert.equal(dominantParentScale(e),null,chart);
  assert.ok(!learningMaterials(e,'beginner').some(o=>o.name==='Harmonic minor'),chart);
 }
 const major=analyzeHarmony({...song,chart:'G7b9 |C^7 |'}).events[0];
 assert.equal(learningMaterials(major,'beginner')[0].name,'Half–whole diminished');
 assert.ok(!learningMaterials(major,'beginner').some(o=>o.id==='mixolydian'));
 const altered=analyzeHarmony({...song,chart:'G7alt |C^7 |'}).events[0];
 assert.ok(learningMaterials(altered,'beginner').some(o=>o.type==='scale'),'a required advanced scale is not hidden just because its difficulty is high');
});

test('levels expose progressive vocabulary and persisted preferences without changing cached analysis',()=>{
 assert.equal(defaultSettings.harmonyLearningLevel,'beginner');
 for(const mode of ['beginner','intermediate','advanced'])assert.equal(normalizeSettings({harmonyLearningLevel:mode}).harmonyLearningLevel,mode);
 assert.equal(harmonyLearningLevel('invalid'),'beginner');assert.equal(normalizeSettings({harmonyLearningLevel:'invalid'}).harmonyLearningLevel,'beginner');
 const e=base.events[1];assert.equal(learningMaterials(e,'intermediate')[0].name,'Phrygian dominant');
 assert.ok(learningMaterials(e,'intermediate').some(o=>o.id==='halfWhole'));assert.ok(learningMaterials(e,'advanced').some(o=>o.id==='altered'));
 assert.equal(learningMelodicSuggestions(e,'beginner').length,0);
 assert.ok(learningMelodicSuggestions(e,'intermediate').every(o=>o.fit!=='outside'));
 assert.ok(learningMelodicSuggestions(e,'advanced').some(o=>o.fit==='outside'&&o.reentry));
 assert.equal(learningAnalysis(base,'intermediate').events[1].sharedTonality.name,'Phrygian dominant');assert.equal(base.events[1].sharedTonality,null);const cached=analyzeHarmony(song);learningAnalysis(cached,'beginner');assert.equal(analyzeHarmony(song),cached);
});

test('beginner chart maps add only the dominant span and retain actual repeat/ending identities',()=>{
 const r=analyzeHarmony({...song,chart:'{G7b9 |N1 C-7 }N2 C^7 |'},{choruses:2}),view=learningAnalysis(r,'beginner');
 assert.equal(view.events.length,r.events.length);assert.equal(Object.keys(view.byOccurrence).length,r.events.length);
 for(const e of view.events){const original=r.byOccurrence[e.occurrenceId];if(e.sharedTonality?.singleChord){assert.ok(dominantParentScale(original));assert.equal(e.chord.symbol,'G7b9');}}
 assert.ok(view.events.some(e=>e.chord.symbol==='G7b9'&&e.sharedTonality?.name==='Harmonic minor'));
 assert.ok(view.events.some(e=>e.chord.symbol==='G7b9'&&!e.sharedTonality));
 for(const g of view.sharedTonalityGroups.filter(g=>g.tonality.singleChord))assert.ok(g.eventIds.every(id=>view.byEvent[id].some(e=>e.chord.symbol==='G7b9')));
});

test('plain G7 resolving to minor also gets a continuous beginner map with optional tensions explained',()=>{
 const r=analyzeHarmony({...song,chart:'Bb^7 G7 |C-7 F7 |'}),view=learningAnalysis(r,'beginner'),e=view.events[1];
 assert.equal(e.sharedTonality.root,'C');assert.equal(e.sharedTonality.name,'Harmonic minor');
 const option=learningMaterials(e,'beginner')[0];assert.equal(option.id,'phrygianDominant');assert.match(option.why.text,/optional when not written/);
 assert.ok(view.sharedTonalityGroups.some(g=>g.eventIds.includes(e.eventId)));
});

test('Copper maps each G dominant resolving to Cm7 and the passing E diminished seventh at every level',async()=>{
 const {samples}=await import('../src/lib/samples.js');
 const song=samples.find(s=>s.id==='copper');
 for(const displayTranspose of [0,2,-3]){
  const analysis=analyzeHarmony(song,{displayTranspose,choruses:2});
  for(const level of ['beginner','intermediate','advanced']){
   const view=learningAnalysis(analysis,level);
   for(const id of ['m1:e0','m4:e1','m6:e1','m9:e0','m10:e1','m12:e1']){
    const groups=view.sharedTonalityGroups.filter(g=>g.eventIds.includes(id));
    assert.equal(groups.length,1,id);
    assert.deepEqual(groups[0].eventIds,[id]);
    for(const event of view.byEvent[id]){
     const t=event.sharedTonality;
     assert.ok(t.singleChord);
     assert.equal(t.collection,id==='m9:e0'?'wholeHalf':level==='beginner'?'harmonicMinor':'phrygianDominant');
     assert.ok(event.chord.chordTones.every(note=>t.notes.some(n=>n.pc===note.pc)));
     assert.equal(analysis.byOccurrence[event.occurrenceId].sharedTonality,null);
    }
   }
   assert.equal(view.byEvent['m6:e0'][0].sharedTonality.collection,'ionian');
   assert.equal(view.byEvent['m7:e0'][0].sharedTonality.collection,'ionian');
  }
 }
});

test('Simple keeps one Bb map through Copper, including all applied dominants, repeats and diminished passing chords',async()=>{
 const {samples}=await import('../src/lib/samples.js');
 const raw=analyzeHarmony(samples[0],{choruses:3}),a=learningAnalysis(raw,'simple');
 assert.equal(normalizeSettings({harmonyLearningLevel:'simple'}).harmonyLearningLevel,'simple');
 assert.deepEqual(a.sharedTonalityGroups.map(g=>[g.tonality.id,g.startMeasure,g.endMeasure,g.eventIds.length]),[['Bb:ionian',0,15,24]]);
 assert.equal(a.events.length,72);
 assert.equal(a.events[1].interpretation.label,'V7b9/ii');
 assert.deepEqual(a.events[1].simple.changes,[{from:'Bb',to:'B',degree:'3',target:'C'},{from:'A',to:'Ab',degree:'b9',target:'G'}]);
 assert.deepEqual(a.events[2].simple.changes,[]);
 assert.deepEqual(a.events[3].simple.changes,[]);
 assert.deepEqual(a.events[5].simple.changes.map(n=>n.to),['B']);
 assert.deepEqual(a.events[13].simple.changes.map(n=>n.to),['E','Db']);
 assert.equal(a.byEvent['m1:e0'].length,3);
 assert.equal(a.byOccurrence[a.events[1].occurrenceId],a.events[1]);
 assert.ok(a.progressions.every(p=>p.steps.every(e=>e.simple)));
 assert.ok(raw.events[1].materialOptions.length);
 assert.equal(learningMaterials(raw.events[1],'simple').length,0);
 assert.equal(chordScaleSummary(raw.events[1],'simple').root,'Bb');
 assert.deepEqual(recommendationSources('simple').map(s=>s.id),['OMT-TON','BERKLEE-BURTON']);
});
test('Simple tracks transposition, minor leading tones, suspensions and no chord',()=>{
 for(let displayTranspose=0;displayTranspose<12;displayTranspose++){
  const a=learningAnalysis(analyzeHarmony(song,{displayTranspose}),'simple');
  assert.equal(a.sharedTonalityGroups.length,1);
  assert.deepEqual(a.events[1].simple.changes.map(n=>n.degree),['3','b9']);
  assert.equal(a.events[1].simple.changes[0].target,a.events[2].chord.root);
 }
 const a=learningAnalysis(analyzeHarmony({...song,key:'A-',chart:'A-7 |E7 |A-7 |E7sus |n |E7alt |'}),'simple');
 assert.equal(a.events[0].sharedTonality.name,'natural minor');
 assert.equal(a.events[1].simple.changes[0].to,'G#');
 assert.equal(a.events[3].simple.changes.length,0);
 assert.equal(a.events[4].sharedTonality,null);
 assert.equal(a.events[5].simple.focus,true);
});
test('Simple distinguishes a passing ii–V from a sustained new key and a return home',()=>{
 const view=chart=>learningAnalysis(analyzeHarmony({...song,key:'C',chart}),'simple');
 assert.equal(view('C^7 |E-7 A7 |D-7 G7 |C^7 |').sharedTonalityGroups.length,1);
 const a=view('C^7 |D-7 |G7 |C^7 |E-7 |A7 |D^7 |D^7 |D-7 |G7 |C^7 |');
 assert.deepEqual(a.sharedTonalityGroups.map(g=>[g.tonality.root,g.startMeasure,g.endMeasure]),[['C',0,3],['D',4,7],['C',8,10]]);
});

test('Simple selects one temporary note for each altered chord in Copper After Midnight in G',async()=>{
 const {samples}=await import('../src/lib/samples.js');
 const {simplePlayNote}=await import('../src/lib/harmony-learning.js');
 const raw=analyzeHarmony(samples.find(s=>s.id==='copper'),{displayTranspose:-3,choruses:1});
 const view=learningAnalysis(raw,'simple');
 assert.equal(view.sharedTonalityGroups.length,1);
 assert.equal(view.sharedTonalityGroups[0].tonality.root,'G');
 assert.equal(simplePlayNote(view.events[0]),null);
 assert.deepEqual(simplePlayNote(view.events[1]),{degree:'3',from:'G',to:'G#',target:'A'});
 assert.equal(view.events[1].simple.changes[1].to,'F');
 assert.equal(simplePlayNote(view.events[2]),null);
 const dominants=view.events.filter(e=>simplePlayNote(e)?.to==='G#');
 assert.deepEqual(dominants.map(e=>e.eventId),['m1:e0','m4:e1','m6:e1','m10:e1','m12:e1']);
 for(const level of ['beginner','intermediate','advanced']){
  assert.equal(simplePlayNote(learningAnalysis(raw,level).events[1]),null);
 }
});
