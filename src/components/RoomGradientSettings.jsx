import React from 'react';
import AdminSection from './AdminSection.jsx';
import {useI18n} from '../store/LanguageProvider.jsx';
import {roomGradientSettings,roomGradientVariables} from '../lib/background-styles.js';

export default function RoomGradientSettings({value,onChange}){
 const {tr}=useI18n(),config=roomGradientSettings(value);
 return <AdminSection icon="palette" title={tr('App background gradient')}>
  <p className="small-copy">{tr('Tune the theme colors in the app background. Publish to apply these values to everyone using a gradient background.')}</p>
  {[['strength','Color strength',0,100,'%'],['angle','Gradient angle',0,360,'°'],['size','Gradient spread',50,200,'%']].map(([key,label,min,max,unit])=><label className="range-field" key={key}><span>{tr(label)} · {config[key]}{unit}</span><input type="range" aria-label={tr(label)} min={min} max={max} step="1" value={config[key]} onChange={e=>onChange({...config,[key]:Number(e.target.value)})}/></label>)}
  <div className="room-gradient-previews">{[['vivid','Gradient'],['soft','Soft gradient']].map(([key,label])=><div key={key} style={{...roomGradientVariables(config),background:`var(--room-gradient-${key})`}}><strong>{tr(label)}</strong></div>)}</div>
 </AdminSection>;
}
