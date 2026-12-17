import React,{useEffect,useRef,useState} from 'react';
import {useI18n} from '../store/LanguageProvider.jsx';
import {publicPath} from '../lib/seo.js';
import Dialog from './Dialog.jsx';

const key='jazzbook.welcome.dismissed';
export default function Welcome({ready,account,onDemo,policy={}}){
 const {tr,locale}=useI18n();
 // Capture the landing URL before the player writes its current song to history.
 const entry=useRef(typeof window==='undefined'?null:window.location.href);
 const preview=process.env.NODE_ENV==='development'&&entry.current&&new URL(entry.current).searchParams.get('welcome')==='preview';
 const [open,setOpen]=useState(false);
 const dismissed=useRef(false);
 const {enabled=true,frequency='once',audience='guests',entry:pages='home'}=policy;
 const eligible=enabled&&(audience==='all'||(audience==='members'?!!account.user:!account.user));
 useEffect(()=>{
  if(!ready||account.loading||!eligible||account.error||!entry.current||dismissed.current)return;
  const url=new URL(entry.current),path=url.pathname.slice((process.env.NEXT_PUBLIC_BASE_PATH||'').length);
  const home=/^\/(?:en\/?|es\/?|fr\/?|de\/?)?$/.test(path);
  const song=/^\/songs\/[a-z0-9-]+\/?$/.test(path);
  if(!home&&!song)return;
  if(preview){setOpen(true);return;}
  const direct=song||url.searchParams.has('song')||url.hash.startsWith('#chart=')||url.searchParams.has('harmonyInsights');
  if((direct&&pages==='home')||(!direct&&pages==='songs')||(!direct&&url.hash))return;
  try{
   if(frequency==='once'&&localStorage.getItem(key))return;
   if(frequency==='session'&&sessionStorage.getItem(key))return;
  }catch{/* Storage can be unavailable in private browsing. */}
  setOpen(true);
 },[ready,account.loading,eligible,account.error,preview,frequency,pages]);
 if(!open||!eligible||account.loading)return null;
 function dismiss(search=false){
  dismissed.current=true;
  if(!preview)try{
   if(frequency==='once')localStorage.setItem(key,'1');
   if(frequency==='session')sessionStorage.setItem(key,'1');
  }catch{}
  setOpen(false);
  if(search)requestAnimationFrame(()=>document.getElementById('global-song-search')?.focus());
 }
 const base=process.env.NEXT_PUBLIC_BASE_PATH||'';
 return <Dialog className="welcome" title={<>{tr('Your band')} <em>{tr('is ready.')}</em></>} onClose={()=>dismiss()}>
  <div className="welcome-art" aria-hidden="true">
   {[['bass',480,1080],['quartet',720,1536],['tenor',720,1536]].map(([name,small,large])=>
    <span key={name}><img alt="" srcSet={base+'/about/'+name+'-'+small+'.webp '+small+'w, '+base+'/about/'+name+'-'+large+'.webp '+large+'w'} sizes="(max-width:720px) 380px, 840px" src={base+'/about/'+name+'-'+small+'.webp'}/></span>
   )}
  </div>
  <div className="welcome-copy">
   <ol className="welcome-guide">
    <li><strong>{tr('Find a song')}</strong> {tr('Search by title or composer to open the chord chart.')}</li>
    <li><strong>{tr('Play along')}</strong> {tr('Set the key and tempo, then press Play. Mute your instrument in the mixer.')}</li>
    {onDemo&&<li><strong>Harmony Insights</strong> {tr('Tap a chord in the demo to explore scales, arpeggios and how it resolves.')}</li>}
   </ol>
   <div className="welcome-actions">
    <button className="button primary" onClick={()=>dismiss(true)}>{tr('Try it — search a song')} <span aria-hidden="true">→</span></button>
    <a href={publicPath(locale,true)} onClick={()=>dismiss()}>{tr('About JazzCoda')}</a>
    <button className="button" onClick={()=>dismiss()}>{tr('Skip')}</button>
   </div>
   {onDemo&&<button className="welcome-demo" onClick={()=>{dismiss();onDemo();}}>{tr('Try Insights free')} <span>· Copper After Midnight ↗</span></button>}
  </div>
 </Dialog>;
}
