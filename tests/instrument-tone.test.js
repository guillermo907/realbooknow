import test from 'node:test';
import assert from 'node:assert/strict';
import {instrumentTone} from '../src/lib/instrument-tone.js';
import {defaultSettings,normalizeSettings} from '../src/store/themes.js';
import {PracticeEngine} from '../src/lib/audio.js';
import {bandConfig} from '../src/lib/band-config.js';

test('all three tone knobs center at the standard sound with flat shelves',()=>{
 for(const role of ['bass','piano','drums']){
  assert.equal(defaultSettings[role+'Color'],.5);
  const center=instrumentTone(role,defaultSettings,bandConfig().render);
  assert.equal(center.lowGain,0);
  assert.equal(center.highGain,0);
  const dark=instrumentTone(role,{...defaultSettings,[role+'Color']:0});
  const bright=instrumentTone(role,{...defaultSettings,[role+'Color']:1});
  assert.equal(dark.lowGain,3);assert.equal(dark.highGain,-6);
  assert.equal(bright.lowGain,-3);assert.equal(bright.highGain,6);
  assert.ok(dark.cutoff<center.cutoff&&bright.cutoff>center.cutoff);
 }
 assert.deepEqual(instrumentTone('harmony',{pianoColor:.2}),instrumentTone('piano',{pianoColor:.2}));
});

test('tone values persist independently, reject invalid numbers, and keep instrument selections',()=>{
 const original={...defaultSettings,bassTone:'jazz',pianoSound:'yamaha',drumKit:'rusty',bassColor:.23,pianoColor:.75,drumsColor:0};
 const restored=normalizeSettings(JSON.parse(JSON.stringify(original)));
 for(const key of ['bassTone','pianoSound','drumKit','bassColor','pianoColor','drumsColor'])assert.equal(restored[key],original[key]);
 assert.equal(normalizeSettings({pianoColor:NaN}).pianoColor,.5);
 assert.equal(normalizeSettings({drumsColor:Infinity}).drumsColor,.5);
 assert.equal(normalizeSettings({drumsColor:2}).drumsColor,1);
 assert.equal(normalizeSettings({pianoColor:-1}).pianoColor,0);
});

test('live tone edits reach the current sound without replanning the performance or queuing a sample switch',()=>{
 const engine=new PracticeEngine(),updates=[];
 engine.settings={...defaultSettings};
 engine.synth={settings:{...defaultSettings},update(settings){updates.push(settings);this.settings=settings;}};
 engine.timer=1;
 engine.song={id:'current'};
 engine.performance={bars:[]};
 engine.prepareChange=()=>assert.fail('A tone adjustment must not regenerate the music');
 for(const role of ['bass','piano','drums']){
  engine.update({...engine.settings,[role+'Color']:.15});
  assert.equal(updates.at(-1)[role+'Color'],.15);
  assert.equal(engine.soundChange,null);
 }
 assert.equal(updates.length,3);
 engine.timer=null;
});
