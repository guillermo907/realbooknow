import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {themeMixerColors} from '../src/lib/mixer-colors.js';
import {baseStockThemes} from '../src/store/themes.js';

const require=createRequire(import.meta.url),babel=require('next/dist/compiled/babel/bundle');
const source=readFileSync(new URL('../src/components/PlaybackNavIcon.jsx',import.meta.url),'utf8');
const code=babel.core().transformSync(source,{babelrc:false,configFile:false,presets:[[babel.presetEnv(),{targets:{node:'current'},modules:'commonjs'}],[babel.presetReact(),{runtime:'classic'}]]}).code;
function load({hidden=false,server=false}={}){
 const stores=[],events=new Map(),document={hidden,addEventListener:(type,fn)=>events.set(type,fn),removeEventListener:(type)=>events.delete(type)};
 const runtime=server?React:{...React,useCallback:fn=>fn,useSyncExternalStore:(subscribe,getSnapshot)=>{stores.push({subscribe,getSnapshot});return getSnapshot();}};
 const module={exports:{}};
 vm.runInNewContext(code,{module,exports:module.exports,document,require:name=>{
  if(name==='react')return runtime;
  if(name==='./Icon.jsx')return ({name,size})=>React.createElement('svg',{'data-icon':name,width:size,height:size});
  if(name==='../lib/mixer-colors.js')return {themeMixerColors};
  throw Error('Unexpected dependency '+name);
 }});
 return {Icon:module.exports.default,stores,events,document};
}
function engine(state){const listeners=new Set();return {state,listeners,getSnapshot(){return {state:this.state,beat:Math.random()};},subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);}};}

test('navbar returns to the normal play icon when paused, stopped, completed, loading or unavailable',()=>{
 for(const state of ['paused','stopped','completed','loading','error',null]){
  const {Icon}=load(),html=renderToStaticMarkup(Icon({engine:state?engine(state):null}));
  assert.match(html,/data-icon="play"/);assert.doesNotMatch(html,/equalizer/);
 }
 const {Icon}=load({server:true});assert.match(renderToStaticMarkup(React.createElement(Icon,{engine:engine('playing')})),/data-icon="play"/,'stable initial server render');
});

test('playing and count-in show five bars using exactly the vivid mixer colors of the active theme',()=>{
 for(const theme of baseStockThemes())for(const state of ['playing','count-in']){
  const {Icon}=load(),html=renderToStaticMarkup(Icon({engine:engine(state),theme,size:16})),colors=themeMixerColors(theme);
  assert.equal((html.match(/<i>/g)||[]).length,5);assert.match(html,/aria-hidden="true"/);assert.match(html,/width:16px;height:16px/);
  assert.ok(html.includes('--playback-color-one:'+colors['--mixer-bass']));assert.ok(html.includes('--playback-color-two:'+colors['--mixer-piano']));
 }
});

test('subscription snapshots stay boolean across beats and visibility listeners clean up',()=>{
 const {Icon,stores,events,document}=load({hidden:true}),audio=engine('playing');
 const html=renderToStaticMarkup(Icon({engine:audio}));assert.match(html,/data-hidden="true"/);
 assert.equal(stores[0].getSnapshot(),true);assert.equal(stores[0].getSnapshot(),true);
 audio.state='paused';assert.equal(stores[0].getSnapshot(),false);
 audio.state='count-in';assert.equal(stores[0].getSnapshot(),true);
 const unwatch=stores[0].subscribe(()=>{});assert.equal(audio.listeners.size,1);unwatch();assert.equal(audio.listeners.size,0);
 const unhide=stores[1].subscribe(()=>{});assert.ok(events.has('visibilitychange'));document.hidden=false;assert.equal(stores[1].getSnapshot(),false);unhide();assert.equal(events.size,0);
});
