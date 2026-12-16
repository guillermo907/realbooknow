import SearchHeaderDots from './SearchHeaderDots.jsx';
import {useI18n} from '../store/LanguageProvider.jsx';
import {searchStyle} from '../lib/search-styles.js';
import {themeSearchColors} from '../lib/search-colors.js';
import React,{useMemo,useState} from 'react';
import Dialog from './Dialog.jsx';
import Icon from './Icon.jsx';
import {filterSearchSongs} from '../lib/search-scope.js';
export default function SearchScope({songs,playlists,scope,onApply,onClose,styleVariant,theme,useThemeColors=false}){const {tr}=useI18n();
 const [all,setAll]=useState(scope.all),[ids,setIds]=useState(scope.ids),[query,setQuery]=useState('');
 const counts=useMemo(()=>{const live=new Set(songs.filter(s=>!s.trashed).map(s=>s.id));return new Map(playlists.map(p=>[p.id,new Set(p.songIds.filter(id=>live.has(id))).size]));},[songs,playlists]);
 const matching=useMemo(()=>filterSearchSongs(songs,playlists,{all,ids}).length,[songs,playlists,all,ids]);
 const missing=ids.filter(id=>!playlists.some(p=>p.id===id));
 function toggle(id){setAll(false);setIds(current=>current.includes(id)?current.filter(x=>x!==id):[...current,id]);}
 return <Dialog title={tr("Search your room")} headerArt={<SearchHeaderDots theme={theme}/>} className="search-scope-dialog" data-search-style={searchStyle(styleVariant)} data-search-colors={useThemeColors?'theme':'stock'} style={useThemeColors?themeSearchColors(theme):undefined} onClose={onClose}>
  <div className="search-scope-band" aria-hidden="true"><i/><i/><i/><i/></div>
  <p className="search-scope-intro">{tr("Choose what appears in search.")}</p>
  <label className={'search-scope-all '+(all?'is-selected':'')}><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/><Icon name="music" size={24}/><span><strong>{tr("Entire library")}</strong><small>{tr("All public playlists and your songs")}</small></span><b>{songs.filter(s=>!s.trashed).length}</b></label>
  <div className="search-scope-heading"><span>{tr("Or choose playlists")}</span><button type="button" onClick={()=>{setAll(false);setIds([]);}}>{tr("Clear selection")}</button></div>
  <label className="search-scope-find"><Icon name="search" size={18}/><input type="search" aria-label={tr("Find a playlist")} placeholder={tr("Find a playlist…")} value={query} onChange={e=>setQuery(e.target.value)}/></label>
  <div className="search-scope-lists">{[{key:'public',title:'Public playlists'},{key:'personal',title:'Your sets'}].map(group=>{
   const entries=playlists.filter(p=>(p.scope==='public')===(group.key==='public')&&p.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
   return entries.length>0&&<fieldset key={group.key}><legend>{tr(group.title)}</legend>{entries.map(p=><label key={p.id} className={'search-scope-option '+(!all&&ids.includes(p.id)?'is-selected':'')} title={p.name}><input type="checkbox" checked={!all&&ids.includes(p.id)} onChange={()=>toggle(p.id)}/><Icon name="list" size={19}/><span>{p.name}</span><small>{counts.get(p.id)}</small></label>)}</fieldset>;
  })}{!playlists.some(p=>p.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))&&<p className="small-copy">{playlists.length?tr("No playlists match."):tr("Your imported sets and public playlists will appear here.")}</p>}</div>
  {missing.length>0&&<p className="small-copy">{tr(missing.length===1?'{0} saved playlist is unavailable.':'{0} saved playlists are unavailable.',{0:missing.length})}{' '}<button type="button" onClick={()=>setIds(ids.filter(id=>!missing.includes(id)))}>{tr("Remove from selection")}</button></p>}
  <footer className="dialog-footer"><span className="search-scope-summary" role="status"><strong>{matching.toLocaleString()}{tr(" songs")}</strong><small>{all?tr("Entire library"):tr("{0} playlists selected",{0:ids.length})}{tr(" · Saved on this device")}</small></span><div><button type="button" className="button secondary" onClick={onClose}>{tr("Cancel")}</button><button type="button" className="button primary" onClick={()=>onApply({all,ids})}>{tr("Apply")}</button></div></footer>
 </Dialog>;
}
