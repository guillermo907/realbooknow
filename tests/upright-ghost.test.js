import test from 'node:test';
import assert from 'node:assert/strict';
import {uprightGhostBuffer} from '../src/lib/upright-ghost.js';
import {bandConfig} from '../src/lib/band-config.js';

const context={createBuffer(channels,length,sampleRate){const data=Array.from({length:channels},()=>new Float32Array(length));return {sampleRate,numberOfChannels:channels,duration:length/sampleRate,getChannelData:i=>data[i]};}};
const rms=data=>Math.sqrt(data.reduce((sum,x)=>sum+x*x,0)/Math.max(1,data.length));
test('upright ghost processing retains the recorded attack and damps the ringing tail without adding hiss',()=>{
 const source=context.createBuffer(1,4410,44100),data=source.getChannelData(0);
 for(let i=0;i<data.length;i++){const t=i/source.sampleRate;data[i]=.2*Math.sin(2*Math.PI*82.4*t)+.1*Math.sin(2*Math.PI*1750*t)*Math.exp(-t/.006);}
 const original=[...data],expression=bandConfig().expression;
 const a=uprightGhostBuffer(context,source,40,expression),b=uprightGhostBuffer(context,source,40,expression),wave=a.getChannelData(0);
 assert.deepEqual([...data],original,'recorded pitched samples must not be modified');
 assert.deepEqual(a.getChannelData(0),b.getChannelData(0),'the attack comes from the recording, not random noise');
 assert.ok(a.duration<=.066&&a.duration>.04);assert.equal(wave[0],0);assert.equal(wave.at(-1),0);
 assert.ok(rms(wave.subarray(0,1000))>rms(wave.subarray(2000))*12,'the ghost cannot sustain a bass pitch');
 const silent=context.createBuffer(1,4410,44100);
 assert.equal(rms(uprightGhostBuffer(context,silent,40,expression).getChannelData(0)),0,'silent source never turns into generated hiss');
});
