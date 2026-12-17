// Packed downloads retain per-recording integrity checks and independent-file
// fallback. Only missing recordings request packs; decoded warm banks do no I/O.
export function createPackedSampleSource(regions,{selective=false}={}){
 const pending=new Map(),remaining=new Map(),requested=new Map();
 for(const {region,base} of regions)if(region.pack){const key=base+region.pack.file;remaining.set(key,(remaining.get(key)||0)+1);if(selective)requested.set(key,(requested.get(key)||0)+region.bytes);}
 async function response(url,region,base){
  const p=region.pack,key=p&&base+p.file;
  // A single note from a large pack costs less as its original recording.
  if(!p||(selective&&requested.get(key)<p.total*.65)||!/^packs\/[a-f0-9]{24}\.bin$/.test(p.file)||!Number.isSafeInteger(p.offset)||p.offset<0||!Number.isSafeInteger(p.bytes)||p.bytes<=0||p.bytes!==region.bytes||p.offset+p.bytes>p.total)return fetch(url,{cache:'default',signal:AbortSignal.timeout(45000)});
  try{
   if(!pending.has(key))pending.set(key,(async()=>{
    const result=await fetch(key,{cache:'default',signal:AbortSignal.timeout(45000)});
    if(!result.ok)throw Error('Missing audio pack');
    const bytes=await result.arrayBuffer();
    if(bytes.byteLength!==p.total)throw Error('Incomplete audio pack');
    if(globalThis.crypto?.subtle){const hash=await crypto.subtle.digest('SHA-256',bytes),hex=[...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');if(hex!==p.sha256)throw Error('Audio pack checksum mismatch');}
    return bytes;
   })());
   const bytes=await pending.get(key);
   return new Response(bytes.slice(p.offset,p.offset+p.bytes),{headers:{'content-type':'audio/mp4'}});
  }catch{return fetch(url,{cache:'default',signal:AbortSignal.timeout(45000)});}
  finally{const left=(remaining.get(key)||1)-1;remaining.set(key,left);if(left<=0)pending.delete(key);}
 }
 return {response,dispose(){pending.clear();remaining.clear();}};
}
