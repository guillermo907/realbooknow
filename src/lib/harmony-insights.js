import {measureTiming} from './measure-timing.js';
import {buildPlan} from './plan.js';
import {parseChart} from './parser.js';
import {mod,transposeChord} from './chords.js';
import {harmonyPitch as pitch,teachingChord,keyInfo,degreeOf,shiftedKey,tones,degreeNote,MATERIALS,MATERIAL_NAMES} from './harmony-theory.js';
import {detectHarmonyProgressions,sharedTonality} from './harmony-progressions.js';

export const HARMONY_VERSION=7;
const cache=new Map(),MAX_CACHE=3,MAX_CACHED_WEIGHT=2000,MAX_EVENTS=16000;
const msg=(text,params={})=>({text,params});
const rootDistance=(a,b)=>a&&b?mod(a.pc-b.pc):null;
const minor=c=>c&&['minor','minor-major','half-diminished'].includes(c.family);
const tonicQuality=c=>c&&['major','major-triad','minor','minor-major'].includes(c.family);
const roman=(c,key)=>{const d=degreeOf(c.root,key);let r=d.text;if(minor(c)||c.dim)r=r.toLowerCase();return r+(c.half?'ø7':c.dim?'°'+(c.degrees.includes('bb7')?'7':''):c.major?'maj7':c.degrees.includes('b7')?'7':c.sus?'sus':'');};
const rules=(...ids)=>[...new Set(ids)];

// Look through a repeated ii–V or a change in dominant tension, never
// through a rest. The immediate next chord still drives voice leading.
function cadenceTarget(events,index,context){
 const v=events[index]?.chord;
 if(!v?.dominant)return null;
 let cursor=context.next[index];
 for(let pass=0;pass<8;pass++){
  const c=events[cursor]?.chord;
  if(!c?.supported)return null;
  if([1,7].includes(rootDistance(v,c)))return c;
  if(c.dominant&&c.pc===v.pc){cursor=context.next[cursor];continue;}
  const next=context.next[cursor],repeat=events[next]?.chord;
  // A dominant may turn into the related ii before its target V arrives.
  if(c.minor&&c.pc===v.pc&&repeat?.supported&&repeat.dominant&&rootDistance(v,repeat)===7)return repeat;
  if(minor(c)&&[1,7].includes(rootDistance(c,v))&&repeat?.supported&&repeat.dominant&&repeat.pc===v.pc){
   cursor=context.next[next];continue;
  }
  return null;
 }
 return null;
}

function interpretation(events,i,key,style,context){
 const e=events[i],c=e.chord,k=keyInfo(key),globalDegree=c?.supported?roman(c,key):null;
 const base={globalKey:key,localKey:null,globalDegree,label:'Unsupported',function:'unsupported',confidence:'unsupported',evidence:[],alternatives:[],rules:['H01','H15']};
 if(!c?.supported){base.why=msg(e.type==='nc'?'N.C. suspends the harmony; no chord-scale recommendation is inferred.':'This symbol is not supported by the teaching engine.');return base;}
 // Do not bridge N.C. A held/rearticulated chord is one harmonic span for function.
 const ni=context.next[i],pi=context.previous[i];
 const n=events[ni]?.chord,p=events[pi]?.chord;
 const d=mod(c.pc-pitch(k.root)),nextToTonic=n?.pc===pitch(k.root)&&tonicQuality(n);
 const set=(fn,label,why,confidence='supported',localKey=null,ids=['H02'])=>({...base,function:fn,label,why:msg(why),confidence,localKey,rules:rules(...base.rules,...ids),evidence:[]});
 let a;
 const target=c.dominant?cadenceTarget(events,i,context):n?.dominant&&minor(c)?cadenceTarget(events,ni,context):null;
 const localTarget=target&&target.root+(minor(target)?'-':'');
 const appliedDegree=target&&roman(target,key).replace(/maj7|ø7|7|sus/g,'');
 if(c.dominant&&target&&target!==n&&rootDistance(c,target)===7){
  const home=target.pc===pitch(k.root);
  a=set(home?'dominant':'secondary-dominant','V7'+(home?'':'/'+appliedDegree),'The resolution is delayed. Follow the third and seventh of the dominant toward the eventual arrival.','plausible',localTarget,['H03','H04','H12']);
 }else if(c.dominant&&n?.supported&&rootDistance(c,n)===7){
  const isGlobal=n.pc===pitch(k.root),target=roman(n,key).replace(/maj7|ø7|7|sus/g,''),suffix=c.quality.replace(/^7/,'');
  a=set(isGlobal?'dominant':'secondary-dominant',isGlobal?'V7'+suffix:'V7'+suffix+'/'+target,'The dominant root falls a fifth to the next harmony. Its third and seventh can resolve into the target chord.','supported',n.root+(minor(n)?'-':''),['H03','H04','H12']);
  if(n.dominant){a.function='dominant-chain';a.why=msg('Successive dominant chords move by descending fifths; this chord points to the next dominant rather than establishing a new tonic.');}
 }else if(minor(c)&&n?.dominant&&target?.dominant&&rootDistance(c,target)===7&&rootDistance(n,target)===1){
  a=set('predominant',c.half?'iiø7':'ii7','A substitute dominant approaches V from a semitone above. Hear the underlying ii–V motion.','plausible',degreeNote(target.root,'4'),['H03','H05','H12']);
 }else if(minor(c)&&n?.dominant&&target&&rootDistance(c,target)===2){
  a=set('predominant',c.half?'iiø7':'ii7',rootDistance(n,target)===1?
   'The predominant leads through a substitute dominant a semitone above the tonic. Hear the descending bass and the voice-leading into the arrival.':
   'The minor-type chord leads to a dominant and then a local tonic: a ii–V–I cadence.','supported',localTarget,['H03','H12']);
 }else if(minor(c)&&n?.supported&&n.dominant&&rootDistance(n,c)===5&&d===2){
  a=set('predominant',c.half?'iiø7':'ii7','This chord is the diatonic second-degree predominant in the declared key; a following dominant would strengthen the reading.','supported',key,['H03']);
 }else if(c.dominant&&target&&rootDistance(c,target)===1){
  a=set('tritone-substitution','subV7'+(target.pc===pitch(k.root)?'':'/'+appliedDegree),'A dominant a semitone above its target can substitute for the dominant a fifth above that target. Follow the descending bass and shared tritone.',p?.supported&&minor(p)&&rootDistance(p,target)===2?'supported':'plausible',localTarget,['H05','H12']);
 }else if(c.dominant&&nextToTonic&&d===10){
  a=set('backdoor','bVII7 → I','The flat-seventh dominant moves up a whole step to the tonic. This is a backdoor reading, strengthened by a preceding minor iv chord.','plausible',key,['H05']);
  if(p?.minor&&rootDistance(p,{pc:pitch(k.root)})===5)a.confidence='supported';
 }else if(c.dim){
  const ascending=n?.supported&&rootDistance(n,c)===1;
  const shared=n?.supported&&c.chordTones.some(t=>t.pc===n.pc);
  a=set(ascending?'leading-tone-diminished':shared?'common-tone-diminished':'diminished',ascending?'vii°/target':shared?'Common-tone °':'Diminished',ascending?'The diminished root rises by semitone into the next chord; treat it as a leading-tone approach.':shared?'Shared tones with the next harmony suggest a common-tone diminished interpretation. Several functional readings remain possible.':'The diminished sonority is clear, but its harmonic role is not established by the available neighbors.',ascending?'supported':'tentative',ascending?n.root+(minor(n)?'-':''):null,['H08']);
 }else if(c.sus){
  a=set('suspended',globalDegree,'The suspension is a defining tone. Keep it audible; the chord symbol does not authorize replacing it with a major third.','supported',null,['H09']);
 }else if(p?.supported&&p.dominant&&[7,1].includes(rootDistance(p,c))&&tonicQuality(c)){
  a=set('tonic',c.pc===pitch(k.root)?globalDegree:'Local '+(minor(c)?'i':'I'),'The preceding dominant resolves here, supporting a local tonic arrival. A local cadence alone does not prove a lasting modulation.','supported',c.root+(minor(c)?'-':''),['H03']);
 }else if(/blues/i.test(style)&&c.dominant&&[0,5,7].includes(d)){
  a=set('blues',d===0?'I7':d===5?'IV7':'V7','In this declared blues setting, dominant quality can be a tonic or subdominant color rather than a demand to resolve by fifth.','plausible',key,['H07']);
 }else if(c.minor&&(/modal/i.test(style)||((context.counts[c.pc]||0)>=3&&!context.dominantTargets.has(c.pc)))){
  a=set('modal-minor','Modal minor','Sustained or recurring minor harmony without a confirming cadence suggests a modal center. The sixth degree remains a color choice until melody or voicing clarifies it.','plausible',c.root+'-',['H06']);
 }else if(d===0&&tonicQuality(c))a=set('tonic',globalDegree,'The chord agrees with the declared tonic. Neighboring cadences strengthen this reading; the key declaration alone is not proof.','plausible',key);
 else if((!k.minor&&d===2&&c.minor)||(k.minor&&d===2&&c.half))a=set('predominant',globalDegree,'This chord is the diatonic second-degree predominant in the declared key; a following dominant would strengthen the reading.','plausible',key,['H02','H03']);
 else if(c.dominant&&d===7)a=set('dominant',globalDegree,'This is the dominant of the declared key, but the expected tonic resolution is not confirmed at this occurrence.','plausible',key,['H02','H03']);
 else if((d===5&&!c.dominant&&tonicQuality(c)&&(k.minor||!c.minor))||([4,9].includes(d)&&c.minor&&!k.minor)||(d===3&&c.major&&k.minor))a=set(d===5?'predominant':'tonic-relative',globalDegree,'The chord belongs to the declared key family. Its exact phrase role depends on the surrounding motion.','plausible',key);
 else if(!k.minor&&((d===5&&c.minor)||([3,8,10].includes(d)&&c.major)))a=set('modal-interchange',globalDegree,'This harmony is compatible with borrowing from the parallel minor. Borrowing is a plausible color reading, not evidence of a complete key change.','plausible',key,['H06']);
 if(!a)a=set('unresolved',globalDegree,'The available context does not establish a functional reading. Start with the written chord tones; scale choices remain provisional.','tentative',null,['H15']);
 if(/blues/i.test(style)&&c.dominant&&[0,5].includes(d)){
  const other=a;a=set('blues',d===0?'I7':'IV7','In this declared blues setting, dominant quality can be a tonic or subdominant color rather than a demand to resolve by fifth.','plausible',key,['H07']);
  if(['secondary-dominant','dominant-chain'].includes(other.function))a.alternatives.push(other.why);
 }
 if(a.function==='modal-minor')a.alternatives.push(msg('A functional minor reading remains possible if a later dominant confirms a cadence.'));
 if(c.dominant&&a.function==='unresolved')a.alternatives.push(msg('This may be a nonfunctional dominant color, a delayed resolution, or part of a sequence.'));
 if(c.bass)a.evidence.push(msg('The slash note is the written bass, not a replacement harmonic root: {0}.',{0:c.bass}));
 if(c.bass&&p?.bass===c.bass&&p.pc!==c.pc){a.evidence.push(msg('A repeated slash bass under changing roots suggests a pedal.'));a.rules.push('H10');}
 if(e.phraseStart)a.evidence.push(msg('This occurrence begins a section or a new form pass.'));
 if(e.duration<2)a.evidence.push(msg('This is a short event: prioritize guide tones and a clear arrival over a complete scale.'));
 for(let first=Math.max(0,i-3);first<=i;first++){
  const group=events.slice(first,first+4);if(group.length===4&&group.every((x,j)=>x.chord?.supported&&mod(x.chord.pc-pitch(k.root))===[0,9,2,7][j])){a.evidence.push(msg('This passage follows a I–VI–ii–V turnaround; the sixth-degree dominant can tonicize ii.'));break;}
 }
 if(e.type==='hold')a.evidence.push(msg('The hold carries the preceding sounding harmony.'));
 a.nextIndex=ni<events.length?ni:null;return a;
}

function resolution(c,n){
 if(!c?.supported||!n?.supported)return [];
 const candidates=[...c.guideTones,...c.chordTones.filter(t=>c.explicit.includes(t.degree))];
 return candidates.flatMap(from=>{
  const priority={'1':0,b3:1,'3':1,b7:2,'7':2,'5':3};
  const ranked=n.chordTones.map(to=>({from:from.note,to:to.note,fromDegree:from.degree,toDegree:to.degree,semitones:mod(to.pc-from.pc+6)-6})).filter(x=>Math.abs(x.semitones)<=2).sort((a,b)=>Math.abs(a.semitones)-Math.abs(b.semitones)||(priority[a.toDegree]??4)-(priority[b.toDegree]??4)||(a.to<b.to?-1:a.to>b.to?1:0));
  return ranked.slice(0,1);
 }).filter((x,i,all)=>all.findIndex(y=>y.from===x.from&&y.to===x.to)===i);
}

function playingOptions(c,a,n){
 if(!c?.supported)return [];
 const targets=resolution(c,n),options=[];
 const make=(id,degrees,type,fit='direct',tension='settled',difficulty='basic',why='These notes state the written harmony clearly.',qualification=null)=>({id,type,name:id==='arpeggio'?'Chord-tone arpeggio':MATERIAL_NAMES[id]||id,root:c.root,notes:tones(c.root,degrees),fit,tension,difficulty,why:msg(why),qualification:qualification?msg(qualification):null,targets,rules:rules('H11','H12',...(c.dominant?['H18']:[]),...(id==='arpeggio'||type==='pentatonic'?['H16']:[]),...(['halfWhole','wholeHalf'].includes(id)?['H08']:[]),...(id==='susPentatonic'?['H09']:[]),...(id==='blues'?['H07']:[]))});
 options.push(make('arpeggio',c.degrees,'arpeggio'));
 const add=(id,fit='direct',tension='color',difficulty='intermediate',qualification=null)=>{
  const degrees=MATERIALS[id],notes=tones(c.root,degrees),pcs=notes.map(t=>t.pc);
  // Arpeggios/pentatonics may be useful subsets. A full scale must retain the
  // written defining tones and explicit alterations; a missing fifth is conditional.
  if(c.sus&&!c.degrees.includes('3')&&notes.some(t=>t.degree==='3'))return;
  const missing=c.chordTones.filter(t=>!pcs.includes(t.pc));
  const subset=id.includes('Pentatonic')||id==='blues';
  if(!subset&&missing.some(t=>t.degree!=='5'))return;
  if(subset&&c.explicit.some(d=>!pcs.includes(pitch(degreeNote(c.root,d)))))return;
  if(c.alt&&id!=='altered'&&id!=='halfWhole')return;
  if(id==='halfWhole'&&c.explicit.includes('b13'))return;
  if(id==='altered'&&c.degrees.includes('13'))return;
  if(missing.some(t=>t.degree==='5')&&!subset){fit='conditional';qualification='This material omits the natural fifth and introduces altered fifth colors. Use only when the accompaniment can omit or revoice its fifth; check any melody.';}
  const why= id==='mixolydian'?'This is the basic unaltered dominant collection: major third, flat seventh, natural ninth and thirteenth. Match written tensions and aim for the following chord tones.':id==='phrygianDominant'?(minor(n)?(c.explicit.includes('b9')?'The harmonic-minor dominant collection includes the written flat ninth and major third, supporting a resolution to minor.':'This minor-resolution color adds a flat ninth and flat thirteenth to the dominant sound. These tensions are optional when not written; check melody and accompaniment.'):'This dominant collection contains a flat ninth and flat thirteenth. These are specific tension colors, not proof of a minor target or a key change.'):id==='halfWhole'?'This dominant diminished collection contains the major third, flat seventh, flat ninth, sharp ninth, natural fifth and thirteenth. It is a tense inside dominant color.':id==='altered'?'Altered dominant tensions can intensify the pull to the next chord. They are not automatically outside; compatibility depends on the written alterations and voicing.':id==='lydian'?'Raise the fourth to a sharp fourth / sharp eleventh for a brighter major color. Confirm that the melody and accompaniment allow it.':id==='ionian'?'This is the diatonic major collection for a tonic major chord. Treat the fourth as a moving or resolved color when it rubs against the major third.':id==='susPentatonic'?'This subset preserves the suspension and avoids imposing a major third.':subset?'This is a melodic subset, not a replacement for every chord tone. Hear the omitted defining tones in the accompaniment.':'This collection supports the interpreted function while retaining the written defining tones. Melody and voicing still determine which colors to emphasize.';
  const option=make(id,degrees,subset&&id!=='blues'?'pentatonic':'scale',fit,tension,difficulty,id==='ionian'&&a.function!=='tonic'?'This collection supports the interpreted function while retaining the written defining tones. Melody and voicing still determine which colors to emphasize.':why,qualification);
  if(a.function==='unresolved'&&option.fit==='direct')option.fit='conditional';
  options.push(option);
 };
 const modal=a.function==='modal-minor',d=degreeOf(c.root,a.globalKey),minorKey=keyInfo(a.globalKey).minor;
 if(c.family==='major'||c.family==='major-triad'){
  if(c.explicit.includes('#5'))add('lydianAugmented');
  if(d.number===4&&!d.alter&&!minorKey){add('lydian');add('ionian','conditional','color','intermediate','The natural fourth may conflict with the major third or the local key. Use it as a moving tone and check the melody.');}
  else{add('ionian');add('lydian','alternative','bright','intermediate','The sharp eleventh changes the diatonic fourth; confirm melody and accompaniment.');}
  add('majorPentatonic','direct','settled','basic');
 }else if(c.family==='minor'){
  if(a.function==='tonic'&&keyInfo(a.localKey||a.globalKey).minor){add('aeolian');add('dorian','alternative');}
  else if(a.function==='predominant'&&a.localKey&&pitch(keyInfo(a.localKey).root)===mod(c.pc-2)){add('dorian');add('aeolian','alternative');}
  else if(!modal&&d.number===3&&!d.alter&&!minorKey){add('phrygian');add('dorian','conditional');}
  else if(!modal&&d.number===6&&!d.alter&&!minorKey){add('aeolian');add('dorian','alternative');}
  else {add('dorian');add('aeolian','alternative');}
  add('minorPentatonic','direct','settled','basic');
 }else if(c.family==='minor-major'){add('melodicMinor');add('harmonicMinor','alternative','tense');}
 else if(c.half){add('locrian');add('locrian2','alternative','bright');}
 else if(c.family==='augmented')add('wholeTone');
 else if(c.dim)add('wholeHalf','direct','tense');
 else if(c.sus){
  if(c.degrees.includes('3'))add('mixolydian');
  else if(c.explicit.includes('b9'))add('susB9');
  else if(c.explicit.includes('b13'))add('susB13');
  else {
   add('susPentatonic','direct','settled','basic');
   if(c.degrees.includes('13'))add('dorian','alternative');
  }
 }
 else if(c.dominant){
  if(c.explicit.includes('b9')){
   if(minor(n)||c.explicit.includes('b13')){add('phrygianDominant','direct','tense');add('halfWhole','alternative','tense','advanced');}
   else{add('halfWhole','direct','tense','advanced');add('phrygianDominant','conditional','tense','intermediate','This adds a flat thirteenth color even though the arrival is not minor. Do not infer a minor target from the flat ninth alone; check melody and accompaniment.');}
   add('altered','advanced','tense','advanced');
  }
  else if(c.alt){add('altered','direct','tense','advanced');}
  else if(c.explicit.includes('b13')){add('mixolydianB6');add('phrygianDominant','alternative');add('altered','advanced','tense','advanced');}
  else if(c.explicit.includes('#5')||c.explicit.includes('b5')&&!c.explicit.includes('#9')){add('wholeTone','direct','tense');add('altered','advanced','tense','advanced');}
  else if(a.function==='tritone-substitution'||a.function==='backdoor'||c.explicit.includes('#11')||c.explicit.includes('b5')){add('lydianDominant');add('mixolydian','alternative');add('altered','advanced','tense','advanced');}
  else{if(minor(n)){add('phrygianDominant','direct','tense');add('mixolydian','alternative');}else{add('mixolydian');if(minorKey)add('phrygianDominant','alternative','tense');}add('halfWhole','advanced','tense','advanced');add('altered','advanced','tense','advanced');}
  if(a.function==='blues')add('blues','conditional','tense','intermediate','The minor third is an expressive blue note against a major third. Resolve or inflect it deliberately; this is not a literal chord-tone match.');
 }
 // Try compatible alternatives before a conditional fit that omits the fifth.
 if(c.dominant&&!c.alt&&!options.some(o=>o.type==='scale'&&o.fit==='direct')){
  for(const id of ['halfWhole','lydianDominant','wholeTone','phrygianDominant','altered']){
   if(!options.some(o=>o.id===id))add(id,'alternative','tense','advanced');
  }
 }
 // Rare composite symbols may have no named mode. Keep every written
 // pitch and fill open degrees from the nearest family without duplicating
 // an altered degree. Do not call the resulting collection a standard mode.
 if(!options.some(o=>o.type==='scale'&&o.id!=='blues'||o.id==='susPentatonic'&&c.chordTones.every(t=>o.notes.some(n=>n.pc===t.pc)))){
  const family=c.sus?'susPentatonic':c.dim?'wholeHalf':c.half?'locrian':c.minor?'dorian':c.dominant?'mixolydian':'ionian';
  const degrees=[...c.degrees],pitches=new Set(c.chordTones.map(t=>t.pc));
  const number=d=>(parseInt(d.replace(/[b#]/g,''),10)-1)%7;
  for(const t of tones(c.root,MATERIALS[family])){
   if(pitches.has(t.pc)||degrees.some(d=>number(d)===number(t.degree)))continue;
   if([1,11].some(delta=>pitches.has(mod(t.pc+delta))))continue;
   degrees.push(t.degree);pitches.add(t.pc);
  }
  degrees.sort((x,y)=>mod(pitch(degreeNote(c.root,x))-c.pc)-mod(pitch(degreeNote(c.root,y))-c.pc));
  const adjusted=make('adjusted',degrees,'scale','conditional','color','intermediate','Keep the written chord tones and use the extra notes only in passing.');
  adjusted.name='Adjusted scale';
  options.push(adjusted);
 }
 const primary=options.find(o=>o.type==='scale')||options[0];
 for(const o of options){o.comparedWith=primary.name;o.added=o.notes.filter(t=>!primary.notes.some(x=>x.pc===t.pc));o.omitted=primary.notes.filter(t=>!o.notes.some(x=>x.pc===t.pc));o.colors=o.notes.filter(t=>!c.chordTones.some(x=>x.pc===t.pc));}
 if(n?.supported&&targets.length){
  const target=n.chordTones.find(t=>['3','b3','1'].includes(t.degree))||n.chordTones[0],upper=degreeNote(target.note,'2'),lower=degreeNote(target.note,'7');
  const relative=(note,role)=>{const d=degreeOf(note,c.root);return {note,role,degree:(d.alter<0?'b'.repeat(-d.alter):'#'.repeat(d.alter))+d.number,pc:pitch(note)};};
  options.push({...make('Chromatic enclosure',['1'],'chromatic device','advanced','brief tension','intermediate','Approach a following chord tone from above and a semitone below, then land on the target as the chord arrives.'),root:c.root,notes:[relative(upper,'upper neighbor'),relative(lower,'lower neighbor'),relative(target.note,'target')],targets:[{from:lower,to:target.note}],reentry:msg('Land on {0} when the next chord arrives.',{0:target.note}),rules:['H12','H13']});
  const outsideRoot=degreeNote(c.root,'b2');
  options.push({...make('Semitone side-slip',c.degrees.slice(0,4),'chromatic device','outside','outside','advanced','Move a short chord-tone fragment up a semitone, then return explicitly to the next chord. Keep the displacement brief.'),root:outsideRoot,notes:tones(outsideRoot,c.degrees.slice(0,4)),targets,reentry:msg('Return to {0} on the next chord; do not sustain the displaced collection.',{0:target.note}),qualification:msg('An intentional outside device, not a scale fit for the current chord. Use only with a clear rhythmic arrival.'),rules:['H13']});
 }
 const fitOrder={direct:0,alternative:1,conditional:2,advanced:3,outside:4};
 return options.sort((x,y)=>fitOrder[x.fit]-fitOrder[y.fit]).map((o,i)=>({...o,rank:i+1}));
}

function freeze(value){if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.freeze(value);for(const x of Object.values(value))freeze(x);}return value;}
// Read every printed change even when a form jump omits an ending or a
// malformed navigation sign blocks playback. Never feed these visits to audio.
function writtenVisits(parsed,song){
 let meter=song.meter||[4,4];
 const history=[];
 return parsed.measures.flatMap((measure,index)=>{
  meter=measure.meter||meter;
  const beats=meter[0]*4/meter[1],rep=measure.events.find(e=>e.type.startsWith('repeat'));
  const events=rep?(rep.type==='repeat2'?history.at(-2):null)||history.at(-1)||[]:measure.events;
  if(!events.length)return [];
  history.push(events);
  return [{index,measure,chorus:0,events:measureTiming({...measure,events},meter).map(e=>({...e,beat:e.startFraction*beats,duration:e.durationFraction*beats}))}];
 });
}

export function analyzeHarmony(song,{writtenOnly=false,displayTranspose=0,spelling='auto',choruses=1,range=null,start=0}={}){
 const cacheKey=JSON.stringify([HARMONY_VERSION,writtenOnly,song.chart,song.key,song.meter,song.style,displayTranspose,spelling,choruses,range,start]);
 if(cache.has(cacheKey)){const hit=cache.get(cacheKey);cache.delete(cacheKey);cache.set(cacheKey,hit);return hit;}
 const key=shiftedKey(song.key||'C',displayTranspose,spelling),events=[],byEvent={},byOccurrence={},chordCache=new Map(),optionCache=new Map();let error=null;
 const parsed=parseChart(song.chart);let plan=[];
 try{plan=writtenOnly?writtenVisits(parsed,song):buildPlan(song,{choruses,range,start});}catch(e){error=e.message;}
 let last=null;
 for(const [barIndex,v] of plan.entries()){
  if(barIndex===0)last=v.priorSymbol;
  for(const [j,event] of v.events.entries()){
   if(events.length>=MAX_EVENTS){error='Harmony analysis exceeds the first-version event limit.';break;}
   if(event.type==='nc')last=null;else if(event.symbol){
    const bass=/^W\/([A-G][#b]?)$/.exec(event.symbol);
    last=bass&&last&&!last.startsWith('W/')?last.split('/')[0]+'/'+bass[1]:event.symbol;
   }
   const id=`m${v.index}:e${j}`,barId=(writtenOnly?'score:':'')+`${barIndex}:${v.index}:${v.chorus}`,occurrenceId=`${barId}:e${j}`;
   if(last&&!chordCache.has(last))chordCache.set(last,teachingChord(last,song.key||'C',displayTranspose,spelling));const chord=last?chordCache.get(last):null;
   events.push({eventId:id,occurrenceId,barId,measure:v.index,eventIndex:j,chorus:v.chorus,visit:barIndex,type:event.type,symbol:last,displaySymbol:last?transposeChord(last,displayTranspose,song.key||'C',spelling):null,chord,beat:event.beat,duration:event.duration,startFraction:event.startFraction,durationFraction:event.durationFraction,phraseStart:j===0&&(barIndex===0||!!v.measure.section||plan[barIndex-1].index!==v.index-1||plan[barIndex-1].chorus!==v.chorus),writtenAlternate:event.alternate||null,repeatedMeasure:parsed.measures[v.index]?.events.some(e=>e.type.startsWith('repeat'))});
  }
  if(events.length>=MAX_EVENTS){if(barIndex<plan.length-1)error='Harmony analysis exceeds the first-version event limit.';break;}
 }
 const context={next:[],previous:[],counts:{},dominantTargets:new Set()};
 for(let i=events.length-1;i>=0;i--)context.next[i]=i+1<events.length&&events[i].chord?.symbol===events[i+1].chord?.symbol?context.next[i+1]:i+1;
 for(let i=0;i<events.length;i++){context.previous[i]=i>0&&events[i].chord?.symbol===events[i-1].chord?.symbol?context.previous[i-1]:i-1;const c=events[i].chord;if(c?.supported){context.counts[c.pc]=(context.counts[c.pc]||0)+1;if(c.dominant){context.dominantTargets.add(mod(c.pc-7));const next=events[context.next[i]]?.chord;if(next?.supported&&rootDistance(c,next)===1)context.dominantTargets.add(next.pc);}}}
 for(const [i,event] of events.entries()){
  const a=interpretation(events,i,key,song.style||'',context),n=a.nextIndex==null?null:events[a.nextIndex]?.chord,optionKey=JSON.stringify([event.chord?.symbol,a.function,a.globalKey,a.localKey,n?.symbol]);
  if(!optionCache.has(optionKey))optionCache.set(optionKey,playingOptions(event.chord,a,n));
  const insight={...event,interpretation:a,options:optionCache.get(optionKey),resolution:resolution(event.chord,n),nextChord:n?.symbol||null,assumptions:[msg('No melody or performed voicing is available. Check these suggestions against what you hear.')],validation:'Computed interpretation; fixtures checked in code review, not independently expert-certified.',rules:rules(...a.rules,'H14','H15')};
  insight.availableColors=insight.options.filter(o=>['direct','alternative'].includes(o.fit)).flatMap(o=>o.colors||[]).filter((t,j,all)=>all.findIndex(x=>x.pc===t.pc)===j);
  insight.materialOptions=insight.options.filter(o=>['scale','arpeggio','pentatonic'].includes(o.type));
  insight.melodicSuggestions=insight.options.filter(o=>!['scale','arpeggio','pentatonic'].includes(o.type));
  if(event.writtenAlternate)insight.assumptions.push(msg('A written alternate chord is present; this analysis follows the main chord used by playback.'));
  if(event.repeatedMeasure)insight.assumptions.push(msg('The repeat sign uses the harmony carried by the playback planner on this pass.'));
  if(event.chord?.bass)insight.assumptions.push(msg('Keep the slash bass in mind when choosing register and spacing.'));
  (byEvent[event.eventId]??=[]).push(insight);byOccurrence[event.occurrenceId]=insight;
 }
 const analyzedEvents=Object.values(byOccurrence);
 const sharedTonalityGroups=sharedTonality(analyzedEvents);
 const missing=!writtenOnly&&!range&&!start&&events.length<MAX_EVENTS&&parsed.measures.some((m,i)=>m.events.length&&!byEvent['m'+i+':e0']);
 const written=missing?analyzeHarmony(song,{displayTranspose,spelling,writtenOnly:true}):null;
 const result=freeze({written,sharedTonalityGroups,version:HARMONY_VERSION,key,events:analyzedEvents,byEvent,byOccurrence,...detectHarmonyProgressions(analyzedEvents),warnings:parsed.warnings,error,sourceKey:song.key||'C'});
 // Count retained musical structures, not just cache entries: six large form
 // graphs should not stay alive after a player tries several transpositions.
 const weight=value=>(value.written?weight(value.written):0)+value.events.length+value.progressions.length*6+(value.sharedTonalityGroups?.length||0)*2;
 if(weight(result)<=MAX_CACHED_WEIGHT){
  cache.set(cacheKey,result);
  let total=[...cache.values()].reduce((sum,value)=>sum+weight(value),0);
  while(cache.size>MAX_CACHE||total>MAX_CACHED_WEIGHT){const oldest=cache.keys().next().value;total-=weight(cache.get(oldest));cache.delete(oldest);}
 }
 return result;
}
export function clearHarmonyCache(){cache.clear();}

export function selectHarmonyOccurrence(occurrences,snapshot){
 if(!occurrences?.length)return null;
 const current=Number(String(snapshot?.barId||'').split(':')[0]);
 return occurrences.find(x=>x.barId===snapshot?.barId)||occurrences.find(x=>x.chorus===snapshot?.chorus&&x.visit>=current)||occurrences[0];
}

// Popovers live outside the scaled paper. Select a physical viewport segment;
// never place a card across the gap/hinge. Pure geometry is fixture-testable.
export function insightPosition(anchor,width,height,viewport,segments=[]){
 const screen={left:viewport.left||0,top:viewport.top||0,width:viewport.width,height:viewport.height};
 const regions=(segments.length?segments:[screen]).map(r=>{const left=Math.max(r.left,screen.left),top=Math.max(r.top,screen.top),right=Math.min(r.left+r.width,screen.left+screen.width),bottom=Math.min(r.top+r.height,screen.top+screen.height);return {left,top,width:Math.max(0,right-left),height:Math.max(0,bottom-top)};}).filter(r=>r.width>32&&r.height>32);
 const cx=anchor.left+anchor.width/2,cy=anchor.top+anchor.height/2;
 const region=regions.find(r=>cx>=r.left&&cx<=r.left+r.width&&cy>=r.top&&cy<=r.top+r.height)||regions.sort((a,b)=>Math.abs(a.left+a.width/2-cx)-Math.abs(b.left+b.width/2-cx))[0]||screen;
 const w=Math.min(width,region.width-24),h=Math.min(height,region.height-24),left=Math.max(region.left+12,Math.min(anchor.left,region.left+region.width-w-12));
 const below=anchor.top+anchor.height+8,top=below+h<=region.top+region.height-12?below:Math.max(region.top+12,Math.min(anchor.top-h-8,region.top+region.height-h-12));
 return {left,top,width:w,maxHeight:region.height-24};
}
