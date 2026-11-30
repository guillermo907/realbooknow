export function validSiteSnapshot(v){return v&&Number.isInteger(v.revision)&&v.revision>=0&&v.site&&Array.isArray(v.site.playlists)&&Array.isArray(v.site.themes);}
// A bundled seed is a first-visit fallback, never a replacement for saved live data.
export function createSiteRefresher({request,seed,onValue,persist=()=>{}}){
 let current=null,authoritative=false,inFlight=null;
 const apply=(next,live,save=live)=>{if(!validSiteSnapshot(next))throw Error('Invalid public site data');onValue(next);current=next;authoritative=live;if(save)try{persist(next);}catch{}return next;};
 return {
  restore(cached){if(!current&&validSiteSnapshot(cached)){apply(cached,true,false);return true;}return false;},
  refresh(){if(inFlight)return inFlight;inFlight=(async()=>{
   try{const next=await request();if(!validSiteSnapshot(next))throw Error('Invalid public site data');if(authoritative&&next.revision<current.revision)return current;return apply(next,true);}
   catch{if(current)return current;try{const next={revision:0,site:await seed()};return apply(next,false);}catch{return null;}}
  })().finally(()=>{inFlight=null;});return inFlight;}
 };
}
