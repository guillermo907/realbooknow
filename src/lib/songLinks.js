import {validateSong} from './parser.js';
const FIELDS=['title','composer','style','key','tempo','chart','choruses','meter','tags'];
function sharedPayload(value){if(!value||typeof value!=='object')throw Error('Invalid shared chart.');const song=Object.fromEntries(FIELDS.filter(k=>value[k]!==undefined).map(k=>[k,value[k]]));validateSong(song);for(const key of ['composer','style','key'])if(song[key]!==undefined&&typeof song[key]!=='string')throw Error('Invalid '+key);song.composer??='';song.style||='Medium Swing';song.key||='C';if(!/^[A-G][b#]?-?$/.test(song.key))throw Error('Invalid chart key.');for(const [field,min,max,fallback] of [['tempo',40,360,120],['choruses',1,30,3]]){if(song[field]!==undefined&&!Number.isFinite(song[field]))throw Error('Invalid '+field);song[field]=Math.max(min,Math.min(max,song[field]??fallback));}if(song.meter!==undefined&&(!Array.isArray(song.meter)||song.meter.length!==2||song.meter.some(n=>!Number.isInteger(n)||n<1||n>32)))throw Error('Invalid meter.');if(song.tags!==undefined&&(!Array.isArray(song.tags)||song.tags.some(t=>typeof t!=='string')))throw Error('Invalid tags.');return song;}
export function songURL(song,base,{localOnly=false,harmonyInsights}={}){const url=new URL(base);if(typeof harmonyInsights==='boolean')url.searchParams.set('harmonyInsights',String(harmonyInsights));if(song.scope==='global'&&/^[a-z0-9-]+$/.test(song.slug||'')){
 url.pathname=(process.env.NEXT_PUBLIC_BASE_PATH||'')+'/songs/'+song.slug;
 url.searchParams.delete('song');url.searchParams.delete('title');url.hash='';
 return url.href;
}
if(/\/songs\/[^/]+\/?$/.test(url.pathname))url.pathname=(process.env.NEXT_PUBLIC_BASE_PATH||'')+'/';
url.searchParams.set('song',song.id);url.searchParams.set('title',song.title);url.hash='';if(song.scope!=='global'&&!localOnly){const payload=sharedPayload(song);url.hash=new URLSearchParams({chart:JSON.stringify(payload)}).toString();if(url.href.length>64000)throw Error('This chart is too large for a portable URL. Share its JSON export instead.');}return url.href;}
export function readSongURL(base,catalog=[]){const url=new URL(base),raw=new URLSearchParams(url.hash.slice(1)).get('chart');let chart=null;if(raw){if(raw.length>200000)throw Error('Shared chart is too large.');const value=JSON.parse(raw);chart=sharedPayload(value);}const slug=url.pathname.match(/\/songs\/([a-z0-9-]+)\/?$/)?.[1];
return {id:slug?catalog.find(s=>s.scope==='global'&&s.slug===slug)?.id||'missing:'+slug:url.searchParams.get('song'),chart};}

// Only explicit opt-in may start a metered Insights request.
export function linkInsights(base){
 const values=new URL(base).searchParams.getAll('harmonyInsights');
 return values.length===1&&values[0]==='true';
}
