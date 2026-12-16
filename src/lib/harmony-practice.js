import {MATERIALS,MATERIAL_NAMES,tones,degreeOf,degreeNote,harmonyPitch,teachingChord} from './harmony-theory.js';
import {dominantParentScale} from './harmony-learning.js';

export const groups=['Safe','Color','Outside','Blues & Pentatonic','Arpeggios & Chord Tones','Approach & Enclosure','Substitutions'];
const scales={
 dominant:['mixolydian','lydianDominant','bebop','phrygianDominant','halfWhole','altered','wholeTone','blues','majorPentatonic','minorPentatonic'],
 minor:['dorian','aeolian','phrygian','melodicMinor','harmonicMinor','minorPentatonic','blues'],
 major:['ionian','lydian','majorPentatonic','majorBlues'],
 'minor-major':['melodicMinor','harmonicMinor','minorPentatonic'],
 'half-diminished':['locrian','locrian2'], diminished:['wholeHalf'],augmented:['wholeTone','lydianAugmented'],
 suspended:['susPentatonic','dorian','mixolydian']
};
const extra={bebop:['1','2','3','4','5','6','b7','7'],majorBlues:['1','2','b3','3','5','6'],lydianAugmented:['1','2','3','#4','#5','6','7']};
const names={...MATERIAL_NAMES,bebop:'Bebop dominant',majorBlues:'Major blues',lydianAugmented:'Lydian augmented'};
const character={
 ionian:'Clear and settled',lydian:'Bright and floating',major:'Open and familiar',mixolydian:'Warm with a gentle pull',
 lydianDominant:'Bright with a sharp edge',altered:'Dense tension pulling home',halfWhole:'Tight, symmetrical tension',
 wholeHalf:'Dark and restless',wholeTone:'Floating, without a clear center',bebop:'Smooth passing motion',blues:'Gritty and vocal',
 majorBlues:'A bluesy bend into major',minorPentatonic:'Open and earthy',majorPentatonic:'Light and spacious',
 dorian:'Minor with a bright sixth',aeolian:'Dark natural minor',phrygian:'Dark with a low second',melodicMinor:'Minor with a rising pull',
 harmonicMinor:'Dark with a bright leading tone',phrygianDominant:'Strong pull into minor',locrian:'Unstable and dark',locrian2:'More open on the second'
};
const has=(notes,pc)=>notes.some(t=>t.pc===pc);
const distance=(a,b)=>Math.abs((b.pc-a.pc+18)%12-6);
const relative=(note,root)=>{
 const d=degreeOf(note,root);
 return {note,pc:harmonyPitch(note),degree:(d.alter<0?'b':'#').repeat(Math.abs(d.alter))+d.number};
};
export function role(t,c){
 if(!c?.supported)return 'scale';
 const core=c.chordTones.filter(x=>/^(?:1|b?3|[b#]?5|b{0,2}7|2|4|6)$/.test(x.degree));
 if(has(core,t.pc))return 'chord';
 if(!has(c.chordTones,t.pc)&&core.some(x=>(t.pc-x.pc+12)%12===1))return 'avoid';
 return 'scale';
}
function landing(c,n){
 if(!c?.supported||!n?.supported)return null;
 const guides=x=>x.guideTones.length?x.guideTones:x.chordTones;
 return guides(c).flatMap(from=>guides(n).map(to=>({from,to})))
  .sort((a,b)=>Math.abs(1-distance(a.from,a.to))-Math.abs(1-distance(b.from,b.to))||Number(/3/.test(b.to.degree))-Number(/3/.test(a.to.degree)))[0];
}
function recommended(e){
 const c=e.chord;
 if(!c?.supported)return null;
 const shared=e.sharedTonality;
 const local=dominantParentScale(e)||e.materialOptions.find(o=>o.type==='scale');
 const special=['tritone-substitution','backdoor'].includes(e.interpretation.function);
 if(shared&&!shared.singleChord&&!special&&!c.alt&&c.chordTones.every(t=>has(shared.notes,t.pc))){
  return {...shared,id:'phrase',sourceMaterialId:shared.sourceMaterialId||'shared-tonality',type:'scale'};
 }
 if(local)return local.parentMode?{...local,id:'parent'}:local;
 const id=(scales[c.family]||[]).find(id=>{
  const ns=tones(c.root,MATERIALS[id]||extra[id]);return c.chordTones.every(t=>has(ns,t.pc));
 });
 return id?{id,name:names[id],root:c.root,notes:tones(c.root,MATERIALS[id]||extra[id]),type:'scale'}:e.materialOptions[0];
}
const pitchSet=o=>o?.notes.map(t=>t.pc).sort((a,b)=>a-b).join(',');
export function practiceTimeline(analysis,pins={}){
 const lookup=new Map(),patterns=new Map();
 for(const p of analysis.progressions)if(!p.embedded)for(const m of p.members)if(!patterns.has(m.occurrenceId))patterns.set(m.occurrenceId,p);
 const list=analysis.events.map(e=>{
  const pattern=patterns.get(e.occurrenceId);
  let rec=recommended(e);
  // Keep the minor cadence together until a written seventh or alteration rules it out.
  const map=pattern?.strategies.find(s=>s.id==='tonal-map');
  if(map?.collection==='Harmonic minor'&&e.chord?.supported&&!e.chord.alt&&
    e.chord.chordTones.every(t=>has(map.notes,t.pc))&&(!e.chord.bass||has(map.notes,harmonyPitch(e.chord.bass)))){
   rec={...map,type:'scale',name:map.collection};
  }
  return {e,rec,pattern};
 });
 for(let i=list.length-1;i>=0;i--){
  const row=list[i],{e,rec}=row,after=list[i+1];
  const next=after?.e.displaySymbol===e.displaySymbol&&after?after.next:after?.e;
  Object.assign(row,{next,land:landing(e.chord,next?.chord)});
  const pinned=pins?.[e.eventId];
  const pick=pinned&&rec?choices(row).find(o=>o.id===pinned):null;
  row.pick=pick||rec;row.pinned=!!pick;
  row.end=after&&pitchSet(row.pick)===pitchSet(after.pick)?after.end:i;
  row.change=list[row.end+1]?.pick;
  row.until=list[row.end+1]?.e;
  row.bars=list[row.end].e.visit-e.visit;

  if(row.pattern&&next){
   const j=row.pattern.members.findIndex(m=>m.occurrenceId===next.occurrenceId);
   if(j>=0&&j===row.pattern.members.length-2)row.finish=analysis.byOccurrence[row.pattern.members[j+1].occurrenceId]?.displaySymbol;
  }
  lookup.set(e.occurrenceId,row);
 }
 return lookup;
}
export function choices({e,rec,next,land}){
 if(!rec)return [];
 const c=e.chord,n=next?.chord,items=[],root=c.root;
 const add=(o,group,sound,use,difficulty='intermediate',rules=['H11'])=>{
  if(items.some(x=>x.id===o.id))return;
  items.push({root,rules,...o,group,sound,use,difficulty});
 };
 const scale=o=>{
  const id=o.id,subset=/Pentatonic|blues/i.test(id);
  const missing=c.chordTones.filter(t=>!has(o.notes,t.pc)&&(!subset||c.explicit.includes(t.degree)));
  const blueAgainstMajor=(id==='blues'||id==='minorPentatonic'||id==='majorBlues')&&c.degrees.includes('3');
  const clash=missing.length||c.sus&&has(o.notes,(c.pc+4)%12)||c.alt&&!['halfWhole','altered'].includes(id);
  const outside=clash||['halfWhole','wholeTone','altered'].includes(id);
  const basic=o===rec||['dorian','mixolydian','ionian','aeolian','locrian','minorPentatonic','majorPentatonic'].includes(id);
  const group=outside||blueAgainstMajor&&id==='minorPentatonic'?2:subset?3:o===rec||pitchSet(rec)===pitchSet(o)?0:1;
  let use=clash?'Conflicts with '+(missing.map(t=>t.note+' ('+t.degree+')').join(', ')||'the written suspension or altered tensions')+'. Pass briefly or change the voicing.':
   id==='bebop'?'Use the natural seventh as a passing eighth note.':
   blueAgainstMajor?'Outside color. The minor third rubs against the written major third. Slide up to '+degreeNote(root,'3')+'.':
   id==='lydianDominant'?'Lean on the raised fourth over a substitute or a dominant that stays in place.':
   id==='wholeTone'?'Let the raised fifth move down into the next chord.':
   id==='altered'?'Use the lowered and raised ninth to build tension just before the change.':
   id==='halfWhole'?'Alternate half and whole steps into a chord tone.':
   id==='locrian2'?'Use the natural second to soften the flat second of Locrian.':
   id==='lydian'?'Let the raised fourth ring if the melody leaves room.':
   id==='blues'?'Slide through the flat fifth into the fifth.':
   group===0?'Keep the chord tones on strong beats.':'Use the changed notes briefly where the melody leaves room.';
  if(!clash&&id==='aeolian'&&e.interpretation.function==='predominant')use+=' Its flat sixth can rub against the next dominant. Move it down to the fifth.';
  if(!clash&&id==='mixolydian'&&n?.minor)use+=' Its natural ninth sounds brighter than the minor arrival.';
  if(!clash&&id==='phrygianDominant'&&n?.supported&&!n.minor)use+=' The flat ninth and flat thirteenth darken a major arrival.';
  if(!clash&&id==='phrygian'&&e.interpretation.function==='predominant')use+=' The flat second departs from the usual ii–V sound.';
  add(o,group,character[id]||character[o.collection]||character[o.name.toLowerCase()]||'Connected phrase color',use,outside?'advanced':basic?'basic':'intermediate');
 };
 if(rec.type!=='arpeggio')scale(rec);
 for(const o of e.materialOptions)if(o.type!=='arpeggio')scale(o);
 for(const id of scales[c.family==='major-triad'?'major':c.family]||[]){
  if(items.some(o=>o.id===id))continue;
  scale({id,name:names[id],notes:tones(root,MATERIALS[id]||extra[id]),type:'scale'});
 }
 const chordNotes=c.chordTones.filter(t=>role(t,c)==='chord');
 add({id:'arpeggio',name:'Chord-tone arpeggio',notes:chordNotes},4,'Clear harmony','Play up from the root, then descend.','basic',['H16']);
 const extensions=[2,4,6].map(d=>rec.notes.find(t=>degreeOf(t.note,root).number===d)).filter(Boolean);
 if(extensions.length===3){
  const notes=extensions.map(t=>relative(t.note,root)).map(t=>({...t,degree:t.degree.replace(/\d+$/,d=>String(+d+7))}));
  add({id:'extensions',name:'Extension arpeggio',notes},4,'Air above the chord','Pass through marked notes between strong beats.','intermediate',['H16']);
 }
 for(const t of rec.notes){
  const triad=['3','b3'].map(third=>tones(t.note,['1',third,'5'])).find(ns=>ns.every(x=>has(rec.notes,x.pc))&&ns.filter(x=>role(x,c)==='scale').length>=2);
  if(triad){add({id:'upper',name:'Upper triad · '+t.note+(triad[1].degree==='3'?' major':' minor'),notes:triad.map(x=>relative(x.note,root))},4,'Bright upper voices','Play this triad above the bass.','advanced',['H16']);break;}
 }
 if(land){
  const {from,to}=land,low=relative(degreeNote(to.note,'7'),root),high=relative(degreeNote(to.note,'2'),root),target=relative(to.note,root);
  add({id:'guides',sourceMaterialId:'guide-lines',name:'Guide tones',notes:[from,target],arrival:1},4,'A smooth connection','Hold each note for two beats.','basic',['H12']);
  add({id:'approach',name:'Chromatic approach',notes:[low,target],arrival:1},5,'A close pickup','Start a half step below the landing note.','basic',['H13']);
  add({id:'enclose',sourceMaterialId:'Chromatic enclosure',name:'Enclosure',notes:[high,low,target],arrival:2},5,'A circling pickup','Play above, then below, then land.','intermediate',['H13']);
  for(const o of e.melodicSuggestions)if(o.id!=='Chromatic enclosure')add({...o,notes:[...o.notes,target],arrival:o.notes.length},5,'Brief outside motion',o.why.text,'advanced');
  const sub=(id,label,r,key,scaleId,rule,lead)=>{
   const chord=teachingChord(r+key);
   if(chord.pc===c.pc&&chord.dominant===c.dominant)return;
   const ns=tones(r,MATERIALS[scaleId]);
   add({id,root:r,name:label+' · '+(lead?lead.symbol+' → ':'')+chord.symbol+' · '+names[scaleId],notes:ns,chord,lead,sourceMaterialId:id,scaleId},6,'A different pull into '+n.symbol,'Changes the harmony. Have the band follow or imply the change in your line.','advanced',[rule]);
  };
  if(c.dominant&&(c.pc-n.pc+12)%12===7)sub('tritone','Tritone substitution',degreeNote(n.root,'b2'),'7','lydianDominant','H05');
  if(['major','major-triad'].includes(n.family))sub('backdoor','Backdoor ii–V',degreeNote(n.root,'b7'),'7','lydianDominant','H05',teachingChord(degreeNote(n.root,'4')+'-7'));
  sub('dominant',n.pc===harmonyPitch(e.interpretation.globalKey.replace('-',''))?'V of next chord':'Secondary dominant',degreeNote(n.root,'5'),'7',n.minor?'phrygianDominant':'mixolydian','H04');
  if(n.dominant)sub('ii','Related ii',degreeNote(n.root,'5'),'-7','dorian','H03');
 }
 return items;
}
