import * as membership from '../src/lib/membership.js';
import * as backgrounds from '../src/lib/background-styles.js';
import {BACKGROUND_STYLES} from '../src/lib/background-styles.js';
import {chordDisplay} from '../src/lib/chords.js';
import * as harmonySettings from '../src/lib/harmony-settings.js';
import * as premium from '../src/lib/premium-access.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {defaultSettings} from '../src/store/themes.js';
import * as themes from '../src/store/themes.js';
import {themeSearchColors} from '../src/lib/search-colors.js';
import * as notebook from '../src/lib/notebook-appearance.js';
import * as accountTag from '../src/lib/account-tag.js';
import * as accountIdentity from '../src/lib/account-identity.js';
import * as accountName from '../src/lib/account-name.js';
import {navbarAppearance} from '../src/lib/navbar-appearance.js';
const require=createRequire(import.meta.url),babel=require('next/dist/compiled/babel/bundle');
const i18n={useI18n:()=>({tr:s=>s})};
function component(file,deps,react=React,globals={}){
 const source=readFileSync(new URL('../src/components/'+file,import.meta.url),'utf8');
 const code=babel.core().transformSync(source,{babelrc:false,configFile:false,presets:[[babel.presetEnv(),{targets:{node:'current'},modules:'commonjs'}],[babel.presetReact(),{runtime:'classic'}]]}).code;
 const module={exports:{}};vm.runInNewContext(code,{...globals,module,exports:module.exports,require:name=>{
  if(name==='react')return react;
  if(name==='../store/LanguageProvider.jsx')return i18n;
  if(name==='../lib/premium-access.js')return premium;
  if(name==='../lib/membership.js')return membership;
  if(name in deps)return deps[name];
  if(name==='../store/AccountProvider.jsx')return {useAccount:()=>({})};
  if(name.endsWith('.jsx'))return {__esModule:true,default:()=>null};
  return {};
 }});return module.exports.default;
}
function nodes(root){const out=[];function visit(n){if(!React.isValidElement(n))return;out.push(n);React.Children.forEach(n.props.children,visit);}visit(root);return out;}

test('the menu account action uses the navbar profile photo and falls back to initials',()=>{
 const Button=component('AccountNavButton.jsx',{
  '../lib/account-tag.js':accountTag,'../lib/account-identity.js':accountIdentity,'../lib/account-name.js':accountName
 });
 const user={name:'Ada Example',picture:'https://lh3.googleusercontent.com/example'};
 const render=props=>renderToStaticMarkup(React.createElement(Button,props));
 for(const menu of [false,true])assert.match(render({user,menu}),/src="https:\/\/lh3\.googleusercontent\.com\/example"/);
 assert.match(render({user,menu:true}),/Your account/);
 assert.match(render({user:{name:user.name},menu:true}),/aria-hidden="true">AE<\/span>/);
 assert.match(render({menu:true}),/Sign in/);
});

test('the general settings tab appears only after foldable evidence is detected',()=>{
 for(const detected of [false,true]){
  const runtime={...React,useState:initial=>[typeof initial==='function'?initial():initial,()=>{}]};
  const Settings=component('Settings.jsx',{
   '../store/Store.jsx':{useSettings:()=>({settings:defaultSettings,patchSettings(){}})},
   '../store/SiteProvider.jsx':{useSite:()=>({site:{appearance:{}}})},
   '../store/themes.js':themes,'../lib/mixer-colors.js':{themeMixerColors:()=>({})},
   '../lib/i18n.js':{LANGUAGE_OPTIONS:[]},'../hooks/useFoldableViewport.js':{useFoldableViewport:()=>({detected})}
  },runtime);
  const tree=Settings({onClose(){},onNotice(){}}),tabs=nodes(tree.props.headerContent).filter(n=>n.props.role==='tab');
  assert.equal(tabs.some(n=>n.props.title==='Foldable'),detected);
  const selected=tabs.find(n=>n.props['aria-selected']),panel=nodes(tree).find(n=>n.props.role==='tabpanel');
  assert.equal(selected.props['aria-controls'],panel.props.id);assert.equal(panel.props['aria-labelledby'],selected.props.id);
 }
});

test('foldable controls expose distinct sensible defaults and only patch the selected preference',()=>{
 const patches=[],Panel=component('FoldableSettings.jsx',{'../store/Store.jsx':{useSettings:()=>({settings:defaultSettings,patchSettings:p=>patches.push(p)})},'../lib/foldable-viewport.js':{FOLDABLE_DEFAULTS:{}}});
 const tree=Panel(),selects=nodes(tree).filter(n=>n.type==='select');
 assert.deepEqual(selects.map(n=>n.props.value),['player','practice','auto']);
 selects[1].props.onChange({target:{value:'songs'}});assert.equal(patches.length,1);assert.equal(patches[0].foldableCompanion,'songs');assert.deepEqual(Object.keys(patches[0]),['foldableCompanion']);
 assert.ok(renderToStaticMarkup(tree).includes('recommended'));
});

test('real dialog renders decorative notebook wires only for enabled, selected menus',()=>{
 let appearance={};const Binding=component('NotebookBinding.jsx',{}),Pages=component('NotebookPages.jsx',{'../store/Store.jsx':{useSettings:()=>({settings:defaultSettings})},'../store/themes.js':themes,'../lib/search-colors.js':{themeSearchColors}});
 const Dialog=component('Dialog.jsx',{'../store/SiteProvider.jsx':{useSite:()=>({site:{appearance}})},'../lib/notebook-appearance.js':notebook,'../lib/navbar-appearance.js':{navbarAppearance},'./NotebookBinding.jsx':{__esModule:true,default:Binding},'./NotebookPages.jsx':{__esModule:true,default:Pages}});
 const render=props=>renderToStaticMarkup(React.createElement(Dialog,{title:'Search',onClose(){},...props},React.createElement('button',null,'Apply')));
 let html=render({className:'search-scope-dialog'});assert.match(html,/notebook-styled/);assert.match(html,/aria-hidden="true"/);assert.match(html,/>Apply</);assert.match(html,/notebook-pages/);assert.equal((html.match(/data-notebook-page=/g)||[]).length,4);
 assert.doesNotMatch(render({className:'practice-settings'}),/notebook-binding/);
 appearance={notebook:{enabled:false,menus:['search']}};assert.doesNotMatch(render({className:'search-scope-dialog'}),/notebook-binding|notebook-pages/);
 appearance={notebook:{enabled:true,menus:['settings']}};assert.match(render({className:'practice-settings'}),/notebook-binding/);
});

test('colored notebook pages follow the live theme palette used by the search dots',()=>{
 let settings={...defaultSettings};const Pages=component('NotebookPages.jsx',{'../store/Store.jsx':{useSettings:()=>({settings})},'../store/themes.js':themes,'../lib/search-colors.js':{themeSearchColors}});
 const rendered=[];
 for(const theme of themes.baseStockThemes().slice(0,3)){
  settings={...settings,theme:theme.id};const tree=Pages(),palette=themeSearchColors(themes.resolveTheme(settings));
  for(const tone of ['one','two','three','four'])assert.equal(tree.props.style['--notebook-page-'+tone],palette['--search-band-'+tone]);
  rendered.push(renderToStaticMarkup(tree));
 }
 assert.equal(new Set(rendered).size,3);
});

test('notebook, gradient and all-panels publishing controls are visible only to the master administrator',()=>{
 for(const masterAdmin of [false,true]){
  let index=0;const values=['appearance',{playlists:[],themes:[],content:{},appearance:{}},0,false,'',null];
  const runtime={...React,useState:()=>[values[index++],()=>{}],useEffect(){}};
  const Admin=component('Admin.jsx',{'../store/AccountProvider.jsx':{useAccount:()=>({user:{admin:true,masterAdmin},offline:false})},'../store/SiteProvider.jsx':{useSite:()=>({})},'../lib/account-tag.js':accountTag,'./RoomGradientSettings.jsx':{__esModule:true,default:'room-gradient-controls'},'./NotebookAppearance.jsx':{__esModule:true,default:'notebook-control'}},runtime);
  // The appearance tab's other independent controls do not affect this gate.
  const tree=Admin({onClose(){}});const banner=nodes(tree).find(n=>n.type?.name==='WelcomeSettings');
  assert.equal(Boolean(banner),masterAdmin);
  if(banner){
   const controls=nodes(banner.type(banner.props));
   assert.equal(controls.find(n=>n.type==='input').props.checked,true);
   assert.deepEqual(Array.from(controls.filter(n=>n.type==='select'),n=>n.props.value),['guests','home','once']);
  }
  assert.equal(nodes(tree).some(n=>n.type==='notebook-control'),masterAdmin);assert.equal(nodes(tree).some(n=>n.type==='room-gradient-controls'),masterAdmin);
  assert.equal(nodes(tree).some(n=>n.type==='label'&&React.Children.toArray(n.props.children).includes('Show the Hide / Show panels control')),masterAdmin);
 }
});

test('chart settings cannot activate premium Insights for an unverified or Free account',()=>{
 const changes=[],runtime={...React,useState:initial=>[initial==='themes'?'chart':typeof initial==='function'?initial():initial,()=>{}]};
 const Settings=component('Settings.jsx',{
  '../store/Store.jsx':{useSettings:()=>({settings:{...defaultSettings,harmonyInsights:true,harmonyFollow:true},patchSettings:patch=>changes.push(patch)})},
  '../store/SiteProvider.jsx':{useSite:()=>({site:{appearance:{}}})},'../store/themes.js':themes,'../lib/mixer-colors.js':{themeMixerColors:()=>({})},'../lib/i18n.js':{LANGUAGE_OPTIONS:[]},'../hooks/useFoldableViewport.js':{useFoldableViewport:()=>({detected:false})}
 },runtime);
 const tree=Settings({onClose(){},onNotice(){}}),inputs=nodes(tree).filter(node=>node.type==='input'&&node.props.type==='checkbox').slice(0,2);
 assert.equal(inputs.length,2);for(const input of inputs){assert.equal(input.props.disabled,true);assert.equal(input.props.checked,false);input.props.onChange({target:{checked:true}});}assert.equal(changes.length,0);
});

test('Insights suggestion settings are available only to the master admin',()=>{
 for(const masterAdmin of [false,true]){
  let index=0;const values=['insights',{playlists:[],themes:[],content:{},appearance:{},harmonyInsights:{fewerOptions:2,moreOptions:6}},0,false,'',null];
  const runtime={...React,useState:()=>[values[index++],()=>{}],useEffect(){}};
  const Admin=component('Admin.jsx',{'../store/AccountProvider.jsx':{useAccount:()=>({user:{admin:true,masterAdmin},offline:false})},'../store/SiteProvider.jsx':{useSite:()=>({})},'../lib/account-tag.js':accountTag,'./HarmonyRecommendationSettings.jsx':{__esModule:true,default:'recommendation-controls'}},runtime);
  const tree=Admin({onClose(){}});
  assert.equal(nodes(tree).some(n=>n.type==='recommendation-controls'),masterAdmin);
  assert.equal(nodes(tree).some(n=>n.props.role==='tab'&&n.props.children?.includes?.('Harmony insights')),masterAdmin);
 }
});

test('master suggestion controls keep expanded totals valid when the initial count increases',()=>{
 const changes=[],Panel=component('HarmonyRecommendationSettings.jsx',{'../lib/harmony-settings.js':harmonySettings});
 const render=value=>Panel({value,onChange:value=>changes.push(value)});
 let tree=render(),selects=nodes(tree).filter(n=>n.type==='select');assert.deepEqual(selects.map(n=>n.props.value),[3,5]);
 selects[0].props.onChange({target:{value:'7'}});assert.deepEqual(changes[0],{fewerOptions:7,moreOptions:7,panelGradient:false});
 tree=render(changes[0]);selects=nodes(tree).filter(n=>n.type==='select');assert.ok(React.Children.toArray(selects[1].props.children).every(n=>n.props.value>=7));
 selects[1].props.onChange({target:{value:'10'}});assert.deepEqual({...changes[1]},{fewerOptions:7,moreOptions:10,panelGradient:false});
});

test('the independent harmonizer dialog offers four saved levels and follow without opening general settings',()=>{
 const levels=[],follows=[],Panel=component('HarmonizerSettings.jsx',{'../lib/harmony-settings.js':harmonySettings});
 const tree=Panel({level:'beginner',onLevel:level=>levels.push(level),follow:false,onFollow:value=>follows.push(value),onClose(){}});
 const radios=nodes(tree).filter(n=>n.type==='input'&&n.props.type==='radio');assert.equal(radios.length,4);
 assert.deepEqual(radios.map(n=>n.props.value),['simple','beginner','intermediate','advanced']);assert.equal(radios.filter(n=>n.props.checked).length,1);
 assert.deepEqual(nodes(tree).filter(n=>n.type==='strong').map(n=>n.props.children),['Simple','Basic','Intermediate','Advanced']);
 radios[3].props.onChange();assert.deepEqual(levels,['advanced']);nodes(tree).filter(n=>n.type==='input'&&n.props.type==='checkbox').at(-1).props.onChange({target:{checked:true}});assert.deepEqual(follows,[true]);
 assert.equal(tree.props.className,'harmony-settings-dialog');assert.equal(tree.props.title,'Harmonizer settings');
});

test('harmonizer layer checkboxes, inline explanations and type controls patch independent preferences',()=>{
 const patches=[],Panel=component('HarmonizerSettings.jsx',{'../lib/harmony-settings.js':harmonySettings});
 const tree=Panel({level:'beginner',onLevel(){},onClose(){},onFollow(){},display:{harmonyShowScales:false,harmonyShowProgressions:true,harmonyShowChordDots:false,harmonyShowKeycenter:false,harmonySuggestionSize:150},onDisplay:patch=>patches.push({...patch})});
 const checks=nodes(tree).filter(n=>n.type==='input'&&n.props.type==='checkbox');assert.deepEqual(checks.slice(0,3).map(n=>n.props.checked),[false,true,false]);
 checks[0].props.onChange({target:{checked:true}});checks[1].props.onChange({target:{checked:false}});checks[2].props.onChange({target:{checked:true}});
 assert.deepEqual(patches.slice(0,3),[{harmonyShowScales:true},{harmonyShowProgressions:false},{harmonyShowChordDots:true}]);
 const keycenter=checks[3];
 assert.equal(keycenter.props.checked,false);
 keycenter.props.onChange({target:{checked:true}});
 assert.deepEqual(patches.at(-1),{harmonyShowKeycenter:true});
 const help=nodes(tree).filter(n=>n.type==='details'&&n.props.className==='harmony-setting-info');assert.equal(help.length,4);
 assert.equal(nodes(tree).filter(n=>n.type==='summary'&&n.props['aria-label']?.startsWith('About ')).length,4);
 let focus=false,stopped=false,prevented=false;const target={open:true,querySelector:()=>({focus(){focus=true;}})};
 help[0].props.onKeyDown({key:'Escape',currentTarget:target,preventDefault(){prevented=true;},stopPropagation(){stopped=true;}});assert.equal(target.open,false);assert.ok(focus&&stopped&&prevented);
 nodes(tree).find(n=>n.type==='button'&&n.props['aria-label']==='Larger suggestion text').props.onClick();assert.deepEqual(patches.at(-1),{harmonySuggestionSize:160});
 nodes(tree).find(n=>n.type==='button'&&n.props['aria-label']==='Smaller suggestion text').props.onClick();assert.deepEqual(patches.at(-1),{harmonySuggestionSize:140});
 nodes(tree).find(n=>n.type==='input'&&n.props.type==='range').props.onChange({target:{value:'175'}});assert.deepEqual(patches.at(-1),{harmonySuggestionSize:175});
});

function practiceRoom(tab='themes',overrides={},appearance={},plan='pro',open=false){
 const patches=[],settings={...defaultSettings,...overrides};
 const runtime={...React,useState:initial=>[initial==='themes'?tab:initial===false?open:typeof initial==='function'?initial():initial,()=>{}]};
 const Settings=component('Settings.jsx',{
  '../store/AccountProvider.jsx':{useAccount:()=>({available:true,user:plan?{plan,status:'active'}:null})},
  '../store/Store.jsx':{useSettings:()=>({settings,patchSettings:patch=>patches.push(patch)})},
  '../store/SiteProvider.jsx':{useSite:()=>({site:{appearance}})},
  '../store/themes.js':themes,'../lib/mixer-colors.js':{themeMixerColors:()=>({})},
  '../lib/i18n.js':{LANGUAGE_OPTIONS:[]},'../hooks/useFoldableViewport.js':{useFoldableViewport:()=>({detected:false})},
  '../lib/chords.js':{chordDisplay},'../lib/background-styles.js':{BACKGROUND_STYLES}
 },runtime);
 return {tree:Settings({onClose(){},onNotice(){}}),patches};
}

test('settings artwork respects admin visibility, opacity, category and preset colors',()=>{
 const {tree}=practiceRoom('layout',{},{settingsWallpaperOpacity:47});
 assert.equal(tree.props.headerDecoration.props.tab,'layout');
 assert.equal(tree.props.style['--settings-wallpaper-opacity'],.47);
 assert.equal(practiceRoom('themes',{},{settingsWallpaper:false}).tree.props.headerDecoration,null);
 const Record=component('SettingsWallpaper.jsx',{}),art=renderToStaticMarkup(React.createElement(Record,{tab:'layout'}));
 assert.match(art,/aria-hidden="true"/);assert.doesNotMatch(art,/<pattern/);
});

test('theme thumbnails use the real palette, gradient controls and chart notation',()=>{
 const Preview=component('ThemePreview.jsx',{'../store/themes.js':themes,'../lib/background-styles.js':backgrounds});
 const roomGradient={angle:62,size:160,strength:75};
 const customThemes=BACKGROUND_STYLES.map(([backgroundStyle])=>({...themes.presets[1],backgroundStyle,id:backgroundStyle,name:'Custom '+backgroundStyle,accent:'#f8f8f8'}));
 const {tree}=practiceRoom('themes',{customThemes,notation:'roman'},{roomGradient});
 const cards=nodes(tree).filter(n=>n.props.className==='theme-card');
 assert.equal(cards.length,themes.presets.length+customThemes.length);
 for(const card of cards){
  const props=card.props.children[0].props;
  const preview=Preview(props),resolved=themes.resolveTheme({...defaultSettings,customThemes,theme:props.theme.id});
  for(const key of ['bg','surface','chord','accent','section','highlight','text','muted']){
   assert.equal(preview.props.style['--'+key],resolved[key]);
  }
  const gradients=backgrounds.roomGradientVariables(roomGradient);
  const mode=resolved.backgroundStyle;
  assert.equal(preview.props['data-background'],mode);
  assert.equal(preview.props.style.background,mode==='gradient'?gradients['--room-gradient-soft']:mode==='vivid-gradient'?gradients['--room-gradient-vivid']:undefined);
  const html=renderToStaticMarkup(preview);
  assert.match(html.replace(/<[^>]*>/g,''),/ii7.*V7.*I△7/);
  assert.ok(html.includes(resolved.name));
 }
});

test('theme changes select the preset background and valid hex edits create a separate working copy',()=>{
 const {tree,patches}=practiceRoom('themes',{},{},'pro',true);
 const cards=nodes(tree).filter(n=>n.props.className==='theme-card');
 assert.equal(cards.length,themes.presets.length);
 assert.equal(cards.filter(n=>n.props['aria-pressed']).length,1);
 cards[0].props.onClick();assert.equal(patches[0].theme,themes.presets[0].id);assert.equal(patches[0].background,'theme');
 const color=nodes(tree).find(n=>n.props.label==='Accent');
 const hex=nodes(color.type(color.props)).find(n=>n.props['aria-label']==='Accent HEX');
 hex.props.onChange({target:{value:'#fe2'}});assert.equal(patches.length,1);
 hex.props.onChange({target:{value:'fe2345'}});assert.equal(patches.length,2);
 assert.equal(patches[1].theme,'working-theme');assert.equal(patches[1].customThemes.at(-1).accent,'#fe2345');
 assert.notEqual(themes.presets.find(t=>t.id===defaultSettings.theme).accent,'#fe2345');
});

test('chart preview follows notation, minor symbol and reading instrument without changing playback',()=>{
 const sample=overrides=>{
  const {tree,patches}=practiceRoom('chart',overrides);
  const preview=nodes(tree).find(n=>n.props.className==='room-preview').props.children;
  const html=renderToStaticMarkup(preview);
  assert.equal(patches.length,0);
  return html.replace(/<[^>]*>/g,'');
 };
 assert.match(sample({minorSymbol:'−'}),/D−7/);
 assert.match(sample({notation:'roman'}),/ii7.*V7.*I△7/);
 assert.match(sample({instrument:2}),/Em7.*A7.*D△7/);
});

test('custom palette is collapsed for paid members and links guests and free accounts to plans',()=>{
 for(const plan of [null,'free','pro','premium','unlimited']){
  const {tree}=practiceRoom('themes',{},{},plan);
  const trigger=nodes(tree).find(n=>n.props.className==='palette-shortcut');
  assert.ok(!nodes(tree).some(n=>n.props.className==='color-grid'));
  if(!plan||plan==='free'){
   assert.equal(trigger.props.href,'/plans/');
   assert.ok(!nodes(tree).some(n=>n.props.id==='room-palette'));
  }else{
   assert.equal(trigger.props['aria-expanded'],false);
   assert.equal(nodes(tree).find(n=>n.props.id==='room-palette').props.hidden,true);
  }
 }
 const account={available:true,user:{status:'active',plan:'free',masterAdmin:true}};
 assert.ok(premium.canUsePalette(account));
 for(const block of [{loading:true},{offline:true},{user:{plan:'premium',status:'suspended'}}]){
  assert.equal(premium.canUsePalette({...account,...block}),false);
 }
});

test('Insights palette previews custom colors and restores them when toggled back',()=>{
 const Panel=component('HarmonyRecommendationSettings.jsx',{'../lib/harmony-settings.js':harmonySettings});
 let value={panelGradient:true};
 const controls=()=>nodes(Panel({value,onChange:next=>{value=next;}}));
 const toggle=checked=>controls().filter(n=>n.props.type==='checkbox')[1].props.onChange({target:{checked}});
 const colors=()=>controls().filter(n=>n.props.type==='color');
 const preview=()=>controls().find(n=>n.props.className==='harmony-gradient-preview').props.style;
 assert.equal(colors().length,0);toggle(false);assert.equal(colors().length,3);
 colors()[1].props.onChange({target:{value:'#123456'}});
 assert.equal(preview()['--insights-stop-1'],'#123456');
 toggle(true);assert.equal(preview()['--insights-stop-1'],'initial');
 toggle(false);assert.equal(colors()[1].props.value,'#123456');
 assert.equal(value.panelGradient,true);
});

test('Free and signed-out users see one plans link per restricted group and can preview both locked tabs',()=>{
 for(const plan of [null,'free','pro','premium','unlimited']){
  const locked=!plan||plan==='free';
  for(const tab of ['chart','layout','advanced']){
   const {tree}=practiceRoom(tab,{},{},plan);
   const items=nodes(tree),tabs=nodes(tree.props.headerContent);
   const group=items.find(n=>n.type==='fieldset'&&n.props.className.includes('room-pro-group'));
   assert.equal(group.props.disabled,locked);
   assert.ok(nodes(group).length>1);
   assert.equal(items.filter(n=>n.type==='a'&&n.props.href==='/plans/').length,locked?1:0);
   assert.equal(tabs.filter(n=>n.props.className==='room-tab-lock').length,locked?2:0);
   assert.ok(tabs.filter(n=>n.props.role==='tab').every(n=>!n.props.disabled));
   if(tab==='chart'){
    const reading=items.find(n=>n.props.className==='settings-fields chart-reading');
    const labels=nodes(reading).map(n=>n.props.label);
    for(const key of ['Chord notation','Follow playback','Minor symbol','Chord size · {0} px'])assert.ok(labels.includes(key));
    assert.ok(nodes(group).some(n=>n.props.label==='Typeface'));
    assert.equal(nodes(reading).filter(n=>n.type==='input'&&n.props.disabled).length,plan?0:2);
   }
  }
 }
});

test('reading instrument keys update only the written transposition for a guest',()=>{
 const {tree,patches}=practiceRoom('chart',{instrument:2},{},null);
 const selector=nodes(tree).find(n=>n.type.name==='ReadingInstrument');
 const radios=nodes(selector.type(selector.props)).filter(n=>n.props.type==='radio');
 assert.deepEqual(radios.map(n=>n.props.value),[0,2,9,7,5]);
 assert.deepEqual(radios.filter(n=>n.props.checked).map(n=>n.props.value),[2]);
 radios[2].props.onChange();
 assert.equal(JSON.stringify(patches),'[{"instrument":9}]');
});

test('paid preferences stay saved across logout and are ignored until access returns',()=>{
 const restricted={font:'book',lineHeight:2,sheetRadius:12,grid:'minimal',spelling:'flats',showSongPlaylists:false,showSections:false,showNumbers:false,
  background:'gradient',radius:20,density:65,sidebarWidth:285,listWidth:440,showToolbar:false,bandTuning:{human:{bassMs:12}}};
 const free={notation:'roman',instrument:9,minorSymbol:'−',marker:false,follow:'off',fontSize:38};
 const saved={...defaultSettings,...restricted,...free};
 const effective=premium.settingsForPlan(saved,defaultSettings,false);
 for(const key in restricted)assert.deepEqual(effective[key],defaultSettings[key]);
 for(const key in free)assert.equal(effective[key],free[key]);
 assert.deepEqual(premium.settingsPatchForPlan({...restricted,...free},false),free);
 assert.deepEqual(premium.settingsPatchForPlan(restricted,true),restricted);
 assert.deepEqual(premium.settingsForPlan(saved,defaultSettings,true),{...defaultSettings,...restricted,...free});
});

test('mixer retains Levels and instrument sounds but suspends paid arrangements and practice settings',()=>{
 const free={master:.1,chords:.2,bass:.3,drums:.4,harmony:.5,reverb:.2,embellish:false,keepBandInstruments:true,
  pianoColor:.6,bassColor:.2,drumsColor:.8,pianoReverb:.3,pianoChorus:.2,pianoSound:'electric',bassTone:'jazz',drumKit:'studio'};
 const keys='pianoAttack bassGhosts bassGhostVariety bassGhostLevel drumsCrashes drumsBreaks rhythmSectionOnly takeSeed phraseSeeds performanceMode bandVersion aliveness looseness intensity bassFeel swingOverride countIn click practiceTempo practiceTranspose endBehavior tuning latency bandTuning'.split(' ');
 for(const role of ['piano','bass','drums'])for(const kind of ['Activity','Expression','Variation'])keys.push(role+kind);
 const restricted=Object.fromEntries(keys.map(k=>[k,'saved']));
 const saved={...defaultSettings,...restricted,...free};
 assert.deepEqual(premium.settingsPatchForPlan({...free,...restricted},false),free);
 const guest=premium.settingsForPlan(saved,defaultSettings,false);
 for(const k of keys){assert.ok(k in defaultSettings,k);assert.deepEqual(guest[k],defaultSettings[k],k);}
 for(const k in free)assert.equal(guest[k],free[k]);
 assert.deepEqual(premium.settingsForPlan(saved,defaultSettings,true),saved);
});

test('closing first-visit suggestions removes the strip without selecting a song',async()=>{
 const scope=await import('../src/lib/search-scope.js');
 const values=[],effects=[];
 let cursor=0;
 const hooks={...React,useRef:()=>({}),useMemo:fn=>fn(),useEffect:fn=>effects.push(fn),useState:initial=>{
  const index=cursor++;
  if(!(index in values))values[index]=initial;
  return [values[index],v=>{values[index]=v;}];
 }};
 const Search=component('SongSearch.jsx',{
  '../hooks/useDebounce.js':{useDebounce:v=>v},
  '../lib/search-scope.js':scope
 },hooks,{window:{localStorage:{getItem:()=>null,setItem:()=>{}}}});
 const render=()=>{
  cursor=0;
  return nodes(Search({songs:[{id:'1',title:'Autumn Leaves'}],onSong:()=>assert.fail('Unexpected selection')})).find(n=>n.props.className==='starter-songs');
 };
 assert.equal(render(),undefined);
 effects[0]();
 const close=nodes(render()).find(n=>n.props.className==='starter-dismiss');
 assert.equal(close.props['aria-label'],'Dismiss message');
 close.props.onClick();
 assert.equal(render(),undefined);
});
