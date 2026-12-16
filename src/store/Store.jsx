import {canUseProSettings,settingsForPlan,settingsPatchForPlan} from '../lib/premium-access.js';
import {readDeviceKey} from '../lib/legacy-storage.js';
import {Account,useAccountLibrary} from './AccountProvider.jsx';
import React,{createContext,useReducer,useContext,useEffect,useMemo} from 'react';
import {samples,initialPlaylists} from '../lib/samples.js';
import {defaultSettings,normalizeSettings} from './themes.js';
import {hydrateLibrary} from '../lib/libraryScopes.js';
import {reducer} from './libraryReducer.js';
const Data=createContext(null),Actions=createContext(null),Settings=createContext(null);
const initial={...hydrateLibrary(samples,{playlists:initialPlaylists}),active:'copper',collection:'all',ready:false,storageError:'',revision:0};
const id=()=>crypto.randomUUID();
export function Provider({children}){const [state,dispatch]=useReducer(reducer,initial);const [settings,setSettings]=React.useState(()=>{try{return normalizeSettings((()=>{const value=JSON.parse(readDeviceKey('jazzbook-settings')||'{}');if(!value.searchFirstLayout){value.libraryCollapsed=true;value.searchFirstLayout=true;}return {...value,harmonyInsights:false,guestInsightDemo:false};})())}catch{return defaultSettings;}});
 const account=useAccountLibrary(state,dispatch);
 useEffect(()=>{try{localStorage.setItem('jazzbook-settings',JSON.stringify({...settings,harmonyInsights:false,guestInsightDemo:false}));}catch(e){dispatch({type:'ERROR',error:'Settings could not be saved. Export a backup.'});}},[settings]);
 const actions=useMemo(()=>({dispatch,uid:id}),[]);
 // Keep paid preferences on the device, including during sign-out and Free preview.
 const paid=canUseProSettings(account);
 const prefs=useMemo(()=>({
  settings:settingsForPlan(settings,defaultSettings,paid),
  paid,
  patchSettings:patch=>setSettings(s=>normalizeSettings({...s,...settingsPatchForPlan(patch,paid)})),
 }),[settings,paid]);
 return <Account.Provider value={account}><Actions.Provider value={actions}><Settings.Provider value={prefs}><Data.Provider value={state}>{children}</Data.Provider></Settings.Provider></Actions.Provider></Account.Provider>;
}
export const useData=()=>useContext(Data);export const useActions=()=>useContext(Actions);export const useSettings=()=>useContext(Settings);
