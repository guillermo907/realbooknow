// Cache only verified, decodable recordings. A partial deploy must not poison
// future playback attempts with an HTML error page or truncated audio file.
export async function loadSampleBuffer(context,url,region,cache,download){
 async function decode(response){
  if(!response.ok)throw Object.assign(Error('HTTP '+response.status),{status:response.status});
  const type=response.headers?.get('content-type')||'';
  if(/text\/html|application\/json/i.test(type))throw Error('The server returned a web page instead of audio');
  const bytes=await response.arrayBuffer();
  if(!bytes.byteLength)throw Error('Empty recording');
  if(region.bytes!==undefined&&bytes.byteLength!==region.bytes)throw Error('Incomplete or outdated recording');
  if(region.sha256&&globalThis.crypto?.subtle){
   const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes);
   const hex=[...new Uint8Array(hash)].map(n=>n.toString(16).padStart(2,'0')).join('');
   if(hex!==region.sha256)throw Error('Recording checksum mismatch');
  }
  return context.decodeAudioData(bytes);
 }
 let hit;try{hit=await cache?.match(url);}catch{}
 if(hit){try{return await decode(hit);}catch{try{await cache.delete(url);}catch{}}}
 let failure;
 for(let attempt=0;attempt<2;attempt++){
  try{
   const response=download&&attempt===0?await download():await fetch(url,{cache:attempt?'reload':'default',signal:AbortSignal.timeout(45000)});
   let copy;try{copy=cache&&response.clone?.();}catch{}
   const buffer=await decode(response);
   if(copy)try{await cache.put(url,copy);}catch{}
   return buffer;
  }catch(error){
   failure=error;
   // Missing files need a corrected deployment; do not retry them as audio.
   if(error.status>=400&&error.status<500&&error.status!==408&&error.status!==429)break;
  }
 }
 const reason=failure?.name==='TimeoutError'?'Download timed out':failure?.message||'Unable to decode recording';
 throw Error('Instrument recording failed: '+url+' — '+reason);
}
