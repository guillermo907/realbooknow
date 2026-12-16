import {useEffect,useSyncExternalStore} from 'react';
import {subscribeFoldable,getFoldableSnapshot,getServerFoldableSnapshot,foldableLayout} from '../lib/foldable-viewport.js';

export function useFoldableViewport(){return useSyncExternalStore(subscribeFoldable,getFoldableSnapshot,getServerFoldableSnapshot);}

export function useFoldableLayout(settings){
 const viewport=useFoldableViewport(),layout=foldableLayout(viewport,settings);
 useEffect(()=>{
  const root=document.documentElement;
  root.dataset.foldLayout=layout.mode;
  root.dataset.foldCompanion=layout.companion||'';
  root.dataset.foldCompact=layout.compact||'';
  const properties=[];
  for(const [name,region] of [['primary',layout.primary],['secondary',layout.secondary]])if(region){
   for(const key of ['left','top','width','height']){const property=`--fold-${name}-${key}`;root.style.setProperty(property,region[key]+'px');properties.push(property);}
  }
  return()=>{for(const property of properties)root.style.removeProperty(property);delete root.dataset.foldLayout;delete root.dataset.foldCompanion;delete root.dataset.foldCompact;};
 },[JSON.stringify(layout)]);
 return {viewport,layout};
}
