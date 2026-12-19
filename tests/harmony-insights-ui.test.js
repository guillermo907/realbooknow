import * as motion from '../src/lib/intro-motion.js';
import * as harmonyLearning from '../src/lib/harmony-learning.js';
import * as harmonySettings from '../src/lib/harmony-settings.js';
import * as sourceLookup from '../src/lib/harmony-sources.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {translate,TRANSLATIONS} from '../src/lib/i18n.js';
import * as harmony from '../src/lib/harmony-insights.js';
import * as progressions from '../src/lib/harmony-progressions.js';
import * as presentation from '../src/lib/harmony-presentation.js';
import * as themes from '../src/store/themes.js';
import {defaultSettings} from '../src/store/themes.js';
const require=createRequire(import.meta.url),babel=require('next/dist/compiled/babel/bundle');
const s={id:'fixture',title:'Fixture',chart:'{Bb^7 |G7b9 |N1 C-7 |F7 }N2 C-7 |F7 Z',key:'Bb',style:'Medium Swing',meter:[4,4],tempo:120};
const result=harmony.analyzeHarmony(s,{choruses:2}),insight=result.byEvent['m1:e0'][0];
function load(locale='en',react=React,extras={},file='HarmonyInsights.jsx'){
 const code=babel.core().transformSync(readFileSync('src/components/'+file,'utf8'),{babelrc:false,configFile:false,presets:[[babel.presetEnv(),{targets:{node:'current'},modules:'commonjs'}],[babel.presetReact(),{runtime:'classic'}]]}).code;
 const tr=(key,params)=>translate(key,locale,params);
 const module={exports:{}};vm.runInNewContext(code,{module,exports:module.exports,process:{env:{}},...extras,require:name=>{
  if(name==='./Keycenter.jsx')return {__esModule:true,default:function Keycenter(){return null;},KeycenterIcon:function KeycenterIcon(){return null;}};
  if(name==='../lib/intro-motion.js')return motion;
  if(name==='../lib/harmony-learning.js')return harmonyLearning;if(name==='../store/Store.jsx')return {useSettings:()=>({patchSettings:extras.onSettingsPatch||(()=>{})})};if(name==='./HarmonizerSettings.jsx')return {__esModule:true,default:function HarmonizerSettings(){return null;}};if(name==='../lib/harmony-settings.js')return harmonySettings;if(name==='../store/SiteProvider.jsx')return {useSite:()=>({site:{}})};if(name==='../lib/harmony-sources.js')return sourceLookup;if(name==='./Icon.jsx')return {__esModule:true,default:()=>React.createElement('svg',{'aria-hidden':true})};if(name==='./HarmonySources.jsx')return load(locale,react,extras,'HarmonySources.jsx');if(name==='react')return react;if(name==='react-dom')return {createPortal:(element,target)=>{extras.onPortal?.(element,target);return element;}};
  if(name==='../store/LanguageProvider.jsx')return {useI18n:()=>({locale,tr})};
  if(name==='../hooks/useFoldableViewport.js')return {useFoldableViewport:()=>({segments:[]})};
  if(name==='../lib/harmony-insights.js')return extras.harmonyOverride||harmony;if(name==='../lib/harmony-progressions.js')return progressions;if(name==='../lib/harmony-presentation.js')return presentation;if(name==='../store/themes.js')return themes;if(name==='./HarmonyProgressionCard.jsx')return load(locale,react,extras,'HarmonyProgressionCard.jsx');throw Error(name);
 }});return module.exports;
}
const nodes=(el,predicate)=>{if(!el||typeof el!=='object')return [];return [...(predicate(el)?[el]:[]),...React.Children.toArray(el.props?.children).flatMap(x=>nodes(x,predicate))];};
const props={learningLevel:'advanced',insight,occurrences:result.byEvent[insight.eventId],measureEvents:result.events.filter(x=>x.measure===insight.measure&&x.visit===insight.visit),follow:false,onFollow:()=>{},onSelect:()=>{},onClose:()=>{}};

test('resource source icons show reviewed author and page without nesting in the option expander',()=>{
 const Source=load('en',React,{},'HarmonySources.jsx').default;
 const tree=Source({materialId:'mixolydian',rules:['H11','H18'],name:'G Mixolydian'}),html=renderToStaticMarkup(tree);
 assert.equal(tree.type,'details');assert.match(html,/aria-label="Sources for G Mixolydian"/);
 assert.match(html,/Jamey Aebersold/);assert.match(html,/p.16/);assert.match(html,/#page=17/);assert.match(html,/Original summaries, not quotations/);
 let focused=false,prevented=false,stopped=false;
 const element={open:true,querySelector:()=>({focus(){focused=true;}})};
 tree.props.onKeyDown({key:'Escape',currentTarget:element,preventDefault(){prevented=true;},stopPropagation(){stopped=true;}});
 assert.equal(element.open,false);assert.ok(focused&&prevented&&stopped);
 const card=load('en',{...React,useState:value=>[value,()=>{}]}).HarmonyCard(props),li=nodes(card,n=>n.type==='li')[0];
 assert.equal(React.Children.toArray(li.props.children)[0].type,'details');
 assert.equal(React.Children.toArray(li.props.children)[1].type.name,'HarmonySources');
});

test('real card renders translated progressive detail, targets, sources and nonmodal semantics',()=>{
 for(const locale of ['en','es','fr','de']){
  const {HarmonyCard}=load(locale),html=renderToStaticMarkup(React.createElement(HarmonyCard,props));
  assert.match(html,/role="dialog"/);assert.match(html,/aria-modal="false"/);assert.match(html,/aria-labelledby="harmony-heading"/);assert.match(html,/B → C/);assert.match(html,/F → Eb/);assert.match(html,/Ab → G/);
  assert.ok(html.includes(translate('Harmony insights',locale)));assert.ok(html.includes(translate('No melody or performed voicing is available. Check these suggestions against what you hear.',locale)));
  assert.match(html,/harmony-insights-sources.json/);assert.match(html,/<details>/);assert.doesNotMatch(html,/<details open/);
  assert.ok(!html.split('<ol class="harmony-options">')[1].split('</ol>')[0].includes('Semitone side-slip'));
  assert.match(html,/<details class="harmony-melodic">/);assert.equal((html.match(/class="harmony-options"/g)||[]).length,2);
 }
});
test('card handlers close with Escape, toggle detail count, change occurrence and enable following',()=>{
 let more=false,closed,followed,stopped=false;
 const {HarmonyCard}=load('en',{...React,useState:()=>[more,value=>{more=value(more);} ]});
 const render=()=>HarmonyCard({...props,onClose:value=>{closed=value;},onFollow:value=>{followed=value;}});
 let tree=render();tree.props.onKeyDown({key:'Escape',preventDefault(){},stopPropagation(){stopped=true;}});assert.equal(closed,true);assert.equal(stopped,true);
 nodes(tree,n=>n.type==='input')[0].props.onChange({target:{checked:true}});assert.equal(followed,true);
 assert.equal(nodes(tree,n=>n.type==='select').length,0,'the reader has no redundant event/occurrence dropdowns');
 nodes(tree,n=>n.type==='button'&&n.props.className==='text-button')[0].props.onClick();tree=render();
 assert.equal(nodes(tree,n=>n.type==='li').length,Math.min(5,insight.materialOptions.length)+insight.melodicSuggestions.length);assert.ok(nodes(tree,n=>n.type==='li').some(n=>n.props['data-fit']==='outside'));
 const outside=nodes(tree,n=>n.type==='li'&&n.props['data-fit']==='outside')[0];assert.match(renderToStaticMarkup(outside),/Return to C/);
});
test('analysis references resolve to reviewed registry entries; software policy is identified separately',()=>{
 const registry=JSON.parse(readFileSync('public/harmony-insights-sources.json','utf8')),ids=new Set(registry.rules.map(r=>r.id));
 for(const e of result.events)for(const id of [...e.rules,...e.options.flatMap(o=>o.rules)])assert.ok(ids.has(id),id);
 for(const r of registry.rules)for(const id of r.sourceIds){const source=registry.sources.find(s=>s.id===id);assert.ok(source?.reviewedSections.length);assert.ok(source.supportedRuleIds.includes(r.id));}
 assert.equal(registry.rules.find(r=>r.id==='H14').sourceIds.length,0);
 for(const id of ['BERKLEE-BOOK','BAKER-BOOK','LEVINE-BOOK'])assert.ok(registry.sources.find(s=>s.id===id).status.includes('instructional'));
});
test('all emitted teaching prose and option vocabulary are localized in ES/FR/DE',()=>{
 const symbols=['C^7','D-7','E-7','A-7','G7','G7b9','G7#9','G7alt','G7sus','C-^7','F#o7','Dh7','C^7/G','Cmagic7'];
 const songs=[s,...symbols.map(chord=>({...s,chart:chord+' |C-7 |F7 |Bb^7 |'})),{...s,key:'D-',style:'Modal',chart:'D-7 |D-7 |D-7 |'},{...s,key:'C',style:'Jazz Blues',chart:'C7 |F7 |C7 |'}];
 for(const song of songs)for(const e of harmony.analyzeHarmony(song).events){
  const messages=[e.sharedTonality?.why,e.sharedTonality?.caution,e.interpretation.why,...e.interpretation.evidence,...e.interpretation.alternatives,...e.assumptions,...e.options.flatMap(o=>[o.why,o.qualification,o.reentry])].filter(Boolean);
  for(const locale of ['es','fr','de'])for(const m of messages)assert.ok(Object.hasOwn(TRANSLATIONS[locale],m.text),locale+': '+m.text);
 }
});

test('progression cards retain chord access and separate materials from melodic ideas in every language',()=>{
 const r=harmony.analyzeHarmony({...s,chart:'F#h7 |B7 |E-7 |',key:'C'},{choruses:2}),p=r.progressions[0],g=r.progressionGroups[0];
 for(const locale of ['en','es','fr','de']){
  const {default:Card}=load(locale,React,{},'HarmonyProgressionCard.jsx');let chosen,closed;
  const tree=Card({progression:p,group:g,onChord:e=>{chosen=e;},onClose:v=>{closed=v;}}),html=renderToStaticMarkup(tree);
  assert.ok(html.includes(translate('Scales and arpeggios',locale)));assert.ok(html.includes(translate('Melodic suggestions',locale)));assert.ok(html.includes(translate('Local cadence to {0}: {1} in {2}',locale,{0:'E-',1:'iii',2:'C'})));
  const lists=nodes(tree,n=>n.type==='ol');assert.equal(lists.length,2);assert.ok(!renderToStaticMarkup(lists[0]).includes(translate('One line through the changes',locale)));assert.ok(renderToStaticMarkup(lists[1]).includes(translate('One line through the changes',locale)));
  nodes(tree,n=>n.type==='button'&&n.props['data-tone'])[1].props.onClick();assert.equal(chosen,p.steps[1]);
  assert.equal(nodes(tree,n=>n.type==='select').length,0);assert.ok(html.indexOf(translate('Scales and arpeggios',locale))<html.indexOf('harmony-phrase-chords'));
  tree.props.onKeyDown({key:'Escape',stopPropagation(){},preventDefault(){}});assert.equal(closed,true);
 }
});
test('cue integration keeps native measure buttons free of nested controls and follow defaults off',()=>{
 const chart=readFileSync('src/components/Chart.jsx','utf8'),layer=readFileSync('src/components/HarmonyInsights.jsx','utf8');
 const ast=babel.parser().parse(chart,{sourceType:'module',plugins:['jsx']});let measureCount=0;
 babel.traverse().default(ast,{JSXElement(path){const el=path.node;if(el.openingElement.name.name==='button'&&el.openingElement.attributes.some(a=>a.name?.name==='data-measure')){measureCount++;path.traverse({JSXOpeningElement(p){if(p.node===el.openingElement)return;assert.notEqual(p.node.name.name,'button');assert.notEqual(p.node.name.name,'HarmonyInsights');}});}}});assert.equal(measureCount,1);
 assert.ok(chart.indexOf('</article></Paper>')<chart.indexOf('<HarmonyInsights'));
 assert.equal(defaultSettings.harmonyFollow,false);assert.match(layer,/manualFocus.current.*focus/);assert.match(layer,/followDismissed.current/);assert.match(layer,/engine.subscribe\(update\)/);
});

test('layer focuses only on manual open, restores its cue, stays readable and selects cached playback occurrences',()=>{
 const slots=[],effects=[],cleanups=new Map();let cursor=0,analysisCalls=0,cardFocus=0,cueFocus=0;const dockCalls=[];
 const memo=(fn,deps)=>{const i=cursor++,prior=slots[i];if(!prior||deps.some((d,j)=>!Object.is(d,prior.deps[j])))slots[i]={value:fn(),deps};return slots[i].value;};
 const effect=(fn,deps)=>{const i=cursor++,prior=slots[i];if(!prior||!deps||deps.some((d,j)=>!Object.is(d,prior.deps?.[j]))){slots[i]={deps};effects.push(()=>{cleanups.get(i)?.();cleanups.set(i,fn());});}};
 const hooks={...React,useMemo:memo,useCallback:(fn,deps)=>memo(()=>fn,deps),useRef:value=>{const i=cursor++;return slots[i]??(slots[i]={current:value});},useState:value=>{const i=cursor++;if(!slots[i])slots[i]={value:typeof value==='function'?value():value};return [slots[i].value,next=>{slots[i].value=typeof next==='function'?next(slots[i].value):next;}];},useEffect:effect,useLayoutEffect:effect};
 const rect={left:10,top:100,width:160,height:80,bottom:180,right:170},cue={isConnected:true,getBoundingClientRect:()=>({...rect,width:44,height:44}),focus(){cueFocus++;}};
 const frame={},canvas={},transformObservers=[];
 const host={scrollLeft:0,scrollTop:0,getBoundingClientRect:()=>({left:0,top:0,right:900,bottom:900,width:900,height:900}),querySelector:()=>cue};
 const chordEvents=new Map(),chordCell={dataset:{cell:'0'},getBoundingClientRect:()=>rect,getAttribute:()=>null,setAttribute(){},removeAttribute(){},closest:()=>measure};
 const measure={dataset:{measure:'0'},focus(){},getBoundingClientRect:()=>rect,querySelectorAll:()=>[chordCell]},container={current:{closest:selector=>selector==='.paper-frame'?frame:selector==='.paper-canvas'?canvas:host,querySelectorAll:selector=>selector==='[data-measure]'?[measure]:selector==='[data-harmony-chord-event]'&&chordCell.dataset.harmonyChordEvent?[chordCell]:[],contains:cell=>cell===chordCell,addEventListener:(name,fn)=>chordEvents.set(name,fn),removeEventListener:name=>chordEvents.delete(name)}};
 const documentEvents=new Map(),doc={body:{},addEventListener:(type,fn)=>documentEvents.set(type,fn),removeEventListener:(type,fn)=>{if(documentEvents.get(type)===fn)documentEvents.delete(type);}};
 const windowEvents=new Map(),win={innerWidth:900,innerHeight:900,addEventListener(type,fn){if(!windowEvents.has(type))windowEvents.set(type,new Set());windowEvents.get(type).add(fn);},removeEventListener(type,fn){windowEvents.get(type)?.delete(fn);}};
 let snapshot={state:'stopped',barId:'0:0:0',chord:0,chorus:0};const listeners=new Set(),engine={range:null,start:0,pause(){snapshot={...snapshot,state:"paused"};for(const notify of [...listeners])notify();},getSnapshot:()=>snapshot,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);}};
 const {default:Layer}=load('en',hooks,{onSettingsPatch:patch=>{settings={...settings,...patch};},onPortal:(element,target)=>dockCalls.push({element,target}),document:doc,window:win,MutationObserver:class{constructor(callback){this.callback=callback;transformObservers.push(this);}observe(target,options){this.target=target;this.options=options;}disconnect(){}},ResizeObserver:class{observe(){}disconnect(){}},requestAnimationFrame:fn=>{fn();return 1;},cancelAnimationFrame(){},harmonyOverride:{...harmony,analyzeHarmony(...args){analysisCalls++;return harmony.analyzeHarmony(...args);}}});
 let settings={...defaultSettings,harmonyInsights:true,harmonyLearningLevel:'intermediate',harmonyFollow:false};let basicSong={...s,chart:'Bb^7 |G7b9 |C-7 |F7 |'},chartStart;
 const render=()=>{cursor=0;const tree=Layer({song:basicSong,settings,offset:0,start:chartStart,container,engine,onPosition:position=>{settings={...settings,harmonyPanelPosition:position};}});const portal=nodes(tree,n=>typeof n.type==='function'&&n.props.cardRef)[0];if(portal)portal.props.cardRef.current={offsetHeight:300,focus(){cardFocus++;},contains(){return false;}};while(effects.length)effects.shift()();return tree;};
 const currentCard=tree=>nodes(tree,n=>typeof n.type==='function'&&n.props.cardRef)[0];
 render();let tree=render();
 const charm=tree=>nodes(tree,n=>n.type?.name==='Keycenter')[0];
 assert.equal(charm(tree).props.center,'Bb');
 const restore=tree=>nodes(tree,n=>n.props?.className==='keycenter-restore')[0];
 assert.equal(restore(tree),undefined);
 charm(tree).props.onHide();
 tree=render();
 assert.equal(charm(tree),undefined);
 assert.equal(restore(tree).props['aria-label'],'Show Keycenter');
 assert.equal(restore(tree).props.children.props.center,'Bb');
 assert.ok(restore(tree).props.children.props.colors['--accent']);
 restore(tree).props.onClick();
 tree=render();
 assert.equal(charm(tree).props.center,'Bb');
 assert.equal(restore(tree),undefined);
 const beforeTransform=nodes(tree,n=>n.props?.className==='harmony-cue')[0].props.style.left;
 const transformObserver=transformObservers.find(observer=>observer.target===canvas);assert.ok(transformObserver,'the final canvas transform is observed independently of unscaled measure size');
 rect.left+=25;rect.right+=25;transformObserver.callback([{type:'attributes',attributeName:'style',target:canvas}]);tree=render();
 assert.equal(nodes(tree,n=>n.props?.className==='harmony-cue')[0].props.style.left,beforeTransform+25,'a committed paper transform refreshes cues without a host resize or settings change');
 nodes(tree,n=>n.props?.className==='harmony-cue')[0].props.onClick({stopPropagation(){},currentTarget:cue});tree=render();assert.ok(currentCard(tree));assert.equal(cardFocus,1);
 snapshot={state:'playing',barId:'1:1:0',chord:0,chorus:0};for(const notify of [...listeners])notify();tree=render();
 assert.equal(currentCard(tree).props.insight.measure,0);assert.equal(cardFocus,1);
 assert.equal(charm(tree).props.center,'Bb','the secondary dominant prepares ii in the home key');
 settings={...settings,harmonyLearningLevel:'beginner'};
 const beginnerCenter=charm(render()).props;
 assert.equal(beginnerCenter.center,'Bb');
 assert.equal(beginnerCenter.scale,null);
 settings={...settings,harmonyLearningLevel:'intermediate'};
 tree=render();
 const sharedList=nodes(tree,n=>n.props?.className==='harmony-shared-list')[0];
 assert.match(renderToStaticMarkup(sharedList),/>Recommended scale<.*>Chord tones<.*>Current chord <b>G7.*>Next scale</);
 assert.ok(renderToStaticMarkup(sharedList).includes('Play G Phrygian dominant'),'the current scale updates independently of the open reader');
 assert.equal(nodes(sharedList,n=>n.type==='button'&&n.props['data-current']===true).length,1);
 const currentScale=nodes(sharedList,n=>n.type==='button'&&n.props['data-current']===true)[0];
 const nextScale=nodes(sharedList,n=>n.type==='button'&&n.props['data-current']===false)[0];
 assert.equal(nodes(currentScale,n=>n.type?.name==='ScaleFigure').length,1);
 const commonStaff=nodes(currentScale,n=>n.type?.name==='ScaleFigure')[0];
 assert.deepEqual(Array.from(commonStaff.props.notes.filter(n=>n.common),n=>n.note),['G','C','D','Eb','F']);
 assert.notEqual(currentScale.props.style['--previous-scale-ink'],currentScale.props.style['--shared-ink']);
 assert.match(renderToStaticMarkup(currentScale),/>Common notes</);
 assert.equal(nodes(nextScale,n=>n.type?.name==='ScaleFigure').length,0);
 assert.equal(nodes(nextScale,n=>n.props?.className==='harmony-tone-key').length,0);
 assert.equal(nodes(sharedList,n=>n.type==='button').length,2);assert.ok(!nodes(tree,n=>n.props?.className==='harmony-chord-rail').length,'playing does not show the catalog of chord controls');
 assert.ok(nodes(nodes(tree,n=>n.props?.className==='harmony-progression-list')[0],n=>n.type==='button'&&n.props['data-current']===true).length>0);
 snapshot={...snapshot,state:'paused',barId:'2:2:0'};for(const notify of [...listeners])notify();tree=render();assert.ok(renderToStaticMarkup(nodes(tree,n=>n.props?.className==='harmony-shared-list')[0]).includes('Play Bb major'));assert.equal(currentCard(tree).props.insight.measure,0);assert.equal(cardFocus,1);
 snapshot={...snapshot,state:'stopped'};for(const notify of [...listeners])notify();tree=render();assert.equal(nodes(tree,n=>n.props?.className==='harmony-progression-rail')[0].props['data-tracking'],false,'stopping restores exploration');
 snapshot={...snapshot,state:'playing',barId:'1:1:0'};for(const notify of [...listeners])notify();tree=render();
 documentEvents.get('keydown')({key:'Escape',preventDefault(){},stopPropagation(){}});tree=render();assert.ok(!currentCard(tree));assert.equal(cueFocus,1);
 settings={...settings,harmonyFollow:true};render();tree=render();assert.equal(currentCard(tree).props.insight.measure,1);assert.equal(cardFocus,1);
 const calls=analysisCalls;for(let beat=0;beat<8;beat++){snapshot={...snapshot,beat:beat/2};for(const notify of [...listeners])notify();render();}assert.equal(analysisCalls,calls);
 currentCard(render()).props.onClose(true);for(const notify of [...listeners])notify();tree=render();assert.ok(!currentCard(tree),'Escape must not reopen the card on the next tick');
 rect.height=40;rect.bottom=140;for(const fn of [...windowEvents.get('resize')])fn();tree=render();assert.equal(nodes(tree,n=>n.props?.className==='harmony-cue').length,1);assert.equal(nodes(tree,n=>n.props?.className==='harmony-mini-cue').length,0);
 const scaledCue=nodes(tree,n=>n.props?.className==='harmony-cue')[0];assert.equal(scaledCue.type,'button');assert.equal(scaledCue.props.children.props.children,undefined);assert.equal(scaledCue.props['aria-haspopup'],'dialog');assert.ok(scaledCue.props['aria-label']);scaledCue.props.onClick({stopPropagation(){},currentTarget:cue});tree=render();assert.ok(currentCard(tree),'a cue on a scaled short measure must open directly');assert.equal(snapshot.state,'playing','opening the reader keeps the band playing');
 snapshot={...snapshot,state:'stopped'};settings={...settings,harmonyFollow:false};render();
 basicSong=JSON.parse(readFileSync('public/data/global-songs.json','utf8')).songs.find(song=>song.title==='26-2');assert.ok(basicSong);render();tree=render();assert.ok(!currentCard(tree),'changing songs clears the previous explanation');
 const loadedCue=nodes(tree,n=>n.props?.className==='harmony-cue')[0];assert.ok(loadedCue,'catalog song is analyzed on load with insights enabled');loadedCue.props.onClick({stopPropagation(){},currentTarget:cue});tree=render();assert.equal(currentCard(tree).props.insight.chord.symbol,'F^7');
 assert.equal(chordCell.dataset.insightSelected,'true','opening the dot highlights the corresponding chart chord');
 currentCard(tree).props.onClose(false);render();assert.equal(chordCell.dataset.insightSelected,undefined);
 chordEvents.get('click')({target:{closest:()=>({closest:()=>chordCell})},detail:1,button:0,preventDefault(){},stopPropagation(){}});tree=render();assert.equal(currentCard(tree).props.insight.chord.symbol,'F^7','clicking the chord opens the same card as its dot');assert.equal(chordCell.dataset.insightSelected,'true');
 const chordRail=nodes(tree,n=>n.props?.className==='harmony-chord-list')[0];assert.ok(nodes(chordRail,n=>n.type==='button').length>0,'the chord rail remains an alternative to direct chart cues');
 snapshot={...snapshot,state:'stopped'};settings={...settings,harmonyFollow:false};basicSong={...s,key:'C',chart:'D-7 |G7 |C^7 |'};render();tree=render();
 const sharedLine=nodes(tree,n=>n.props?.className==='harmony-line-trigger harmony-key-line')[0];assert.ok(sharedLine);assert.equal(sharedLine.type,'button');assert.equal(sharedLine.props['aria-haspopup'],'dialog');assert.ok(sharedLine.props['aria-label'].includes('C major'));
 sharedLine.props.onClick({stopPropagation(){},currentTarget:cue});tree=render();assert.ok(currentCard(tree).props.group.tonality);assert.equal(currentCard(tree).props.group.tonality.root,'C');currentCard(tree).props.onClose(true);tree=render();
 const progressionLine=nodes(tree,n=>n.props?.className==='harmony-line-trigger harmony-progression-line')[0];assert.ok(progressionLine);progressionLine.props.onClick({stopPropagation(){},currentTarget:cue});tree=render();assert.equal(currentCard(tree).props.progression.kind,'ii-v-i');currentCard(tree).props.onClose(true);render();
 const positions=nodes(render(),n=>n.props?.className==='harmony-position')[0];assert.equal(nodes(positions,n=>n.type==='button').length,3);assert.equal(nodes(positions,n=>n.type==='button'&&n.props['aria-pressed']===true).length,1);
 const side={getBoundingClientRect:()=>({width:164})},leftSlot={closest:()=>side},rightSlot={closest:()=>side},bottomSlot={closest:()=>side};
 doc.querySelector=selector=>selector==='.harmony-bottom-slot'?bottomSlot:selector.includes('harmony-side-slot')?(selector.includes('left')?leftSlot:rightSlot):cue;doc.documentElement={dataset:{foldLayout:'off'}};const desktop={matches:true};win.matchMedia=()=>desktop;
 for(const [position,slot] of [['left',leftSlot],['right',rightSlot]]){
  const before=nodes(render(),n=>n.props?.className==='harmony-cue')[0].props.style.left;
  rect.left+=40;rect.right+=40; // Same dimensions, different origin: no resize event fires.
  const tools=nodes(render(),n=>n.props?.className==='harmony-position')[0];nodes(tools,n=>n.type==='button'&&n.props['aria-label']===(position==='left'?'Left':'Right'))[0].props.onClick();render();dockCalls.length=0;const moved=render();
  assert.equal(nodes(moved,n=>n.props?.className==='harmony-cue')[0].props.style.left,before+40,'moving the panel updates chart cue coordinates even without a resize');
  assert.ok(dockCalls.some(p=>p.element.props.className==='harmony-progression-rail'&&p.target===slot));assert.equal(settings.harmonyPanelPosition,position);
 }
 desktop.matches=false;render();dockCalls.length=0;render();assert.ok(!dockCalls.some(p=>p.target===rightSlot),'mobile keeps the rail below the sheet');
 for(const [level,label] of [['beginner','Basic'],['intermediate','Intermediate'],['advanced','Advanced']]){settings={...settings,harmonyLearningLevel:level};const gear=nodes(render(),n=>n.props.className==='harmony-settings-trigger')[0];assert.equal(nodes(gear,n=>n.type==='span')[0].props.children,label,'the rail uses the same level names as the settings dialog');}
 settings={...settings,harmonyLearningLevel:'intermediate'};
 const settingsGear=nodes(render(),n=>n.props.className==='harmony-settings-trigger')[0];assert.ok(settingsGear);assert.equal(settingsGear.props['aria-label'],'Harmonizer settings');
 settingsGear.props.onClick();tree=render();let harmonizer=nodes(tree,n=>n.type?.name==='HarmonizerSettings')[0];assert.ok(harmonizer,'the rail opens an independent settings dialog');assert.equal(harmonizer.props.level,'intermediate');
 harmonizer.props.onClose();tree=render();assert.equal(nodes(tree,n=>n.type?.name==='HarmonizerSettings').length,0);
 nodes(tree,n=>n.props?.className==='harmony-cue')[0].props.onClick({stopPropagation(){},currentTarget:cue});tree=render();currentCard(tree).props.onSettings();tree=render();
 let prevented=false;documentEvents.get('keydown')({key:'Escape',target:{closest:()=>({})},preventDefault(){prevented=true;},stopPropagation(){}});
 assert.equal(prevented,false,'the independent dialog owns Escape without dismissing the explanation behind it');assert.ok(currentCard(render()));
 nodes(render(),n=>n.type?.name==='HarmonizerSettings')[0].props.onClose();render();
 const beforeDisplayChanges=analysisCalls;
 for(const [key,selector] of [['harmonyShowScales','harmony-line-trigger harmony-key-line'],['harmonyShowProgressions','harmony-line-trigger harmony-progression-line'],['harmonyShowChordDots','harmony-cue']]){
  settings={...settings,[key]:false};tree=render();assert.equal(nodes(tree,n=>n.props?.className===selector).length,0,key);
  assert.ok(nodes(tree,n=>n.props?.className==='harmony-settings-trigger').length,'settings stay accessible');
  settings={...settings,[key]:true};tree=render();assert.ok(nodes(tree,n=>n.props?.className===selector).length,key);
 }
 settings={...settings,harmonySuggestionSize:200};render();tree=render();
 assert.equal(nodes(tree,n=>n.props?.className==='harmony-cues')[0].props.style['--harmony-tag-font'],'24px');
 assert.equal(nodes(tree,n=>n.props?.className==='harmony-progression-rail')[0].props.style['--harmony-reading-font'],'28px');
 assert.equal(analysisCalls,beforeDisplayChanges,'display preferences do not recompute musical analysis');
 settings={...settings,harmonyShowScales:false,harmonyShowProgressions:false,harmonyShowChordDots:false};render();
 chordEvents.get('click')({target:{closest:()=>({closest:()=>chordCell})},detail:1,button:0,preventDefault(){},stopPropagation(){}});assert.ok(currentCard(render()),'chord symbols still open insights with every annotation hidden');


 settings={...settings,harmonyPanelPosition:'bottom'};desktop.matches=true;render();dockCalls.length=0;render();assert.ok(!dockCalls.some(p=>p.target===leftSlot||p.target===rightSlot));assert.ok(dockCalls.some(p=>p.target===bottomSlot),'desktop bottom panel docks outside the chart column');
 desktop.matches=false;for(const fn of [...windowEvents.get('resize')])fn();render();dockCalls.length=0;render();assert.ok(!dockCalls.some(p=>p.target===bottomSlot),'mobile keeps its original inline panel');
 basicSong={...s,id:'bar-selection',key:'C',chart:'C^7 |D-7 G7 |C^7 |F#-7 B7 |E^7 |'};render();tree=render();
 const selectedAnalysis=harmony.analyzeHarmony(basicSong,{choruses:settings.choruses,displayTranspose:0,spelling:settings.spelling});
 for(const measure of [0,1,3]){
  nodes(tree,n=>n.type==='select'&&n.props['aria-label']==='Choose a bar for chord insights')[0].props.onChange({target:{value:String(measure)}});tree=render();
  const eventIds=new Set(selectedAnalysis.events.filter(e=>e.measure===measure).map(e=>e.eventId));
  const sharedIds=selectedAnalysis.sharedTonalityGroups.filter(g=>g.eventIds.some(id=>eventIds.has(id))).map(g=>g.id).sort();
  const progressionIds=selectedAnalysis.progressionGroups.filter(g=>g.eventIds.some(id=>eventIds.has(id))).map(g=>g.id).sort();
  assert.equal(charm(tree).props.center,measure===3?'E':'C');
  const sharedList=nodes(tree,n=>n.props.className==='harmony-shared-list')[0],progressionList=nodes(tree,n=>n.props.className==='harmony-progression-list')[0];
  assert.equal(nodes(sharedList,n=>n.type==='button'&&n.props['data-harmony-shared']).length,sharedIds.length,'only relevant scales are presented');
  assert.equal(nodes(progressionList,n=>n.type==='button').length,progressionIds.length,'the rail does not render a song-wide catalog');
  assert.deepEqual(nodes(sharedList,n=>n.type==='button'&&n.props['data-current']).map(n=>n.props['data-harmony-shared']).sort(),sharedIds,'bar selection highlights its shared key groups');
  assert.deepEqual(nodes(progressionList,n=>n.type==='button'&&n.props['data-current']).map(n=>n.props['data-harmony-progression']).sort(),progressionIds,'bar selection highlights only progressions containing an actual event in the bar');
 }
 const barControl=(tree,name)=>nodes(tree,n=>n.type==='button'&&n.props['aria-label']===name)[0];
 barControl(tree,'Next bar').props.onClick();tree=render();
 assert.ok(barControl(tree,'Next bar').props.disabled);
 assert.match(renderToStaticMarkup(nodes(tree,n=>n.props.className==='harmony-chord-list')[0]),/E△7/);
 barControl(tree,'Previous bar').props.onClick();tree=render();
 assert.equal(nodes(tree,n=>n.type==='select'&&n.props['aria-label']==='Choose a bar for chord insights')[0].props.value,3);
 chartStart=2;render();tree=render();assert.equal(nodes(tree,n=>n.type==='select'&&n.props['aria-label']==='Choose a bar for chord insights')[0].props.value,2,'choosing a new chart bar clears the previous menu selection');
 basicSong={...s,id:'long-chart',key:'Bb',chart:'Bb^7 |G7b9 |C-7 |F7 |'.repeat(24)};
 settings={...settings,harmonyLearningLevel:'simple',choruses:1};chartStart=0;render();tree=render();
 assert.ok(barControl(tree,'Previous bar').props.disabled);
 const jump=nodes(tree,n=>n.type==='select'&&n.props['aria-label']==='Choose a bar for chord insights')[0];
 assert.equal(nodes(jump,n=>n.type==='option').length,96);
 const firstInspector=nodes(tree,n=>n.props.className==='harmony-inspector')[0];
 assert.equal(nodes(firstInspector,n=>n.props['data-harmony-shared']).length,1);
 const staff=nodes(firstInspector,n=>n.type?.name==='ScaleFigure')[0];
 assert.deepEqual(Array.from(staff.props.notes,n=>n.note),['Bb','C','D','Eb','F','G','A']);
 assert.deepEqual(Array.from(staff.props.notes.filter(n=>n.isTone),n=>n.note),['Bb','D','F','A']);
 assert.equal(renderToStaticMarkup(staff).match(/<ellipse/g).length,7);
 jump.props.onChange({target:{value:'93'}});tree=render();
 const inspector=nodes(tree,n=>n.props.className==='harmony-inspector')[0];
 const temporary=nodes(inspector,n=>n.props.className==='harmony-shared-list')[0];
 assert.equal(nodes(temporary,n=>n.type==='button').length,1);
 assert.match(renderToStaticMarkup(temporary),/Play B on G7♭9/);
 assert.ok(nodes(inspector,n=>n.props['data-harmony-progression']).length<=2);
 const adjustedStaff=nodes(inspector,n=>n.type?.name==='ScaleFigure')[0];
 assert.deepEqual(Array.from(adjustedStaff.props.notes,n=>n.note),['B','C','D','Eb','F','G','A']);
 assert.deepEqual(Array.from(adjustedStaff.props.notes.filter(n=>n.adjusted),n=>n.note),['B']);
 assert.match(renderToStaticMarkup(adjustedStaff),/data-adjusted-note="true"/);
 const adjustedCard=nodes(temporary,n=>n.type==='button')[0];
 assert.notEqual(adjustedCard.props.style['--adjusted-note-ink'],adjustedCard.props.style['--shared-ink']);
 assert.match(renderToStaticMarkup(adjustedCard),/>Modified note</);
 assert.match(renderToStaticMarkup(nodes(inspector,n=>n.props.className==='harmony-chord-list')[0]),/Bb → B.*A → Ab/);
 settings={...settings,harmonyShowScales:true,harmonyShowChordDots:false};
 basicSong={...s,id:'pitch-tags',key:'G',chart:'G^7 |E7b9 |A-7 |D7 |'};
 const measures=[0,1,2,3].map(index=>{
  const rect=()=>({left:10+index*150,right:160+index*150,width:150,height:90,top:130,bottom:220});
  return {dataset:{measure:String(index)},getBoundingClientRect:rect,querySelectorAll:()=>[{...chordCell,getBoundingClientRect:rect}]};
 });
 const originalQuery=container.current.querySelectorAll;
 container.current.querySelectorAll=q=>q==='[data-measure]'?measures:originalQuery(q);
 render();tree=render();
 const tags=tree=>nodes(tree,n=>n.props.className==='harmony-pitch-tag');
 assert.equal(tags(tree).length,1);
 const tag=tags(tree)[0];assert.equal(tag.props['data-harmony-event'],'m1:e0');
 assert.equal(tag.props.style.left+tag.props.style.width/2,235);
 assert.match(renderToStaticMarkup(tag),/\+G♯/);
 assert.match(tag.props['aria-label'],/G♯ is the major third of E7♭9.*Resolve G♯ to A on Am7/);
 tag.props.onPointerEnter({pointerType:'mouse',currentTarget:cue});tree=render();
 assert.equal(nodes(tree,n=>n.type?.name==='NoteExplanation').length,1);
 tag.props.onClick({stopPropagation(){},currentTarget:cue});tree=render();
 assert.equal(currentCard(tree).props.insight.eventId,'m1:e0');
 assert.equal(nodes(tree,n=>n.type?.name==='NoteExplanation').length,0);
 currentCard(tree).props.onClose(false);
 settings={...settings,harmonyShowScales:false};assert.equal(tags(render()).length,0);
 settings={...settings,harmonyShowScales:true,harmonyLearningLevel:'beginner'};render();tree=render();
 assert.equal(tags(tree).length,0);
 assert.match(renderToStaticMarkup(nodes(tree,n=>n.props.className==='harmony-shared-list')[0]),/A Harmonic minor/);
 // Playback changes chords independently of the stable tonal center.
 basicSong={...s,id:'dominant-chain',key:'C',chart:'C^7 |B7 |E7 |A7 |D7 |G7 |C^7 |'};
 render();tree=render();
 const chain=harmony.analyzeHarmony(basicSong,{choruses:settings.choruses});
 for(const event of chain.events){
  snapshot={state:'playing',barId:event.barId,chord:event.eventIndex,chorus:event.chorus};
  for(const notify of [...listeners])notify();
  tree=render();
  assert.equal(charm(tree).props.center,'C');
 }
 basicSong={...s,id:'local-key-loop',key:'C',chart:'C^7 |F#-7 B7 |E^7 |A^7 |G7 |C^7 |'};
 render();tree=render();
 engine.range=[3,3];engine.start=3;
 const loop=harmony.analyzeHarmony(basicSong,{range:engine.range,start:engine.start,choruses:settings.choruses});
 const loopEvent=loop.events[0];
 snapshot={state:'playing',barId:loopEvent.barId,chord:loopEvent.eventIndex,chorus:loopEvent.chorus};
 for(const notify of [...listeners])notify();
 render();tree=render();
 assert.equal(charm(tree).props.center,'E','a loop inside a modulation keeps the full chart tonal center');
 for(const cleanup of cleanups.values())cleanup?.();
});

test('shared-key explanation is progressive, localized and precedes unchanged modal details',()=>{
 const r=harmony.analyzeHarmony({...s,key:'C',chart:'E-7 |A- |D-7 |Gsus4 |'});
 for(const locale of ['en','es','fr','de']){
  const {HarmonyCard,SharedTonality}=load(locale);
  const html=renderToStaticMarkup(React.createElement(HarmonyCard,{...props,insight:r.events[2]}));
  assert.ok(html.includes(translate('Play {0} {1}',locale,{0:'C',1:translate('major',locale)})));
  assert.ok(html.includes(translate('Same notes as {0} {1}; a different tonal focus.',locale,{0:'D',1:translate('Dorian',locale)})));
  assert.ok(html.indexOf('harmony-shared-key')<html.indexOf('harmony-category-heading'));assert.ok(html.includes(translate('Dorian',locale)));
  const sus=renderToStaticMarkup(React.createElement(SharedTonality,{tonality:r.events[3].sharedTonality}));assert.ok(sus.includes(translate(r.events[3].sharedTonality.caution.text,locale)));
 }
});

test('published suggestion totals bound both views without changing melodic suggestions or ranking',()=>{
 let more=false;const runtime={...React,useState:()=>[more,value=>{more=value(more);} ]};
 const {HarmonyCard}=load('en',runtime);
 const materialOptions=Array.from({length:8},(_,i)=>({...insight.materialOptions[i%insight.materialOptions.length],id:'resource-'+i}));
 const expandedInsight={...insight,materialOptions};
 const render=limits=>HarmonyCard({...props,insight:expandedInsight,recommendationSettings:limits});
 const materialList=tree=>nodes(tree,n=>n.type==='ol'&&n.props.className==='harmony-options')[0];
 const renderedIds=tree=>React.Children.toArray(materialList(tree).props.children).map(n=>n.key);
 let tree=render({fewerOptions:2,moreOptions:6});assert.equal(renderedIds(tree).length,2);
 const firstIds=renderedIds(tree);nodes(tree,n=>n.type==='button'&&n.props.className==='text-button')[0].props.onClick();
 tree=render({fewerOptions:2,moreOptions:6});assert.equal(renderedIds(tree).length,6);assert.deepEqual(renderedIds(tree).slice(0,2),firstIds);
 assert.equal(nodes(tree,n=>n.type==='details'&&n.props.className==='harmony-melodic').length,1);
 nodes(tree,n=>n.type==='button'&&n.props.className==='text-button')[0].props.onClick();assert.equal(renderedIds(render({fewerOptions:2,moreOptions:6})).length,2);
 tree=render({fewerOptions:4,moreOptions:4});assert.equal(renderedIds(tree).length,4);assert.equal(nodes(tree,n=>n.type==='button'&&n.props.className==='text-button').length,0);
 tree=HarmonyCard({...props,recommendationSettings:{fewerOptions:20,moreOptions:20}});assert.equal(React.Children.count(materialList(tree).props.children),insight.materialOptions.length);
});

test('beginner chord card keeps a named scale visible at one suggestion and exposes the original mode and source',()=>{
 const e=harmony.analyzeHarmony({...s,chart:'Bb^7 |G7b9 |C-7 |F7 |'}).events[1];
 for(const locale of ['en','es','fr','de']){
  const {HarmonyCard}=load(locale),html=renderToStaticMarkup(React.createElement(HarmonyCard,{...props,insight:e,learningLevel:'beginner',recommendationSettings:{fewerOptions:1,moreOptions:1},onSettings(){}}));
  assert.ok(html.includes('C '+translate('Harmonic minor',locale)));assert.ok(html.includes('G '+translate('Phrygian dominant',locale)));
  assert.match(html,/harmony-parent-mode/);assert.match(html,/Jamey Aebersold/);assert.match(html,/#page=17/);
  assert.ok(html.includes(translate('Harmonizer settings',locale)));assert.ok(html.includes('B → C'));assert.ok(html.includes('F → Eb'));assert.ok(html.includes('Ab → G'));
  const list=html.split('<ol class="harmony-options">')[1].split('</ol>')[0];assert.equal((list.match(/<li /g)||[]).length,1);assert.ok(list.includes('C '+translate('Harmonic minor',locale)));
 }
});

test('Simple reader shows only temporary note changes, targets and the home scale in every language',()=>{
 const e=harmonyLearning.learningAnalysis(result,'simple').events[1];
 for(const language of ['en','es','fr','de']){
  const {HarmonyCard}=load(language);
  const html=renderToStaticMarkup(React.createElement(HarmonyCard,{...props,insight:e,learningLevel:'simple'}));
  assert.ok(html.includes('Bb → B')&&html.includes('A → Ab'));
  assert.ok(html.includes(translate('Resolve {0} to {1} on {2}',language,{0:'B',1:'C',2:'C-7'})));
  assert.ok(!html.includes('harmony-options')&&!html.includes('Phrygian dominant')&&!html.includes('Harmonic minor'));
  assert.ok(html.includes('Gary Burton'));
 }
});
