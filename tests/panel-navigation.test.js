import * as importGuide from '../src/lib/chart-import-guide.js';
import * as seo from '../src/lib/seo.js';
import * as membership from '../src/lib/membership.js';
import * as premium from '../src/lib/premium-access.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import React from 'react';
import * as themes from '../src/store/themes.js';
import * as chords from '../src/lib/chords.js';
import * as samples from '../src/lib/samples.js';
import * as parser from '../src/lib/parser.js';
import * as navbar from '../src/lib/navbar-appearance.js';
import * as searchScope from '../src/lib/search-scope.js';
import * as searchColors from '../src/lib/search-colors.js';
import * as backgrounds from '../src/lib/background-styles.js';
import * as songPlaylists from '../src/lib/song-playlists.js';
const require=createRequire(import.meta.url),babel=require('next/dist/compiled/babel/bundle');
const code=babel.core().transformSync(readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8'),{babelrc:false,configFile:false,presets:[[babel.presetEnv(),{targets:{node:'current'},modules:'commonjs'}],[babel.presetReact(),{runtime:'classic'}]]}).code;
function setup(compact=false,foldLayout={mode:'off'}){
 const account={available:true,offline:false,user:{id:1,plan:'pro',status:'active'}};const settings={...themes.defaultSettings,navigationCollapsed:false,libraryCollapsed:true},actions=[],states=[],focus=[];
 const data={songs:[samples.samples[0]],active:samples.samples[0].id,collection:'all',folders:[{id:'folder',name:'Folder'}],playlists:[{id:'personal',name:'Personal',songIds:[]},{id:'nested',name:'Nested',folder:'folder',songIds:[]}]};
 const site={content:{},appearance:{},playlists:[{id:'public',name:'Public',scope:'public',songIds:[]}]};
 let cursor=0;
 // App owns these state slots; effects and child components do not run in this fixture.
 const runtime={...React,useState(initial){const i=cursor++;if(!(i in states))states[i]=i===15?compact:i===16?(compact?'navigation':null):typeof initial==='function'?initial():initial;return [states[i],value=>{states[i]=typeof value==='function'?value(states[i]):value;}];},useEffect(){},useMemo:fn=>fn(),useCallback:fn=>fn,useRef:()=>({current:{querySelector:selector=>({focus:()=>focus.push(selector)})}})};
 const dispatch=action=>{actions.push(action);if(action.type==='COLLECTION')data.collection=action.id;};
 const deps={
  react:runtime,'react-dom':{createPortal:x=>x},
  './components/LanguageSwitch.jsx':{__esModule:true,default:'./components/LanguageSwitch.jsx',NativeLanguageSwitch:'NativeLanguageSwitch'},
  './store/LanguageProvider.jsx':{useI18n:()=>({tr:s=>s,locale:'en',content:(_key,fallback)=>fallback})},
  './lib/chart-import-guide.js':importGuide,'./lib/membership.js':membership,'./lib/premium-access.js':premium,'./store/AccountProvider.jsx':{useAccount:()=>account},'./store/SiteProvider.jsx':{useSite:()=>({site})},
  './store/Store.jsx':{useData:()=>data,useActions:()=>({dispatch,uid:()=> 'new-list'}),useSettings:()=>({settings,patchSettings:patch=>Object.assign(settings,patch)})},
  './store/themes.js':themes,'./lib/chords.js':chords,'./lib/samples.js':samples,'./lib/parser.js':parser,'./lib/navbar-appearance.js':navbar,'./lib/search-scope.js':searchScope,'./lib/search-colors.js':searchColors,'./lib/background-styles.js':backgrounds,'./lib/song-playlists.js':songPlaylists,
  './hooks/useFoldableViewport.js':{useFoldableLayout:()=>({layout:foldLayout})},'./hooks/useControlTooltips.js':{useControlTooltips(){}},'./hooks/useAdaptiveNavbar.js':{useAdaptiveNavbar(){}},'./hooks/useIntentionalSnap.js':{useIntentionalSnap(){}},'./hooks/useSongURL.js':{useSongURL(...args){data.applyLink=args.at(-1);}},'./hooks/useUsageTelemetry.js':{useUsageTelemetry(){}},'./hooks/useInsightAccess.js':{useInsightAccess:()=>({grant:premium.canRequestInsights(account)&&account.user.plan==='pro'?{allowed:true,userId:account.user.id,expiresAt:Date.now()+100000,limit:-1}:null})}
 };
 const module={exports:{}};
 vm.runInNewContext(code,{module,exports:module.exports,URL,window:{location:{href:'https://example.test/'}},process:{env:{}},requestAnimationFrame:fn=>fn(),prompt:()=> 'New playlist',require:name=>{
  if(name in deps)return deps[name];
  if(name.startsWith('./components/'))return {__esModule:true,default:name,Logo:'logo'};
  throw Error('Unexpected dependency '+name);
 }});
 const render=()=>{cursor=0;return module.exports.default();};
 return {render,settings,actions,states,data,focus,account,site};
}
function nodes(root){const result=[];function visit(n){if(!React.isValidElement(n))return;result.push(n);React.Children.forEach(n.props.children,visit);}visit(root);return result;}
const find=(root,predicate)=>nodes(root).find(predicate);
const navButton=(root,text)=>find(root,n=>n.type==='button'&&nodes(n).some(child=>child.type==='span'&&child.props.children===text));

test('collection, public playlist, folder, and personal playlist clicks reveal the hidden songs panel',()=>{
 for(const [label,id] of [['All songs','all'],['Public','public'],['Folder','folder'],['Personal','personal'],['Nested','nested']]){
  const app=setup();
  if(id!=='all')navButton(app.render(),id==='public'?'PUBLIC PLAYLISTS':'YOUR SETS').props.onClick();
  const button=navButton(app.render(),label);assert.ok(button,label);button.props.onClick();
  assert.equal(app.data.collection,id);assert.equal(app.settings.libraryCollapsed,false);assert.equal(app.settings.navigationCollapsed,false);
 }
});

test('sidebar groups collapse independently and remember their state without changing the selected collection',()=>{
 for(const compact of [false,true]){
  const app=setup(compact);
  function check(label,expanded,item){
   const tree=app.render(),button=navButton(tree,label);
   assert.equal(button.props['aria-expanded'],expanded);
   const panel=find(tree,n=>n.type==='nav'&&n.props.id===button.props['aria-controls']);
   assert.equal(panel.props.hidden,!expanded);
   assert.equal(Boolean(navButton(panel,item)),expanded);
   return button;
  }
  check('Library collections',true,'All songs').props.onClick();
  check('PUBLIC PLAYLISTS',false,'Public').props.onClick();
  check('YOUR SETS',false,'Nested').props.onClick();
  Object.assign(app.settings,themes.normalizeSettings(JSON.parse(JSON.stringify(app.settings))));
  check('Library collections',false,'All songs');
  check('PUBLIC PLAYLISTS',true,'Public').props.onClick();
  check('YOUR SETS',true,'Nested');
  check('PUBLIC PLAYLISTS',false,'Public');
  assert.equal(app.actions.length,0);
  assert.equal(app.settings.libraryCollapsed,true);
  assert.equal(app.settings.navigationCollapsed,false);
  assert.ok(find(app.render(),n=>n.props.className==='nav-item navigation-plans'));
 }
});

test('empty public section is omitted and adding a playlist reveals the personal section',()=>{
 const app=setup();app.site.playlists=[];
 const tree=app.render();
 assert.equal(navButton(tree,'PUBLIC PLAYLISTS'),undefined);
 assert.equal(navButton(tree,'YOUR SETS').props['aria-expanded'],false);
 find(tree,n=>n.props['aria-label']==='Create playlist').props.onClick();
 assert.equal(app.data.collection,'new-list');
 assert.equal(navButton(app.render(),'YOUR SETS').props['aria-expanded'],true);
 assert.equal(app.settings.libraryCollapsed,false);
});

test('navigation resizing uses the saved desktop width and stays out of the mobile menu',()=>{
 const desktop=setup(),mobile=setup(true);
 const handle=app=>find(app.render(),node=>node.type==='./components/NavigationResize.jsx');
 assert.equal(handle(desktop).props.width,desktop.settings.sidebarWidth);
 handle(desktop).props.onChange(280);
 assert.equal(handle(desktop).props.width,280);
 assert.equal(handle(mobile),undefined);
});

test('the global all-panels setting opts desktop and mobile controls in',()=>{
 for(const compact of [false,true]){
  const app=setup(compact);
  const visible=()=>find(app.render(),node=>compact?node.props['data-mobile-tone']==='visibility':node.props.className==='panel-toggle-all');
  assert.equal(visible(),undefined);
  app.site.appearance.showAllPanelsToggle=true;
  assert.ok(visible());
  app.site.appearance.showAllPanelsToggle=false;
  assert.equal(visible(),undefined);
 }
});

test('only the master admin can change the published all-panels setting',()=>{
 const php=code=>JSON.parse(spawnSync('php',['-r',"require 'server/api/bootstrap.php';require 'server/api/site.php';"+code],{encoding:'utf8'}).stdout);
 assert.equal(php('echo json_encode(validate_site([],[]));').appearance.showAllPanelsToggle,false);
 const input="['appearance'=>['showAllPanelsToggle'=>true]]";
 assert.match(php(`echo json_encode(protect_all_panels_toggle(${input},[],false));`).error,/master administrator/);
 assert.equal(php(`echo json_encode(validate_site(protect_all_panels_toggle(${input},[],true),[]));`).appearance.showAllPanelsToggle,true);
 assert.equal(php(`echo json_encode(protect_all_panels_toggle([],${input},false));`).appearance.showAllPanelsToggle,true);
 assert.match(php("validate_site(['appearance'=>['showAllPanelsToggle'=>'true']],[]);").error,/Invalid all-panels toggle/);
});

test('the desktop menu icon stays visible and describes the next action in either state',()=>{
 const app=setup();
 for(const open of [true,false]){
  const toggle=find(app.render(),n=>n.type==='button'&&n.props['aria-controls']==='navigation-panel');
  assert.ok(find(toggle,n=>n.type==='./components/NavigationMenuIcon.jsx'));
  assert.equal(toggle.props['aria-expanded'],open);
  assert.equal(toggle.props['aria-label'],open?'Close navigation':'Show navigation');
  assert.equal(toggle.props.title,toggle.props['aria-label']);
  toggle.props.onClick();
 }
});

test('closing Navigation also closes the Songs list without switching collections',()=>{
 const app=setup();
 navButton(app.render(),'YOUR SETS').props.onClick();
 navButton(app.render(),'Personal').props.onClick();
 const navigation=()=>find(app.render(),n=>n.type==='button'&&n.props['aria-controls']==='navigation-panel');
 assert.equal(find(app.render(),n=>n.type==='./components/Library.jsx').props.hidden,false);
 navigation().props.onClick();
 assert.equal(navigation().props['aria-expanded'],false);
 assert.equal(find(app.render(),n=>n.type==='./components/Library.jsx').props.hidden,true);
 assert.equal(app.data.collection,'personal');
 navigation().props.onClick();
 assert.equal(navigation().props['aria-expanded'],true);
 assert.equal(find(app.render(),n=>n.type==='./components/Library.jsx').props.hidden,true);
});

test('desktop back buttons close only their own panel and restore focus to its navbar control',()=>{
 const app=setup();app.settings.libraryCollapsed=false;const tree=app.render();
 const library=find(tree,n=>n.type==='./components/Library.jsx');assert.equal(library.props.hidden,false);library.props.onClose();
 assert.equal(app.settings.libraryCollapsed,true);assert.equal(app.settings.navigationCollapsed,false);assert.ok(app.focus.includes('[aria-controls="navigation-panel"]'));
 const back=find(app.render(),n=>n.props.className?.includes('navigation-back'));back.props.onClick();assert.equal(app.settings.navigationCollapsed,true);assert.ok(app.focus.includes('[aria-controls="navigation-panel"]'));
 for(const position of ['bottom','left','right']){
  app.settings.harmonyInsights=true;app.settings.harmonyPanelPosition=position;
  let view=app.render(),tools=navButton(view,'Tools');assert.equal(tools.props['aria-expanded'],true);
  tools.props.onClick();view=app.render();assert.equal(app.settings.desktopToolsHidden,true);assert.equal(app.settings.mobileToolsHidden,false);assert.equal(find(view,n=>n.props.className==='score-workspace').props['data-tools-hidden'],true);assert.equal(app.settings.harmonyInsights,true);
  tools=navButton(view,'Tools');assert.equal(tools.props['aria-expanded'],false);tools.props.onClick();view=app.render();assert.equal(app.settings.desktopToolsHidden,false);assert.equal(find(view,n=>n.props.className==='score-workspace').props['data-tools-hidden'],undefined);
 }
});

test('mobile collection selection opens songs, then back returns to navigation and closes without changing desktop preferences',()=>{
 const app=setup(true),initial=app.settings.libraryCollapsed;
 navButton(app.render(),'YOUR SETS').props.onClick();
 navButton(app.render(),'Personal').props.onClick();assert.equal(app.states[16],'songs');assert.equal(app.settings.libraryCollapsed,initial);
 const library=find(app.render(),n=>n.type==='./components/Library.jsx');assert.equal(library.props.hidden,false);library.props.onClose();assert.equal(app.states[16],'navigation');
 const back=find(app.render(),n=>n.props.className?.includes('navigation-back'));back.props.onClick();assert.equal(app.states[16],null);assert.equal(app.settings.navigationCollapsed,false);
});

test('mobile display preferences are separate from app controls and fullscreen is an accessible switch',()=>{
 const app=setup(true);app.site.appearance.showAllPanelsToggle=true;
 const tree=app.render();
 const quick=find(tree,n=>n.props.className==='mobile-quick-tools');
 assert.equal(React.Children.toArray(quick.props.children).length,4);
 const allControls=React.Children.toArray(quick.props.children),insights=allControls[0],controls=allControls.slice(1);
 assert.equal(insights.props['data-mobile-tone'],'insights');assert.equal(insights.props.title,'Harmony insights');assert.equal(insights.props['aria-pressed'],false);
 assert.ok(nodes(insights).some(n=>n.type==='./components/Icon.jsx'&&n.props.name==='harmonyInsights'));
 insights.props.onClick();assert.equal(app.settings.harmonyInsights,true);
 const enabled=find(app.render(),n=>n.props['data-mobile-tone']==='insights');assert.equal(enabled.props['aria-pressed'],true);enabled.props.onClick();assert.equal(app.settings.harmonyInsights,false);
 assert.deepEqual(controls.map(n=>n.props['data-mobile-tone']),['song','visibility','player']);
 assert.equal(controls[1].props['aria-pressed'],undefined,'hide all is an action rather than a partial-state indicator');
 assert.ok(nodes(controls[1]).some(n=>n.type==='./components/Icon.jsx'&&n.props.name==='eyeOff'));
 assert.ok(nodes(controls[0]).some(n=>n.type==='./components/Icon.jsx'&&n.props.name==='tools'));
 controls[0].props.onClick();assert.equal(app.settings.mobileToolsHidden,true);assert.equal(app.settings.desktopToolsHidden,false);
 find(app.render(),n=>n.props['data-mobile-tone']==='song').props.onClick();assert.equal(app.settings.mobileToolsHidden,false);

 assert.ok(!nodes(quick).some(n=>n.props.role==='switch'));
 const display=find(tree,n=>n.props.className==='mobile-display-options');assert.ok(display);
 const toggle=find(display,n=>n.props.role==='switch');assert.equal(toggle.props['aria-checked'],false);assert.equal(toggle.props['aria-label'],'Fullscreen');
 const settings=find(display,n=>n.props.className?.includes('general-settings-trigger'));assert.ok(settings);assert.equal(settings.props.role,undefined,'settings opens a menu rather than pretending to toggle');
 settings.props.onClick();assert.equal(app.states[0],'settings');
 app.states[10]=true;const active=find(app.render(),n=>n.props.role==='switch');assert.equal(active.props['aria-checked'],true);assert.equal(active.props['aria-label'],'Exit fullscreen');
});


test('foldable narrow preferences control visibility without changing desktop panel preferences',()=>{
 const app=setup(true,{mode:'compact',compact:'chart'});let tree=app.render();assert.ok(tree.props.className.includes('player-hidden'));assert.ok(tree.props.className.includes('mobile-tools-hidden'));
 const player=find(tree,n=>n.type==='button'&&n.props['aria-label']==='Show player');player.props.onClick();assert.equal(app.settings.foldableCompactView,'player');assert.equal(app.settings.playerCollapsed,false);
 const tools=find(tree,n=>n.type==='button'&&n.props['aria-pressed']===false&&React.Children.toArray(n.props.children).includes('Show song controls'));assert.ok(tools);tools.props.onClick();assert.equal(app.settings.foldableCompactView,'tools');assert.equal(app.settings.mobileToolsHidden,false);
});

test('song-list companion renders one library and browsing does not duplicate it in a modal',()=>{
 const app=setup(false,{mode:'book',companion:'songs'}),tree=app.render();
 const libraries=nodes(tree).filter(n=>n.type==='./components/Library.jsx');assert.equal(libraries.length,1);assert.equal(libraries[0].props.hidden,false);
 const all=navButton(tree,'All songs');assert.equal(all,undefined,'navigation opens on request rather than consuming a screen region');
 const songs=find(tree,n=>n.type==='button'&&n.props['aria-controls']==='song-library-panel');songs.props.onClick();assert.equal(app.settings.foldableCompanion,'practice');
});


test('account access and the real language picker lead both mobile menu views',()=>{
 for(const view of ['navigation','songs']){
  const app=setup(true);app.states[16]=view;const tree=app.render();
  const menu=find(tree,n=>n.props.className==='mobile-menu-dialog');assert.ok(menu);
  const children=React.Children.toArray(menu.props.children),top=children[0];assert.equal(top.props.className,'mobile-menu-top');
  assert.ok(nodes(top).some(n=>n.type==='NativeLanguageSwitch'));
  const accounts=nodes(menu).filter(n=>n.type==='./components/AccountNavButton.jsx');assert.equal(accounts.length,1);
  assert.ok(nodes(top).includes(accounts[0]));assert.equal(accounts[0].props.menu,true);
  assert.ok(!nodes(menu).some(n=>n.type==='footer'));
  accounts[0].props.onClick();assert.equal(app.states[16],null);assert.equal(app.states[0],'account');
 }
});

test('desktop navigation uses the settings gear and the same signed-in account as the navbar',()=>{
 const app=setup(),tree=app.render(),sidebar=find(tree,n=>n.props.id==='navigation-panel');
 const settings=navButton(sidebar,'General settings');
 assert.ok(nodes(settings).some(n=>n.type==='./components/Icon.jsx'&&n.props.name==='gear'));
 settings.props.onClick();assert.equal(app.states[0],'settings');
 const navAccount=find(sidebar,n=>n.type==='./components/AccountNavButton.jsx');
 const navbarAccount=find(tree,n=>n.type==='./components/AccountNavButton.jsx'&&!n.props.menu);
 assert.equal(navAccount.props.menu,true);
 assert.equal(navAccount.props.user,navbarAccount.props.user);
 navAccount.props.onClick();assert.equal(app.states[0],'account');
});

test('desktop Insights placement pairs compact key and song tools above the full-width insights slot',()=>{
 const app=setup();app.settings.harmonyInsights=true;
 for(const position of ['left','right']){
  app.settings.harmonyPanelPosition=position;const tree=app.render();
  assert.equal(find(tree,n=>n.props.className==='score-workspace').props['data-insights-side'],position);
  const side=find(tree,n=>n.props.className==='score-side score-side-'+position),children=nodes(side);
  const key=children.findIndex(n=>n.props.className==='key-card'),insights=children.findIndex(n=>n.props.className==='harmony-side-slot'),tools=children.findIndex(n=>n.props.className==='song-actions');
  assert.ok(key>=0&&tools>key&&insights>tools);
  const pair=children.find(n=>n.props.className==='side-tools-pair');assert.ok(pair);assert.ok(nodes(pair).includes(children[key]));assert.ok(nodes(pair).includes(children[tools]));assert.equal(children[insights].props['data-side'],position);
  assert.equal(nodes(tree).filter(n=>n.props.className==='key-card').length,1);assert.equal(nodes(tree).filter(n=>n.props.className==='song-actions').length,1);
 }
 app.settings.harmonyPanelPosition='bottom';let tree=app.render();assert.equal(find(tree,n=>n.props.className==='score-workspace').props['data-insights-side'],undefined);assert.equal(find(tree,n=>n.props.className==='score-workspace').props['data-insights-bottom'],true);
 assert.ok(nodes(find(tree,n=>n.props.className==='score-side score-side-right')).some(n=>n.props.className==='song-actions'));
 app.settings.harmonyPanelPosition='left';app.settings.harmonyInsights=false;tree=app.render();assert.equal(find(tree,n=>n.props.className==='score-workspace').props['data-insights-side'],undefined);assert.equal(find(tree,n=>n.props.className==='score-workspace').props['data-insights-bottom'],undefined);
});

test('mobile retains its normal tools layout despite a saved desktop side preference',()=>{
 const app=setup(true);app.settings.harmonyInsights=true;app.settings.harmonyPanelPosition='left';const tree=app.render();
 assert.equal(find(tree,n=>n.props.className==='score-workspace').props['data-insights-side'],undefined);
 assert.ok(nodes(find(tree,n=>n.props.className==='score-side score-side-right')).some(n=>n.props.className==='song-actions'));
});

test('Insights entry points and chart settings reject suspended and offline accounts even with saved enablement',()=>{
 for(const compact of [false,true])for(const patch of [{user:{plan:'pro',status:'suspended'}},{offline:true},{loading:true},{available:false}]){
  const app=setup(compact);Object.assign(app.account,patch);app.settings.harmonyInsights=true;
  const tree=app.render(),buttons=nodes(tree).filter(n=>n.type==='button'&&(n.props.className==='harmony-nav-toggle'||n.props['data-mobile-tone']==='insights'||n.props.onClick?.name==='toggleInsights'));
  assert.ok(buttons.length);for(const button of buttons){assert.equal(button.props.disabled,true);button.props.onClick();}assert.equal(app.actions.length,0);
  const chart=find(tree,n=>n.type==='./components/Chart.jsx');assert.equal(chart.props.settings.harmonyInsights,false);
  assert.equal(find(tree,n=>n.props.className==='score-workspace').props['data-insights-side'],undefined);
 }
});

test('revoking Pro removes active Insights immediately on the next account render and keeps the saved preference',()=>{
 const app=setup();app.settings.harmonyInsights=true;
 assert.equal(find(app.render(),n=>n.type==='./components/Chart.jsx').props.settings.harmonyInsights,true);
 app.account.user.plan='free';let tree=app.render();assert.equal(find(tree,n=>n.type==='./components/Chart.jsx').props.settings.harmonyInsights,false);assert.equal(app.settings.harmonyInsights,true);
 app.account.user.plan='pro';assert.equal(find(app.render(),n=>n.type==='./components/Chart.jsx').props.settings.harmonyInsights,true);
});

 test('guest Insights buttons open the dedicated login prompt on desktop and mobile without enabling analysis',()=>{
 for(const compact of [false,true]){const app=setup(compact);app.account.user=null;app.data.songs=[samples.samples[1]];app.data.active=samples.samples[1].id;let tree=app.render();const buttons=nodes(tree).filter(n=>n.type==='button'&&(n.props.className==='harmony-nav-toggle'||n.props['data-mobile-tone']==='insights'));assert.ok(buttons.length);for(const button of buttons){assert.equal(button.props.disabled,false);button.props.onClick();assert.equal(app.states[0],'insights-login');assert.equal(app.states[16],null);}tree=app.render();assert.ok(find(tree,n=>n.props.insightsPrompt===true));assert.equal(find(tree,n=>n.type==='./components/Chart.jsx').props.settings.harmonyInsights,false);assert.equal(app.settings.harmonyInsights,false);}
 });

test('the guest demo can be toggled without changing paid enablement',()=>{
 for(const compact of [false,true]){
  const app=setup(compact);app.account.user=null;let tree=app.render();
  assert.equal(find(tree,n=>n.type==='./components/Chart.jsx').props.settings.harmonyInsights,false);
  const notice=()=>find(tree,n=>n.props.className==='insight-allowance-status insight-guest-demo');
  assert.equal(notice(),undefined);
  const button=find(tree,n=>n.type==='button'&&(compact?n.props['data-mobile-tone']==='insights':n.props.className==='harmony-nav-toggle'));
  button.props.onClick();tree=app.render();assert.equal(find(tree,n=>n.type==='./components/Chart.jsx').props.settings.harmonyInsights,true);assert.equal(app.settings.guestInsightDemo,true);assert.equal(app.settings.harmonyInsights,false);assert.equal(app.states[0],null);
  assert.match(find(notice(),n=>n.type==='a').props.href,/\/plans\//);
  assert.equal(find(notice(),n=>n.type==='button'),undefined);
  find(tree,n=>n.type==='button'&&(compact?n.props['data-mobile-tone']==='insights':n.props.className==='harmony-nav-toggle')).props.onClick();tree=app.render();assert.equal(find(tree,n=>n.type==='./components/Chart.jsx').props.settings.harmonyInsights,false);assert.equal(app.settings.guestInsightDemo,false);
  assert.equal(notice(),undefined);
  app.data.songs=[samples.samples[1]];app.data.active=samples.samples[1].id;tree=app.render();assert.equal(find(tree,n=>n.type==='./components/Chart.jsx').props.settings.harmonyInsights,false);
 }
});

test('desktop and mobile navigation feature About once and omit the practice slogan',()=>{
 for(const compact of [false,true]){
  const app=setup(compact);
  const tree=app.render();
  assert.equal(nodes(tree).filter(n=>n.type==='./components/AboutLink.jsx').length,1);
  assert.equal(find(tree,n=>n.props.className==='practice-note'),undefined);
  assert.ok(find(tree,n=>n.props.className==='nav-item navigation-plans'));
 }
});

test('Mixer opens from the player and has no separate navigation toggle',()=>{
 const app=setup(),tree=app.render();
 assert.ok(!find(tree,n=>n.props['aria-label']==='Mixer'));
 const trigger=find(tree,n=>n.props['aria-label']==='Open mixer and practice controls');
 assert.ok(trigger);
 trigger.props.onClick();
 assert.ok(find(app.render(),n=>n.props.mixer===true&&typeof n.props.setMixer==='function'));
});

test('transpose then Original writes numeric zero through the same preference action',()=>{
 const app=setup();
 for(const [label,value] of [['Transpose up',1],['Reset to original key',0],['Transpose down',-1],['Reset to original key',0]]){
  const tree=app.render(),step=find(tree,n=>n.props['aria-label']===label);
  step.props.onClick();
  const action=app.actions.at(-1);
  assert.equal(action.type,'PREFERENCE');assert.equal(action.patch.transpose,value);
  Object.assign(app.data.songs[0],action.patch);
  assert.equal(find(app.render(),n=>n.type==='./components/Chart.jsx').props.transpose,value);
 }
});

test('guest entry enables only the Copper demo, without granting other charts',()=>{
 const app=setup();app.account.user=null;app.render();
 app.data.applyLink(false,app.data.songs[0]);
 assert.equal(find(app.render(),n=>n.type==='./components/Chart.jsx').props.settings.harmonyInsights,true);
 assert.equal(app.settings.harmonyInsights,false);
 app.data.applyLink(false,samples.samples[1]);assert.equal(app.settings.guestInsightDemo,false);
});

test('first visit only, dismissal persists and the primary action focuses search',()=>{
 const source=babel.core().transformSync(readFileSync('src/components/Welcome.jsx','utf8'),{babelrc:false,configFile:false,presets:[[babel.presetEnv(),{targets:{node:'current'},modules:'commonjs'}],[babel.presetReact(),{runtime:'classic'}]]}).code;
 const saved=new Map();let focus,demos=0;
 const session=new Map();
 function visit(path,user=null,env={},policy={}){
  let visible=false;
  const runtime={...React,useRef:current=>({current}),useState:()=>[visible,value=>visible=value],useEffect:f=>f()};
  const module={exports:{}};
  vm.runInNewContext(source,{module,exports:module.exports,URL,process:{env},window:{location:{href:'https://example.test'+path}},
   sessionStorage:{getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)},localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},requestAnimationFrame:fn=>fn(),
   document:{getElementById:id=>({focus:()=>{focus=id;}})},
   require:name=>name==='react'?runtime:name==='./Dialog.jsx'?{__esModule:true,default:'dialog'}:name==='../lib/seo.js'?seo:{useI18n:()=>({tr:t=>t,locale:path.startsWith('/es/')?'es':'en'})}});
  const render=()=>module.exports.default({ready:true,policy,account:{user},onDemo:()=>demos++});
  render();return render();
 }
 assert.equal(visit('/',{id:11}),null);
 for(const path of ['/songs/autumn-leaves','/?song=copper','/#chart=abc','/about/','/?harmonyInsights=true'])assert.equal(visit(path),null);
 const first=visit('/');
 assert.equal(find(first,n=>n.type==='a').props.href,'/about/');
 const about=find(visit('/es/'),n=>n.type==='a');
 assert.equal(about.props.href,'/es/about/');
 about.props.onClick();assert.equal(visit('/'),null);saved.clear();
 find(first,n=>n.props.className==='button primary').props.onClick();
 assert.equal(focus,'global-song-search');assert.equal(visit('/'),null);
 assert.equal(visit('/?welcome=preview'),null);
 const dev={NODE_ENV:'development'};
 assert.ok(visit('/?welcome=preview',null,dev));
 const replay=visit('/songs/copper-after-midnight?welcome=preview&harmonyInsights=true',null,dev);
 find(replay,n=>n.props.className==='welcome-demo').props.onClick();
 assert.equal(demos,1);
 assert.equal(visit('/songs/copper-after-midnight?harmonyInsights=true',null,dev),null);
 saved.clear();visit('/?welcome=preview',null,dev).props.onClose();assert.equal(saved.size,0);
 visit('/es/').props.onClose();assert.equal(visit('/'),null);
 const always={frequency:'always'};
 assert.ok(visit('/',null,{},always));
 assert.equal(visit('/',null,{},{...always,enabled:false}),null);
 assert.ok(visit('/',{id:7},{},{...always,audience:'members'}));
 assert.equal(visit('/',null,{},{...always,audience:'members'}),null);
 assert.ok(visit('/songs/autumn-leaves',null,{},{...always,entry:'both'}));
 assert.equal(visit('/',null,{},{...always,entry:'songs'}),null);
 const perTab={frequency:'session'};
 visit('/',null,{},perTab).props.onClose();
 assert.equal(visit('/',null,{},perTab),null);
 session.clear();assert.ok(visit('/',null,{},perTab));
});

test('welcome rules survive publication and only master admins can override them',()=>{
 const php=code=>JSON.parse(spawnSync('php',['-r',"require 'server/api/bootstrap.php';require 'server/api/site.php';"+code],{encoding:'utf8'}).stdout);
 const input="['appearance'=>['welcome'=>['enabled'=>false,'frequency'=>'session','audience'=>'all','entry'=>'both']]]";
 const saved=php(`echo json_encode(validate_site(protect_welcome(${input},[],true),[]));`).appearance.welcome;
 assert.deepEqual(saved,{enabled:false,frequency:'session',audience:'all',entry:'both'});
 assert.deepEqual(php(`echo json_encode(protect_welcome([],${input},false));`).appearance.welcome,saved);
 assert.match(php(`protect_welcome(${input},[],false);`).error,/master administrator/);
 for(const bad of ["'frequency'=>'daily'","'enabled'=>1","'entry'=>'any'","'audience'=>null","'wrong'=>false"]){
  assert.match(php(`validate_site(['appearance'=>['welcome'=>[${bad}]]],[]);`).error,/Invalid welcome/);
 }
});
