// Generate per-song harmonic analysis for the public /songs/<slug> pages.
// The PHP renderer (server/api/song-pages.php) turns this into crawlable
// HTML so each chart page carries unique, useful content for search engines:
// detected progressions, shared-key scale maps, per-chord scale suggestions
// and related-chart links. Analysis comes from the same deterministic
// harmonizer the app uses; no network, no model.
import {readFileSync,writeFileSync} from 'node:fs';
import {analyzeHarmony} from '../src/lib/harmony-insights.js';
import {progressionDisplayLabel} from '../src/lib/harmony-progressions.js';

const seed=JSON.parse(readFileSync('public/data/global-songs.json','utf8'));
const slugs=JSON.parse(readFileSync('public/data/song-slugs.json','utf8'));
const site=JSON.parse(readFileSync('public/data/site.json','utf8'));
const hidden=new Set(site.hiddenCharts||[]);
const songs=seed.songs.filter(s=>!hidden.has(s.id)&&slugs[s.id]);

const displayName=title=>title.replace(/\s*\(DGM\)(?:\s+\d+\b)?/ig,'').trim().replace(/^(.+),\s+(The|An|A)$/i,'$2 $1')||title;
const barOf=eventId=>Number(/^m(\d+):/.exec(eventId)?.[1]??0)+1;

function related(song){
 const sameComposer=songs.filter(s=>s.id!==song.id&&s.composer&&s.composer===song.composer);
 const sameKeyStyle=songs.filter(s=>s.id!==song.id&&s.key===song.key&&s.style===song.style&&s.composer!==song.composer);
 const sameStyle=songs.filter(s=>s.id!==song.id&&s.style===song.style&&s.key!==song.key);
 const seen=new Set(),out=[];
 for(const s of [...sameComposer,...sameKeyStyle,...sameStyle]){
  const name=displayName(s.title);
  if(seen.has(name))continue;
  seen.add(name);out.push([slugs[s.id],name]);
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
