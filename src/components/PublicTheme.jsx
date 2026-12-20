'use client';
import {useLayoutEffect,useRef} from 'react';
import {accountRequest} from '../lib/account-api.js';
import {readDeviceKey} from '../lib/legacy-storage.js';
import {publicTheme} from '../lib/public-theme.js';
import {userHasReleasedFeature,CORE_FEATURE_RELEASED_AT} from '../lib/premium-access.js';

function read(key){
 try{return JSON.parse(readDeviceKey(key))||{};}catch{return {};}
}

// Scope the palette to the public page, leaving the studio and its dialogs alone.
export default function PublicTheme(){
 const marker=useRef(null);
 useLayoutEffect(()=>{
  const element=marker.current;
  const root=element.parentElement;
  const reveal=()=>element.removeAttribute('data-palette-pending');
  const controller=new AbortController();
  let snapshot=read('jazzbook-public-site');
  let site=snapshot.site;
  let keys=[];
  function update(){
   const user=read('jazzbook-last-account');
   const paid=userHasReleasedFeature(user,CORE_FEATURE_RELEASED_AT);
   const colors=publicTheme(site,read('jazzbook-settings'),paid);
   for(const key of keys)root.style.removeProperty(key);
   keys=Object.keys(colors||{});
   for(const key of keys)root.style.setProperty(key,colors[key]);
   root.toggleAttribute('data-player-theme',!!colors);
  }
  function storage(event){
   if(event.key==='jazzbook-public-site'){snapshot=read(event.key);site=snapshot.site;}
   if(!event.key||['jazzbook-settings','jazzbook-public-site','jazzbook-last-account'].includes(event.key))update();
  }
  if(site){update();reveal();}
  accountRequest('site',{signal:controller.signal}).then(result=>{
   if(controller.signal.aborted||!result.site||result.revision<snapshot.revision)return;
   snapshot=result;
   site=result.site;
   update();
   if(Number.isInteger(result.revision)&&Array.isArray(site.playlists)&&Array.isArray(site.themes)){
    try{localStorage.setItem('jazzbook-public-site',JSON.stringify(result));}catch{}
   }
  }).catch(()=>{}).finally(()=>{if(!controller.signal.aborted)reveal();}); // Offline visits keep the cached palette.
  window.addEventListener('storage',storage);
  return ()=>{controller.abort();window.removeEventListener('storage',storage);};
 },[]);
 return <span ref={marker} data-palette-pending="" hidden/>;
}
