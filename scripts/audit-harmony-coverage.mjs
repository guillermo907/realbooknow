// Run after importing a catalog. Count performed occurrences plus printed
// changes skipped by navigation, without treating N.C. as a sounding chord.
import {readFileSync} from 'node:fs';
import {parseChart} from '../src/lib/parser.js';
import {analyzeHarmony} from '../src/lib/harmony-insights.js';
import {learningAnalysis} from '../src/lib/harmony-learning.js';
import {HARMONY_LEARNING_LEVELS} from '../src/lib/harmony-settings.js';

const {songs}=JSON.parse(readFileSync(process.argv[2]||new URL('../public/data/global-songs.json',import.meta.url)));
const stats={charts:songs.length,playbackErrors:0,levels:{}};
for(const song of songs){
 const raw=analyzeHarmony(song),{measures}=parseChart(song.chart);
 if(raw.error)stats.playbackErrors++;
 for(const level of HARMONY_LEARNING_LEVELS){
  const totals=stats.levels[level]??={sounding:0,references:0,gaps:0};
  const view=learningAnalysis(raw,level);
  const mapped=new Map();
  for(const g of view.sharedTonalityGroups){
   if(!g.tonality?.notes?.length)continue;
   for(const id of g.eventIds){
    if(!mapped.has(id))mapped.set(id,new Set());
    mapped.get(id).add(g.tonality.id);
   }
  }
  const gap=(id,reason)=>{if(++totals.gaps<=10)console.error(song.title,level,id,reason);};
  for(const [i,m] of measures.entries())for(const j of m.events.keys()){
   const id='m'+i+':e'+j;
   if(!view.byEvent[id])gap(id,'unmapped written change');
  }
  for(const events of Object.values(view.byEvent))for(const e of events){
   const id=e.eventId,keys=mapped.get(id),scale=e.sharedTonality;
   if(!e.chord){totals.references++;if(!keys?.has('reference:'+view.key))gap(id,'missing reference');continue;}
   totals.sounding++;
   if(!scale||!keys?.has(scale.id)){gap(id,e.symbol);continue;}
   const pcs=new Set(scale.notes.map(t=>t.pc));
   for(const change of e.simple?.changes||[])pcs.add(e.chord.chordTones.find(t=>t.note===change.to)?.pc);
   if(e.chord.requiredTones.some(t=>!pcs.has(t.pc)))gap(id,'missing required tone on '+e.symbol);
  }
 }
}
console.log(JSON.stringify(stats,null,2));
if(Object.values(stats.levels).some(s=>s.gaps))process.exitCode=1;
