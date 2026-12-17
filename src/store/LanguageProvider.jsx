import {updateDocumentSEO} from '../lib/seo.js';
import React,{createContext,useCallback,useContext,useEffect,useMemo,useState} from 'react';
import {useSettings} from './Store.jsx';
import {useSite} from './SiteProvider.jsx';
import {translate,resolveLanguage,localizedSiteContent} from '../lib/i18n.js';
import {readBrowserLanguages,browserRegion,countryFlag} from '../lib/browser-language.js';
import {languageFromPath,languageURL} from '../lib/language-route.js';

const Language=createContext({locale:'en',tr:(value,params)=>translate(value,'en',params),setLanguage:()=>{},siteDefault:'en',content:(_key,fallback)=>fallback});
export const useI18n=()=>useContext(Language);
export function LanguageProvider({children}){
 const {settings,patchSettings}=useSettings(),{site}=useSite();
 const [browserLanguages,setBrowserLanguages]=useState(()=>readBrowserLanguages(typeof navigator==='undefined'?null:navigator));
 const [routeLanguage,setRouteLanguage]=useState(()=>typeof window==='undefined'?null:languageFromPath(window.location.pathname));
 const siteDefault=site.appearance?.defaultLanguage||'en',locale=routeLanguage||resolveLanguage(settings.language,siteDefault,browserLanguages);
 const flagMode=site.appearance?.languageFlagMode||(site.appearance?.languageFlags===false?'globe':'dynamic');
 const detectedLocale=resolveLanguage('auto',siteDefault,browserLanguages);
 const regionForLanguage=useCallback(code=>flagMode==='always'?({en:'US',es:'MX',de:'DE',fr:'FR',ja:'JP'}[code]||null):flagMode==='dynamic'&&code===detectedLocale?browserRegion(browserLanguages,code):null,[flagMode,detectedLocale,browserLanguages]);
 const region=regionForLanguage(locale),flag=region?countryFlag(region):null;
 const tr=useCallback((value,params)=>translate(value,locale,params),[locale]);
 const setLanguage=useCallback(language=>{
  if(typeof window!=='undefined'){
   const href=languageURL(window.location.href,language);
   if(href!==window.location.href)window.history.replaceState(window.history.state,'',href);
   setRouteLanguage(languageFromPath(window.location.pathname));
  }
  patchSettings({language});
 },[patchSettings]);
 const content=useCallback((key,fallback='')=>localizedSiteContent(site,key,locale)||tr(fallback),[site,locale,tr]);
 useEffect(()=>{document.documentElement.lang=locale;updateDocumentSEO(document,locale,site.content?.siteTitle);},[locale,site.content?.siteTitle]);
 useEffect(()=>{if(routeLanguage&&settings.language!==routeLanguage)patchSettings({language:routeLanguage});},[routeLanguage,settings.language,patchSettings]);
 useEffect(()=>{const update=()=>setRouteLanguage(languageFromPath(window.location.pathname));window.addEventListener('popstate',update);return()=>window.removeEventListener('popstate',update);},[]);
 useEffect(()=>{const update=()=>setBrowserLanguages(readBrowserLanguages(navigator));window.addEventListener('languagechange',update);return()=>window.removeEventListener('languagechange',update);},[]);
 const value=useMemo(()=>({locale,tr,setLanguage,siteDefault,content,region,flag,flagMode,regionForLanguage}),[locale,tr,setLanguage,siteDefault,content,region,flag,flagMode,regionForLanguage]);
 return <Language.Provider value={value}>{children}</Language.Provider>;
}
