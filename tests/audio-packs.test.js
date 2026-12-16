import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createPackedSampleSource} from '../src/lib/audio-packs.js';
import {loadSampleBuffer} from '../src/lib/sample-loading.js';

function fixture(){
 const data=new Uint8Array([1,2,3,4,5,6]),sha256=createHash('sha256').update(data).digest('hex');
 const pack={file:'packs/'+sha256.slice(0,24)+'.bin',bytes:3,total:6,sha256};
 return {data,rows:[0,3].map((offset,i)=>({base:'/audio/',region:{file:i+'.m4a',bytes:3,sha256:createHash('sha256').update(data.slice(offset,offset+3)).digest('hex'),pack:{...pack,offset}}}))};
}
test('concurrent missing recordings share one pack request and retain exact sample bytes',async()=>{
 const original=fetch,{data,rows}=fixture(),source=createPackedSampleSource(rows),urls=[];
 globalThis.fetch=async url=>{urls.push(url);return new Response(data);};
 try{
  const decoded=await Promise.all(rows.map(({region,base})=>loadSampleBuffer({decodeAudioData:async bytes=>[...new Uint8Array(bytes)]},base+region.file,region,null,()=>source.response(base+region.file,region,base))));
  assert.deepEqual(decoded,[[1,2,3],[4,5,6]]);assert.equal(urls.length,1);assert.match(urls[0],/\/packs\//);
 }finally{source.dispose();globalThis.fetch=original;}
});
test('missing or corrupt pack falls back to independently verified recordings',async()=>{
 for(const broken of ['missing','truncated','checksum']){
  const original=fetch,{data,rows}=fixture(),source=createPackedSampleSource(rows),urls=[];
  globalThis.fetch=async url=>{urls.push(url);return url.includes('/packs/')?broken==='missing'?new Response('missing',{status:404}):new Response(broken==='truncated'?data.slice(0,2):new Uint8Array(6)):new Response(data.slice(0,3));};
  try{const {region,base}=rows[0];assert.deepEqual(await loadSampleBuffer({decodeAudioData:async bytes=>[...new Uint8Array(bytes)]},base+region.file,region,null,()=>source.response(base+region.file,region,base)),[1,2,3]);assert.equal(urls.length,2);}
  finally{source.dispose();globalThis.fetch=original;}
 }
});
test('warm verified audio cache bypasses pack and network, including denied pack metadata',async()=>{
 const original=fetch,{data,rows}=fixture(),source=createPackedSampleSource(rows);
 globalThis.fetch=async()=>assert.fail('Warm playback must not download audio');
 try{const {region,base}=rows[0];assert.equal(await loadSampleBuffer({decodeAudioData:async()=>true},base+region.file,region,{match:async()=>new Response(data.slice(0,3))},()=>source.response(base+region.file,region,base)),true);}
 finally{source.dispose();globalThis.fetch=original;}
});
