'use client';
import React,{useEffect,useState} from 'react';
import {onFirstView,whileVisible} from '../lib/intro-motion.js';
import Icon from './Icon.jsx';

export default function AboutTabs({tabs,label,children,plansHref,plansLabel}){
 const [active,setActive]=useState(tabs[0].id);
 useEffect(()=>{
  const update=()=>{const hash=location.hash.slice(1);if(hash==='plans'){location.replace(plansHref);return;}setActive(tabs.some(tab=>tab.id===hash)?hash:tabs[0].id);};
  update();
  window.addEventListener('hashchange',update);
  return()=>window.removeEventListener('hashchange',update);
 },[tabs,plansHref]);
 useEffect(()=>{
  const elements=document.getElementById(active)?.querySelectorAll('.about-vinyl, .about-chords, .about-story h2, .about-coda');
  const stopLight=whileVisible(document.getElementById(active)?.querySelector('.overture-light'));
  const stops=Array.from(elements||[],element=>onFirstView(element,node=>node.dataset.intro='true'));
  return()=>{
   stopLight?.();
   stops.forEach(stop=>stop?.());
   elements?.forEach(element=>delete element.dataset.intro);
  };
 },[active]);
 function choose(id){
  setActive(id);
  if(location.hash!=='#'+id)history.replaceState(history.state,'','#'+id);
 }
 function navigate(event,index){
  const last=tabs.length-1;
  const next=event.key==='Home'?0:event.key==='End'?last:event.key==='ArrowRight'?(index+1)%tabs.length:event.key==='ArrowLeft'?(index+last)%tabs.length:null;
  if(next===null)return;
  event.preventDefault();
  choose(tabs[next].id);
  event.currentTarget.parentElement.children[next].focus();
 }
 return <>
  <nav className="about-tabs" aria-label={label}>
   <div role="tablist" aria-label={label}>
   {tabs.map((tab,index)=><button key={tab.id} type="button" role="tab" id={'tab-'+tab.id}
    aria-controls={tab.id} aria-selected={active===tab.id} tabIndex={active===tab.id?0:-1}
    onClick={()=>choose(tab.id)} onKeyDown={event=>navigate(event,index)}><Icon name={tab.icon} size={17}/><span>{tab.label}</span></button>)}
   </div>
   <a href={plansHref}><Icon name="list" size={17}/><span>{plansLabel}</span></a>
  </nav>
  {React.Children.toArray(children).map((child,index)=><section key={tabs[index].id}
   id={tabs[index].id} role="tabpanel" aria-labelledby={'tab-'+tabs[index].id} hidden={active!==tabs[index].id} tabIndex={0}>{child}</section>)}
 </>;
}
