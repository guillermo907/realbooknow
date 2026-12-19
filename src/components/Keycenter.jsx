import React,{useLayoutEffect,useRef,useState} from 'react';
import {harmonyPitch,keyInfo} from '../lib/harmony-theory.js';
import {useI18n} from '../store/LanguageProvider.jsx';

const fifths=['C','G','D','A','E','B','F♯','D♭','A♭','E♭','B♭','F'];
const noteName=root=>root.replaceAll('b','♭').replaceAll('#','♯');

export function KeycenterIcon({center,colors}){
 const {root,minor}=keyInfo(center);
 const active=(harmonyPitch(root)*7)%12;
 const label=noteName(root)+(minor?'m':'');
 return <svg width="44" height="44" viewBox="-22 -22 44 44" style={colors} aria-hidden="true">
  <circle r="21" fill="var(--surface)" stroke="var(--border-strong)"/>
  <circle r="16.5" fill="none" stroke="var(--accent)" strokeOpacity=".4"/>
  {fifths.map((name,i)=><circle key={name} transform={`rotate(${i*30})`} cy="-16.5"
   r={i===active?3.25:1.25} fill={i===active?'var(--accent)':'var(--muted)'}/>)}
  <text textAnchor="middle" dy=".35em" fill="var(--text)" fontSize={label.length===1?17:label.length===2?14:11}>{label}</text>
 </svg>;
}

function FifthsFlower({root,palette}){
 const active=(harmonyPitch(root)*7)%12;
 return <svg viewBox="-110 -110 220 220" aria-hidden="true">
  {fifths.map((name,i)=><g key={name} transform={`rotate(${i*30})`} stroke={palette[i].stroke}>
   <path d="M0 -88 Q-44 -52 0 -24 Q44 -52 0 -88Z" fill={palette[i].fill} fillOpacity=".12" strokeWidth="1.1"/>
   <path d="M0 -88 76.21 44 M0 -88 88 0" fill="none" strokeWidth=".85" opacity=".64"/>
   <circle cy="-62" r="2.6" fill={palette[i].fill} stroke="none"/>
  </g>)}
  <g transform={`rotate(${active*30})`} fill={palette[active].fill}>
   <path key={active} className="keycenter-ray" d="M0 -88 Q-18 -61 0 -31 Q18 -61 0 -88Z"/>
   <circle cy="-62" r="2.8" fill={palette[active].ink}/>
  </g>
  <circle r="51" fill="var(--surface)" stroke={palette[active].stroke} strokeWidth="2.4"/>
  {fifths.map((name,i)=><g key={name} transform={`rotate(${i*30}) translate(0 -88) rotate(${-i*30})`}
   color={palette[i].stroke} className={i===active?'active':undefined}>
   <circle r={i===active?18:15} fill="var(--surface)" stroke="currentColor" strokeWidth="1.6"/>
   {i===active&&<circle r="15" fill={palette[i].fill}/>}
   <text style={i===active?{fill:palette[i].ink}:undefined} textAnchor="middle" dy=".35em">{i===active?noteName(root):name}</text>
  </g>)}
 </svg>;
}

const storageKey='jazzcoda.keycenter.position';
const sizeKey='jazzcoda.keycenter.size';
const minSize=128;
const maxSize=480;
const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};

export default function Keycenter({font='sans',center,scale,colors,palette,container,onHide}){
 const {tr}=useI18n(),badge=useRef(null),drag=useRef(null);
 const {root,minor}=keyInfo(center);
 // A chord mode may have a different root from the current tonal center.
 const variant=minor&&scale?.root===root&&['Harmonic minor','Melodic minor','Natural minor'].includes(scale.name)
  ?tr(scale.name):null;
 const moveLabel=tr('Move Keycenter');
 const resizeLabel=tr('Resize Keycenter');
 const [diameter,setDiameter]=useState(null);
 function resizeTo(size,x,y){
  const limit=Math.min(maxSize,window.innerWidth-16,window.innerHeight-16);
  const value=Math.round(Math.min(limit,Math.max(minSize,size)));
  badge.current.style.width=value+'px';
  setDiameter(value);
  place(x,y);
 }
 function place(x,y){
  const el=badge.current;
  el.style.left=Math.max(8,Math.min(x,window.innerWidth-el.offsetWidth-8))+'px';
  el.style.top=Math.max(8,Math.min(y,window.innerHeight-el.offsetHeight-8))+'px';
 }
 function save(resized=false){
  const {left,top}=badge.current.getBoundingClientRect();
  try{
   localStorage.setItem(storageKey,JSON.stringify([left,top]));
   if(resized)localStorage.setItem(sizeKey,String(badge.current.offsetWidth));
  }catch{/* Storage may be disabled. */}
 }
 useLayoutEffect(()=>{
  const chart=container.current.closest('.chart-scroll').getBoundingClientRect();
  let position;
  try{
   position=JSON.parse(localStorage.getItem(storageKey));
   const savedSize=Number(localStorage.getItem(sizeKey));
   if(savedSize>=minSize&&savedSize<=maxSize)badge.current.style.width=savedSize+'px';
  }catch{/* Use the chart corner. */}
  setDiameter(badge.current.offsetWidth);
  if(Array.isArray(position)&&position.length===2&&position.every(Number.isFinite))place(...position);
  else place(chart.right-badge.current.offsetWidth-16,chart.top+16);
  const resize=()=>{
   const {left,top}=badge.current.getBoundingClientRect();
   setDiameter(badge.current.offsetWidth);
   place(left,top);
  };
  window.addEventListener('resize',resize);
  return ()=>window.removeEventListener('resize',resize);
 },[container]);

 function start(e,resizing=false){
  if(drag.current||!e.isPrimary||e.button!==0)return;
  const box=badge.current.getBoundingClientRect();
  e.currentTarget.setPointerCapture(e.pointerId);
  drag.current={id:e.pointerId,resizing,box,x:e.clientX,y:e.clientY};
 }
 function move(e){
  const d=drag.current;
  if(d?.id!==e.pointerId)return;
  const dx=e.clientX-d.x,dy=e.clientY-d.y;
  if(d.resizing){
   const delta=Math.abs(dx)>Math.abs(dy)?dx:dy;
   resizeTo(d.box.width+delta,d.box.left,d.box.top);
  }else place(d.box.left+dx,d.box.top+dy);
 }
 function finish(e){
  if(drag.current?.id!==e.pointerId)return;
  save(drag.current.resizing);
  drag.current=null;
 }
 function resizeByKey(e){
  const {width,left,top}=badge.current.getBoundingClientRect();
  const sizes={ArrowUp:width+12,ArrowRight:width+12,ArrowDown:width-12,ArrowLeft:width-12,Home:minSize,End:maxSize};
  if(!Object.hasOwn(sizes,e.key))return;
  e.preventDefault();
  resizeTo(sizes[e.key],left,top);
  save(true);
 }
 function nudge(e){
  const delta=arrows[e.key];
  if(!delta)return;
  e.preventDefault();
  const {left,top}=badge.current.getBoundingClientRect();
  place(left+delta[0]*12,top+delta[1]*12);
  save();
 }
 return <aside className={'harmony-keycenter font-'+font} ref={badge} style={colors} aria-label={tr('Keycenter')} onKeyDown={e=>e.stopPropagation()}>
  <div className="keycenter-handle" role="group" tabIndex={0} aria-label={moveLabel} title="Keycenter"
   onPointerDown={start} onPointerMove={move} onLostPointerCapture={finish} onKeyDown={nudge}>
   <FifthsFlower root={root} palette={palette}/>
   <output aria-atomic="true" aria-label={noteName(root)+' '+(variant||tr(minor?'minor':'major'))}>
    {variant?<div className="keycenter-scale" key={center+variant}>
     <strong>{noteName(root)}</strong>
     <span style={{fontSize:variant.length>15||variant.includes('・')?'5.5cqw':undefined}}>{variant}</span>
    </div>:<strong key={center} style={{fontSize:(root.length>2?14:root.length>1&&minor?18:root.length>1||minor?22:29)+'cqw'}}>
     {root[0]}{root.length>1&&<sup>{noteName(root.slice(1))}</sup>}{minor&&<em>m</em>}
    </strong>}
   </output>
  </div>
  <button type="button" aria-label={tr('Hide Keycenter')} title={tr('Hide Keycenter')} onClick={onHide}>×</button>
  <div className="keycenter-resize" role="slider" tabIndex={0} title={resizeLabel} aria-label={resizeLabel}
   aria-valuemin={minSize} aria-valuemax={maxSize} aria-valuenow={diameter??minSize}
   onPointerDown={e=>start(e,true)} onPointerMove={move} onLostPointerCapture={finish} onKeyDown={resizeByKey}/>
 </aside>;
}
