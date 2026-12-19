import React,{useLayoutEffect,useRef} from 'react';
import {harmonyPitch,keyInfo} from '../lib/harmony-theory.js';
import {useI18n} from '../store/LanguageProvider.jsx';

const fifths=['C','G','D','A','E','B','F♯','D♭','A♭','E♭','B♭','F'];
const noteName=root=>root.replaceAll('b','♭').replaceAll('#','♯');

const pigments=['#169e98','#219cac','#2682c4','#4966bb','#7661bd','#9c57ad','#bc508f','#d94473','#e35954','#e47d36','#ce9628','#719b48'];

function FifthsFlower({root}){
 const active=(harmonyPitch(root)*7)%12;
 return <svg viewBox="-110 -110 220 220" aria-hidden="true">
  {fifths.map((name,i)=><g key={name} transform={`rotate(${i*30})`} stroke={pigments[i]}>
   <path d="M0 -88 Q-44 -52 0 -24 Q44 -52 0 -88Z" fill={pigments[i]} fillOpacity=".12" strokeWidth="1.1"/>
   <path d="M0 -88 76.21 44 M0 -88 88 0" fill="none" strokeWidth=".85" opacity=".64"/>
   <circle cy="-62" r="2.6" fill={pigments[i]} stroke="none"/>
  </g>)}
  <g transform={`rotate(${active*30})`} fill={pigments[active]}>
   <path key={active} className="keycenter-ray" d="M0 -88 Q-18 -61 0 -31 Q18 -61 0 -88Z"/>
   <circle cy="-62" r="2.8" fill="white"/>
  </g>
  <circle r="51" fill="var(--surface)" stroke={pigments[active]} strokeWidth="2.4"/>
  {fifths.map((name,i)=><g key={name} transform={`rotate(${i*30}) translate(0 -88) rotate(${-i*30})`}
   color={pigments[i]} className={i===active?'active':undefined}>
   <circle r={i===active?18:15} fill="var(--surface)" stroke="currentColor" strokeWidth="1.6"/>
   {i===active&&<circle r="15" fill="#222032"/>}
   <text textAnchor="middle" dy=".35em">{i===active?noteName(root):name}</text>
  </g>)}
 </svg>;
}

const storageKey='jazzcoda.keycenter.position';
const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};

export default function Keycenter({center,scale,colors,container,onHide}){
 const {tr}=useI18n(),badge=useRef(null),drag=useRef(null);
 const {root,minor}=keyInfo(center);
 // A chord mode may have a different root from the current tonal center.
 const variant=minor&&scale?.root===root&&['Harmonic minor','Melodic minor','Natural minor'].includes(scale.name)
  ?tr(scale.name):null;
 const moveLabel=tr('Move Keycenter');
 function place(x,y){
  const el=badge.current;
  el.style.left=Math.max(8,Math.min(x,window.innerWidth-el.offsetWidth-8))+'px';
  el.style.top=Math.max(8,Math.min(y,window.innerHeight-el.offsetHeight-8))+'px';
 }
 function save(){
  const {left,top}=badge.current.getBoundingClientRect();
  try{localStorage.setItem(storageKey,JSON.stringify([left,top]));}catch{/* Storage may be disabled. */}
 }
 useLayoutEffect(()=>{
  const chart=container.current.closest('.chart-scroll').getBoundingClientRect();
  let position;
  try{position=JSON.parse(localStorage.getItem(storageKey));}catch{/* Use the chart corner. */}
  if(Array.isArray(position)&&position.length===2&&position.every(Number.isFinite))place(...position);
  else place(chart.right-badge.current.offsetWidth-16,chart.top+16);
  const resize=()=>{
   const {left,top}=badge.current.getBoundingClientRect();
   place(left,top);
  };
  window.addEventListener('resize',resize);
  return ()=>window.removeEventListener('resize',resize);
 },[container]);

 function start(e){
  if(!e.isPrimary||e.button!==0)return;
  const box=badge.current.getBoundingClientRect();
  e.currentTarget.setPointerCapture(e.pointerId);
  drag.current={id:e.pointerId,x:e.clientX-box.left,y:e.clientY-box.top};
 }
 function move(e){
  const d=drag.current;
  if(d?.id===e.pointerId)place(e.clientX-d.x,e.clientY-d.y);
 }
 function finish(e){
  if(drag.current?.id!==e.pointerId)return;
  drag.current=null;
  save();
 }
 function nudge(e){
  const delta=arrows[e.key];
  if(!delta)return;
  e.preventDefault();
  const {left,top}=badge.current.getBoundingClientRect();
  place(left+delta[0]*12,top+delta[1]*12);
  save();
 }
 return <aside className="harmony-keycenter" ref={badge} style={colors} aria-label={tr('Keycenter')} onKeyDown={e=>e.stopPropagation()}>
  <div className="keycenter-handle" role="group" tabIndex={0} aria-label={moveLabel} title="Keycenter"
   onPointerDown={start} onPointerMove={move} onLostPointerCapture={finish} onKeyDown={nudge}>
   <FifthsFlower root={root}/>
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
 </aside>;
}
