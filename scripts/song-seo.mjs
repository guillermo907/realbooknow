// Generate per-song harmonic analysis for the public /songs/<slug> pages.
// The PHP renderer (server/api/song-pages.php) turns this into crawlable
// HTML so each chart page carries unique, useful content for search engines:
// detected progressions, shared-key scale maps, per-chord scale suggestions
// and related-chart links. Analysis comes from the same deterministic
// harmonizer the app uses; no model.
//
// The live library is bigger than the seed catalog: charts published from
// the admin live only in the server database (1,175 of 2,844 songs on
// 2026-12-17), so seed-only generation left those pages with just the intro
// paragraph. Merge in the public catalog endpoint at build time so every
// live chart gets analysis; fall back to the seed alone when offline
// (SONG_SEO_OFFLINE=1 forces that, SONG_SEO_CATALOG_URL overrides the URL).
import {readFileSync,writeFileSync} from 'node:fs';
import {analyzeHarmony} from '../src/lib/harmony-insights.js';
import {progressionDisplayLabel} from '../src/lib/harmony-progressions.js';

const seed=JSON.parse(readFileSync('public/data/global-songs.json','utf8'));
const slugs=JSON.parse(readFileSync('public/data/song-slugs.json','utf8'));
const site=JSON.parse(readFileSync('public/data/site.json','utf8'));
const hidden=new Set(site.hiddenCharts||[]);

const byId=new Map(seed.songs.map(s=>[s.id,s]));
if(!process.env.SONG_SEO_OFFLINE){
 const url=process.env.SONG_SEO_CATALOG_URL||'https://jazzcoda.com/api/index.php?action=catalog';
 // HostGator intermittently answers 406, so retry before giving up.
 let merged=false,lastError;
 for(let attempt=0;attempt<4&&!merged;attempt++){
  if(attempt)await new Promise(r=>setTimeout(r,2000*attempt));
  try{
   const res=await fetch(url,{signal:AbortSignal.timeout(30000),headers:{accept:'application/json','user-agent':'jazzcoda-build/1.0'}});
   if(!res.ok)throw new Error('HTTP '+res.status);
   const catalog=await res.json();
   for(const s of catalog.songs||[])if(s?.id&&s?.chart)byId.set(s.id,s);
   merged=true;
  }catch(error){lastError=error;}
 }
 if(merged)console.log('song-seo: merged live catalog,',byId.size,'charts');
 else console.warn('song-seo: WARNING live catalog unavailable ('+lastError.message+'), seed only — DB-only pages will lack analysis');
}
const slugOf=s=>slugs[s.id]||(/^[a-z0-9-]+$/.test(s.slug||'')?s.slug:null);
const songs=[...byId.values()].filter(s=>!hidden.has(s.id)&&slugOf(s));

const displayName=title=>title.replace(/\s*\(DGM\)(?:\s+\d+\b)?/ig,'').trim().replace(/^(.+),\s+(The|An|A)$/i,'$2 $1')||title;
const barOf=eventId=>Number(/^m(\d+):/.exec(eventId)?.[1]??0)+1;

const slugSet=new Set(songs.map(slugOf));
// Alternate-chart variants (…-dgm-105--hash, …--hash) whose clean chart also
// exists are duplicates; never spend internal links on them.
const isDuplicate=s=>{
 const slug=slugOf(s);
 const clean=/^(.+?)-dgm-\d+--[0-9a-f]+$/.exec(slug)?.[1]??/^(.+?)--[0-9a-f]+$/.exec(slug)?.[1]??/^(.+?)-dgm-\d+$/.exec(slug)?.[1];
 return Boolean(clean&&slugSet.has(clean));
};
const isLab=s=>s.composer==='JazzCoda Lab';

function related(song){
 const sameComposer=songs.filter(s=>s.id!==song.id&&s.composer&&s.composer===song.composer);
 const sameKeyStyle=songs.filter(s=>s.id!==song.id&&s.key===song.key&&s.style===song.style&&s.composer!==song.composer);
 const sameStyle=songs.filter(s=>s.id!==song.id&&s.style===song.style&&s.key!==song.key);
 const candidates=[...sameComposer,...sameKeyStyle,...sameStyle].filter(s=>!isDuplicate(s));
 // Prefer related standards; Lab originals only when no standard relates,
 // so internal linking pushes searchable charts instead of originals.
 const standards=candidates.filter(s=>!isLab(s));
 const pool=standards.length?standards:candidates;
 const seen=new Set(),out=[];
 for(const s of pool){
  const name=displayName(s.title);
  if(seen.has(name))continue;
  seen.add(name);out.push([slugOf(s),name]);
  if(out.length>=6)break;
 }
 return out;
}

const out={};
for(const song of songs){
 let analysis;
 try{analysis=analyzeHarmony(song,{writtenOnly:true});}catch{continue;}
 const events=analysis.events.filter(e=>e.chord?.supported);
 if(!events.length)continue;
 const bars=Math.max(...analysis.events.map(e=>e.measure))+1;
 const progressions=analysis.progressionGroups.map(g=>{
  const measures=g.eventIds.map(barOf);
  return [progressionDisplayLabel(g),Math.min(...measures),Math.max(...measures)];
 });
 // Merge consecutive shared-key spans with the same collection.
 const shared=[];
 for(const g of analysis.sharedTonalityGroups){
  const label=g.tonality.root+' '+g.tonality.name;
  const last=shared.at(-1);
  if(last&&last[0]===label&&g.startMeasure<=last[2])last[2]=Math.max(last[2],g.endMeasure+1);
  else shared.push([label,g.startMeasure+1,g.endMeasure+1]);
 }
 const scales=[];const seenChords=new Set();
 for(const e of events){
  if(seenChords.has(e.displaySymbol))continue;
  seenChords.add(e.displaySymbol);
  const scale=e.materialOptions.find(o=>o.type==='scale');
  if(scale)scales.push([e.displaySymbol,scale.root+' '+scale.name]);
 }
 out[song.id]={bars,progressions,shared,scales,related:related(song)};
}
writeFileSync('public/data/song-seo.json',JSON.stringify(out));
console.log('song-seo:',Object.keys(out).length,'songs');
