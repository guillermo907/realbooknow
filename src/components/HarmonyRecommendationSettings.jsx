import React from 'react';
import {useI18n} from '../store/LanguageProvider.jsx';
import {insightsGradient,insightsGradientVariables,harmonyRecommendationSettings,HARMONY_RECOMMENDATION_MAX} from '../lib/harmony-settings.js';
import AdminSection from './AdminSection.jsx';

export default function HarmonyRecommendationSettings({value,onChange}){
 const {tr}=useI18n(),config=harmonyRecommendationSettings(value);
 const gradient=insightsGradient(config.gradient);
 const updateGradient=patch=>onChange({...config,gradient:{...gradient,...patch}});
 const counts=Array.from({length:HARMONY_RECOMMENDATION_MAX},(_,i)=>i+1);
 return <><AdminSection title={tr('Harmonizer background')} icon="palette" defaultOpen>
  <label className="check-row"><input type="checkbox" checked={config.panelGradient} onChange={e=>onChange({...config,panelGradient:e.target.checked})}/>{tr('Use the settings gradient on the Harmonizer panel')}</label>
  <label className="check-row"><input type="checkbox" checked={gradient.useTheme} onChange={e=>updateGradient({useTheme:e.target.checked})}/>{tr('Use theme colors for the Insights gradient')}</label>
  <p className="small-copy">{tr('Turn off theme colors to use one palette across all themes. Publishing updates the Insights gradient in settings, the mobile menu and the panel when enabled.')}</p>
  {!gradient.useTheme&&<div className="insights-color-controls">
   {['Start color','Middle color','End color'].map((label,i)=><label key={label}>
    <span>{tr(label)}</span>
    <input type="color" aria-label={tr(label)} value={gradient.colors[i]} onChange={e=>updateGradient({colors:gradient.colors.map((color,index)=>index===i?e.target.value:color)})}/>
    <code>{gradient.colors[i].toUpperCase()}</code>
   </label>)}
  </div>}
  <div className="harmony-gradient-preview" style={insightsGradientVariables(gradient)} data-gradient="true"><strong>{tr('Shared key approach')}</strong><small>{tr('Fewer scale changes; keep following the chord tones.')}</small></div>
 </AdminSection><AdminSection title={tr('Scale and arpeggio suggestions')} icon="harmonyInsights" defaultOpen>
  <p className="small-copy">{tr('Choose how many recommendations everyone sees before and after expanding the list. These are totals, not additional suggestions.')}</p>
  <label>{tr('Fewer options: suggestions shown initially')}<select aria-label={tr('Fewer options: suggestions shown initially')} value={config.fewerOptions} onChange={e=>onChange(harmonyRecommendationSettings({...config,fewerOptions:Number(e.target.value)}))}>{counts.map(n=><option key={n} value={n}>{n}</option>)}</select></label>
  <label>{tr('More options: suggestions shown after expanding')}<select aria-label={tr('More options: suggestions shown after expanding')} value={config.moreOptions} onChange={e=>onChange({...config,moreOptions:Number(e.target.value)})}>{counts.filter(n=>n>=config.fewerOptions).map(n=><option key={n} value={n}>{n}</option>)}</select></label>
  <p className="small-copy">{tr('Includes scales, arpeggios and pentatonics. Melodic suggestions stay separate. Chords with fewer suitable options show only those available.')}</p>
 </AdminSection></>;
}
