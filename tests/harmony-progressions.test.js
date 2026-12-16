import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeHarmony} from '../src/lib/harmony-insights.js';
import {harmonyFunctionTone,visibleBracketGroups,progressionSegments,continuousProgressionSegments,progressionDisplayLabel,progressionBarLabel,notationOverlap} from '../src/lib/harmony-progressions.js';
import {harmonyPitch} from '../src/lib/harmony-theory.js';
import {TRANSLATIONS} from '../src/lib/i18n.js';
const song=(chart,key='C')=>({chart,key,meter:[4,4],tempo:120,style:'Medium Swing'});
const analyze=(chart,key='C',options={})=>analyzeHarmony(song(chart,key),options);
const find=(r,kind)=>r.progressions.find(p=>p.kind===kind);

test('a major ii–V–I is one bounded progression with a compatible parent collection',()=>{
 const r=analyze('F^7 |D-7 |G7 |C^7 |Ab^7 |'),p=find(r,'ii-v-i');
 assert.deepEqual(p.steps.map(e=>e.chord.symbol),['D-7','G7','C^7']);assert.deepEqual(p.members.map(e=>e.measure),[1,2,3]);assert.equal(p.key,'C');assert.equal(p.applied,false);
 const map=p.strategies.find(s=>s.id==='tonal-map');assert.equal(map.fit,'direct');assert.deepEqual(map.notes.map(n=>n.note),['C','D','E','F','G','A','B']);assert.ok(map.steps.every(s=>!s.add.length&&!s.omit.length));
 const lines=p.strategies.find(s=>s.id==='guide-lines');assert.ok(lines.paths.some(p=>p.notes.map(n=>n.note).join(',')==='F,F,E'));assert.ok(lines.paths.some(p=>p.notes.map(n=>n.note).join(',')==='C,B,C'));assert.equal(lines.category,'melodic');
});
test('a VI dominant turnaround keeps its local chromatic changes explicit',()=>{
 const r=analyze('Bb^7 |G7b9 |C-7 |F7 |Bb^7 |','Bb'),p=find(r,'turnaround');assert.equal(p.label,'I–VI7–ii–V–I');
 const map=p.strategies.find(s=>s.id==='tonal-map');assert.equal(map.fit,'conditional');assert.deepEqual(map.steps[1].add.map(n=>n.note),['Ab','B']);assert.deepEqual(map.steps[1].omit.map(n=>n.note),['Bb','A']);
 const short=r.progressionGroups.find(g=>g.kind==='ii-v-i'),long=r.progressionGroups.find(g=>g.kind==='turnaround');assert.equal(short.bracketDefault,true);assert.equal(long.bracketDefault,false);
 assert.deepEqual(r.byProgression[short.occurrenceIds[0]].eventIds,['m2:e0','m3:e0','m4:e0']);assert.ok(r.progressionsByEvent['m2:e0'].includes(long.id));assert.ok(r.progressionsByEvent['m2:e0'].includes(short.id));
});
test('a fully diatonic I–vi–ii–V can use one tonal map but still has a small ii–V delimiter',()=>{
 const r=analyze('C^7 |A-7 |D-7 |G7 |'),p=find(r,'turnaround');assert.equal(p.closed,false);assert.equal(p.strategies.find(s=>s.id==='tonal-map').fit,'direct');
 const small=find(r,'ii-v');assert.equal(small.closed,false);assert.deepEqual(small.members.map(m=>m.measure),[2,3]);assert.equal(small.confidence,'plausible');
});
test('minor cadences respect the tonic seventh rather than claiming one unchanged harmonic minor scale',()=>{
 const p=find(analyze('Dh7 |G7b9 |C-7 |','C-'),'ii-v-i'),map=p.strategies.find(s=>s.id==='tonal-map');assert.equal(p.label,'iiø–V–i');assert.equal(map.fit,'conditional');assert.deepEqual(map.steps[2].add.map(n=>n.note),['Bb']);assert.deepEqual(map.steps[2].omit.map(n=>n.note),['B']);
 const melodicTonic=find(analyze('Dh7 |G7b9 |C-^7 |','C-'),'ii-v-i');assert.equal(melodicTonic.strategies.find(s=>s.id==='tonal-map').fit,'direct');
});
test('local cadences label the destination degree, including iii and V',()=>{
 const third=find(analyze('C^7 |F#h7 |B7 |E-7 |F^7 |'),'ii-v-i');assert.equal(third.applied,true);assert.equal(third.key,'E-');assert.equal(third.targetDegree,'iii');assert.equal(third.globalKey,'C');assert.deepEqual(third.members.map(m=>m.measure),[1,2,3]);
 const fifth=find(analyze('A-7 |D7 |G^7 |'),'ii-v-i');assert.equal(fifth.targetDegree,'V');assert.equal(fifth.key,'G');
});
test('substitute and backdoor cadences are identified by motion and quality',()=>{
 assert.equal(find(analyze('D-7 |Db7 |C^7 |'),'tritone-cadence').key,'C');assert.equal(find(analyze('F-7 |Bb7 |C^7 |'),'backdoor').label,'iv–bVII–I');
 assert.equal(find(analyze('D^7 |G-7 |C7 |'),'ii-v-i'),undefined);
});
test('N.C. and unsupported symbols break detection rather than being skipped',()=>{
 for(const chart of ['D-7 |n |G7 |C^7 |','D-7 |Cmagic7 |G7 |C^7 |'])assert.equal(find(analyze(chart),'ii-v-i'),undefined);
 assert.equal(find(analyze('D-7 |n |G7 |'),'ii-v'),undefined);
});
test('sustained chords retain membership, but delimiters stop at the tonic arrival',()=>{
 const p=find(analyze('D-7 |p |G7 |C^7 |p |p |'),'ii-v-i');assert.deepEqual(p.members.map(m=>m.measure),[0,1,2,3]);assert.equal(p.endMeasure,3);assert.equal(p.steps.length,3);
 const r=analyze('D-7 G7 C^7 F^7 |');assert.deepEqual(find(r,'ii-v-i').eventIds,['m0:e0','m0:e1','m0:e2']);
});
test('actual repeat endings yield different progressions without inventing a tonic on every pass',()=>{
 const r=analyze('{D-7 |G7 |N1 C^7 }N2 E^7 |');const complete=r.progressions.filter(p=>p.kind==='ii-v-i');assert.equal(complete.length,1);assert.equal(complete[0].steps.at(-1).chord.symbol,'C^7');
 assert.ok(r.progressions.some(p=>p.kind==='ii-v'&&!p.closed));
 const loop=analyze('D-7 |G7 |C^7 |','C',{range:[0,1],choruses:2});assert.equal(find(loop,'ii-v-i'),undefined);assert.ok(find(loop,'ii-v'));
});
test('wrapped form locations explicitly show the return rather than a misleading 1–1 range',()=>{
 const p=find(analyze('C^7 |A7 |D-7 |G7 |','C',{choruses:2}),'turnaround');assert.equal(progressionBarLabel(p),'1–4 ↪ 1');
 assert.equal(progressionBarLabel(find(analyze('D-7 |G7 |C^7 |'),'ii-v-i')),'1–3');
});
test('all twelve transpositions preserve local cadence identities and destination degree',()=>{
 const s=song('F#h7 |B7 |E-7 |');const original=find(analyzeHarmony(s),'ii-v-i');
 for(let displayTranspose=0;displayTranspose<12;displayTranspose++){
  const p=find(analyzeHarmony(s,{displayTranspose}),'ii-v-i');assert.equal(p.id,original.id);assert.equal(p.targetDegree,'iii');assert.equal(p.applied,true);
  const map=p.strategies.find(s=>s.id==='tonal-map');for(const step of map.steps)assert.ok(step.notes.every(t=>harmonyPitch(t.note)===t.pc));
 }
});
test('brackets include only detected cells, split across rows and jump boundaries, and retain glyph clearance',()=>{
 const members=['a','b','c'].map(eventId=>({eventId})),rects={a:{left:100,right:200,bottom:180,clearance:20},b:{left:200,right:300,bottom:180,clearance:12},c:{left:0,right:100,bottom:280,clearance:8},unrelated:{left:300,right:400,bottom:180}};
 const parts=progressionSegments(members,rects);assert.equal(parts.length,2);assert.equal(parts[0].left,100);assert.equal(parts[0].right,300);assert.equal(parts[0].clearance,12);assert.equal(parts[1].width,100);assert.equal(parts[0].continuesAfter,true);assert.equal(parts[1].continuesBefore,true);
 assert.equal(progressionSegments(members.slice(0,2),{a:rects.a,b:{...rects.b,left:20,right:80}}).length,2);
 assert.deepEqual(progressionSegments([{eventId:'missing'}],rects),[]);
 assert.deepEqual(progressionSegments([{eventId:'a'}],{a:{...rects.a,clearance:0}}),[],'a bracket must yield to an overflowing glyph');
 assert.equal(notationOverlap({left:0,top:0,width:44,height:44},{left:44,top:0,width:20,height:20}),false);assert.equal(notationOverlap({left:0,top:0,width:44,height:44},{left:40,top:20,width:20,height:20}),true);
});
test('function colors carry different semantic roles while material and melodic choices stay separate',()=>{
 const r=analyze('D-7 |G7b9 |C^7 |');assert.deepEqual(r.events.map(harmonyFunctionTone),['predominant','dominant','tonic']);
 for(const e of r.events){assert.ok(e.materialOptions.every(o=>['scale','arpeggio','pentatonic'].includes(o.type)));assert.ok(e.melodicSuggestions.every(o=>o.type==='chromatic device'));assert.ok(!e.materialOptions.some(o=>o.id==='Chromatic enclosure'));}
});
test('progression teaching copy has translations and cited rules in all supported languages',()=>{
 const cases=[analyze('D-7 |G7 |C^7 |'),analyze('Bb^7 |G7b9 |C-7 |F7 |Bb^7 |','Bb'),analyze('F-7 |Bb7 |C^7 |'),analyze('D-7 |Db7 |C^7 |'),analyze('D-7 |G7 |')];
 for(const r of cases)for(const p of r.progressions){const messages=[p.why,...p.assumptions,...p.strategies.flatMap(s=>[s.why,s.caution,...s.steps.map(e=>e.qualification)])].filter(Boolean);for(const locale of ['es','fr','de'])for(const m of messages)assert.ok(Object.hasOwn(TRANSLATIONS[locale],m.text),locale+': '+m.text);}
});

test('visible brackets suppress contained incomplete duplicates but keep explicit selections',()=>{
 const groups=[{id:'complete',kind:'ii-v-i',bracketDefault:true,eventIds:['a','b','c']},{id:'pair',kind:'ii-v',bracketDefault:true,eventIds:['a','b']},{id:'duplicate',bracketDefault:true,eventIds:['a','b','c']},{id:'adjacent',bracketDefault:true,eventIds:['c','d','e']}];
 assert.deepEqual(visibleBracketGroups(groups).map(g=>g.id),['complete','adjacent']);
 assert.deepEqual(visibleBracketGroups(groups,'pair').map(g=>g.id),['pair','adjacent']);
});

test('continuous progression strokes ignore measure numbers below the stroke and label only the beginning',()=>{
 const members=['a','b','c'].map(eventId=>({eventId}));
 const rects={a:{left:20,right:120,annotationY:60},b:{left:130,right:230,annotationY:60},c:{left:240,right:340,annotationY:60}};
 const number={left:125,top:64,width:6,height:9};
 let lines=continuousProgressionSegments(members,rects,[number]);
 assert.equal(lines.length,1);assert.equal(lines[0].left,20);assert.equal(lines[0].right,340);assert.equal(lines[0].baseline,60);assert.equal(lines[0].showLabel,true);
 // An actual stroke collision moves the entire line, preserving membership.
 lines=continuousProgressionSegments(members,rects,[{...number,top:59,height:2}]);assert.equal(lines.length,1);assert.ok(lines[0].baseline<60);assert.deepEqual(lines[0].eventIds,['a','b','c']);
 lines=continuousProgressionSegments(members,{...rects,c:{left:20,right:120,annotationY:180}});
 assert.equal(lines.length,2);assert.deepEqual(lines.map(s=>s.showLabel),[true,false]);assert.equal(lines[1].continuesBefore,true);
});

test('display labels identify minor arrivals and applied destinations consistently in all transpositions',()=>{
 for(let displayTranspose=0;displayTranspose<12;displayTranspose++){
  const p=find(analyze('E-7 |A7 |D-7 |','C',{displayTranspose}),'ii-v-i');assert.equal(progressionDisplayLabel(p),'ii–V–Im / II');
  const third=find(analyze('F#h7 |B7 |E-7 |','C',{displayTranspose}),'ii-v-i');assert.equal(progressionDisplayLabel(third),'iiø–V–Im / III');
  const flatThird=find(analyze('F-7 |Bb7 |Eb^7 |','C',{displayTranspose}),'ii-v-i');assert.equal(progressionDisplayLabel(flatThird),'ii–V–I / bIII');
 }
 assert.equal(progressionDisplayLabel(find(analyze('D-7 |G7 |C^7 |'),'ii-v-i')),'ii–V–I');
 assert.equal(progressionDisplayLabel(find(analyze('Dh7 |G7b9 |C-7 |','C-'),'ii-v-i')),'iiø–V–Im');
 assert.equal(progressionDisplayLabel(find(analyze('D-7 |G7 |'),'ii-v')),'ii–V');
});
