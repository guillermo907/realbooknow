import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceTimeline,choices,role} from '../src/lib/harmony-practice.js';
import {analyzeHarmony} from '../src/lib/harmony-insights.js';
function rows(chart,pins,displayTranspose=0){
 const a=analyzeHarmony({key:'Bb',chart},{displayTranspose});
 const t=practiceTimeline(a,pins);return a.events.map(e=>t.get(e.occurrenceId));
}
test('one shared scale covers the cadence and the seventh lands on the next third',()=>{
 const [ii,v]=rows('C-7 |F7 |Bb^7 Z');
 assert.equal(ii.bars,2);assert.equal(ii.finish,'Bb^7');assert.equal(ii.change,undefined);
 assert.equal(v.pick.root,'Bb');assert.equal(v.land.from.note,'Eb');assert.equal(v.land.to.note,'D');
 assert.equal(role(v.land.from,v.e.chord),'chord');
 const list=choices(v);
 for(const id of ['mixolydian','lydianDominant','altered','halfWhole','wholeTone','bebop','blues','tritone','backdoor','extensions','upper','guides','enclose'])assert.ok(list.some(o=>o.id===id),id);
 assert.equal(new Set(list.map(o=>o.group)).size,7);
});
test('session pins survive transposition, altered choices explain clashes, and changes respect beat three',()=>{
 const [ii,v]=rows('C-7 F7 |Bb^7 Z',{'m0:e1':'altered'},2);
 assert.equal(ii.until.beat,2);assert.equal(v.pick.name,'Altered');assert.equal(v.pick.root,'G');
 assert.equal(v.land.to.note,'E');assert.equal(v.pinned,true);
 for(const id of ['melodicMinor','harmonicMinor'])assert.equal(choices(ii).find(o=>o.id===id).group,2);
});
test('Original does not fork a stale stopped performance',async()=>{
 const {PracticeEngine}=await import('../src/lib/audio.js');
 const engine=new PracticeEngine(),song={id:'chart',key:'Bb',chart:'C-7 |F7 |Bb^7 Z'};
 engine.song={...song,transpose:2};engine.performance={bars:[]};
 engine.stop();engine.setSong(song,0);
 assert.equal(engine.song.transpose,0);assert.equal(engine.pending,null);
});
test('minor ii–V–i stays in harmonic minor until a minor seventh rules it out',()=>{
 const [ii,v,i]=rows('Ch7 |F7b9 |Bb-7 Z');
 assert.equal(ii.pick.name,'Harmonic minor');
 assert.equal(ii.bars,1);
 assert.equal(v.change.root,i.pick.root);
 assert.ok(!i.pick.notes.some(t=>t.note==='A'));
});
test('backdoor and tritone substitutions use Lydian dominant, diminished uses whole–half',()=>{
 for(const chart of ['Eb-7 |Ab7 |Bb^7 Z','C-7 |B7 |Bb^7 Z'])assert.equal(rows(chart)[1].pick.name,'Lydian dominant');
 assert.equal(rows('Eo7 |F7 Z')[0].pick.name,'Whole–half diminished');
});
test('beginner and easy prioritize available standards and respect the current scope',async()=>{
 const {createSongSearch}=await import('../src/lib/search-scope.js');
 const search=createSongSearch([{title:'Autumn Leaves'},{title:'Blue Bossa',trashed:true},{title:'Giant Steps'}],s=>s.toLowerCase(),x=>x);
 for(const query of ['beginner','easy'])assert.deepEqual(search(query,12).songs.map(s=>s.title),['Autumn Leaves']);
});
test('signed-in pins survive serialization without editing the public song',async()=>{
 const {hydrateLibrary,serializeLibrary}=await import('../src/lib/libraryScopes.js');
 const {reducer}=await import('../src/store/libraryReducer.js');
 const catalog=[{id:'one',title:'One',chart:'C7 |F^7 Z'}],pin={'m0:e0':'bebop'};
 const state=reducer({...hydrateLibrary(catalog),revision:0},{type:'UPDATE',id:'one',patch:{insightPins:pin}});
 assert.deepEqual(hydrateLibrary(catalog,serializeLibrary(state)).songs[0].insightPins,pin);
 assert.equal(catalog[0].insightPins,undefined);
});
