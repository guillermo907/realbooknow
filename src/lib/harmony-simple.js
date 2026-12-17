import {harmonyPitch,keyInfo,tones,MATERIALS} from './harmony-theory.js';

const message=text=>({text,params:{}});
function home(key){
 const {root,minor}=keyInfo(key),collection=minor?'aeolian':'ionian';
 return {id:root+':'+collection,root,collection,name:minor?'natural minor':'major',notes:tones(root,MATERIALS[collection]),
  simple:true,sourceMaterialId:'simple',rules:['H19','H04','H11','H12'],
  why:message('Use this scale as your starting point. Make the marked changes only while that chord lasts.'),
  caution:message('Aim for chord tones on strong beats. Let the melody guide you.')};
}
const tonic=(c,k)=>c?.supported&&c.pc===harmonyPitch(k.root)&&(k.collection==='aeolian'?['minor','minor-major']:['major','major-triad']).includes(c.family);
const fits=(c,k)=>c?.supported&&c.requiredTones.every(t=>k.notes.some(n=>n.pc===t.pc));

// A secondary V or a short applied ii–V does not establish a new home.
// Require a cadence plus sustained or renewed evidence in the arriving key.
function centers(events,original){
 const changes=new Map();
 for(let i=1;i<events.length;i++){
  const c=events[i].chord,v=events[i-1].chord;
  if(!c?.supported||!v?.dominant||![1,7].includes((v.pc-c.pc+12)%12))continue;
  const k=home(c.root+(c.minor?'-':''));
  if(!tonic(c,k))continue;
  const ii=events[i-2]?.chord;
  const start=ii?.supported&&(ii.minor||ii.half)&&(ii.pc-c.pc+12)%12===2?i-2:i-1;
  const returning=k.id===original.id;
  let confirmed=returning;
  for(let j=i+1;!confirmed&&j<events.length&&j<=i+12;j++){
   const e=events[j],ch=e.chord;
   if(e.chorus!==events[i].chorus||e.measure<events[i].measure||!ch?.supported)break;
   if(!fits(ch,k)&&!(ch.dominant&&(ch.pc-c.pc+12)%12===7))break;
   if(tonic(ch,k)&&e.measure>events[i].measure&&e.measure-events[start].measure>=3)confirmed=true;
  }
  if(confirmed)changes.set(start,k);
 }
 return changes;
}

export function simpleCue(event,base=home(event.interpretation?.globalKey||'C')){
 const c=event.chord;
 if(!c?.supported)return null;
 const changes=[];
 for(const tone of c.chordTones){
  if(base.notes.some(n=>n.pc===tone.pc))continue;
  const old=base.notes.find(n=>n.note[0]===tone.note[0]);
  const replace=old&&[1,11].includes((tone.pc-old.pc+12)%12)&&!c.chordTones.some(n=>n.pc===old.pc)&&harmonyPitch(c.bass||'')!==old.pc;
  const target=event.resolution?.find(r=>r.from===tone.note&&Math.abs(r.semitones)===1);
  changes.push({from:replace?old.note:null,to:tone.note,degree:tone.degree,target:target?.to});
 }
 const anchors=c.guideTones.length?c.guideTones:c.chordTones;
 return {base,changes,anchors:anchors.slice(0,2).map(n=>n.note),focus:c.alt||changes.length>2};
}

export function simpleAnalysis(analysis){
 const original=home(analysis.key||'C'),switches=centers(analysis.events,original);
 const byOccurrence={},byEvent={},groups=[],written=new Map();
 let base=original;
 const events=analysis.events.map((e,i)=>{
  if(i&&e.chorus!==analysis.events[i-1].chorus)base=original;
  base=switches.get(i)||base;
  const simple=simpleCue(e,base);
  const item={...e,simple,sharedTonality:simple?base:null,materialOptions:[],melodicSuggestions:[]};
  (byEvent[e.eventId]??=[]).push(item);byOccurrence[e.occurrenceId]=item;
  if(!written.has(e.eventId))written.set(e.eventId,item);
  return item;
 });
 let group;
 for(const e of [...written.values()].sort((a,b)=>a.measure-b.measure||a.eventIndex-b.eventIndex)){
  if(!e.simple){group=null;continue;}
  const tonality=e.sharedTonality;
  if(!group||group.tonality.id!==tonality.id||e.measure>group.endMeasure+1){
   group={id:'simple:'+tonality.id+':'+e.eventId,tonality,startMeasure:e.measure,endMeasure:e.measure,eventIds:[],eventSymbols:[],chords:[],cues:[]};
   groups.push(group);
  }
  group.endMeasure=e.measure;
  group.eventIds.push(e.eventId);group.eventSymbols.push(e.displaySymbol);group.chords.push(e.displaySymbol);
  if(e.simple.changes.length||e.simple.focus)group.cues.push(e);
 }
 // A repeat can enter the same written chord from a different center.
 // Retain its playback map without drawing a second label on the printed cell.
 const alternate=new Set();
 for(const e of events){
  if(!e.simple||written.get(e.eventId).sharedTonality?.id===e.sharedTonality.id)continue;
  const id='pass:'+e.sharedTonality.id+':'+e.eventId;
  if(alternate.has(id))continue;
  alternate.add(id);
  groups.push({id,playbackOnly:true,tonality:e.sharedTonality,startMeasure:e.measure,endMeasure:e.measure,
   eventIds:[e.eventId],eventSymbols:[e.displaySymbol],chords:[e.displaySymbol],cues:[e]});
 }
 const progressions=analysis.progressions.map(p=>({...p,steps:p.steps.map(e=>byOccurrence[e.occurrenceId]||e),strategies:[]}));
 return {...analysis,byEvent,byOccurrence,events,sharedTonalityGroups:groups,progressions,byProgression:Object.fromEntries(progressions.map(p=>[p.id,p]))};
}
