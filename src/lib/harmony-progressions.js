import {mod} from './chords.js';
import {keyInfo,degreeNote,degreeOf,tones,MATERIALS,MATERIAL_NAMES,harmonyPitch} from './harmony-theory.js';

const msg=(text,params={})=>({text,params});
const minor=c=>['minor','minor-major','half-diminished'].includes(c?.family);
const tonic=c=>['major','major-triad','minor','minor-major'].includes(c?.family);
const predominant=c=>['minor','half-diminished'].includes(c?.family);
const relative=(c,root)=>mod(c.pc-root);
const distance=(a,b)=>mod(b-a+6)-6;

// Collapse sustained/rearticulated harmony, retaining every written and played
// member. N.C./unknown spans remain barriers: detection never skips over them.
function harmonicSpans(events){
 const out=[];
 for(const event of events){const previous=out.at(-1);
  if(event.chord?.supported&&previous?.event.chord?.symbol===event.chord.symbol&&previous.event.chorus===event.chorus){previous.members.push(event);previous.last=event;}
  else out.push({event,last:event,members:[event]});
 }return out;
}

function guideLines(steps,closed){
 const candidates=steps.map((e,i)=>{
  const c=e.chord;if(closed&&i===steps.length-1)return c.chordTones.filter(t=>['1','3','b3'].includes(t.degree));
  return c.guideTones.length?c.guideTones:c.chordTones.slice(0,3);
 });
 return candidates[0].map(first=>{
  let paths=[{cost:0,notes:[first]}];
  for(let i=1;i<candidates.length;i++)paths=candidates[i].map(to=>paths.map(p=>({cost:p.cost+Math.abs(distance(p.notes.at(-1).pc,to.pc)),notes:[...p.notes,to]})).sort((a,b)=>a.cost-b.cost)[0]);
  const best=paths.sort((a,b)=>a.cost-b.cost)[0];return {...best,moves:best.notes.slice(1).map((n,i)=>distance(best.notes[i].pc,n.pc))};
 }).sort((a,b)=>a.cost-b.cost).slice(0,2);
}

function strategies(steps,key,closed){
 const k=keyInfo(key),parentId=k.minor?'harmonicMinor':'ionian',parent=tones(k.root,MATERIALS[parentId]),pcs=parent.map(t=>t.pc);
 const missing=steps.map(e=>e.chord.requiredTones.filter(t=>!pcs.includes(t.pc)));
 const fits=missing.every(xs=>!xs.length)&&steps.every(e=>!e.chord.alt);
 const maps=steps.map((e,i)=>{
  // A common collection is a phrase map, not a blanket ban on every other note.
  // Where it fails, show a compatible local collection instead of ignoring an
  // altered dominant or the minor tonic's written seventh.
  const local=e.options.find(o=>o.type==='scale'&&o.fit==='direct')||e.options.find(o=>o.type==='scale'&&o.fit!=='outside');
  const notes=!missing[i].length&&!e.chord.alt?parent:local?.notes||e.chord.chordTones;
  return {occurrenceId:e.occurrenceId,eventId:e.eventId,symbol:e.displaySymbol||e.chord.symbol,notes,collection:notes===parent?MATERIAL_NAMES[parentId]:local?.name||'Chord-tone arpeggio',requiredChanges:missing[i],add:notes.filter(t=>!pcs.includes(t.pc)),omit:parent.filter(t=>!notes.some(n=>n.pc===t.pc)),qualification:notes!==parent?local?.qualification||null:null,unresolved:(!!missing[i].length||e.chord.alt)&&!local};
 });
 const shared={id:'tonal-map',name:fits?'One tonal map':'Tonal map with local adjustments',fit:fits?'direct':'conditional',difficulty:'basic',tension:'color',root:k.root,collection:MATERIAL_NAMES[parentId],notes:parent,steps:maps,rules:['H03','H04','H11','H17'],why:msg(fits?'Keep one tonal collection in mind across the passage, and change the notes you emphasize as the chords move.':'Keep the destination key as your main map, but make the displayed local changes where a chord requires notes outside that collection.'),caution:msg('A shared collection does not make every note equally stable. Favor chord tones on strong arrivals, and check the melody and voicing.')};
 const guides={id:'guide-lines',name:'One line through the changes',fit:'direct',difficulty:'basic',tension:'settled',paths:guideLines(steps,closed),steps:steps.map(e=>({occurrenceId:e.occurrenceId,eventId:e.eventId,symbol:e.displaySymbol||e.chord.symbol,notes:e.chord.guideTones})),why:msg('Follow a short line of guide tones instead of restarting a scale on every chord. Hold common tones, then move to a nearby arrival.'),rules:['H12','H16','H17']};
 const arpeggios={id:'connected-arpeggios',name:'Connect the chord tones',fit:'direct',difficulty:'intermediate',tension:'settled',steps:steps.map(e=>({occurrenceId:e.occurrenceId,eventId:e.eventId,symbol:e.displaySymbol||e.chord.symbol,notes:e.chord.chordTones,targets:e.resolution})),why:msg('Play two or three chord tones as one short phrase. On a transition with an arrow, end the phrase on the first note and land on the second as the chord changes. Loop the passage and try the same landing with a different rhythm.'),rules:['H12','H16','H17']};
 const result=fits?[shared,guides,arpeggios]:[guides,shared,arpeggios];
 const dominant=steps.find(e=>e.chord.dominant&&e.options.some(o=>['altered','halfWhole'].includes(o.id)));
 if(dominant&&closed){const color=dominant.options.find(o=>o.id==='altered')||dominant.options.find(o=>o.id==='halfWhole');result.push({id:'dominant-release',name:'Build tension, then resolve',fit:color.fit==='conditional'?'conditional':'advanced',difficulty:'advanced',tension:'tense',why:msg('Keep the surrounding phrase simple, concentrate the extra tension on the dominant, then make the tonic arrival clear.'),steps:[{occurrenceId:dominant.occurrenceId,eventId:dominant.eventId,symbol:dominant.displaySymbol||dominant.chord.symbol,notes:color.notes,collection:color.name,qualification:color.qualification,targets:color.targets}],caution:msg('These are dominant colors, not automatically outside playing. Respect the written alterations and any omission or revoicing condition.'),rules:['H11','H12','H17']});}
 const fitsOrder={direct:0,alternative:1,conditional:2,advanced:3,outside:4};
 return result.sort((a,b)=>fitsOrder[a.fit]-fitsOrder[b.fit]).map((s,i)=>({...s,rank:i+1,category:s.id==='guide-lines'?'melodic':'material'}));
}

export function detectHarmonyProgressions(events){
 const spans=harmonicSpans(events),progressions=[],groups=new Map();
 const add=(kind,label,start,length,key,closed,confidence='supported')=>{
  const selected=spans.slice(start,start+length),steps=selected.map(x=>x.event),members=selected.flatMap((x,i)=>closed&&i===selected.length-1?[x.event]:x.members),first=members[0],last=members.at(-1);
  const eventIds=[...new Set(members.map(x=>x.eventId))],writtenId=kind+':'+members.map(x=>x.eventId).join('>'),id=kind+':'+first.occurrenceId+'>'+last.occurrenceId;
  const why=kind==='approach-v'?msg('A substitute dominant approaches V from a semitone above. Hear the underlying ii–V motion.'):kind==='turnaround'?msg('The tonic moves through a sixth-degree harmony and ii toward V. Hear the whole span as a route back to the tonic; a dominant on VI adds a temporary pull toward ii.'):kind==='backdoor'?msg('The minor iv and flat-seventh dominant form one approach to the tonic. Their shared colors connect the phrase without a conventional V–I bass motion.'):kind==='tritone-cadence'?msg('The predominant leads through a substitute dominant a semitone above the tonic. Hear the descending bass and the voice-leading into the arrival.'):closed?msg('The predominant prepares the dominant; the dominant creates directed tension, and the tonic supplies the arrival. Shape one phrase across all three functions.'):msg('The minor-type predominant and dominant point toward a tonic that is not reached inside this bracket. Treat the destination as an expectation, not a confirmed arrival.');
  const globalKey=first.interpretation.globalKey,k=keyInfo(key),global=keyInfo(globalKey),applied=harmonyPitch(k.root)!==harmonyPitch(global.root)||k.minor!==global.minor,targetDegree=degreeOf(k.root,globalKey).text;
  const p={id,writtenId,kind,label,key,globalKey,applied,targetDegree:k.minor?targetDegree.toLowerCase():targetDegree,closed,confidence,steps,members:members.map(x=>({eventId:x.eventId,occurrenceId:x.occurrenceId,measure:x.measure,eventIndex:x.eventIndex,visit:x.visit,chorus:x.chorus})),eventIds,firstOccurrenceId:first.occurrenceId,lastOccurrenceId:last.occurrenceId,startIndex:start,endIndex:start+length-1,startMeasure:first.measure,endMeasure:last.measure,why,strategies:strategies(steps,key,closed),rules:['H03','H04','H12','H14','H15','H17'],assumptions:[msg('No melody or performed voicing is available. Check these suggestions against what you hear.')]};
  if(!closed)p.assumptions.push(msg('The expected tonic is not present in this detected span.'));
  if(kind==='turnaround'&&steps[1].chord.dominant)p.assumptions.push(msg('The sixth-degree dominant is V/ii. A completely unchanged major scale would miss its defining chromatic third.'));
  progressions.push(p);if(!groups.has(writtenId))groups.set(writtenId,{id:writtenId,kind,label,key,applied,targetDegree:p.targetDegree,eventIds,occurrenceIds:[],primary:false});groups.get(writtenId).occurrenceIds.push(id);
 };
 for(let i=0;i<spans.length;i++){
  const seq=spans.slice(i,i+5).map(s=>s.event.chord),[a,b,c,d,e]=seq;if(!a?.supported||!b?.supported)continue;
  if(tonic(a)&&c?.supported&&d?.supported&&relative(b,a.pc)===(minor(a)?8:9)&&relative(c,a.pc)===2&&relative(d,a.pc)===7&&predominant(c)&&d.dominant&&(minor(a)?b.major||b.family==='major-triad':b.dominant||b.family==='minor')){
   const closed=!!e?.supported&&e.pc===a.pc&&tonic(e)&&minor(e)===minor(a),sixth=b.dominant?'VI7':minor(a)?'bVI':'vi';
   add('turnaround',(minor(a)?'i':'I')+'–'+sixth+'–'+(c.half?'iiø':'ii')+'–V'+(closed?(minor(a)?'–i':'–I'):''),i,closed?5:4,a.root+(minor(a)?'-':''),closed,closed?'supported':'plausible');
  }
  if(!c?.supported)continue;
  // ii – (V) – subV/V – V – I. The chromatic approach resolves to
  // the dominant, so the local target of the entire phrase is a fifth below.
  if(predominant(a)&&b.dominant&&c.dominant){
   const decorated=relative(b,a.pc)===5&&relative(c,b.pc)===1;
   const sub=decorated?c:b,v=decorated?d:c,arrival=decorated?e:d;
   if(v?.supported&&v.dominant&&relative(sub,v.pc)===1&&relative(v,a.pc)===5){
    const closed=!!arrival?.supported&&tonic(arrival)&&relative(v,arrival.pc)===7;
    const key=(closed?arrival.root:degreeNote(v.root,'4'))+((closed?minor(arrival):a.half)?'-':'');
    add('approach-v',(a.half?'iiø':'ii')+(decorated?'–V':'')+'–subV/V–V'+(closed?(minor(arrival)?'–i':'–I'):''),i,3+Number(decorated)+Number(closed),key,closed,'plausible');
   }
  }
  if(predominant(a)&&b.dominant&&tonic(c)&&relative(b,c.pc)===1&&relative(a,c.pc)===8){
   add('tritone-cadence',(a.half?'♭viø':'♭vi')+'–subV–'+(minor(c)?'i':'I'),i,3,c.root+(minor(c)?'-':''),true,'plausible');
  }
  if(predominant(a)&&b.dominant&&c.dominant&&relative(a,c.pc)===2&&[1,7].includes(relative(b,c.pc))){
   const sub=relative(b,c.pc)===1;
   add(sub?'tritone-cadence':'ii-v',(a.half?'iiø':'ii')+'–'+(sub?'subV':'V')+'–I7',i,3,c.root,true,'plausible');
  }else if(predominant(a)&&b.dominant&&tonic(c)&&relative(a,c.pc)===2&&[7,1].includes(relative(b,c.pc))){
   const sub=relative(b,c.pc)===1,mixed=(minor(c)&&!a.half)||(!minor(c)&&a.half);
   add(sub?'tritone-cadence':'ii-v-i',(a.half?'iiø':'ii')+'–'+(sub?'subV':'V')+'–'+(minor(c)?'i':'I'),i,3,c.root+(minor(c)?'-':''),true,mixed?'plausible':'supported');
  }else if(a.family==='minor'&&b.dominant&&tonic(c)&&!minor(c)&&relative(a,c.pc)===5&&relative(b,c.pc)===10)add('backdoor','iv–bVII–I',i,3,c.root,true);
 }
 // Incomplete ii–V is useful too, but only where no complete cadence already
 // explains the same pair. This avoids duplicate labels at every nested span.
 const maxEndAt=Array(spans.length).fill(-1),cadenceEndAt=Array(spans.length).fill(-1);for(const p of progressions){maxEndAt[p.startIndex]=Math.max(maxEndAt[p.startIndex],p.endIndex);if(p.kind!=='turnaround')cadenceEndAt[p.startIndex]=Math.max(cadenceEndAt[p.startIndex],p.endIndex);}
 const covered=[],cadenceCovered=[];for(let i=0;i<spans.length;i++){covered[i]=Math.max(covered[i-1]??-1,maxEndAt[i]);cadenceCovered[i]=Math.max(cadenceCovered[i-1]??-1,cadenceEndAt[i]);}
 for(let i=0;i<spans.length-1;i++){
  const a=spans[i].event.chord,b=spans[i+1].event.chord;
  if(a?.supported&&b?.supported&&predominant(a)&&b.dominant&&relative(b,a.pc)===11&&(cadenceCovered[i]??-1)<i+1)
   add('ii-subv',(a.half?'iiø':'ii')+'–subV',i,2,degreeNote(a.root,'b7')+(a.half?'-':''),false,'plausible');
  if(a?.supported&&b?.supported&&predominant(a)&&b.dominant&&relative(b,a.pc)===5&&(cadenceCovered[i]??-1)<i+1)add('ii-v',a.half?'iiø–V':'ii–V',i,2,degreeNote(b.root,'4')+(a.half?'-':''),false,'plausible');
 }
 // Prefer the largest coherent phrase as the visible bracket. Embedded
 // cadences remain available through each chord's related-progression links.
 const byId=Object.fromEntries(progressions.map(p=>[p.id,p]));
 for(const p of progressions){p.embedded=(covered[p.startIndex-1]??-1)>=p.endIndex||maxEndAt[p.startIndex]>p.endIndex;if(!p.embedded)groups.get(p.writtenId).primary=true;}
 const list=[...groups.values()].map((g,index)=>({...g,number:index+1,colorIndex:index%3,bracketDefault:g.kind!=='turnaround'}));
 const byEvent={};for(const g of list)for(const id of g.eventIds)(byEvent[id]??=[]).push(g.id);
 return {progressions,progressionGroups:list,byProgression:byId,progressionsByEvent:byEvent};
}

export function harmonyFunctionTone(insight){
 const f=insight?.interpretation?.function;
 return f==='tonic'?'tonic':['predominant','tonic-relative','modal-minor'].includes(f)?'predominant':['dominant','secondary-dominant','dominant-chain'].includes(f)?'dominant':['tritone-substitution','backdoor','diminished','leading-tone-diminished','common-tone-diminished','modal-interchange'].includes(f)?'chromatic':f==='suspended'?'suspended':'uncertain';
}

// Physical, unscaled rectangles. Split a bracket at row breaks, backwards
// form jumps and the same written cell visited again across a repeat.
export function progressionSegments(members,rectangles){
 const segments=[];let current=null,previous=null;
 for(const member of members){const rect=rectangles[member.eventId];if(!rect||(rect.clearance??20)<1){current=null;previous=null;continue;}
  const baseline=rect.annotationY??rect.bottom;
  const continues=current&&previous&&Math.abs(baseline-current.baseline)<4&&rect.left>=previous.left&&rect.left>=current.left;
  if(continues){current.right=Math.max(current.right,rect.right);current.clearance=Math.min(current.clearance,rect.clearance??20);current.eventIds.push(member.eventId);}
  else{current={left:rect.left,right:rect.right,baseline,clearance:rect.clearance??20,eventIds:[member.eventId]};segments.push(current);}
  previous=rect;
 }
 return segments.map((s,i)=>({...s,width:Math.max(1,s.right-s.left),continuesBefore:i>0,continuesAfter:i<segments.length-1}));
}

// One connected stroke per physical row/form segment. The 24px hit target is
// not an obstacle: only the actual 2px stroke needs notation clearance.
export function continuousProgressionSegments(members,rectangles,obstacles=[]){
 return progressionSegments(members,rectangles).map((segment,index)=>{
  const offset=[0,-3,-6].find(d=>!obstacles.some(o=>notationOverlap({left:segment.left,top:segment.baseline+d-1,width:segment.width,height:2},o)))??0;
  return {...segment,baseline:segment.baseline+offset,showLabel:index===0};
 });
}

// Keep analytic Roman numerals intact internally; the compact teaching label
// makes a minor arrival explicit and includes the applied destination degree.
export function progressionDisplayLabel(progression){
 const label=progression.label.replace(/(^|–)i(?=$|–)/g,'$1Im');
 const target=progression.targetDegree?.replace(/[iv]+/gi,roman=>roman.toUpperCase());
 return label+(progression.applied&&target?' / '+target:'');
}

export function notationOverlap(a,b){
 return a.left<(b.right??b.left+b.width)&&(a.right??a.left+a.width)>b.left&&a.top<(b.bottom??b.top+b.height)&&(a.bottom??a.top+a.height)>b.top;
}

export function clearNotationSegments(segment,obstacles,height=6){
 let pieces=[{left:segment.left,right:segment.right}];
 for(const obstacle of obstacles){if(!notationOverlap({left:segment.left,top:segment.baseline-1,width:segment.width,height},obstacle))continue;
  const left=obstacle.left-3,right=(obstacle.right??obstacle.left+obstacle.width)+3;
  pieces=pieces.flatMap(p=>right<=p.left||left>=p.right?[p]:[{left:p.left,right:Math.min(p.right,left)},{left:Math.max(p.left,right),right:p.right}].filter(x=>x.right-x.left>=3));
 }
 return pieces.map((p,i)=>({...segment,...p,width:p.right-p.left,capStart:i===0,capEnd:i===pieces.length-1}));
}

export function progressionBarLabel(progression){
 const visits=[];for(const m of progression.members)if(visits.at(-1)?.visit!==m.visit)visits.push(m);
 const parts=[];let first=visits[0]?.measure,last=first,separator='';
 const flush=()=>{if(first!=null)parts.push(separator+(first===last?String(first+1):`${first+1}–${last+1}`));};
 for(const m of visits.slice(1)){if(m.measure===last+1)last=m.measure;else{flush();separator=m.measure<=last?' ↪ ':' · ';first=last=m.measure;}}
 flush();return parts.join('');
}

// Parent-key teaching is a separate lens, not a replacement chord-scale ranking.
// Only evidence-backed global/local centers are candidates; never search all keys
// until a vaguely compatible scale is found. Compare sounding pitches, spell in key.
export function sharedTonality(events){
 const collections=new Map(),groups=[];
 const collection=(key,id)=>{
  const root=keyInfo(key).root,identity=root+':'+id;
  if(!collections.has(identity))collections.set(identity,{id:identity,root,collection:id,name:id==='ionian'?'major':id==='aeolian'?'Natural minor':MATERIAL_NAMES[id],notes:tones(root,MATERIALS[id]),rules:['H02','H06','H09','H11','H15','H17']});
  return collections.get(identity);
 };
 for(const [index,e] of events.entries()){
  const c=e.chord,a=e.interpretation;let shared=null;
  if(c?.supported&&!c.alt&&!['unresolved','unsupported','blues','dominant-chain','tritone-substitution','backdoor'].includes(a.function)){
   const local=a.localKey&&a.localKey!==a.globalKey?a.localKey:null;
   const keys=local&&['tonic','predominant'].includes(a.function)?[local,a.globalKey]:[a.globalKey,...(local?[local]:[])];
   if(a.function==='modal-interchange'&&!keyInfo(a.globalKey).minor)keys.push(keyInfo(a.globalKey).root+'-');
   for(const key of keys){
    // In a major passage, do not turn a secondary dominant into an automatic
    // target-harmonic-minor "shared key". Its chord-scale choices stay available.
    if(c.dominant&&!keyInfo(a.globalKey).minor&&keyInfo(key).minor)continue;
    const k=keyInfo(key),ids=a.function==='modal-minor'&&k.minor&&harmonyPitch(k.root)===c.pc?['dorian']:k.minor?['aeolian','harmonicMinor','melodicMinor']:['ionian'];
    // Preserve a compatible declared major map even if a recurring minor
    // chord also admits a modal interpretation. Dorian is rooted at its own center.
    for(const id of ids){
     const parent=collection(key,id),pcs=parent.notes.map(n=>n.pc);
     if(!c.chordTones.every(n=>pcs.includes(n.pc))||(c.bass&&!pcs.includes(harmonyPitch(c.bass))))continue;
     const equivalent=e.materialOptions.find(o=>o.type==='scale'&&o.notes.length===parent.notes.length&&o.notes.every(n=>pcs.includes(n.pc)));
     shared={...parent,borrowed:a.function==='modal-interchange'&&key===keyInfo(a.globalKey).root+'-',scope:key===a.globalKey?'global':'local',equivalentMode:equivalent?.name||null,chordRoot:c.root,suspended:c.sus,
      why:msg('Use one parent scale as your note map; keep aiming for the tones of the current chord. The harmony still changes.'),
      caution:msg(c.sus?'Preserve the suspension. A third in the parent scale is a passing color, not permission to replace the written suspension.':'Shared notes are not equally stable on every chord. Favor chord tones on strong beats and check the melody and voicing.')};break;
    }
    if(shared)break;
   }
  }
  e.sharedTonality=shared;
  if(!shared)continue;
  const previous=groups.at(-1),previousEvent=previous?.members.at(-1);
  if(previous&&previous.tonality.id===shared.id&&events[index-1]===previousEvent&&e.chorus===previousEvent.chorus&&e.measure>=previousEvent.measure&&e.measure<=previousEvent.measure+1){previous.members.push(e);}
  else groups.push({id:'shared:'+e.occurrenceId,tonality:shared,members:[e]});
 }
 const seen=new Set();return groups.flatMap(g=>{
  const symbols=new Map(g.members.map(e=>[e.eventId,e.displaySymbol])),eventIds=[...symbols.keys()],id=g.tonality.id+':'+eventIds.join('>');if(seen.has(id))return [];seen.add(id);
  return [{id,tonality:g.tonality,eventIds,eventSymbols:eventIds.map(id=>symbols.get(id)),startMeasure:g.members[0].measure,endMeasure:g.members.at(-1).measure,chords:[...new Set(g.members.map(e=>e.displaySymbol))]}];
 });
}

// Keep a selected span and the short default cadences, suppressing contained
// duplicate brackets (including incomplete ii–V beside a complete cadence).
export function visibleBracketGroups(groups,selectedId){
 const selected=groups.find(g=>g.id===selectedId);
 const candidates=groups.filter(g=>g.id===selectedId||g.bracketDefault&&(!selected||!g.eventIds.some(id=>selected.eventIds.includes(id))));
 return candidates.filter((g,i)=>g.id===selectedId||!candidates.some((other,j)=>j!==i&&other.eventIds.length>=g.eventIds.length&&g.eventIds.every(id=>other.eventIds.includes(id))&&(other.eventIds.length>g.eventIds.length||j<i)));
}
