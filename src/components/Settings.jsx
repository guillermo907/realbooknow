import LegalCenter from './LegalCenter.jsx';
import {useAccount} from '../store/AccountProvider.jsx';
import {membershipPath} from '../lib/membership.js';
import {canUseProSettings,canRequestInsights} from '../lib/premium-access.js';
import FoldableSettings from './FoldableSettings.jsx';
import {useFoldableViewport} from '../hooks/useFoldableViewport.js';
import MixerRange from './MixerRange.jsx';
import ThemePreview from './ThemePreview.jsx';
import {chordDisplay} from '../lib/chords.js';
import SettingsWallpaper from './SettingsWallpaper.jsx';
import {themeMixerColors} from '../lib/mixer-colors.js';
import {LANGUAGE_OPTIONS} from '../lib/i18n.js';
import {useI18n} from '../store/LanguageProvider.jsx';
import {CHART_NOTATIONS,CHART_FONTS} from '../lib/chart-notation.js';
import {BACKGROUND_STYLES} from '../lib/background-styles.js';
import {useSite} from '../store/SiteProvider.jsx';
import BandTuning from './BandTuning.jsx';
import React,{useState} from 'react';
import Dialog from './Dialog.jsx';
import Icon from './Icon.jsx';
import {useSettings} from '../store/Store.jsx';
import {presets,defaultSettings,resolveTheme} from '../store/themes.js';
import {download,envelope} from '../lib/storage.js';
const COLORS=[['bg','Background'],['surface','Surface'],['accent','Accent'],['chord','Chords'],['section','Section'],['highlight','Highlight']];
const SETTINGS_TABS=[['themes','palette'],['chart','score'],['layout','layout'],['advanced','settings'],['credits','help']];
export default function Settings({onClose,onNotice}){
 const {tr,setLanguage,locale}=useI18n();
 const {site}=useSite();
 const account=useAccount(),insightsAllowed=canRequestInsights(account),paid=canUseProSettings(account);
 const [paletteOpen,setPaletteOpen]=useState(false);
 const {settings,patchSettings}=useSettings(),[tab,setTab]=useState('themes'),[name,setName]=useState(()=>tr('My midnight room'));
 const foldable=useFoldableViewport(),tabs=foldable.detected?[...SETTINGS_TABS.slice(0,3),['foldable','layout'],...SETTINGS_TABS.slice(3)]:SETTINGS_TABS;
 const theme=resolveTheme(settings);
 const paidTab=t=>!paid&&(t==='layout'||t==='advanced');
 const proMessage=tr('Available with Pro and Unlimited');
 const proNotice=!paid&&<div className="room-pro-notice" id="room-pro-notice">
  <Icon name="lock" size={16}/><span>{proMessage}</span>
  <a href={membershipPath('plans',locale)}>{tr('Compare plans')}<Icon name="chevron" size={13}/></a>
 </div>;
 function deleteTheme(id){const removed=settings.customThemes.find(t=>t.id===id);if(!removed)return;patchSettings({customThemes:settings.customThemes.filter(t=>t.id!==id),theme:settings.theme===id?defaultSettings.theme:settings.theme});onNotice('Theme deleted.');}
 function customize(key,value){const id='working-theme';
 const prior=[...presets,...settings.customThemes].find(t=>t.id===settings.theme)||theme;patchSettings({theme:id,customThemes:[...settings.customThemes.filter(t=>t.id!==id),{...prior,id,name:'Custom room',[key]:value}]});}
 const headingContent=(<>
  <label className="room-language" title={tr("Changes apply immediately. Your language preference is saved on this device.")}>
   <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12H22"/>
   </svg>
   <select aria-label={tr("Language preference")} value={settings.language} onChange={e=>setLanguage(e.target.value)}>
    <option value="auto">{tr("Automatic (browser language)")}</option>
    <option value="site">{tr("Follow site default")}</option>
    {LANGUAGE_OPTIONS.map(option=><option key={option.code} value={option.code} lang={option.code}>{option.name}</option>)}
   </select>
  </label>
  <div className="band-room-tabs settings-tabs" role="tablist" aria-label={tr("Settings categories")} onKeyDown={event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 const items=[...event.currentTarget.querySelectorAll('[role="tab"]')],i=items.indexOf(document.activeElement),next=event.key==='Home'?0:event.key==='End'?items.length-1:(i+(event.key==='ArrowRight'?1:-1)+items.length)%items.length;event.preventDefault();event.stopPropagation();items[next]?.click();items[next]?.focus();}}>{tabs.map(([t,icon])=><button key={t} data-settings-tab={t} id={"settings-tab-"+t} aria-controls="settings-page" role="tab" tabIndex={t===tab?0:-1} title={paidTab(t)?tr(t)+' · '+proMessage:tr(t==='foldable'?'Foldable':t)} aria-description={paidTab(t)?proMessage:undefined} aria-selected={t===tab} onClick={()=>setTab(t)}><Icon name={icon} size={18}/><span>{tr(t==='foldable'?'Foldable':t)}</span>{paidTab(t)&&<Icon name="lock" className="room-tab-lock" size={12}/>}</button>)}</div>
 </>);
 return <Dialog title={tr("Make it your room.")} onClose={onClose} wide resizable className={'practice-settings'+(tab==='credits'?' credits-expanded':'')} headerContent={headingContent} headerDecoration={site.appearance?.settingsWallpaper===false?null:<SettingsWallpaper tab={tab}/>} style={{...themeMixerColors(theme),width:tab==='credits'?'calc(100vw - 32px)':undefined,height:tab==='credits'?'calc(100dvh - 32px)':undefined,'--settings-wallpaper-opacity':Math.max(0,Math.min(100,site.appearance?.settingsWallpaperOpacity??20))/100}}>
 <div id="settings-page" key={tab} data-settings-tab={tab} role="tabpanel" aria-labelledby={"settings-tab-"+tab}>{tab==='foldable'?<FoldableSettings/>:tab==='advanced'?<>{proNotice}<fieldset className="room-pro-group" disabled={!paid} title={!paid?proMessage:undefined} aria-label={tr('Band tuning')} aria-describedby={!paid?'room-pro-notice':undefined}><BandTuning onNotice={onNotice}/></fieldset></>:tab==='credits'?<LegalCenter locale={locale||'en'} compact/>:tab==='themes'?<>
  <div className="theme-presets">
   {[...presets,...(paid?settings.customThemes.filter(t=>t.id!=='working-theme'):[])].map(t=>
    <div className="theme-entry" key={t.id}>
     <button type="button" className="theme-card" title={t.tag||tr("Your own room")} aria-pressed={settings.theme===t.id}
       onClick={()=>patchSettings({theme:t.id,background:'theme'})}>
      <ThemePreview theme={t} gradient={site.appearance?.roomGradient}>
       <ChartSample settings={settings} miniature/>
      </ThemePreview>
      {settings.theme===t.id&&<span className="theme-check"><Icon name="check" size={16}/></span>}
     </button>
     {!presets.some(p=>p.id===t.id)&&<button type="button" className="text-button theme-delete" aria-label={tr("Delete theme {0}",{0:t.name})} onClick={()=>deleteTheme(t.id)}><Icon name="trash" size={14}/>{tr("Delete")}</button>}
    </div>)}
   {paid?<button type="button" className="palette-shortcut" data-working={settings.theme==='working-theme'||undefined}
     aria-expanded={paletteOpen} aria-controls="room-palette" onClick={()=>{
      setPaletteOpen(!paletteOpen);
      if(!paletteOpen)requestAnimationFrame(()=>document.getElementById('room-palette')?.scrollIntoView({block:'nearest'}));
     }}>
    <Icon name="palette" size={24}/>{tr("A palette of your own")}<Icon name="chevron" size={15}/>
   </button>:<a className="palette-shortcut" href={membershipPath('plans',locale)}>
    <Icon name="palette" size={24}/>{tr("A palette of your own")}
    <small>Pro · {tr("Compare plans")} <Icon name="chevron" size={13}/></small>
   </a>}
  </div>
  {paid&&<section className="settings-section" id="room-palette" hidden={!paletteOpen} aria-labelledby="room-palette-title">
   {paletteOpen&&<>
   <h3 id="room-palette-title">{tr("A palette of your own")}</h3>
   <p className="small-copy">{tr("Colors are adjusted automatically when needed for readable contrast.")}</p>
   <div className="color-grid">
    {COLORS.map(([key,title])=><PaletteColor key={key} label={tr(title)} color={theme[key]} onChange={value=>customize(key,value)}/>)}
   </div>
   <div className="theme-save"><input aria-label={tr("Custom theme name")} value={name} onChange={e=>setName(e.target.value)}/><button className="button primary" disabled={!name.trim()} onClick={()=>{const id=crypto.randomUUID();patchSettings({theme:id,customThemes:[...settings.customThemes,{...theme,id,name:name.trim(),tag:'Made by you'}]});onNotice('Your theme is saved.');}}>{tr("Save theme")}</button></div><div className="inline-actions">{settings.customThemes.some(t=>t.id===settings.theme)&&<button type="button" className="text-button" onClick={()=>deleteTheme(settings.theme)}>{tr("Delete current custom theme")}</button>}<button className="text-button" onClick={()=>download('jazzbook-theme.json',JSON.stringify(envelope('theme',theme),null,2))}><Icon name="download" size={15}/>{tr("Export theme")}</button><label className="text-button file-label"><Icon name="upload" size={15}/>{tr("Import theme")}<input type="file" accept=".json" hidden onChange={async e=>{try{const data=JSON.parse(await e.target.files[0].text());if(data.format!=='jazzbook'||data.kind!=='theme'||data.version!==1)throw Error('Unsupported theme');for(const k of ['bg','surface','accent','chord','section','highlight'])if(!/^#[a-f\d]{6}$/i.test(data.data[k]))throw Error('Invalid '+k+' color');
 const id=crypto.randomUUID();patchSettings({theme:id,customThemes:[...settings.customThemes,{...data.data,id}]});}catch(e){onNotice(e.message);}}}/></label></div>
   </>}
  </section>}
 </>:tab==='chart'?<>
 <div className="settings-fields chart-reading">
  <ReadingInstrument value={settings.instrument} onChange={instrument=>patchSettings({instrument})}/>
  <div className="room-preview"><ChartSample settings={settings}/></div>
  <Field label={tr("Chord notation")} value={settings.notation} options={CHART_NOTATIONS} onChange={notation=>patchSettings({notation})}/>
  <Field label={tr("Minor symbol")} value={settings.minorSymbol} options={[['m','m'],['−','−']]} onChange={minorSymbol=>patchSettings({minorSymbol})}/>
  <Field label={tr("Follow playback")} value={settings.follow} options={[['scroll','Auto-scroll'],['page','Page turn'],['off','Stay here']]} onChange={follow=>patchSettings({follow})}/>
  <Slider embeddedValue label={tr("Chord size · {0} px",{0:settings.fontSize})} value={settings.fontSize} min="18" max="44" onChange={fontSize=>patchSettings({fontSize})}/>
  {['harmonyInsights','harmonyFollow'].map(k=><label className="check-row" key={k}>
   <input type="checkbox" disabled={!insightsAllowed} title={!insightsAllowed?tr('Sign in to use Harmony insights'):undefined} checked={insightsAllowed&&settings[k]} onChange={e=>{if(insightsAllowed)patchSettings({[k]:e.target.checked});}}/>
   {tr(k==='harmonyInsights'?'Harmony insights':'Follow harmony during playback')}
  </label>)}
  {!insightsAllowed&&<small className="reading-signin">{tr('Sign in to use Harmony insights')}</small>}
  <label className="check-row"><input type="checkbox" checked={settings.marker} onChange={e=>patchSettings({marker:e.target.checked})}/>{tr('Show playback marker')}</label>
 </div>
 {paid?<h3 className="chart-custom-heading">{tr('Chart appearance')}</h3>:proNotice}
 <fieldset className="settings-fields room-pro-group chart-customization" disabled={!paid} title={!paid?proMessage:undefined} aria-label={tr('Chart appearance')} aria-describedby={!paid?'room-pro-notice':undefined}>
  <Field label={tr("Typeface")} value={settings.font} options={CHART_FONTS} onChange={font=>patchSettings({font})}/>
  <Slider label={tr("Line spacing")} value={settings.lineHeight} min="1" max="2" step=".1" onChange={lineHeight=>patchSettings({lineHeight})}/>
  <Slider embeddedValue label={tr("Sheet corner radius · {0} px",{0:settings.sheetRadius})} value={settings.sheetRadius} min="0" max="40" step="2" onChange={sheetRadius=>patchSettings({sheetRadius})}/>
  <Field label={tr("Measure grid")} value={settings.grid} options={[['lined','Lined'],['boxed','Boxed'],['minimal','Minimal']]} onChange={grid=>patchSettings({grid})}/>
  <Field label={tr("Accidental spelling")} value={settings.spelling} options={[['auto','Key-aware'],['original','As written'],['flats','Prefer flats'],['sharps','Prefer sharps']]} onChange={spelling=>patchSettings({spelling})}/>
  {[['showSongPlaylists','Show playlist on chart'],['showSections','Show section labels'],['showNumbers','Show measure numbers']].map(([k,t])=>
   <label className="check-row" key={k}><input type="checkbox" checked={settings[k]} onChange={e=>patchSettings({[k]:e.target.checked})}/>{tr(t)}</label>)}
 </fieldset>
 </>:<>{proNotice}<fieldset className="settings-fields room-pro-group" disabled={!paid} title={!paid?proMessage:undefined} aria-label={tr('layout')} aria-describedby={!paid?'room-pro-notice':undefined}>
  <div className="room-preview"><LayoutSample settings={settings}/></div>
  <Field label={tr("Background")} value={settings.background} options={[['theme','Theme default'],...BACKGROUND_STYLES]} onChange={background=>patchSettings({background})}/>
  <Slider label={tr("Corner radius")} value={settings.radius} min="0" max="24" onChange={radius=>patchSettings({radius})}/>
  <Slider label={tr("List density")} value={settings.density} min="46" max="78" onChange={density=>patchSettings({density})}/>
  <Slider label={tr("Sidebar width")} value={settings.sidebarWidth} min="175" max="300" onChange={sidebarWidth=>patchSettings({sidebarWidth})}/>
  <Slider label={tr("Song list width")} value={settings.listWidth} min="260" max="450" onChange={listWidth=>patchSettings({listWidth})}/><label className="check-row"><input type="checkbox" checked={settings.showToolbar} onChange={e=>patchSettings({showToolbar:e.target.checked})}/>{tr(" Show chart toolbar")}</label><p className="small-copy">{tr("Panels collapse naturally on smaller screens. Your preferences stay on this device.")}</p></fieldset></>}</div>
 <footer className="dialog-footer">{paidTab(tab)?<span className="small-copy">{tr("Preview")}</span>:<span className="small-copy"><span className="status-dot"/>{tr(" Changes saved as you go")}</span>}<button className="button primary" onClick={onClose}>{tr("Back to the music")}</button></footer>
 </Dialog>;
}
const instruments=[[0,'C','Concert C'],[2,'B♭','Bb instruments'],[9,'E♭','Eb instruments'],[7,'F','F instruments'],[5,'G','G instruments']];
function ReadingInstrument({value,onChange}){
 const {tr}=useI18n();
 return <div className="reading-instrument" role="radiogroup" aria-label={tr('Reading instrument')} aria-describedby="instrument-help">
  <div className="reading-caption">
   <Icon name="sax" size={30}/>
   <div><strong>{tr('Reading instrument')}</strong><small id="instrument-help">{tr('Transposes the chart without changing the sound.')}</small></div>
  </div>
  <div className="reading-keys">
   {instruments.map(([offset,key,label])=><label key={key} title={tr(label)}>
    <input type="radio" name="reading-instrument" aria-label={tr(label)} value={offset} checked={value===offset} onChange={()=>onChange(offset)}/>
    <span>{key}</span>
   </label>)}
  </div>
 </div>;
}
function Field({label,value,onChange,options}){const {tr}=useI18n();return <label className="setting-field">{tr(label)}<select value={value} onChange={e=>onChange(e.target.value)}>{options.map(([v,t])=><option key={v} value={v}>{tr(t)}</option>)}</select></label>;}
function Slider({label,value,onChange,embeddedValue,...rest}){
 return <label className="range-field">
  <span>{label}{!embeddedValue&&<b aria-hidden="true">{value}</b>}</span>
  <MixerRange value={value} onChange={e=>onChange(+e.target.value)} {...rest}/>
 </label>;
}

function PaletteColor({label,color,onChange}){
 const [draft,setDraft]=useState(null);
 return <div className="palette-color">
  <label><input type="color" value={color} onChange={e=>onChange(e.target.value)}/><span>{label}</span></label>
  <input type="text" spellCheck={false} aria-label={label+' HEX'} value={draft??color.toUpperCase()}
    onFocus={e=>e.target.select()} onChange={e=>{
     const value=e.target.value.trim();
     setDraft(value);
     if(/^#?[0-9a-f]{6}$/i.test(value))onChange('#'+value.replace('#',''));
    }} onBlur={()=>setDraft(null)} onKeyDown={e=>{if(e.key==='Enter')e.target.blur();}}/>
 </div>;
}

function ChartSample({settings,miniature=false}){
 const {notation,spelling,minorSymbol,instrument,font,fontSize,lineHeight,grid,sheetRadius,showNumbers,showSections}=settings;
 return <span aria-hidden="true" className={'room-chart-sample font-'+font} data-grid={grid}
    style={miniature?undefined:{'--sample-size':fontSize,lineHeight,borderRadius:sheetRadius}}>
  {['D-7','G7','C^7'].map((symbol,i)=>{
   const {root,quality}=chordDisplay(symbol,{notation,spelling,minorSymbol,transpose:instrument});
   return <span key={symbol}>
    <small>{i===0&&showSections&&<b>A</b>}{showNumbers&&i+1}</small>
    {root}<span>{quality}</span>
   </span>;
  })}
 </span>;
}

function LayoutSample({settings}){
 const {sidebarWidth,listWidth,density,radius,showToolbar}=settings;
 return <div className="room-layout-sample" aria-hidden="true"
   style={{gridTemplateColumns:sidebarWidth+'fr '+listWidth+'fr 680fr','--row-gap':density/6+'px','--sample-radius':radius/2+'px'}}>
  <span/><span/><div>{showToolbar&&<Icon name="gear" size={13}/>}<span>D−7</span><span>G7</span><span>C△7</span></div>
 </div>;
}
