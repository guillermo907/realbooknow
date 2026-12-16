import {useI18n} from '../store/LanguageProvider.jsx';
import {accountNameVariants,fittingAccountName} from '../lib/account-name.js';
import React,{useEffect,useState,useRef} from 'react';
import {accountIdentity} from '../lib/account-identity.js';
import {accountTagStyle,photoPalette} from '../lib/account-tag.js';
export default function AccountNavButton({user,onClick,variant,preview=false,disabled=false,menu=false}){const {tr}=useI18n();
 const nameBox=useRef(null),nameProbe=useRef(null),[label,setLabel]=useState('');
 const [failedPicture,setFailedPicture]=useState(''),[colors,setColors]=useState(null);
 const {name,initials,picture}=accountIdentity(user),style=accountTagStyle(variant),photo=picture&&picture!==failedPicture;
 useEffect(()=>{setColors(null);if(menu||style!=='blocks'||!picture)return;let active=true;const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';img.onload=()=>{try{const canvas=document.createElement('canvas');canvas.width=canvas.height=12;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,12,12);const palette=photoPalette(ctx.getImageData(0,0,12,12).data);if(active)setColors(palette);}catch{}};img.src=picture;return()=>{active=false;img.onload=null;};},[style,picture,menu]);
 useEffect(()=>{
  const box=nameBox.current,probe=nameProbe.current;if(!box||!probe)return;
  let active=true;const variants=accountNameVariants(name);
  const measure=()=>{if(!active)return;const next=fittingAccountName(variants,Math.max(0,box.clientWidth-1),text=>{probe.textContent=text;return probe.offsetWidth;});setLabel(next);};
  measure();const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):null;observer?.observe(box);window.addEventListener('resize',measure);
  document.fonts?.ready.then(measure);document.fonts?.addEventListener('loadingdone',measure);
  return()=>{active=false;observer?.disconnect();window.removeEventListener('resize',measure);document.fonts?.removeEventListener('loadingdone',measure);};
 },[name,style,Boolean(user),menu]);
 const profileImage=photo?<img src={picture} alt="" referrerPolicy="no-referrer" onError={()=>setFailedPicture(picture)}/>:null;
 if(menu&&user)return <button type="button" className="nav-item navigation-account" disabled={disabled} onClick={onClick}>
  {user&&<span className="navigation-account-avatar" aria-hidden="true">{profileImage||initials}</span>}
  <span>{tr(user?'Your account':'Sign in')}</span>
 </button>;
 if(!user)return <button type="button" className="text-button account-trigger" disabled={disabled} onClick={onClick}>{tr("Sign in")}</button>;
 const Tag=preview?'span':'button';
 return <Tag className="account-tag" data-style={style} {...(!preview?{type:'button',onClick,'aria-label':tr('Open account for {0}',{0:name}),title:name}:{'aria-hidden':true})} style={colors?{'--tag-dark':colors.dark,'--tag-light':colors.light,'--tag-ink':colors.ink}:undefined}>
  <span className="account-tag-art" aria-hidden="true">{profileImage||<span className="account-tag-initials">{initials}</span>}</span>
  <span className="account-tag-name" ref={nameBox}><span>{accountNameVariants(name).includes(label)?label:accountNameVariants(name).at(-1)}</span><span className="account-tag-name-probe" ref={nameProbe} aria-hidden="true"/></span><span className="account-tag-compact-initials" aria-hidden="true">{initials}</span><span className="account-tag-chevron" aria-hidden="true">⌄</span>
 </Tag>;
}
