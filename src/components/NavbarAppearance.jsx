import {useSettings} from '../store/Store.jsx';
import {resolveTheme} from '../store/themes.js';
import {useI18n} from '../store/LanguageProvider.jsx';
import AdminSection from './AdminSection.jsx';
import React from 'react';
import Icon,{Logo} from './Icon.jsx';
import NavigationMenuIcon from './NavigationMenuIcon.jsx';
import AccountNavButton from './AccountNavButton.jsx';
import {NAVBAR_DEFAULTS,navbarAppearance,navbarVariables,navbarContrast} from '../lib/navbar-appearance.js';
export default function NavbarAppearance({value,onChange,user,tagStyle}){const {tr}=useI18n();
 const {settings}=useSettings();
 const v=navbarAppearance(value),edit=patch=>onChange({...v,...patch});
 const locked=!user?.masterAdmin&&v.themeIntensity!=='regular';
 return <AdminSection icon="layout" title={tr("Navbar & mixer header")} className="navbar-editor"><p className="small-copy">{tr("Choose the navbar background figure and optionally apply it to mixer headers. Height, floating layout and custom colors affect the navbar only. Preview the navbar below, then publish for everyone.")}</p>
 <div className="navbar-editor-preview" style={navbarVariables(v,resolveTheme(settings))}><div className="app-topbar navbar-sample" data-floating={v.floating} data-pattern={v.pattern} aria-label={tr("Navbar appearance preview")}><span className="topbar-wordmark"><Logo size={34}/>{tr("JazzCoda")}</span><div className="panel-controls">{[['menu','Navigation'],['tools','Tools'],['play','Player']].map(([icon,label],i)=><button key={label} type="button" data-preview-control={icon} tabIndex={-1} aria-expanded={i===0} disabled>{icon==='menu'?<NavigationMenuIcon/>:<Icon name={icon} size={16}/>}<span>{tr(label)}</span></button>)}</div><div className="top-actions"><AccountNavButton preview user={user} variant={tagStyle}/></div></div></div>
 <div className="navbar-editor-controls"><label><span><input type="checkbox" checked={v.floating} onChange={e=>edit({floating:e.target.checked})}/>{tr(" Floating navbar")}</span><small>{tr("Inset rounded bar with a soft shadow and space around it.")}</small></label>
 <label>{tr("Height · ")}{v.height}{tr(" px")}<input type="range" min="44" max="76" step="1" value={v.height} onChange={e=>edit({height:Number(e.target.value)})}/></label>
 <label>{tr("Background figure")}<select value={v.pattern} onChange={e=>edit({pattern:e.target.value})}><option value="none">{tr("None")}</option><option value="waves">{tr("Soft waves")}</option><option value="dots">{tr("Fine dots")}</option><option value="arcs">{tr("Record arcs")}</option></select></label>
 <label>{tr("Figure strength · ")}{v.patternOpacity}%<input type="range" min="2" max="16" step="1" disabled={v.pattern==='none'} value={v.patternOpacity} onChange={e=>edit({patternOpacity:Number(e.target.value)})}/></label>
 <label><span><input type="checkbox" checked={v.applyToMixerHeaders} onChange={e=>edit({applyToMixerHeaders:e.target.checked})}/>{tr(" Apply to mixer headers")}</span><small>{tr("Use this background figure and strength on the Mixer & practice header. Turn off for a plain mixer header.")}</small></label>
 <label>{tr("Navbar colors")}
  <select disabled={locked} value={v.customColors?'custom':v.themeIntensity} onChange={e=>{
   const mode=e.target.value;
   edit(mode==='custom'?{customColors:true}:{customColors:false,themeIntensity:mode});
  }}>
   <option value="regular">{tr("Theme · Regular")}</option>
   <option value="balanced" disabled={!user?.masterAdmin}>{tr("Theme · Balanced")}</option>
   <option value="vivid" disabled={!user?.masterAdmin}>{tr("Theme · Vivid")}</option>
   <option value="custom">{tr("Custom navbar colors")}</option>
  </select>
  <small>{tr("Theme colors follow each visitor’s palette. Custom colors are the same for everyone.")}</small>
 </label>
 {v.customColors&&<div className="admin-colors">{[['background','Background'],['foreground','Text'],['accent','Icons and underline']].map(([key,label])=><label key={key}>{tr(label)}<input type="color" value={v[key]} onChange={e=>edit({[key]:e.target.value})}/></label>)}</div>}
 {v.customColors&&navbarContrast(v)<4.5&&<p role="status" className="small-copy">{tr("Text contrast is low. Choose a lighter text or darker background (or the reverse).")}</p>}
 </div><button type="button" className="text-button" onClick={()=>onChange(locked?{...NAVBAR_DEFAULTS,themeIntensity:v.themeIntensity,customColors:v.customColors}:{...NAVBAR_DEFAULTS})}>{tr("Reset navbar appearance")}</button></AdminSection>;
}
