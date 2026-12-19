import {harmonyTagLayout} from '../src/lib/harmony-presentation.js';
import {separateAnnotationLines as presentationSeparate} from '../src/lib/harmony-presentation.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSettings,normalizeSettings,presets,resolveTheme,contrast} from '../src/store/themes.js';
import {harmonyCardColors,keycenterCardColors,keycenterPalette,keycenterTimeline,sameAnnotationGeometry,sharedKeyPalette,adjustedNoteColor,harmonyPlaybackIndex} from '../src/lib/harmony-presentation.js';
import {themeSearchColors} from '../src/lib/search-colors.js';
import {analyzeHarmony,clearHarmonyCache} from '../src/lib/harmony-insights.js';
import {samples} from '../src/lib/samples.js';
import {shiftedKey,keyInfo,harmonyPitch} from '../src/lib/harmony-theory.js';
import {scaleStaffNotes,precedingScaleCollections} from '../src/lib/harmony-learning.js';

test('modified-note color differs from the chord-tone color and remains readable across themes',()=>{
 for(const preset of presets){
  const theme=resolveTheme({...defaultSettings,theme:preset.id});
  for(const chordColor of [theme.accent,theme.section,theme.highlight]){
   const modified=adjustedNoteColor(theme,chordColor);
   assert.notEqual(modified.toLowerCase(),chordColor.toLowerCase());
   assert.ok(contrast(modified,theme.surface)>=4.5);
  }
 }
 const monochrome={surface:'#151515',accent:'#aaaaaa',section:'#aaaaaa',highlight:'#aaaaaa'};
 assert.notEqual(adjustedNoteColor(monochrome,'#aaaaaa'),'#aaaaaa');
});

test('insight panels have a different theme-derived surface with readable text in every stock theme',()=>{
 for(const preset of presets){
  const theme=resolveTheme({...defaultSettings,theme:preset.id}),colors=harmonyCardColors(theme);
  assert.notEqual(colors['--surface'],theme.surface,preset.id);
  for(const name of ['text','muted','chord','accent','section','highlight'])assert.ok(contrast(colors['--'+name],colors['--surface'])>=4.5,preset.id+': '+name);
 }
 const custom={...presets[0],surface:'#777777',text:'#888888',chord:'#888888',muted:'#999999',accent:'#aaaaaa',section:'#999999',highlight:'#888888'};
 const colors=harmonyCardColors(custom);assert.ok(contrast(colors['--text'],colors['--surface'])>=4.5);
});

test('Keycenter follows the vivid theme colors with readable strokes and active note labels',()=>{
 const signatures=new Set();
 for(const preset of presets){
  const theme=resolveTheme({...defaultSettings,theme:preset.id});
  const surface=keycenterCardColors(theme)['--surface'];
  if(contrast(theme.surface,'#000000')>contrast(theme.surface,'#ffffff'))assert.equal(surface,theme.surface);
  else assert.equal(surface,harmonyCardColors(theme)['--surface']);
  const colors=keycenterPalette(theme,surface),vivid=themeSearchColors(theme);
  assert.equal(colors.length,12);
  for(const [i,band] of ['one','two','three','four'].entries()){
   assert.equal(colors[i*3].fill,vivid['--search-band-'+band]);
  }
  for(const color of colors){
   assert.ok(contrast(color.stroke,surface)>=3);
   assert.ok(contrast(color.ink,color.fill)>=4.5);
  }
  signatures.add(JSON.stringify(colors));
 }
 assert.equal(signatures.size,presets.length);
});

test('Keycenter stays in the tonal key through dominant chains, passing chords and unsupported harmony',()=>{
 const song={key:'C',chart:'C^7 |B7 |E7 |A7 |D7 |G7 |C^7 |C#o7 |D-7 |G7 |C^7 |',meter:[4,4],style:'Swing'};
 const analysis=analyzeHarmony(song),timeline=keycenterTimeline(analysis);
 assert.ok(analysis.events.some(e=>e.interpretation.function==='dominant-chain'&&e.interpretation.localKey!=='C'));
 assert.deepEqual(analysis.events.map(e=>timeline.get(e.occurrenceId).center),Array(analysis.events.length).fill('C'));
});

test('Keycenter changes for supported local cadences and stays there through chromatic harmony until a return',()=>{
 const song={key:'C',chart:'C^7 |F#-7 B7 |E^7 |A^7 |C#o7 |G7 |C^7 |',meter:[4,4],style:'Swing'};
 const analysis=analyzeHarmony(song),timeline=keycenterTimeline(analysis);
 assert.deepEqual(analysis.events.map(e=>timeline.get(e.occurrenceId).center),['C','E','E','E','E','E','C','C']);
 const minor=analyzeHarmony({...song,chart:'C^7 |E7b9 |A-7 |D-7 G7 |C^7 |'});
 const map=keycenterTimeline(minor);
 assert.deepEqual(map.get(minor.events[1].occurrenceId),{center:'A-',scale:null});
 assert.deepEqual(map.get(minor.events[2].occurrenceId),map.get(minor.events[1].occurrenceId));
 assert.equal(map.get(minor.events.at(-1).occurrenceId).center,'C');
 // A secondary dominant resolving into ii of the home key is a tonicization.
 const demo=analyzeHarmony({...song,chart:'G^7 |E7b9 |A-7 |D7 |G^7 |',key:'G'});
 assert.deepEqual(demo.events.map(e=>keycenterTimeline(demo).get(e.occurrenceId).center),Array(demo.events.length).fill('G'));
});

test('Copper After Midnight keeps the home key through secondary cadences in every transposition and chorus',()=>{
 const song=samples.find(s=>s.title==='Copper After Midnight');
 assert.ok(song);
 for(let displayTranspose=0;displayTranspose<12;displayTranspose++){
  const analysis=analyzeHarmony(song,{displayTranspose,choruses:3});
  const timeline=keycenterTimeline(analysis);
  assert.deepEqual(analysis.events.map(e=>timeline.get(e.occurrenceId).center),Array(analysis.events.length).fill(analysis.key));
 }
});

test('Keycenter keeps an established modulation through its IV chord and returns at the home cadence in every transposition',()=>{
 const song={key:'C',chart:'C^7 |D-7 G7 |C^7 |A-7 D7 |G^7 |C^7 |A-7 D7 |G^7 |D-7 G7 |C^7 |',meter:[4,4],style:'Swing'};
 for(let displayTranspose=0;displayTranspose<12;displayTranspose++){
  const analysis=analyzeHarmony(song,{displayTranspose,choruses:2});
  const timeline=keycenterTimeline(analysis);
  for(const event of analysis.events){
   const expected=event.measure>=3&&event.measure<=7?shiftedKey('G',displayTranspose):analysis.key;
   const actualKey=keyInfo(timeline.get(event.occurrenceId).center),expectedKey=keyInfo(expected);
   assert.equal(harmonyPitch(actualKey.root),harmonyPitch(expectedKey.root),`transpose ${displayTranspose}, bar ${event.measure+1}`);
   assert.equal(actualKey.minor,expectedKey.minor);
  }
 }
});

test('Keycenter recognizes a sustained minor modulation and returns to the original major key',()=>{
 const song={key:'C',chart:'C^7 |D-7 G7 |C^7 |F#h7 B7b9 |E- |A- |F#h7 B7b9 |E- |D-7 G7 |C^7 |',meter:[4,4],style:'Swing'};
 for(let displayTranspose=0;displayTranspose<12;displayTranspose++){
  const analysis=analyzeHarmony(song,{displayTranspose,choruses:3}),timeline=keycenterTimeline(analysis);
  for(const event of analysis.events){
   const expected=keyInfo(event.measure>=3&&event.measure<=7?shiftedKey('E-',displayTranspose):analysis.key);
   const actual=keyInfo(timeline.get(event.occurrenceId).center);
   assert.equal(harmonyPitch(actual.root),harmonyPitch(expected.root));
   assert.equal(actual.minor,expected.minor);
  }
 }
});

test('Keycenter follows contrasting tonal sections in the built-in songs',()=>{
 for(const [id,centers] of [['window',[[0,'D-'],[3,'F'],[7,'D-'],[10,'F'],[12,'D-']]],['fifths',[[0,'C'],[8,'Eb'],[10,'Eb'],[13,'Eb'],[15,'C']]]]){
  const analysis=analyzeHarmony(samples.find(song=>song.id===id),{choruses:3}),timeline=keycenterTimeline(analysis);
  for(const [measure,center] of centers){
   const events=analysis.events.filter(event=>event.measure===measure);
   assert.ok(events.length>0);
   for(const event of events)assert.equal(timeline.get(event.occurrenceId).center,center);
  }
 }
});

test('a scale cue adds or replaces only the indicated pitch without mutating the original collection',()=>{
 const scale={root:'C',notes:['C','D','E','F','G','A','B'].map((note,i)=>({note,pc:[0,2,4,5,7,9,11][i]}))};
 const add=scaleStaffNotes(scale,[{pc:3}],{from:null,to:'Eb'});
 assert.deepEqual(add.map(n=>n.note),['C','D','Eb','E','F','G','A','B']);
 assert.deepEqual(add.filter(n=>n.adjusted).map(n=>n.note),['Eb']);
 const replace=scaleStaffNotes(scale,[{pc:6}],{from:'F',to:'F#'});
 assert.deepEqual(replace.map(n=>n.note),['C','D','E','F#','G','A','B']);
 assert.deepEqual(replace.filter(n=>n.adjusted&&n.isTone).map(n=>n.note),['F#']);
 assert.deepEqual(scale.notes.map(n=>n.note),['C','D','E','F','G','A','B']);
});

test('common scale notes retain the preceding collection through a new passage and compare enharmonic pitch classes',()=>{
 const previous={id:'previous',root:'C',notes:[{note:'C',pc:0},{note:'Db',pc:1},{note:'E',pc:4},{note:'G',pc:7}]};
 const current={id:'current',root:'A',notes:[{note:'A',pc:9},{note:'C#',pc:1},{note:'E',pc:4},{note:'F#',pc:6}]};
 const event=(id,scale)=>({occurrenceId:id,chord:{supported:true},sharedTonality:scale});
 const events=[event('first',previous),event('second',current),event('third',current),event('fourth',previous)];
 const preceding=precedingScaleCollections(events,'beginner');
 assert.equal(preceding.has('first'),false);
 for(const id of ['second','third']){
  assert.equal(preceding.get(id).id,'previous');
  assert.deepEqual(scaleStaffNotes(current,[],null,preceding.get(id)).filter(n=>n.common).map(n=>n.note),['C#','E']);
 }
 assert.equal(preceding.get('fourth').id,'current');
 assert.equal(scaleStaffNotes(current,[],{from:'F#',to:'G'},previous).find(n=>n.adjusted).common,false);
});

test('unchanged annotation positions do not require new React state',()=>{
 const a=[{id:'m0:e0',left:10,top:20,size:44,compact:false,tone:'tonic',label:'Chord'}];
 assert.equal(sameAnnotationGeometry(a,a.map(x=>({...x}))),true);
 assert.equal(sameAnnotationGeometry(a,[{...a[0],left:11}]),false);
 assert.equal(sameAnnotationGeometry(a,[{...a[0],tone:'dominant'}]),false);
});

test('the analysis cache evicts old views and does not retain oversized forms',()=>{
 const song={chart:'C^7 |',key:'C',meter:[4,4],style:'Medium Swing'};clearHarmonyCache();
 const initial=analyzeHarmony(song);assert.equal(initial,analyzeHarmony(song));
 for(let displayTranspose=1;displayTranspose<=3;displayTranspose++)analyzeHarmony(song,{displayTranspose});
 assert.notEqual(initial,analyzeHarmony(song));
 const large={...song,chart:'C^7 |'.repeat(2100)};
 assert.notEqual(analyzeHarmony(large),analyzeHarmony(large),'large results stay with the active reader, not a history of cached transpositions');
});

test('each shared collection has a stable distinct readable color, including a return to the same key',()=>{
 const groups=['C:ionian','F:ionian','C:aeolian','C:ionian'].map(id=>({tonality:{id}}));
 for(const preset of presets){const theme=resolveTheme({...defaultSettings,theme:preset.id}),palette=sharedKeyPalette(groups,theme);assert.equal(Object.keys(palette).length,3);assert.equal(new Set(Object.values(palette)).size,3,preset.id);for(const ink of Object.values(palette))assert.ok(contrast(ink,theme.surface)>=4.5,preset.id);}
 const mono={...presets[0],accent:'#ffffff',section:'#ffffff',highlight:'#ffffff'};assert.equal(new Set(Object.values(sharedKeyPalette(groups,mono))).size,3);
});

test('playback lookup follows actual occurrences and only marks progressions containing that pass',()=>{
 const r=analyzeHarmony({key:'C',chart:'{ D-7 |G7 |N1 C^7 }N2 C-7 Z',meter:[4,4],style:'Swing'},{choruses:2}),index=harmonyPlaybackIndex(r);
 for(const event of r.events){const live=index.get(event.occurrenceId);assert.equal(live.event,event);for(const p of live.progressions)assert.ok(p.members.some(m=>m.occurrenceId===event.occurrenceId));}
 assert.equal(index.get('stopped'),undefined);
 const nc=analyzeHarmony({key:'C',chart:'C^7 |n |G7b9 |C^7 |',meter:[4,4],style:'Swing'}),lookup=harmonyPlaybackIndex(nc);assert.equal(lookup.get(nc.events[1].occurrenceId).event.sharedTonality,null);assert.equal(lookup.get(nc.events[2].occurrenceId).event.sharedTonality,null);
});
test('now/next skips unchanged scales and nested progressions, following the real traversal',()=>{
 const r=analyzeHarmony({key:'C',chart:'D-7 |G7 |C^7 |G-7 |C7 |F^7 |F- |C^7 |',meter:[4,4],style:'Swing'}),index=harmonyPlaybackIndex(r);
 const start=index.get(r.events[0].occurrenceId);
 assert.equal(start.nextShared,r.events[3]);assert.equal(start.nextShared.sharedTonality.root,'F');
 assert.equal(start.nextProgression.key,'F');assert.equal(start.nextProgression.firstOccurrenceId,r.events[3].occurrenceId);
 const borrowed=index.get(r.events[6].occurrenceId);assert.equal(borrowed.event.sharedTonality.collection,'aeolian');assert.equal(borrowed.nextShared,r.events[7]);
 const end=index.get(r.events.at(-1).occurrenceId);assert.equal(end.nextShared,null);assert.equal(end.nextProgression,null);
 const nc=analyzeHarmony({key:'C',chart:'C^7 |n |D-7 |G7 |C^7 |',meter:[4,4],style:'Swing'}),lookup=harmonyPlaybackIndex(nc);
 assert.equal(lookup.get(nc.events[0].occurrenceId).nextShared,nc.events[1]);assert.equal(lookup.get(nc.events[1].occurrenceId).nextShared,nc.events[2]);
});

test('desktop Insights position defaults below and persists only the three supported choices',()=>{
 assert.equal(defaultSettings.harmonyPanelPosition,'bottom');
 for(const position of ['bottom','left','right'])assert.equal(normalizeSettings(JSON.parse(JSON.stringify({...defaultSettings,harmonyPanelPosition:position}))).harmonyPanelPosition,position);
 assert.equal(normalizeSettings({harmonyPanelPosition:'floating'}).harmonyPanelPosition,'bottom');
});

test('chord notation clicks share the cue action while modifier, background and double clicks keep chart gestures',async()=>{
 const {bindChordInsightClicks}=await import('../src/lib/harmony-presentation.js');const events=new Map(),opened=[];
 const measure={dataset:{measure:'2'}},cell={dataset:{cell:'1'},getAttribute:()=>null,setAttribute(){},removeAttribute(){},closest:()=>measure};measure.querySelectorAll=()=>[cell];
 const root={querySelectorAll:()=>[measure],contains:c=>c===cell,addEventListener:(name,fn,capture)=>{assert.equal(capture,true);events.set(name,fn);},removeEventListener:name=>events.delete(name)};
 const symbol={closest:()=>cell},byEvent={'m2:e1':[{chord:{symbol:'G7'}}]};const unbind=bindChordInsightClicks(root,byEvent,(...args)=>opened.push(args),()=> 'Open G7 insights');
 assert.equal(cell.dataset.harmonyChordEvent,'m2:e1');let stopped=0;
 const click={target:{closest:()=>symbol},detail:1,button:0,preventDefault(){stopped++;},stopPropagation(){stopped++;}};
 events.get('click')(click);assert.equal(opened.length,1);assert.equal(opened[0][0],'m2:e1');assert.equal(opened[0][1],measure);assert.equal(stopped,2);
 for(const patch of [{shiftKey:true},{altKey:true},{ctrlKey:true},{metaKey:true},{detail:2},{button:1},{target:{closest:()=>null}}])events.get('click')({...click,...patch});
 assert.equal(opened.length,1);unbind();assert.equal(events.size,0);assert.equal(cell.dataset.harmonyChordEvent,undefined);
});

test('the whole sheet fits inside its assigned viewport',async()=>{
 const {fittedPaperScale}=await import('../src/lib/chart-notation.js');
 for(const availableWidth of [390,768,1000])for(const availableHeight of [300,800]){
  const scale=fittedPaperScale(794,1123,availableWidth,availableHeight);
  assert.ok(scale*794<=availableWidth+.001);assert.ok(scale*1123<=availableHeight+.001);
 }
});

test('paper annotation coordinates stay identical across scroll, translation and uniform scale',async()=>{
 const {paperAnnotationSpace}=await import('../src/lib/harmony-presentation.js');
 for(const scale of [.4,1,1.7])for(const left of [-70,100]){
  const origin={left,top:-300,width:794*scale,height:1123*scale};
  const space=paperAnnotationSpace({offsetWidth:794,offsetHeight:1123,getBoundingClientRect:()=>origin},{width:1200,height:800});
  const rect=space.rect({left:left+40*scale,top:-300+120*scale,width:150*scale,height:70*scale});assert.ok(Math.abs(rect.left-40)<.0001);assert.ok(Math.abs(rect.top-120)<.0001);assert.ok(Math.abs(rect.width-150)<.0001);assert.equal(space.bounds.bottom,1123);
 }
});
test('annotation lanes remove duplicate/overlapping spans without merging keys, progressions or separate rows',async()=>{
 const {separateAnnotationLines}=await import('../src/lib/harmony-presentation.js');
 const lines=[{id:'a',kind:'shared',left:20,width:200,top:30},{id:'dup',kind:'shared',left:20,width:200,top:30},{id:'b',kind:'shared',left:180,width:180,top:30},{id:'c',kind:'progression',left:20,width:200,top:56},{id:'d',kind:'shared',left:20,width:200,top:230}];
 const placed=separateAnnotationLines(lines);assert.equal(placed.length,4);
 for(let i=0;i<placed.length;i++)for(let j=i+1;j<placed.length;j++)if(placed[i].kind===placed[j].kind&&Math.abs(placed[i].top-placed[j].top)<4)assert.ok(placed[i].left+placed[i].width<=placed[j].left||placed[j].left+placed[j].width<=placed[i].left);
});

test('bottom Insights reserve almost the full viewport and keep tools beside the sheet only when they fit',async()=>{
 const {bottomInsightsPaperLayout}=await import('../src/lib/chart-notation.js');
 assert.deepEqual(bottomInsightsPaperLayout(836,1050,794,1123,36),{height:1002,inlineTools:false});
 assert.deepEqual(bottomInsightsPaperLayout(1210,752,794,1123,36),{height:704,inlineTools:true});
 assert.deepEqual(bottomInsightsPaperLayout(794,620,794,1123,36),{height:572,inlineTools:false});
 assert.equal(bottomInsightsPaperLayout(800,100,794,1123,120).height,1);
});

test('cadences sharing a tonic keep their whole cells and use parallel stroke tracks',()=>{
 const a={id:'minor',groupId:'minor',kind:'progression',left:20,width:300,top:56,showLabel:true};
 const b={id:'major',groupId:'major',kind:'progression',left:220,width:300,top:56,showLabel:true};
 const lines=presentationSeparate([a,b]);assert.equal(lines.length,2);
 assert.equal(lines[0].left,20);assert.equal(lines[0].width,300);assert.equal(lines[1].left,220);assert.equal(lines[1].width,300);
 assert.notEqual(lines[0].strokeTrack,lines[1].strokeTrack);assert.equal(lines.filter(l=>l.showLabel).length,2);
});

test('long cadence captions stop before the next caption without clipping either progression stroke',()=>{
 const lines=[{kind:'progression',left:20,width:300,top:50,showLabel:true},{kind:'progression',left:180,width:280,top:50,showLabel:true},{kind:'shared',left:30,width:400,top:24}];
 const placed=harmonyTagLayout(lines);assert.equal(placed[0].labelWidth,150);assert.equal(placed[0].width,300);assert.equal(placed[1].labelWidth,266);assert.equal(placed[2].labelWidth,386);
 assert.equal(lines[0].labelWidth,undefined,'geometry input is not mutated');
});

test('bar index follows written events through skipped endings, repeated visits and overlapping phrases',async()=>{
 const {harmonyBarIndex}=await import('../src/lib/harmony-presentation.js');
 const a={measure:0,eventIndex:0},b={measure:1,eventIndex:0},c={measure:2,eventIndex:0},d={measure:2,eventIndex:1};
 const scale={eventIds:['a','c','d']},first={eventIds:['a','c']},second={eventIds:['c','d']};
 const bars=harmonyBarIndex({byEvent:{d:[d],b:[b],a:[a,a],c:[c]},sharedTonalityGroups:[scale],progressionGroups:[first,second]});
 assert.deepEqual([...bars.keys()],[0,1,2]);
 assert.deepEqual(bars.get(0),{chords:[a],scales:[scale],progressions:[first]});
 assert.deepEqual(bars.get(1),{chords:[b],scales:[],progressions:[]});
 assert.deepEqual(bars.get(2),{chords:[c,d],scales:[scale],progressions:[first,second]});
});

test('phrase highlighting follows held harmonies and distinguishes repeat visits',async()=>{
 const {activePhraseSteps,insightSymbol}=await import('../src/lib/harmony-presentation.js');
 const members=[{measure:0,occurrenceId:'a'},{measure:1,occurrenceId:'b'},{measure:2,occurrenceId:'c'},{measure:0,occurrenceId:'d'}];
 const phrase={members,steps:[members[0],members[2],members[3]]};
 assert.deepEqual([...activePhraseSteps(phrase,1)],[0]);
 assert.deepEqual([...activePhraseSteps(phrase,0)],[0,2]);
 assert.deepEqual([...activePhraseSteps(phrase,0,'d')],[2]);
 assert.equal(insightSymbol('Bb^7'),'B♭△7');
 assert.equal(insightSymbol('G7b9'),'G7♭9');
 assert.equal(insightSymbol('C-7/Eb'),'Cm7/E♭');
});

test('pitch markers stay on the correct line fragment and leave room for the key label',async()=>{
 const {placePitchTags}=await import('../src/lib/harmony-presentation.js');
 const candidates=[{eventId:'a',center:214,note:'G♯'},{eventId:'b',center:414,note:'B♭'}];
 for(const size of [9,12,24]){
  const first=placePitchTags({left:10,width:285,labelWidth:275},candidates,size);
  const second=placePitchTags({left:302,width:180,labelWidth:170},candidates,size);
  assert.deepEqual(first.tags.map(t=>t.eventId),['a']);
  assert.deepEqual(second.tags.map(t=>t.eventId),['b']);
  for(const line of [first,second]){
   const tag=line.tags[0];
   assert.ok(tag.left>line.left+line.labelWidth);
   assert.ok(tag.left+tag.width<=line.left+line.width);
  }
 }
});
