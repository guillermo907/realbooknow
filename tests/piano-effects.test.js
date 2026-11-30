import test from 'node:test';
import assert from 'node:assert/strict';
import {PianoEffects} from '../src/lib/piano-effects.js';
import {normalizeSettings,defaultSettings} from '../src/store/themes.js';
import {PracticeEngine} from '../src/lib/audio.js';
import {bandConfig} from '../src/lib/band-config.js';

function audio(){
 const nodes=[],param=()=>({value:0,calls:[],setTargetAtTime(...args){this.calls.push(args);}});
 const node=()=>{const n={connections:[],gain:param(),frequency:param(),pan:param(),delayTime:param(),connect(to){this.connections.push(to);},disconnect(){this.disconnected=true;},start(){this.started=true;},stop(){this.stopped=true;}};nodes.push(n);return n;};
 return {nodes,node,context:{currentTime:1,sampleRate:44100,createBuffer(channels,length,rate){const data=Array.from({length:channels},()=>new Float32Array(length));return {duration:length/rate,getChannelData:i=>data[i]};},createConvolver:node,createGain:node,createBiquadFilter:node,createDelay:node,createStereoPanner:node,createOscillator:node}};
}

test('piano effects are parallel, piano-only, smoothly adjustable and off at zero',()=>{
 const {context,node}=audio(),input=node(),output=node(),fx=new PianoEffects(context,input,output),render=bandConfig().render;
 assert.equal(fx.verb.buffer.duration,1.5);assert.ok([...fx.verb.buffer.getChannelData(0).slice(0,700)].every(v=>v===0));assert.equal(input.connections.length,3);assert.ok(input.connections.includes(fx.verb));
 assert.ok(fx.chorus.connections.includes(output));
 fx.update({...defaultSettings,pianoReverb:0,pianoChorus:0},render);
 assert.equal(fx.reverb.gain.calls.at(-1)[0],0);assert.equal(fx.chorus.gain.calls.at(-1)[0],0);
 for(const depth of fx.depths)assert.equal(depth.gain.calls.at(-1)[0],0);
 fx.update({...defaultSettings,reverb:0,pianoReverb:.4,pianoChorus:.1},render);
 assert.equal(fx.reverb.gain.calls.at(-1)[0],.4*render.wetGain);
 assert.ok(fx.chorus.gain.calls.at(-1)[0]>0);
 const before=fx.reverb.gain.calls.at(-1)[0];
 fx.update({...defaultSettings,reverb:1,pianoReverb:.4,pianoChorus:.1},render);
 assert.equal(fx.reverb.gain.calls.at(-1)[0],before,'Band room does not override the piano amount');
 fx.disconnect();assert.ok(fx.oscillators.every(n=>n.started&&n.stopped));assert.ok(fx.nodes.every(n=>n.disconnected));
});

test('piano effect preferences migrate old room settings, persist and validate ranges',()=>{
 assert.equal(defaultSettings.pianoChorus,0);
 assert.equal(normalizeSettings({reverb:.37}).pianoReverb,.37);
 const settings=normalizeSettings({reverb:.9,pianoReverb:.2,pianoChorus:.12});
 const restored=normalizeSettings(JSON.parse(JSON.stringify(settings)));
 assert.equal(restored.pianoReverb,.2);assert.equal(restored.pianoChorus,.12);assert.equal(restored.reverb,.9);
 assert.equal(normalizeSettings({pianoReverb:2,pianoChorus:-1}).pianoReverb,1);
 assert.equal(normalizeSettings({pianoChorus:-1}).pianoChorus,0);
 assert.equal(normalizeSettings({pianoChorus:NaN}).pianoChorus,0);
});

test('piano effect edits do not change notes, phrasing or the playing instrument',()=>{
 const engine=new PracticeEngine();engine.settings={...defaultSettings};engine.timer=1;engine.song={id:'current'};engine.performance={bars:[]};
 engine.prepareChange=()=>assert.fail('Effects must not replan the music');
 engine.synth={settings:{...defaultSettings},update(settings){this.settings=settings;}};
 engine.update({...engine.settings,pianoReverb:.3,pianoChorus:.1});
 assert.equal(engine.synth.settings.pianoReverb,.3);assert.equal(engine.synth.settings.pianoChorus,.1);
 assert.equal(engine.synth.settings.pianoSound,defaultSettings.pianoSound);assert.equal(engine.soundChange,null);engine.timer=null;
});
