import React from 'react';
import {useI18n} from '../store/LanguageProvider.jsx';
import {NOTEBOOK_MENUS,notebookAppearance} from '../lib/notebook-appearance.js';
import AdminSection from './AdminSection.jsx';
import NotebookBinding from './NotebookBinding.jsx';
import NotebookPages from './NotebookPages.jsx';

export default function NotebookAppearance({value,onChange}){
 const {tr}=useI18n(),config=notebookAppearance(value);
 return <AdminSection icon="score" title={tr('Spiral notebook menus')}>
  <p className="small-copy">{tr('Only the master administrator can publish these choices. They apply to everyone on phones, tablets, foldables, and desktops.')}</p>
  <label className="check-row"><input type="checkbox" checked={config.enabled} onChange={e=>onChange({...config,enabled:e.target.checked})}/>{tr('Enable spiral notebook styling')}</label>
  <fieldset className="notebook-menu-choices" disabled={!config.enabled}><legend>{tr('Apply notebook styling to')}</legend>{NOTEBOOK_MENUS.map(([id,label])=><label className="check-row" key={id}><input type="checkbox" checked={config.menus.includes(id)} onChange={e=>onChange({...config,menus:e.target.checked?[...config.menus,id]:config.menus.filter(key=>key!==id)})}/>{tr(label)}</label>)}</fieldset>
  <div className={'notebook-preview'+(config.enabled?' notebook-styled':'')} aria-hidden="true">{config.enabled&&<><NotebookPages/><NotebookBinding/></>}<strong>{tr('Search your room')}</strong><span>{tr('Notebook preview')}</span></div>
 </AdminSection>;
}
