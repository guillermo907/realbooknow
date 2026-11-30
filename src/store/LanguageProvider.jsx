import React,{createContext,useCallback,useContext,useEffect,useMemo,useState} from 'react';
import {useSettings} from './Store.jsx';
import {useSite} from './SiteProvider.jsx';
import {translate,resolveLanguage,localizedSiteContent} from '../lib/i18n.js';
import {readBrowserLanguages,browserRegion,countryFlag} from '../lib/browser-language.js';

const Language=createContext({locale:'en',tr:(value,params)=>translate(value,'en',params),setLanguage:()=>{},siteDefault:'en',content:(_key,fallback)=>fallback});
export const useI18n=()=>useContext(Language);
export function LanguageProvider({children}){
 const {settings,patchSettings}=useSettings(),{site}=useSite();
 const [browserLanguages,setBrowserLanguages]=useState(()=>readBrowserLanguages(typeof navigator==='undefined'?null:navigator));
 const siteDefault=site.appearance?.defaultLanguage||'en',locale=resolveLanguage(settings.language,siteDefault,browserLanguages);
 const flagMode=site.appearance?.languageFlagMode||(site.appearance?.languageFlags===false?'globe':'dynamic');
 const detectedLocale=resolveLanguage('auto',siteDefault,browserLanguages);
 const regionForLanguage=useCallback(code=>flagMode==='always'?({en:'US',es:'MX',de:'DE',fr:'FR'}[code]||null):flagMode==='dynamic'&&code===detectedLocale?browserRegion(browserLanguages,code):null,[flagMode,detectedLocale,browserLanguages]);
 const region=regionForLanguage(locale),flag=region?countryFlag(region):null;
 const tr=useCallback((value,params)=>translate(value,locale,params),[locale]);
 const setLanguage=useCallback(language=>patchSettings({language}),[patchSettings]);
 const content=useCallback((key,fallback='')=>localizedSiteContent(site,key,locale)||tr(fallback),[site,locale,tr]);
 useEffect(()=>{document.documentElement.lang=locale;},[locale]);
 useEffect(()=>{const update=()=>setBrowserLanguages(readBrowserLanguages(navigator));window.addEventListener('languagechange',update);return()=>window.removeEventListener('languagechange',update);},[]);
 const value=useMemo(()=>({locale,tr,setLanguage,siteDefault,content,region,flag,flagMode,regionForLanguage}),[locale,tr,setLanguage,siteDefault,content,region,flag,flagMode,regionForLanguage]);
 return <Language.Provider value={value}>{children}</Language.Provider>;
}
