import spanish from './locales/es.json' with {type:'json'};
import french from './locales/fr.json' with {type:'json'};
import japanese from './locales/ja.json' with {type:'json'};
import german from './locales/de.json' with {type:'json'};
import {preferredBrowserLanguage} from './browser-language.js';

// Extend this list when another complete interface catalog is available.
// The picker and browser matching use this registry rather than a two-way toggle.
export const LANGUAGE_OPTIONS=Object.freeze([{code:'en',name:'English'},{code:'es',name:'Español'},{code:'fr',name:'Français'},{code:'de',name:'Deutsch'},{code:'ja',name:'日本語'}].map(Object.freeze));
export const TRANSLATIONS=Object.freeze({es:spanish,fr:french,de:german,ja:japanese});
export const LANGUAGES=Object.freeze(LANGUAGE_OPTIONS.map(option=>option.code));
export const language=value=>LANGUAGES.includes(value)?value:'en';
export const languagePreference=value=>['auto','site',...LANGUAGES].includes(value)?value:'auto';
export const resolveLanguage=(preference,siteDefault,browserLanguages=[])=>LANGUAGES.includes(preference)?preference:preference==='auto'?preferredBrowserLanguage(browserLanguages,LANGUAGES)||language(siteDefault):language(siteDefault);
const escapeRegExp=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const patterns=Object.fromEntries(Object.entries(TRANSLATIONS).map(([locale,catalog])=>[locale,Object.entries(catalog).filter(([key])=>/\{\d+\}/.test(key)).sort(([a],[b])=>b.replace(/\{\d+\}/g,'').length-a.replace(/\{\d+\}/g,'').length).map(([key,value])=>{
 const names=[];let pattern='',last=0;
 for(const match of key.matchAll(/\{(\d+)\}/g)){pattern+=escapeRegExp(key.slice(last,match.index))+'(.+?)';names.push(match[1]);last=match.index+match[0].length;}
 return {regex:new RegExp('^'+pattern+escapeRegExp(key.slice(last))+'$'),names,value};
})]));

export function translate(value,locale='en',params){
 if(typeof value!=='string')return value;
 const key=value.trim();if(!key)return value;const catalog=TRANSLATIONS[locale];let translated=catalog&&Object.hasOwn(catalog,key)?catalog[key]:key;
 if(catalog&&!params&&!Object.hasOwn(catalog,key)){
  for(const {regex,names,value:template} of patterns[locale]){const match=key.match(regex);if(match){translated=template.replace(/\{(\d+)\}/g,(part,name)=>{const index=names.indexOf(name);return index<0?part:match[index+1];});break;}}
 }
 const result=params?translated.replace(/\{(\d+|[a-zA-Z]+)\}/g,(match,name)=>Object.hasOwn(params,name)?String(params[name]):match):translated;
 return value.slice(0,value.length-value.trimStart().length)+result+value.slice(value.trimEnd().length);
}

// Authored site copy has explicit localized fields. Song titles, chart text,
// account names and other user content are never passed through translation.
export function localizedSiteContent(site,key,locale){
 const content=site?.content||{};
 const suffix={es:'Es',fr:'Fr',de:'De',ja:'Ja'}[locale];
 return suffix&&content[key+suffix]?content[key+suffix]:content[key]||'';
}
