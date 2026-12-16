import {harmonyTagLayout} from '../src/lib/harmony-presentation.js';
import {separateAnnotationLines as presentationSeparate} from '../src/lib/harmony-presentation.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultSettings,normalizeSettings,presets,resolveTheme,contrast} from '../src/store/themes.js';
import {harmonyCardColors,sameAnnotationGeometry,sharedKeyPalette,harmonyPlaybackIndex} from '../src/lib/harmony-presentation.js';
import {analyzeHarmony,clearHarmonyCache} from '../src/lib/harmony-insights.js';

test('insight panels have a different theme-derived surface with readable text in every stock theme',()=>{
 for(const preset of presets){
  const theme=resolveTheme({...defaultSettings,theme:preset.id}),colors=harmonyCardColors(theme);
  assert.notEqual(colors['--surface'],theme.surface,preset.id);
  for(const name of ['text','muted','chord','accent','section','highlight'])assert.ok(contrast(colors['--'+name],colors['--surface'])>=4.5,preset.id+': '+name);
 }
 const custom={...presets[0],surface:'#777777',text:'#888888',chord:'#888888',muted:'#999999',accent:'#aaaaaa',section:'#999999',highlight:'#888888'};
 const colors=harmonyCardColors(custom);assert.ok(contrast(colors['--text'],colors['--surface'])>=4.5);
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

test('bottom Insights preserve the normal layout when there is room and flow only with a constrained vertical budget',async()=>{
 const {needsBottomInsightsFlow}=await import('../src/lib/chart-notation.js');
 assert.equal(needsBottomInsightsFlow(1000,1123,400),false);
 assert.equal(needsBottomInsightsFlow(800,1123,300),false);
 assert.equal(needsBottomInsightsFlow(650,1123,350),true);
 assert.equal(needsBottomInsightsFlow(0,1123,350),false);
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
