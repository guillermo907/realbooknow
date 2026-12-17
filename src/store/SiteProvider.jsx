import {insightsGradientVariables} from '../lib/harmony-settings.js';
import React,{createContext,useContext,useEffect,useState,useCallback,useRef} from 'react';
import {accountRequest} from '../lib/account-api.js';
import {applyStockThemes} from './themes.js';
import {createSiteRefresher} from '../lib/site-refresh.js';
const empty={revision:0,site:{playlists:[],themes:[],content:{},appearance:{accountTagStyle:'photo',defaultLanguage:'en'}}};
const Site=createContext({...empty,refresh:async()=>{}});export const useSite=()=>useContext(Site);
export function SiteProvider({children}){const [siteReady,setSiteReady]=useState(false),[value,setValue]=useState(empty),loader=useRef(null);
 if(!loader.current)loader.current=createSiteRefresher({
  request:()=>accountRequest('site',{signal:AbortSignal.timeout(10000)}),
  seed:async()=>{const response=await fetch((process.env.NEXT_PUBLIC_BASE_PATH||'')+'/data/site.json');if(!response.ok)throw Error('Site unavailable');return response.json();},
  onValue:next=>{
   applyStockThemes(next.site.themes);
   const {site}=next;
   const content=Object.fromEntries(Object.entries(site.content||{}).map(([key,value])=>
    [key,typeof value==='string'?value.replace(/\bJazzbook\b/gi,'JazzCoda'):value]));
   setValue({...next,site:{...site,content}});
  },
  persist:next=>localStorage.setItem('jazzbook-public-site',JSON.stringify(next))
 });
 // The settings dialog is portaled outside the app shell.
 useEffect(()=>{
  const style=document.documentElement.style;
  const stops=insightsGradientVariables(value.site.harmonyInsights?.gradient);
  for(const [key,color] of Object.entries(stops))style.setProperty(key,color);
  return ()=>{for(const key of Object.keys(stops))style.removeProperty(key);};
 },[value.site.harmonyInsights?.gradient]);
 const refresh=useCallback(()=>loader.current.refresh(),[]);
 useEffect(()=>{try{loader.current.restore(JSON.parse(localStorage.getItem('jazzbook-public-site')||'null'));}catch{}refresh().finally(()=>setSiteReady(true));},[refresh]);

 return <Site.Provider value={{...value,refresh,siteReady}}>{children}</Site.Provider>;
}
