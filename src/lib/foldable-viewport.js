// Browser feature availability alone does not establish that a device folds.
// Only an observed fold, multiple viewport segments, or a prior observation on
// this browser enables foldable-specific preferences. No user-agent guessing.
export const FOLDABLE_DEFAULTS={foldableEnabled:true,foldableCompactView:'player',foldableCompanion:'practice',foldableUnfoldedView:'auto',foldableSwapPanes:false};
export const FOLDABLE_OPTIONS={foldableCompactView:['player','chart','tools'],foldableCompanion:['practice','player','songs'],foldableUnfoldedView:['auto','focus']};
export const FOLDABLE_SEEN_KEY='jazzbook-foldable-seen';
export const EMPTY_FOLDABLE_VIEWPORT={detected:false,posture:'continuous',axis:null,segments:[],width:0,height:0};

export function foldablePaperScale(width,height,availableWidth,availableHeight){
 const across=availableWidth/Math.max(1,width),down=availableHeight/Math.max(1,height);
 // A short tabletop region should scroll a readable chart rather than shrink
 // the entire A4 page into a thumbnail. The paper's proportions stay intact.
 return down<Math.min(across,.45)?across:Math.min(across,down);
}

function cssSegments(win,horizontal,vertical){
 const doc=win.document;if(!doc?.body||!win.getComputedStyle)return [];
 const probe=doc.createElement('div'),regions=[];
 try{
  probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;';doc.body.appendChild(probe);
  for(let y=0;y<(vertical?2:1);y++)for(let x=0;x<(horizontal?2:1);x++){
   for(const property of ['left','top','width','height'])probe.style[property]=`env(viewport-segment-${property} ${x} ${y}, 0px)`;
   const computed=win.getComputedStyle(probe);regions.push(Object.fromEntries(['left','top','width','height'].map(key=>[key,parseFloat(computed[key])])));
  }
 }finally{probe.remove();}
 return regions;
}

export function readFoldableViewport(win,remembered=false){
 if(!win)return EMPTY_FOLDABLE_VIEWPORT;
 const width=win.innerWidth,height=win.innerHeight;
 const matches=query=>{try{return win.matchMedia?.(query).matches===true;}catch{return false;}};
 const posture=win.navigator?.devicePosture?.type==='folded'||matches('(device-posture: folded)')?'folded':'continuous';
 let raw=[];
 try{raw=win.viewport?.segments??win.visualViewport?.segments??win.getWindowSegments?.()??[];}catch{}
 const horizontal=matches('(horizontal-viewport-segments: 2)'),vertical=matches('(vertical-viewport-segments: 2)');
 if(!raw.length&&(horizontal||vertical))try{raw=cssSegments(win,horizontal,vertical);}catch{}
 const segments=Array.from(raw).map(r=>({left:r.left??r.x,top:r.top??r.y,width:r.width,height:r.height})).filter(r=>Object.values(r).every(Number.isFinite)&&r.left>=0&&r.top>=0&&r.width>0&&r.height>0&&r.left+r.width<=width+1&&r.top+r.height<=height+1).sort((a,b)=>a.top-b.top||a.left-b.left);
 let axis=null;
 if(segments.length===2){const [a,b]=segments;
  if(a.left+a.width<=b.left&&Math.abs(a.top-b.top)<2)axis='book';
  else if(a.top+a.height<=b.top&&Math.abs(a.left-b.left)<2)axis='tabletop';
 }
 return {detected:remembered||posture==='folded'||segments.length>1||horizontal||vertical,posture,axis,segments,width,height};
}

export function foldableLayout(view,settings={}){
 const prefs={...FOLDABLE_DEFAULTS,...settings};
 if(!view.detected||!prefs.foldableEnabled)return {mode:'off'};
 if(view.segments.length>1){
  const usable=view.axis&&view.segments.every(s=>s.width>=280&&s.height>=240);
  if(usable){const pair=prefs.foldableSwapPanes?[...view.segments].reverse():view.segments;return {mode:view.axis,primary:pair[0],secondary:pair[1],companion:prefs.foldableCompanion};}
  // More than two regions or a very small pane: use the largest safe region.
  const primary=[...view.segments].sort((a,b)=>b.width*b.height-a.width*a.height)[0];
  return {mode:'single',primary};
 }
 // "continuous" covers both an outer display and a fully opened screen.
 // Narrow/wide describe the usable viewport, not an inferred hinge angle.
 if(view.width<=760)return {mode:'compact',compact:prefs.foldableCompactView};
 return {mode:prefs.foldableUnfoldedView==='focus'?'focus':'off'};
}

let snapshot=EMPTY_FOLDABLE_VIEWPORT,cleanup,listeners=new Set();
export const getFoldableSnapshot=()=>snapshot;
export const getServerFoldableSnapshot=()=>EMPTY_FOLDABLE_VIEWPORT;
export function subscribeFoldable(listener){
 listeners.add(listener);
 if(!cleanup&&typeof window!=='undefined'){
  let remembered=false;try{remembered=window.localStorage.getItem(FOLDABLE_SEEN_KEY)==='1';}catch{}
  const update=()=>{
   const next=readFoldableViewport(window,remembered);
   if(next.detected&&!remembered){remembered=true;try{window.localStorage.setItem(FOLDABLE_SEEN_KEY,'1');}catch{}}
   if(JSON.stringify(next)!==JSON.stringify(snapshot)){snapshot=next;for(const notify of listeners)notify();}
  };
  const remove=[];
  const watch=(target,event)=>{if(target?.addEventListener){target.addEventListener(event,update);remove.push(()=>target.removeEventListener(event,update));}else if(target?.addListener){target.addListener(update);remove.push(()=>target.removeListener(update));}};
  watch(window,'resize');watch(window.visualViewport,'resize');watch(window.navigator?.devicePosture,'change');
  for(const query of ['(horizontal-viewport-segments: 2)','(vertical-viewport-segments: 2)','(device-posture: folded)'])watch(window.matchMedia?.(query),'change');
  cleanup=()=>{for(const dispose of remove)dispose();cleanup=undefined;};update();
 }
 return ()=>{listeners.delete(listener);if(!listeners.size)cleanup?.();};
}
