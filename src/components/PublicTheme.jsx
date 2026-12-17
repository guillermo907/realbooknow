'use client';
import {useEffect,useRef} from 'react';
import {accountRequest} from '../lib/account-api.js';
import {readDeviceKey} from '../lib/legacy-storage.js';
import {publicTheme} from '../lib/public-theme.js';

function read(key){
 try{return JSON.parse(readDeviceKey(key))||{};}catch{return {};}
}

// Scope the palette to the public page, leaving the studio and its dialogs alone.
export default function PublicTheme(){
 const marker=useRef(null);
 useEffect(()=>{
  const root=marker.current.parentElement;
  const controller=new AbortController();
  let site=read('jazzbook-public-site').site;
  let keys=[];
  function update(){
   const user=read('jazzbook-last-account');
   const paid=user.status==='active'&&(user.masterAdmin||['pro','premium','unlimited'].includes(user.plan));
   const colors=publicTheme(site,read('jazzbook-settings'),paid);
   for(const key of keys)root.style.removeProperty(key);
   keys=Object.keys(colors||{});
   for(const key of keys)root.style.setProperty(key,colors[key]);
   root.toggleAttribute('data-player-theme',!!colors);
  }
  function storage(event){
   if(event.key==='jazzbook-public-site')site=read(event.key).site;
   if(!event.key||['jazzbook-settings','jazzbook-public-site','jazzbook-last-account'].includes(event.key))update();
  }
  update();
  accountRequest('site',{signal:controller.signal}).then(result=>{
   if(!controller.signal.aborted&&result.site){site=result.site;update();}
  }).catch(()=>{}); // Offline visits keep the cached palette.
  window.addEventListener('storage',storage);
  return ()=>{controller.abort();window.removeEventListener('storage',storage);};
 },[]);
 return <span ref={marker} hidden/>;
}
