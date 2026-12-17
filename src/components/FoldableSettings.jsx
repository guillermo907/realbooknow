import React from 'react';
import {useI18n} from '../store/LanguageProvider.jsx';
import {useSettings} from '../store/Store.jsx';
import {FOLDABLE_DEFAULTS} from '../lib/foldable-viewport.js';

export default function FoldableSettings(){
 const {tr}=useI18n(),{settings,patchSettings}=useSettings();
 return <section className="foldable-settings settings-fields">
  <h3>{tr('Foldable screen')}</h3>
  <p className="small-copy">{tr('Keep the chart readable as your screen changes. These choices are saved on this device.')}</p>
  <label className="check-row"><input type="checkbox" checked={settings.foldableEnabled} onChange={e=>patchSettings({foldableEnabled:e.target.checked})}/>{tr('Adapt to the fold automatically')}</label>
  <fieldset disabled={!settings.foldableEnabled}>
   <label className="setting-field"><span>{tr('On a narrow outer screen')}</span><select value={settings.foldableCompactView} onChange={e=>patchSettings({foldableCompactView:e.target.value})}>
    <option value="player">{tr('Chart + player (recommended)')}</option><option value="chart">{tr('Chart only')}</option><option value="tools">{tr('Chart + player + song tools')}</option>
   </select></label>
   <p className="small-copy">{tr('Search and settings stay available. Hidden controls can still be opened from the menu.')}</p>
   <label className="setting-field"><span>{tr('Beside or below the fold')}</span><select value={settings.foldableCompanion} onChange={e=>patchSettings({foldableCompanion:e.target.value})}>
    <option value="practice">{tr('Player + song tools (recommended)')}</option><option value="player">{tr('Player only')}</option><option value="songs">{tr('Song list + player')}</option>
   </select></label>
   <p className="small-copy">{tr('The chart stays in one screen region. The other region holds your chosen controls, clear of the hinge.')}</p>
   <label className="check-row"><input type="checkbox" checked={settings.foldableSwapPanes} onChange={e=>patchSettings({foldableSwapPanes:e.target.checked})}/>{tr('Swap the chart and controls regions')}</label>
   <label className="setting-field"><span>{tr('On a wide, fully open screen')}</span><select value={settings.foldableUnfoldedView} onChange={e=>patchSettings({foldableUnfoldedView:e.target.value})}>
    <option value="auto">{tr('Adaptive workspace (recommended)')}</option><option value="focus">{tr('Focus on chart + player')}</option>
   </select></label>
  </fieldset>
  <p className="small-copy">{tr('Fold detection depends on your browser. If screen regions are unavailable, JazzCoda uses the available window size. Changing the layout keeps your song and playback in place.')}</p>
  <button type="button" className="button secondary" onClick={()=>patchSettings(FOLDABLE_DEFAULTS)}>{tr('Restore foldable defaults')}</button>
 </section>;
}
