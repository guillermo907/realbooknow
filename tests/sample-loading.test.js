import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {loadSampleBuffer} from '../src/lib/sample-loading.js';

const url='/audio/studio-v2/grand-test.m4a',bytes=new Uint8Array([1,2,3,4]);
const region={bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
const good=()=>new Response(bytes,{headers:{'content-type':'audio/mp4'}});
function cacheWith(initial){const entries=new Map(initial?[[url,initial]]:[]),writes=[],deletes=[];return {writes,deletes,match:async key=>entries.get(key)?.clone(),put:async(key,response)=>{writes.push(key);entries.set(key,response);},delete:async key=>{deletes.push(key);return entries.delete(key);}};}

test('a cached deployment error page is evicted and replaced by verified audio',async()=>{
 const original=globalThis.fetch,cache=cacheWith(new Response('<html>Not found</html>',{headers:{'content-type':'text/html'}})),decoded={duration:1};let requests=0;
 globalThis.fetch=async()=>{requests++;return good();};
 try{assert.equal(await loadSampleBuffer({decodeAudioData:async()=>decoded},url,region,cache),decoded);assert.equal(requests,1);assert.deepEqual(cache.deletes,[url]);assert.deepEqual(cache.writes,[url]);}
 finally{globalThis.fetch=original;}
});

test('a truncated download is retried and only complete audio enters the cache',async()=>{
 const original=globalThis.fetch,cache=cacheWith(),decoded={duration:1};let requests=0,decodes=0;
 globalThis.fetch=async()=>++requests===1?new Response(bytes.slice(0,2)):good();
 try{assert.equal(await loadSampleBuffer({decodeAudioData:async()=>{decodes++;return decoded;}},url,region,cache),decoded);assert.equal(requests,2);assert.equal(decodes,1);assert.equal(cache.writes.length,1);}
 finally{globalThis.fetch=original;}
});

test('missing deployed recordings report the exact path and HTTP status',async()=>{
 const original=globalThis.fetch,cache=cacheWith();let requests=0;
 globalThis.fetch=async()=>{requests++;return new Response('missing',{status:404});};
 try{await assert.rejects(loadSampleBuffer({decodeAudioData:async()=>assert.fail('Never decode a 404')},url,region,cache),error=>error.message.includes(url)&&error.message.includes('HTTP 404'));assert.equal(requests,1);assert.equal(cache.writes.length,0);}
 finally{globalThis.fetch=original;}
});

test('undecodable audio never poisons the cache and a later play can recover',async()=>{
 const original=globalThis.fetch,cache=cacheWith();globalThis.fetch=async()=>good();
 try{await assert.rejects(loadSampleBuffer({decodeAudioData:async()=>{throw Error('Cannot decode audio');}},url,region,cache),/Cannot decode audio/);assert.equal(cache.writes.length,0);const decoded={duration:1};assert.equal(await loadSampleBuffer({decodeAudioData:async()=>decoded},url,region,cache),decoded);assert.equal(cache.writes.length,1);}
 finally{globalThis.fetch=original;}
});

test('stale audio with the right length but the wrong checksum is discarded',async()=>{
 const original=globalThis.fetch,cache=cacheWith(new Response(new Uint8Array([4,3,2,1])));let requests=0;
 globalThis.fetch=async()=>{requests++;return good();};
 try{await loadSampleBuffer({decodeAudioData:async()=>({duration:1})},url,region,cache);assert.equal(requests,1);assert.equal(cache.deletes.length,1);}
 finally{globalThis.fetch=original;}
});

test('browser cache permission and quota errors do not prevent playback',async()=>{
 const original=globalThis.fetch,decoded={duration:1};globalThis.fetch=async()=>good();
 const cache={match:async()=>{throw Error('Storage denied');},put:async()=>{throw Error('Quota exceeded');}};
 try{assert.equal(await loadSampleBuffer({decodeAudioData:async()=>decoded},url,region,cache),decoded);}
 finally{globalThis.fetch=original;}
});
