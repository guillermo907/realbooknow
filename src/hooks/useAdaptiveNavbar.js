import {useLayoutEffect} from 'react';
import {NAVBAR_LAYOUTS,navbarLayout} from '../lib/navbar-layout.js';
export function useAdaptiveNavbar(shell){
 useLayoutEffect(()=>{
  const nav=shell.current?.querySelector('.app-topbar');if(!nav)return;
  let active=true,frame;
  const measure=()=>{if(!active||!nav.clientWidth)return;const clone=nav.cloneNode(true);clone.querySelectorAll('img').forEach(img=>{img.removeAttribute('src');img.removeAttribute('srcset');});clone.setAttribute('aria-hidden','true');clone.inert=true;clone.removeAttribute('id');clone.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
   Object.assign(clone.style,{position:'fixed',top:'-10000px',left:'0',right:'auto',bottom:'auto',width:'max-content',maxWidth:'none',visibility:'hidden',pointerEvents:'none'});
   nav.parentNode.appendChild(clone);const required={};try{for(const layout of NAVBAR_LAYOUTS){clone.dataset.navbarLayout=layout;required[layout]=clone.offsetWidth+8;}nav.dataset.navbarLayout=navbarLayout(nav.clientWidth,required);}finally{clone.remove();}
  };
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);};measure();
  const resize=new ResizeObserver(schedule);resize.observe(nav);
  const changes=new MutationObserver(schedule);changes.observe(nav,{childList:true,characterData:true,subtree:true});
  window.addEventListener('resize',schedule);document.fonts?.ready.then(schedule);document.fonts?.addEventListener('loadingdone',schedule);
  return()=>{active=false;cancelAnimationFrame(frame);resize.disconnect();changes.disconnect();window.removeEventListener('resize',schedule);document.fonts?.removeEventListener('loadingdone',schedule);};
 },[shell]);
}
