import React,{useEffect,useRef} from 'react';
import {useI18n} from '../store/LanguageProvider.jsx';
import {LANGUAGE_OPTIONS} from '../lib/i18n.js';

const FLAG_REGIONS=new Set(['AR','AT','BE','CA','CH','CL','CO','CR','CU','DE','ES','FR','GB','HN','IE','IT','JP','MX','PE','PR','US','VE']);
function LanguageIcon({region}){
 const image=FLAG_REGIONS.has(region)?`/flags/${region.toLowerCase()}.svg`:null;
 return <span className="language-picker-symbol" data-flag={Boolean(image)} aria-hidden="true">{image?<img className="language-picker-flag" src={image} width="19" height="19" alt=""/>:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>}</span>;
}
export function bindLanguagePickerDismissal(details){
 const doc=details.ownerDocument;
 const outside=event=>{if(details.open&&!details.contains(event.target))details.open=false;};
 doc.addEventListener('pointerdown',outside,true);
 doc.addEventListener('click',outside,true);
 return ()=>{doc.removeEventListener('pointerdown',outside,true);doc.removeEventListener('click',outside,true);};
}
export default function LanguageSwitch(){
 const {locale,tr,setLanguage,region,regionForLanguage}=useI18n();
 const picker=useRef(null);
 useEffect(()=>bindLanguagePickerDismissal(picker.current),[]);
 const iconRegion=code=>regionForLanguage?regionForLanguage(code):code===locale?region:null;
 function keyboard(event){
  event.stopPropagation();
  const details=event.currentTarget;
  if(event.key==='Escape'){event.preventDefault();details.open=false;details.querySelector('summary').focus();}
  if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
   event.preventDefault();details.open=true;
   const items=[...details.querySelectorAll('[role="menuitemradio"]')],current=items.indexOf(details.ownerDocument.activeElement);
   const index=event.key==='Home'?0:event.key==='End'?items.length-1:event.key==='ArrowDown'?(current+1)%items.length:current<0?items.length-1:(current-1+items.length)%items.length;
   items[index]?.focus();
  }
 }
 // Safari may blur the summary with no focus destination before a touch click.
 // Keep the menu alive for that click; explicit focus exits and outside taps dismiss it.
 return <details ref={picker} className="language-picker" onKeyDown={keyboard} onBlur={event=>{if(event.relatedTarget&&!event.currentTarget.contains(event.relatedTarget))event.currentTarget.open=false;}}>
  <summary className="language-picker-trigger" aria-label={tr('Choose language')} aria-haspopup="menu" title={tr('Language')}>
   <LanguageIcon region={iconRegion(locale)}/><span className="language-picker-code" aria-hidden="true">{locale.toUpperCase()}</span>
   <svg className="language-picker-chevron" aria-hidden="true" width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m2 4 4 4 4-4"/></svg>
  </summary>
  <div className="language-picker-menu" role="menu" aria-label={tr('Choose language')}>
   {LANGUAGE_OPTIONS.map(option=><button type="button" role="menuitemradio" aria-checked={locale===option.code} key={option.code} lang={option.code} onClick={event=>{setLanguage(option.code);const details=event.currentTarget.closest('details');details.open=false;details.querySelector('summary').focus();}}><LanguageIcon region={iconRegion(option.code)}/><span>{option.name}</span></button>)}
  </div>
 </details>;
}

// In the compact navigation dialog, let the browser present the choices.
// The select stays over the whole trigger and needs no dismissal or focus handlers.
export function NativeLanguageSwitch(){
 const {locale,tr,setLanguage,region}=useI18n();
 return <label className="language-picker language-picker-native">
  <LanguageIcon region={region}/>
  <span className="language-picker-code" aria-hidden="true">{locale.toUpperCase()}</span>
  <svg className="language-picker-chevron" aria-hidden="true" width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m2 4 4 4 4-4"/></svg>
  <select aria-label={tr('Choose language')} value={locale} onChange={event=>setLanguage(event.currentTarget.value)}>
   {LANGUAGE_OPTIONS.map(({code,name})=><option key={code} value={code} lang={code}>{name}</option>)}
  </select>
 </label>;
}
