import {simpleAnalysis,simpleCue} from './harmony-simple.js';
import {keyInfo,degreeNote,tones,MATERIALS,teachingChord,harmonyPitch} from './harmony-theory.js';
import {harmonyLearningLevel} from './harmony-settings.js';
const msg=(text,params={})=>({text,params});

// Parent names are a reading lens over a verified chord-scale option, not a
// second analysis or permission to ignore a written alteration/actual target.
export function dominantParentScale(insight){
 const option=insight.materialOptions?.find(o=>o.id==='phrygianDominant'&&o.fit==='direct');
 const next=insight.nextChord?teachingChord(insight.nextChord):null;
 if(!insight.chord?.dominant||!option||!next?.supported||!['minor','minor-major'].includes(next.family))return null;
 const root=degreeNote(insight.chord.root,'4'),notes=tones(root,MATERIALS.harmonicMinor);
 if(harmonyPitch(root)!==next.pc||notes.length!==option.notes.length||!notes.every(n=>option.notes.some(o=>o.pc===n.pc)))return null;
 if(insight.chord.bass&&!notes.some(n=>n.pc===harmonyPitch(insight.chord.bass)))return null;
 return {...option,sourceMaterialId:option.id,root,name:'Harmonic minor',notes,
  parentMode:{root:option.root,name:option.name,notes:option.notes},
  parentCaution:next.chordTones.some(t=>t.degree==='b7')?msg('Over {0}, change {1} to {2} for its written minor seventh. This parent scale describes the dominant, not the whole next chord.',{0:next.symbol,1:degreeNote(root,'7'),2:degreeNote(root,'b7')}):msg('No melody or performed voicing is available. Check these suggestions against what you hear.')};
}

export function learningMaterials(insight,level){
 const mode=harmonyLearningLevel(level),materials=insight.materialOptions||[];
 if(mode==='simple')return [];
 const primary=materials.find(o=>o.type==='scale'),parent=mode==='beginner'?dominantParentScale(insight):null;
 const visible=materials.filter(o=>mode!=='beginner'||o.difficulty!=='advanced'||o===primary).map(o=>parent&&o.id===parent.id?parent:o);
 // Put a direct-fit dominant scale before other direct fits. Conditional
 // resources never jump ahead of a direct arpeggio just because of their type.
 if(insight.chord?.dominant){const fit={direct:0,alternative:1,conditional:2,advanced:3,outside:4};visible.sort((a,b)=>(fit[a.fit]-fit[b.fit])||Number(b.type==='scale')-Number(a.type==='scale'));}
 return visible;
}

export function learningMelodicSuggestions(insight,level){
 const mode=harmonyLearningLevel(level);
 return (insight.melodicSuggestions||[]).filter(o=>mode==='advanced'||mode==='intermediate'&&o.fit!=='outside');
}

// A rest has no chord-scale fit. Show the reference key in a separate
// group, never as an inferred chord or a continuation through N.C.
function referenceKey(key){
 const {root,minor}=keyInfo(key),collection=minor?'aeolian':'ionian';
 return {id:'reference:'+key,reference:true,root,collection,name:minor?'Natural minor':'major',
  rules:['H15'],notes:tones(root,MATERIALS[collection]),why:msg('Use the key as a reference only. No chord is sounding here.'),
  caution:msg('N.C. suspends the harmony; no chord-scale recommendation is inferred.')};
}

export function chordScaleSummary(insight,level){
 if(!insight.chord&&insight.interpretation?.globalKey)return referenceKey(insight.interpretation.globalKey);
 if(level==='simple')return (insight.simple||simpleCue(insight))?.base||null;
 if(insight.sharedTonality)return insight.sharedTonality;
 const mapped=localScale(insight,harmonyLearningLevel(level));
 if(mapped)return mapped;
 const option=learningMaterials(insight,level).find(o=>o.type==='scale');
 if(!option)return null;
 return {root:option.root,name:option.name,notes:option.notes,rules:option.rules,singleChord:true,
  equivalentMode:option.parentMode?.name,chordRoot:option.parentMode?.root,
  sourceMaterialId:option.sourceMaterialId||option.id,why:option.why,
  caution:option.qualification||option.parentCaution||msg('No melody or performed voicing is available. Check these suggestions against what you hear.')};
}

// A chord-specific scale fills a gap without extending the surrounding key.
function localScale(event,level){
 if(event.sharedTonality)return null;
 const parent=event.chord?.dominant?dominantParentScale(event):null;
 if(parent&&level==='beginner'){
  return {id:parent.root+':harmonicMinor',root:parent.root,collection:'harmonicMinor',name:parent.name,notes:parent.notes,rules:parent.rules,
   singleChord:true,sourceMaterialId:parent.sourceMaterialId,equivalentMode:parent.parentMode.name,chordRoot:event.chord.root,why:parent.why,caution:parent.parentCaution};
 }
 // Keep a local recommendation distinct from a confirmed key. Prefer a
 // complete fit (including the written bass), then a qualified upper structure.
 const c=event.chord;
 if(!c?.supported)return null;
 const options=event.materialOptions.filter(o=>o.type==='scale'&&o.id!=='blues');
 const covers=(o,pc)=>o.notes.some(n=>n.pc===pc);
 const fits=o=>c.chordTones.every(t=>covers(o,t.pc));
 const scale=options.find(o=>fits(o)&&(!c.bass||covers(o,harmonyPitch(c.bass))))||
  options.find(fits)||options[0]||event.materialOptions.find(o=>o.type==='pentatonic'&&fits(o));
 if(!scale)return null;
 const caution=c.bass&&!covers(scale,harmonyPitch(c.bass))?
  msg('Keep the slash bass in mind when choosing register and spacing.'):
  scale.qualification||parent?.parentCaution||msg('No melody or performed voicing is available. Check these suggestions against what you hear.');
 return {id:scale.root+':'+scale.id,root:scale.root,collection:scale.id,name:scale.name,notes:scale.notes,rules:scale.rules,
  singleChord:true,sourceMaterialId:scale.id,equivalentMode:parent?.name,chordRoot:parent?.root||scale.root,
  why:['tritone-substitution','backdoor'].includes(event.interpretation.function)?event.interpretation.why:scale.why,caution};
}

function mapTraversal(analysis,level){
 const mode=harmonyLearningLevel(level);
 if(mode==='simple')return simpleAnalysis(analysis);
 const added=[],events=analysis.events.map(event=>{
  const tonality=localScale(event,mode);if(!tonality)return event;
  const next={...event,sharedTonality:tonality};added.push(next);return next;
 });
 if(!added.length)return analysis;
 const groups=[...analysis.sharedTonalityGroups],seen=new Set(groups.map(g=>g.id));
 for(const e of added){const id=e.sharedTonality.id+':'+e.eventId;if(seen.has(id))continue;seen.add(id);groups.push({id,tonality:e.sharedTonality,eventIds:[e.eventId],eventSymbols:[e.displaySymbol],startMeasure:e.measure,endMeasure:e.measure,chords:[e.displaySymbol]});}
 const byEvent={},byOccurrence={};for(const e of events){(byEvent[e.eventId]??=[]).push(e);byOccurrence[e.occurrenceId]=e;}
 return {...analysis,events,byEvent,byOccurrence,sharedTonalityGroups:groups.sort((a,b)=>a.startMeasure-b.startMeasure||byEvent[a.eventIds[0]][0].eventIndex-byEvent[b.eventIds[0]][0].eventIndex)};
}

// Supplement the written chart only. Playback indices and their exact
// pass-specific targets must never contain unplayed codas or skipped endings.
export function learningAnalysis(analysis,level){
 const traversal=mapTraversal(analysis,level);
 const rests=Object.values(traversal.byEvent).map(events=>events[0]).filter(e=>!e.chord);
 const view=rests.length?{...traversal,sharedTonalityGroups:[...traversal.sharedTonalityGroups,...rests.map(e=>({
  id:'rest:'+e.eventId,tonality:referenceKey(analysis.key),eventIds:[e.eventId],eventSymbols:['N.C.'],chords:['N.C.'],
  startMeasure:e.measure,endMeasure:e.measure
 }))].sort((a,b)=>a.startMeasure-b.startMeasure||traversal.byEvent[a.eventIds[0]][0].eventIndex-traversal.byEvent[b.eventIds[0]][0].eventIndex)}:traversal;
 if(!analysis.written)return view;
 const written=mapTraversal(analysis.written,level);
 const byEvent={...view.byEvent},byOccurrence={...view.byOccurrence};
 const groups=[...view.sharedTonalityGroups];
 for(const e of written.events){
  if(byEvent[e.eventId])continue;
  byEvent[e.eventId]=[e];byOccurrence[e.occurrenceId]=e;
  const tonality=e.sharedTonality||(!e.chord?referenceKey(analysis.key):null);
  if(!tonality)continue;
  groups.push({id:'score:'+e.eventId,tonality,eventIds:[e.eventId],
   eventSymbols:[e.displaySymbol||'N.C.'],startMeasure:e.measure,endMeasure:e.measure,chords:[e.displaySymbol||'N.C.'],
   cues:e.simple?.changes.length?[e]:[]});
 }
 return {...view,byEvent,byOccurrence,sharedTonalityGroups:groups.sort((a,b)=>a.startMeasure-b.startMeasure||byEvent[a.eventIds[0]][0].eventIndex-byEvent[b.eventIds[0]][0].eventIndex)};
}

// Compact notation is shared by the chart reader, transport and progression cards.
export function simpleHint(event,tr){
 const cue=event.simple||simpleCue(event);
 if(!cue)return tr('No suggestion for this chord.');
 if(!cue.changes.length||cue.focus)return tr('Aim for {0}',{0:cue.anchors.join(' · ')});
 return cue.changes.map(n=>n.from?n.from+' → '+n.to:n.to).join('  ·  ');
}
export {simpleCue};

// Choose one playable change, keeping the other written alterations in the
// chord reader. A raised third defines the secondary dominant better than a
// color tone. Never infer a third on a suspension or invent a resolution.
export function simplePlayNote(event){
 const cue=event?.simple;
 if(!cue?.changes.length)return null;
 const changes=cue.changes;
 return changes.find(n=>n.degree==='3')||changes.find(n=>['b3','b7','7'].includes(n.degree))||
  changes.find(n=>n.target)||changes[0];
}

// Keep the parent scale's note positions and apply only the displayed cue.
export function scaleStaffNotes(scale,chordTones,change,previousScale){
 const notes=(scale?.notes||[]).map(n=>({note:n.note,pc:n.pc}));
 if(change&&notes.length){
  const pc=harmonyPitch(change.to);
  const replaced=change.from?notes.findIndex(n=>n.pc===harmonyPitch(change.from)):-1;
  if(replaced>=0){
   notes[replaced]={note:change.to,pc,adjusted:true};
  }else if(!notes.some(n=>n.pc===pc)){
   const root=harmonyPitch(scale.root);
   const distance=n=>(n-root+12)%12;
   const index=notes.findIndex(n=>distance(n.pc)>distance(pc));
   notes.splice(index<0?notes.length:index,0,{note:change.to,pc,adjusted:true});
  }
 }
 return notes.map(({note,pc,adjusted})=>({
  note,isTone:chordTones.some(n=>n.pc===pc),adjusted:!!adjusted,
  common:!adjusted&&!!previousScale?.notes.some(n=>n.pc===pc)
 }));
}

// Remember the collection heard just before each scale change. Keep that
// reference for the whole new passage, even as its chord tones change.
export function precedingScaleCollections(events,level){
 const result=new Map();
 let activeId=null,previous=null,last=null;
 for(const event of events){
  const scale=chordScaleSummary(event,level);
  if(!scale?.notes?.length||scale.reference){
   activeId=null;previous=null;last=null;
   continue;
  }
  const id=scale.id||scale.root+':'+scale.name;
  if(id!==activeId){
   previous=last;
   activeId=id;
  }
  if(previous)result.set(event.occurrenceId,previous);
  const cue=level==='simple'?simplePlayNote(event):null;
  const notes=scaleStaffNotes(scale,[],cue).map(n=>({note:n.note,pc:harmonyPitch(n.note)}));
  last={...scale,notes};
 }
 return result;
}
