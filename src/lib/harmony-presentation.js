import {chordDisplay} from './chords.js';
import {contrast,safeColor} from '../store/themes.js';
import {themeSearchColors} from './search-colors.js';
import {harmonyPitch,keyInfo,MATERIALS,tones} from './harmony-theory.js';
import {chordScaleSummary} from './harmony-learning.js';

function blend(a,b,amount){
 const channels=hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16));
 const x=channels(a),y=channels(b);
 return '#'+x.map((n,i)=>Math.round(n*(1-amount)+y[i]*amount).toString(16).padStart(2,'0')).join('');
}

export function harmonyCardColors(theme,background=blend(theme.surface,theme.section,.18)){
 const text=safeColor(theme.text||theme.chord,background);
 const colors={'--surface':background,'--text':text,'--chord':safeColor(theme.chord,background),'--muted':safeColor(theme.muted||theme.chord,background)};
 for(const name of ['accent','section','highlight'])colors['--'+name]=safeColor(theme[name],background);
 colors['--border']=blend(background,text,.18);colors['--border-strong']=blend(background,text,.35);
 colors['--hover']=blend(background,colors['--accent'],.1);colors['--accent-soft']=blend(background,colors['--accent'],.12);
 return colors;
}

// Light Keycenter surfaces use the paper itself, without the section tint.
export function keycenterCardColors(theme){
 const light=contrast(theme.surface,'#000000')>contrast(theme.surface,'#ffffff');
 return harmonyCardColors(theme,light?theme.surface:undefined);
}

// Colors around the circle come from the same vivid palette as the mixer.
export function keycenterPalette(theme,surface){
 const palette=themeSearchColors(theme);
 const bands=['one','two','three','four'].map((tone,i)=>
  palette['--search-band-'+tone]||[theme.highlight,theme.accent,theme.bg,theme.section][i]);
 return Array.from({length:12},(_,i)=>{
  const band=Math.floor(i/3);
  const fill=blend(bands[band],bands[(band+1)%bands.length],(i%3)/3);
  return {fill,stroke:safeColor(fill,surface,3),
   ink:contrast('#ffffff',fill)>=contrast('#000000',fill)?'#ffffff':'#000000'};
 });
}

// A circle-of-fifths reading follows tonal destinations, independent of the
// current chord's scale recommendation or the selected teaching level.
export function keycenterTimeline(analysis){
 const timeline=new Map(),events=analysis.events;
 const tonicFamilies=new Set(['major','major-triad','minor','minor-major']);
 const sameKey=(a,b)=>{
  const x=keyInfo(a),y=keyInfo(b);
  return harmonyPitch(x.root)===harmonyPitch(y.root)&&x.minor===y.minor;
 };
 const tonicMatches=(event,key)=>{
  const chord=event?.chord,k=keyInfo(key);
  return chord?.supported&&tonicFamilies.has(chord.family)&&
   chord.pc===harmonyPitch(k.root)&&['minor','minor-major'].includes(chord.family)===k.minor;
 };
 const isTonalArrival=(event,key)=>{
  const interpretation=event?.interpretation;
  return tonicMatches(event,key)&&interpretation?.function==='tonic'&&
   interpretation.localKey&&sameKey(interpretation.localKey,key);
 };
 const destinations=new Map();
 // Use the destination of a complete cadence, or an open ii–V in the
 // declared key. At overlapping cadences, the new phrase takes precedence.
 for(const p of analysis.progressions){
  const arrival=analysis.byOccurrence[p.lastOccurrenceId];
  // A resolved secondary cadence can land on the next predominant of
  // the home key. Only a functional tonic establishes a new tonal center.
  const confirmed=p.closed&&isTonalArrival(arrival,p.key);
  const homeApproach=!p.closed&&['ii-v','ii-subv','approach-v'].includes(p.kind)&&sameKey(p.key,analysis.key);
  if(!confirmed&&!homeApproach)continue;
  for(const member of p.members){
   const previous=destinations.get(member.occurrenceId);
   if(!previous||p.startIndex>previous.startIndex)destinations.set(member.occurrenceId,p);
  }
 }
 let segment={center:analysis.key,scale:null},variants=new Set();
 for(const [i,event] of events.entries()){
  const a=event.interpretation,local=a.localKey;
  let nextCenter=destinations.get(event.occurrenceId)?.key;
  // Follow a dominant to its destination only when analysis identifies
  // that destination as the tonic of the proposed key.
  if(local&&['dominant','secondary-dominant','tritone-substitution'].includes(a.function)){
   for(let j=a.nextIndex;j!=null&&j<Math.min(events.length,i+9);j++){
    const target=events[j];
    if(!target.chord?.supported)break;
    if(tonicMatches(target,local)){
     if(isTonalArrival(target,local))nextCenter=local;
     break;
    }
    if(target.chord.dominant&&target.chord.pc!==event.chord.pc)break;
   }
  }
  if(a.function==='tonic'&&local&&tonicMatches(event,local)&&!nextCenter){
   // The written tonic can also be a diatonic chord of an established
   // modulation (for example Cmaj7 as IV in G). Keep that center if the
   // following cadence reaffirms it within the same phrase.
   const k=keyInfo(segment.center);
   const collection=tones(k.root,MATERIALS[k.minor?'aeolian':'ionian']);
   const fitsCurrent=event.chord.chordTones.every(t=>collection.some(n=>n.pc===t.pc));
   let reaffirmed=false;
   if(!sameKey(local,segment.center)&&fitsCurrent&&!event.phraseStart){
    for(let j=i+1;j<Math.min(events.length,i+9);j++){
     const following=events[j];
     if(following.phraseStart||following.chorus!==event.chorus)break;
     const cadence=destinations.get(following.occurrenceId);
     if(cadence){
      reaffirmed=sameKey(cadence.key,segment.center);
      break;
     }
    }
   }
   if(!reaffirmed)nextCenter=local;
  }
  if(a.function==='modal-minor'&&local&&event.sharedTonality?.scope==='local'){
   const following=events[i+1],previous=events[i-1];
   if([previous,following].some(e=>e&&e.measure!==event.measure&&e.chord?.pc===event.chord.pc&&e.interpretation.function==='modal-minor'))nextCenter=local;
  }
  if(nextCenter&&!sameKey(segment.center,nextCenter)){
   segment={center:nextCenter,scale:null};
   variants=new Set();
  }
  // One label for the entire tonal passage. If its minor collections vary,
  // express the common minor tonality without cycling through scale names.
  const k=keyInfo(segment.center),parent=k.minor?chordScaleSummary(event,'beginner'):null;
  if(parent&&harmonyPitch(parent.root)===harmonyPitch(k.root)&&
   ['Harmonic minor','Melodic minor','Natural minor'].includes(parent.name)){
   variants.add(parent.name);
   segment.scale=variants.size===1?{root:k.root,name:parent.name}:null;
  }
  timeline.set(event.occurrenceId,segment);
 }
 return timeline;
}

export function sameAnnotationGeometry(a,b){
 if(a.length!==b.length)return false;
 const keys=['id','left','top','width','height','size','tone','compact','label','groupId','colorIndex','capStart','capEnd','kind','showLabel','strokeTrack'];
 return a.every((item,i)=>keys.every(key=>item[key]===b[i][key]));
}

// Labels may shorten before the next caption, while the cadence stroke keeps
// its full musical span (including shared tonic cells on parallel tracks).
export function harmonyTagLayout(lines){
 return lines.map(line=>{
  const next=lines.filter(other=>other!==line&&other.kind===line.kind&&other.showLabel!==false&&Math.abs(other.top-line.top)<=6&&other.left>line.left+1).reduce((left,other)=>Math.min(left,other.left),Infinity);
  return {...line,labelWidth:Math.max(24,Math.min(line.width-14,next-line.left-10))};
 });
}

export function sharedKeyPalette(groups,theme){
 const result={},base=[theme.accent,theme.section,theme.highlight],used=new Set();let index=0;
 const rgb=base[0].slice(1).match(/../g).map(x=>parseInt(x,16)/255),max=Math.max(...rgb),min=Math.min(...rgb),delta=max-min;
 const hue=delta===0?0:60*(max===rgb[0]?((rgb[1]-rgb[2])/delta+6)%6:max===rgb[1]?(rgb[2]-rgb[0])/delta+2:(rgb[0]-rgb[1])/delta+4);
 const variant=n=>{const h=(hue+n*137.508)%360,s=.68,l=.52,a=s*Math.min(l,1-l);return '#'+[0,8,4].map(v=>{const k=(v+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0');}).join('');};
 for(const group of groups){const id=group.tonality.id;if(result[id])continue;
  const n=index++,seed=base[n%3],color=n<3?seed:blend(seed,base[(n+1)%3],.2+.1*(Math.floor(n/3)%4));
  let ink=safeColor(color,theme.surface),attempt=n;
  while(used.has(ink)&&attempt<n+20)ink=safeColor(variant(++attempt),theme.surface);
  used.add(ink);result[id]=ink;
 }
 return result;
}

export function adjustedNoteColor(theme,chordToneColor){
 const channels=hex=>hex.slice(1).match(/../g).map(part=>parseInt(part,16));
 const reference=channels(chordToneColor);
 const distance=color=>Math.hypot(...channels(color).map((value,i)=>value-reference[i]));
 // Prefer the theme's highlight, with another accessible accent for
 // palettes where the highlight and the chord-tone color nearly coincide.
 const candidates=[theme.highlight,theme.section,theme.accent,'#e89b36','#527cf3','#d54891']
  .map(color=>safeColor(color,theme.surface));
 return candidates.find(color=>distance(color)>=100)||
  candidates.reduce((best,color)=>distance(color)>distance(best)?color:best);
}

// Build once per musical traversal, never by scanning the whole form on a tick.
export function harmonyPlaybackIndex(analysis){
 const result=new Map(analysis.events.map((event,index)=>[event.occurrenceId,{event,index,progressions:[],nextShared:null,nextProgression:null}]));
 for(const progression of analysis.progressions)for(const member of progression.members){
  const entry=result.get(member.occurrenceId);if(entry&&!entry.progressions.some(p=>p.writtenId===progression.writtenId))entry.progressions.push(progression);
 }
 for(const entry of result.values())entry.progressions.sort((a,b)=>a.eventIds.length-b.eventIds.length);
 const entries=[...result.values()],starts=Array(entries.length).fill(null),upcoming=Array(entries.length+1).fill(null);
 for(const p of analysis.progressions){const at=result.get(p.firstOccurrenceId)?.index;if(at!=null&&(!starts[at]||p.eventIds.length<starts[at].eventIds.length))starts[at]=p;}
 for(let i=entries.length-1;i>=0;i--){
  upcoming[i]=starts[i]||upcoming[i+1];
  const here=entries[i],next=entries[i+1];
  if(next)here.nextShared=here.event.sharedTonality?.id===next.event.sharedTonality?.id?next.nextShared:next.event;
 }
 for(const entry of entries){const current=entry.progressions[0],end=current?result.get(current.lastOccurrenceId)?.index:entry.index;entry.nextProgression=upcoming[(end??entry.index)+1]||null;}
 return result;
}


// Delegate from notation spans: measures remain the only interactive chart cells.
// Modifier clicks and double-clicks keep their loop/playback gestures.
export function bindChordInsightClicks(root,byEvent,onOpen,label){
 const marked=[];
 for(const measure of root.querySelectorAll('[data-measure]'))for(const cell of measure.querySelectorAll('[data-cell]')){
  if(!cell.dataset)continue;
  const id=`m${measure.dataset.measure}:e${cell.dataset.cell}`;if(!byEvent[id])continue;
  marked.push({cell,title:cell.getAttribute('title')});cell.dataset.harmonyChordEvent=id;cell.setAttribute('title',label(byEvent[id][0]));
 }
 const click=event=>{
  if(event.shiftKey||event.altKey||event.ctrlKey||event.metaKey||event.detail>1||event.button>0)return;
  const symbol=event.target.closest?.('.chord, .repeat-symbol'),cell=symbol?.closest('[data-cell]'),id=cell?.dataset.harmonyChordEvent;
  if(!id||!byEvent[id]||!root.contains(cell))return;
  event.preventDefault();event.stopPropagation();onOpen(id,cell.closest('[data-measure]'));
 };
 root.addEventListener?.('click',click,true);
 return()=>{root.removeEventListener?.('click',click,true);for(const {cell,title} of marked){delete cell.dataset.harmonyChordEvent;delete cell.dataset.insightSelected;if(title===null)cell.removeAttribute('title');else cell.setAttribute('title',title);}};
}

// Draw in the paper's own coordinate system so native scrolling/scaling moves
// notation and annotations together, without a separate fixed overlay frame.
export function paperAnnotationSpace(canvas,viewport){
 const box=canvas?.getBoundingClientRect?.(),scale=box&&canvas.offsetWidth?box.width/canvas.offsetWidth:1;
 const origin=box&&scale>0?box:{left:0,top:0},factor=scale>0?scale:1;
 return {bounds:{left:0,top:0,right:canvas?.offsetWidth||viewport.width,bottom:canvas?.offsetHeight||viewport.height},rect(rect){return {left:(rect.left-origin.left)/factor,right:((rect.right??rect.left+rect.width)-origin.left)/factor,top:(rect.top-origin.top)/factor,bottom:((rect.bottom??rect.top+rect.height)-origin.top)/factor,width:rect.width/factor,height:rect.height/factor};}};
}
export function separateAnnotationLines(lines,gap=4){
 const result=[];
 // Longer supported spans win at the same origin. Alternate interpretations
 // remain available through the rail, rather than drawing on top of one another.
 const ordered=[...lines].sort((a,b)=>a.kind.localeCompare(b.kind)||a.top-b.top||a.left-b.left||b.width-a.width);
 for(const line of ordered){
  if(line.kind==='progression'){
   const neighbors=result.filter(p=>p.kind==='progression'&&Math.abs(p.top-line.top)<=6&&p.left<line.left+line.width&&p.left+p.width>line.left);
   if(neighbors.some(p=>p.groupId===line.groupId&&p.left===line.left&&p.width===line.width))continue;
   let strokeTrack=0;while(neighbors.some(p=>p.strokeTrack===strokeTrack))strokeTrack++;
   result.push({...line,strokeTrack});continue;
  }
  let pieces=[{left:line.left,right:line.left+line.width}];
  for(const placed of result){if(placed.kind!==line.kind||Math.abs(placed.top-line.top)>4)continue;
   const left=placed.left-gap,right=placed.left+placed.width+gap;
   pieces=pieces.flatMap(p=>right<=p.left||left>=p.right?[p]:[{left:p.left,right:Math.min(p.right,left)},{left:Math.max(p.left,right),right:p.right}]).filter(p=>p.right-p.left>=24);
  }
  pieces.forEach((p,i)=>result.push({...line,id:line.id+':lane'+i,left:p.left,width:p.right-p.left,showLabel:line.showLabel===false?false:i===0}));
 }
 return result;
}


// Index written bars independently of playback visits. A cadence can cross a
// repeat or skip an ending, so range comparisons alone aren't sufficient.
export function harmonyBarIndex(analysis){
 const bars=new Map();
 for(const events of Object.values(analysis.byEvent)){
  const event=events[0];
  if(!bars.has(event.measure))bars.set(event.measure,{chords:[],scales:[],progressions:[]});
  bars.get(event.measure).chords.push(event);
 }
 for(const [field,groups] of [['scales',analysis.sharedTonalityGroups],['progressions',analysis.progressionGroups]]){
  for(const group of groups){
   if(group.playbackOnly)continue;
   const measures=new Set(group.eventIds.map(id=>analysis.byEvent[id]?.[0]?.measure));
   for(const measure of measures)bars.get(measure)?.[field].push(group);
  }
 }
 for(const bar of bars.values())bar.chords.sort((a,b)=>a.eventIndex-b.eventIndex);
 return new Map([...bars].sort(([a],[b])=>a-b));
}

// The analysis has already applied the instrument transposition and spelling.
export function insightSymbol(raw,minorSymbol){
 const {root,quality,bass}=chordDisplay(raw,{spelling:'original',minorSymbol});
 return root+quality+bass;
}

// A sustained harmony may cover several written bars or cross an ending.
// Use occurrence IDs to disambiguate repeats of the same written event.
export function activePhraseSteps(progression,measure,occurrence){
 const active=new Set();
 let step=0;
 for(const member of progression.members){
  if(progression.steps[step+1]?.occurrenceId===member.occurrenceId)step++;
  if(occurrence?member.occurrenceId===occurrence:member.measure===measure)active.add(step);
 }
 return active;
}

// Keep temporary pitches on the existing key line, aligned to the chord dots.
// Obstacles can split a row into several pieces with the same event IDs.
export function placePitchTags(line,candidates,font){
 const tags=[],right=line.left+line.width;
 for(const {center,eventId,note} of candidates){
  if(center<line.left||center>=right)continue;
  const leftLimit=tags.length?tags.at(-1).left+tags.at(-1).width+4:line.left+Math.min(line.width*.4,7*font+18);
  const width=Math.min(Math.ceil((1.5+.58*note.length)*font)+10,right-leftLimit);
  if(width<24)continue;
  const left=Math.min(right-width,Math.max(center-width/2,leftLimit));
  if(Math.abs(left+width/2-center)>width)continue;
  tags.push({eventId,note,left,width,font:Math.min(font,(width-6)/(1.5+.58*note.length))});
 }
 return {...line,tags,labelWidth:tags.length?Math.min(line.labelWidth,tags[0].left-line.left-8):line.labelWidth};
}
