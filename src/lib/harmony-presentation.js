import {chordDisplay} from './chords.js';
import {safeColor} from '../store/themes.js';

function blend(a,b,amount){
 const channels=hex=>hex.slice(1).match(/../g).map(x=>parseInt(x,16));
 const x=channels(a),y=channels(b);
 return '#'+x.map((n,i)=>Math.round(n*(1-amount)+y[i]*amount).toString(16).padStart(2,'0')).join('');
}

export function harmonyCardColors(theme){
 const background=blend(theme.surface,theme.section,.18);
 const text=safeColor(theme.text||theme.chord,background);
 const colors={'--surface':background,'--text':text,'--chord':safeColor(theme.chord,background),'--muted':safeColor(theme.muted||theme.chord,background)};
 for(const name of ['accent','section','highlight'])colors['--'+name]=safeColor(theme[name],background);
 colors['--border']=blend(background,text,.18);colors['--border-strong']=blend(background,text,.35);
 colors['--hover']=blend(background,colors['--accent'],.1);colors['--accent-soft']=blend(background,colors['--accent'],.12);
 return colors;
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
