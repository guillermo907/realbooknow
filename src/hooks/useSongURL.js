import {useEffect,useRef} from 'react';
import {songURL,readSongURL,linkInsights} from '../lib/songLinks.js';
import {songSignature} from '../lib/libraryScopes.js';

export function useSongURL(data,song,dispatch,uid,onNotice,onNavigate,enabled,onInsights){
 const current=useRef(),pending=useRef(null),last=useRef(null),navigationHref=useRef(null);
 current.current={data,song,dispatch,uid,onNotice,onNavigate,onInsights};
 useEffect(()=>{
  if(!data.ready)return;
  const navigate=(first=false)=>{
   const href=window.location.href;
   if(navigationHref.current===href)return;
   navigationHref.current=href;
   const {data,song,dispatch,uid,onNotice,onNavigate,onInsights}=current.current;
   let target,requested=false;
   try{
    const route=readSongURL(href,data.songs);
    if(route.chart){
     target=data.songs.find(s=>!s.trashed&&songSignature(s)===songSignature(route.chart));
     if(!target){
      target={...route.chart,id:uid()};
      dispatch({type:'SAVE',song:target});
      onNotice('Shared chart added to My songs.');
     }
    }else if(route.id){
     target=data.songs.find(s=>s.id===route.id&&!s.trashed);
     if(!target)onNotice('This song is not available in this library. Ask for a portable chart link.');
    }
    if(target){
     dispatch({type:'COLLECTION',id:'all'});
     dispatch({type:'SELECT',id:target.id});
     onNavigate();
    }
    // Never spend an allowance on the previous song if a link cannot be resolved.
    requested=linkInsights(href)&&Boolean(target||!route.id);
    onInsights(requested,target||song);
   }catch(e){
    onInsights(false,song);
    onNotice('Cannot open shared chart: '+e.message);
   }
   pending.current=first===true||(target&&target.id!==song.id)?{id:target?.id||song.id,requested}:null;
   last.current=null;
  };
  navigate(true);
  window.addEventListener('popstate',navigate);
  window.addEventListener('hashchange',navigate);
  return()=>{window.removeEventListener('popstate',navigate);window.removeEventListener('hashchange',navigate);};
 },[data.ready]);
 useEffect(()=>{
  if(!data.ready)return;
  if(pending.current&&pending.current.id!==song.id)return;
  // The initial render still has the pre-navigation toggle. Preserve the incoming
  // query until React has applied it, including on Back/Forward navigation.
  const incoming=pending.current;
  pending.current=null;
  const base=window.location.href;
  const options={harmonyInsights:incoming?incoming.requested:enabled};
  let href;
  try{href=songURL(song,base,options);}
  catch{href=songURL(song,base,{...options,localOnly:true});}
  if(base!==href){
   if(last.current&&last.current!==song.id)history.pushState(null,'',href);
   else history.replaceState(history.state,'',href);
  }
  if(song.scope==='global'&&song.slug&&typeof document!=='undefined'){
   const canonical=new URL(href);canonical.search='';
   const title=song.title.replace(/\s*\(DGM\)/ig,'')+' Chord Chart | Jazzbook';
   const description='Practice '+song.title+' in '+song.key+' with a '+song.style+' backing track. Read the chords, transpose and loop sections in Jazzbook.';
   document.title=title;
   document.querySelector('link[rel="canonical"]')?.setAttribute('href',canonical.href);
   for(const el of document.querySelectorAll('meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]'))el.content=description;
   for(const el of document.querySelectorAll('meta[property="og:title"],meta[name="twitter:title"]'))el.content=title;
   document.querySelector('meta[property="og:url"]')?.setAttribute('content',canonical.href);
  }
  navigationHref.current=href;
  last.current=song.id;
 },[data.ready,song.id,song.title,song.chart,song.scope,enabled,data.active]);
}
