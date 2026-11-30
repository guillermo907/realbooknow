import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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
function setup(compact=false){
 const settings={...themes.defaultSettings,navigationCollapsed:false,libraryCollapsed:true},actions=[],states=[],focus=[];
 const data={songs:[samples.samples[0]],active:samples.samples[0].id,collection:'all',folders:[{id:'folder',name:'Folder'}],playlists:[{id:'personal',name:'Personal',songIds:[]},{id:'nested',name:'Nested',folder:'folder',songIds:[]}]};
 const site={content:{},appearance:{},playlists:[{id:'public',name:'Public',scope:'public',songIds:[]}]};
 let cursor=0;
 // App owns these state slots; effects and child components do not run in this fixture.
 const runtime={...React,useState(initial){const i=cursor++;if(!(i in states))states[i]=i===15?compact:i===16?(compact?'navigation':null):typeof initial==='function'?initial():initial;return [states[i],value=>{states[i]=typeof value==='function'?value(states[i]):value;}];},useEffect(){},useMemo:fn=>fn(),useCallback:fn=>fn,useRef:()=>({current:{querySelector:selector=>({focus:()=>focus.push(selector)})}})};
 const dispatch=action=>{actions.push(action);if(action.type==='COLLECTION')data.collection=action.id;};
 const deps={
  react:runtime,'react-dom':{createPortal:x=>x},
  './store/LanguageProvider.jsx':{useI18n:()=>({tr:s=>s,content:(_key,fallback)=>fallback})},
  './store/AccountProvider.jsx':{useAccount:()=>({})},'./store/SiteProvider.jsx':{useSite:()=>({site})},
  './store/Store.jsx':{useData:()=>data,useActions:()=>({dispatch,uid:()=> 'new-list'}),useSettings:()=>({settings,patchSettings:patch=>Object.assign(settings,patch)})},
  './store/themes.js':themes,'./lib/chords.js':chords,'./lib/samples.js':samples,'./lib/parser.js':parser,'./lib/navbar-appearance.js':navbar,'./lib/search-scope.js':searchScope,'./lib/search-colors.js':searchColors,'./lib/background-styles.js':backgrounds,'./lib/song-playlists.js':songPlaylists,
  './hooks/useControlTooltips.js':{useControlTooltips(){}},'./hooks/useAdaptiveNavbar.js':{useAdaptiveNavbar(){}},'./hooks/useIntentionalSnap.js':{useIntentionalSnap(){}},'./hooks/useSongURL.js':{useSongURL(){}}
 };
 const module={exports:{}};
 vm.runInNewContext(code,{module,exports:module.exports,requestAnimationFrame:fn=>fn(),prompt:()=> 'New playlist',require:name=>{
  if(name in deps)return deps[name];
  if(name.startsWith('./components/'))return {__esModule:true,default:name,Logo:'logo'};
  throw Error('Unexpected dependency '+name);
 }});
 const render=()=>{cursor=0;return module.exports.default();};
 return {render,settings,actions,states,data,focus};
}
function nodes(root){const result=[];function visit(n){if(!React.isValidElement(n))return;result.push(n);React.Children.forEach(n.props.children,visit);}visit(root);return result;}
const find=(root,predicate)=>nodes(root).find(predicate);
const navButton=(root,text)=>find(root,n=>n.type==='button'&&nodes(n).some(child=>child.type==='span'&&child.props.children===text));

test('collection, public playlist, folder, and personal playlist clicks reveal the hidden songs panel',()=>{
 for(const [label,id] of [['All songs','all'],['Public','public'],['Personal','personal'],['Nested','nested']]){
  const app=setup();const button=navButton(app.render(),label);assert.ok(button,label);button.props.onClick();
  assert.equal(app.data.collection,id);assert.equal(app.settings.libraryCollapsed,false);assert.equal(app.settings.navigationCollapsed,false);
 }
 const app=setup(),folder=find(app.render(),n=>n.type==='button'&&React.Children.toArray(n.props.children).includes('Folder'));folder.props.onClick();assert.equal(app.data.collection,'folder');assert.equal(app.settings.libraryCollapsed,false);
});

test('desktop back buttons close only their own panel and restore focus to its navbar control',()=>{
 const app=setup();app.settings.libraryCollapsed=false;const tree=app.render();
 const library=find(tree,n=>n.type==='./components/Library.jsx');assert.equal(library.props.hidden,false);library.props.onClose();
 assert.equal(app.settings.libraryCollapsed,true);assert.equal(app.settings.navigationCollapsed,false);assert.ok(app.focus.includes('[aria-controls="song-library-panel"]'));
 const back=find(app.render(),n=>n.props.className?.includes('navigation-back'));back.props.onClick();assert.equal(app.settings.navigationCollapsed,true);assert.ok(app.focus.includes('[aria-controls="navigation-panel"]'));
});

test('mobile collection selection opens songs, then back returns to navigation and closes without changing desktop preferences',()=>{
 const app=setup(true),initial=app.settings.libraryCollapsed;
 navButton(app.render(),'Personal').props.onClick();assert.equal(app.states[16],'songs');assert.equal(app.settings.libraryCollapsed,initial);
 const library=find(app.render(),n=>n.type==='./components/Library.jsx');assert.equal(library.props.hidden,false);library.props.onClose();assert.equal(app.states[16],'navigation');
 const back=find(app.render(),n=>n.props.className?.includes('navigation-back'));back.props.onClick();assert.equal(app.states[16],null);assert.equal(app.settings.navigationCollapsed,false);
});

test('mobile display preferences are separate from app controls and fullscreen is an accessible switch',()=>{
 const app=setup(true),tree=app.render();
 const quick=find(tree,n=>n.props.className==='mobile-quick-tools');
 assert.equal(React.Children.toArray(quick.props.children).length,4);
 assert.ok(!nodes(quick).some(n=>n.props.role==='switch'));
 const display=find(tree,n=>n.props.className==='mobile-display-options');assert.ok(display);
 const toggle=find(display,n=>n.props.role==='switch');assert.equal(toggle.props['aria-checked'],false);assert.equal(toggle.props['aria-label'],'Fullscreen');
 const settings=find(display,n=>n.props.className?.includes('general-settings-trigger'));assert.ok(settings);assert.equal(settings.props.role,undefined,'settings opens a menu rather than pretending to toggle');
 settings.props.onClick();assert.equal(app.states[0],'settings');
 app.states[10]=true;const active=find(app.render(),n=>n.props.role==='switch');assert.equal(active.props['aria-checked'],true);assert.equal(active.props['aria-label'],'Exit fullscreen');
});
