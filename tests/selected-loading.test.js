import test from 'node:test';
import assert from 'node:assert/strict';
import {loadStudio,loadInstrumentParts} from '../src/lib/studio.js';
import {pianoSound} from '../src/lib/piano-sounds.js';
import {instrumentsReady} from '../src/lib/instrument-library.js';

test('initial loading and kit switches decode selected recordings and retain the click',async()=>{
 const originalFetch=globalThis.fetch,calls=[];
 const row=part=>[{root:0,velocity:70,file:part+'.m4a'}];
 const base={instruments:Object.fromEntries(['piano','bass','rim','snare','kick','ride','rideBell','hat','openHat','pedal','tom'].map(p=>[p,row(p)]))};
 const extra={instruments:Object.fromEntries(['grandYamaha','grandSteinway','grandSteinwayD','rustySnare','rustyKick','rustyRim','rustyRide','rustyRideBell','rustyHat','rustyOpenHat','rustyPedal','rustyTom','rustySnareEdge'].map(p=>[p,row(p)]))};
 globalThis.fetch=async url=>{calls.push(String(url));return String(url).endsWith('manifest.json')?{ok:true,json:async()=>String(url).includes('studio-v1')?base:extra}:{ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};};
 const settings={pianoSound:'yamaha',bassTone:'acoustic',drumKit:'rusty'},ctx={decodeAudioData:async()=>({duration:1})};
 try{
  const bank=await loadStudio(ctx,null,settings);
  assert.equal(instrumentsReady(bank,settings),true);
  assert.ok(bank.buffers.has('rim.m4a'),'count-in retains its click recording');
  assert.ok(bank.buffers.has('rustySnareEdge.m4a'));
  assert.ok(!bank.buffers.has('piano.m4a'));
  assert.ok(!bank.buffers.has('snare.m4a'));
  assert.ok(!bank.buffers.has('grandSteinway.m4a'));
  await loadInstrumentParts(ctx,bank,{...settings,drumKit:'virtuosity',pianoSound:'grand'});
  assert.equal(instrumentsReady(bank,{...settings,drumKit:'virtuosity',pianoSound:'grand'}),true);
  assert.ok(bank.buffers.has(pianoSound('grand').sample+'.m4a')&&bank.buffers.has('snare.m4a'));
  assert.equal(calls.filter(url=>url.endsWith('/bass.m4a')).length,1);
 }finally{globalThis.fetch=originalFetch;}
});
