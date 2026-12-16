import {removeDeviceKey} from '../lib/legacy-storage.js';
import {mergeGuestLibrary} from '../lib/merge-libraries.js';
import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import {accountRequest,accountSession,LibrarySync} from '../lib/account-api.js';
import {setStorageProfile,readLibrary,writeLibrary,loadGlobalCatalog,download,envelope,libraryHash,markLibrarySynced} from '../lib/storage.js';
import {hydrateLibrary,serializeLibrary} from '../lib/libraryScopes.js';
import {samples,initialPlaylists} from '../lib/samples.js';
export const Account=createContext(null);
export const useAccount=()=>useContext(Account);
export function useAccountLibrary(state,dispatch){
 const [account,setAccount]=useState({loading:true,user:null,available:false,status:'local'}),loaded=useRef(false),sync=useRef(null),baseRevision=useRef(0),firstSave=useRef(true),needsUpload=useRef(false),latest=useRef(state),localSave=useRef(Promise.resolve());latest.current=state;
 useEffect(()=>{let live=true;(async()=>{const session=await accountSession();setStorageProfile(session.user?.cacheKey||'guest');const [local,catalog]=await Promise.all([readLibrary(),loadGlobalCatalog(samples)]);baseRevision.current=local?.cloudRevision||0;needsUpload.current=!!local?.cloudDirty;let saved=local,status=session.offline?'offline':'local';
 if(session.user?.status==='suspended')status='suspended';
 if(session.user&&session.user.status!=='suspended'&&!session.offline){try{const cloud=await accountRequest('library');const matches=!!local?.cloudDirty&&!!cloud.library&&(await libraryHash(local))===(await libraryHash(cloud.library)),dirty=!!local?.cloudDirty&&!matches,conflict=dirty&&baseRevision.current!==cloud.revision;saved=dirty?local:cloud.library||local;needsUpload.current=dirty||(!cloud.library&&!!local);if(!conflict)baseRevision.current=cloud.revision;sync.current=new LibrarySync({revision:baseRevision.current,request:async(revision,library)=>{const result=await accountRequest('library',{method:'PUT',body:{revision,library},csrf:session.csrf});await markLibrarySynced(await libraryHash(library),result.revision);baseRevision.current=result.revision;return result;},onStatus:(status,error)=>live&&setAccount(s=>({...s,status,error}))});sync.current.blocked=conflict;status=conflict?'conflict':'synced';}catch(e){status='offline';}}
 if(!live)return;loaded.current=true;setAccount({...session,loading:false,status});dispatch({type:'LOAD',data:hydrateLibrary(catalog,saved||{playlists:session.user?[]:initialPlaylists})});
 })().catch(e=>{if(live){loaded.current=false;setAccount(s=>({...s,loading:false,error:e.message}));dispatch({type:'READY',error:'Library could not be opened: '+e.message});}});return()=>{live=false;sync.current?.close();loaded.current=false;};},[]);
 useEffect(()=>{if(!state.ready||!loaded.current)return;let live=true;const value=serializeLibrary(state),upload=firstSave.current?needsUpload.current:true;firstSave.current=false;dispatch({type:'SAVING'});localSave.current=(async()=>{const meta=account.user?{cloudHash:await libraryHash(value),cloudDirty:upload,cloudRevision:sync.current?.revision??baseRevision.current}:{};await writeLibrary({...value,...meta});})().then(()=>{if(live){dispatch({type:'STORED'});if(upload)sync.current?.schedule(value);}}).catch(e=>{if(live)dispatch({type:'ERROR',error:'Library save failed: '+e.message});});return()=>{live=false;};},[state.revision,state.ready]);
 useEffect(()=>{const online=()=>sync.current?.flush().catch(()=>{});window.addEventListener('online',online);return()=>window.removeEventListener('online',online);},[]);
 const previewChange=useRef(0);
 const accountRef=useRef(account);accountRef.current=account;
 const refreshSession=async()=>{
  const revision=previewChange.current;
  const fresh=await accountRequest('session'),current=accountRef.current;
  if(revision!==previewChange.current)return;
  if(fresh.user?.cacheKey!==current.user?.cacheKey){sync.current?.close();await localSave.current;location.reload();return;}
  const suspended=fresh.user?.status==='suspended';if(suspended)sync.current?.close();
  setAccount(previous=>({...previous,...fresh,offline:false,status:suspended?'suspended':previous.status==='suspended'?'restored':previous.status}));
  try{if(fresh.user)localStorage.setItem('jazzbook-last-account',JSON.stringify(fresh.user));}catch{}
 };
 useEffect(()=>{
  if(account.loading||!account.user)return;
  const refresh=()=>{if(document.visibilityState==='visible')refreshSession().catch(()=>setAccount(previous=>({...previous,offline:true,user:previous.user?{...previous.user,admin:false,masterAdmin:false}:null})));};
  const suspended=()=>{sync.current?.close();setAccount(previous=>({...previous,status:'suspended',user:previous.user?{...previous.user,status:'suspended',admin:false,masterAdmin:false}:null}));};
  const timer=setInterval(refresh,60000);window.addEventListener('focus',refresh);window.addEventListener('jazzbook-account-suspended',suspended);
  return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('jazzbook-account-suspended',suspended);};
 },[account.loading,account.user?.id]);
 const setAccountPreview=async preview=>{
  previewChange.current++;
  const {user}=await accountRequest('account-preview',{method:'PUT',body:{preview},csrf:accountRef.current.csrf});
  previewChange.current++;
  setAccount(previous=>({...previous,user}));
  try{localStorage.setItem('jazzbook-last-account',JSON.stringify(user));}catch{}
 };
 const setUsageConsent=async analyticsConsent=>{
  const result=await accountRequest('privacy',{method:'PUT',body:{analyticsConsent},csrf:accountRef.current.csrf});
  setAccount(previous=>({...previous,user:result.user}));
 };
 const refreshCatalog=async()=>{await localSave.current;const catalog=await loadGlobalCatalog(latest.current.globalCatalog);dispatch({type:'LOAD',data:hydrateLibrary(catalog,serializeLibrary(latest.current))});};
 return {...account,refreshSession,setAccountPreview,setUsageConsent,flush:async()=>{await localSave.current;return sync.current?sync.current.flush():!account.user;},logout:async(confirmSignOut=message=>window.confirm(message))=>{await localSave.current;const clean=sync.current?await sync.current.flush().catch(()=>false):!account.user;if(!clean&&!confirmSignOut('Some changes are saved only on this device. Sign out anyway? They remain in this account’s device cache.'))return;await accountRequest('logout',{method:'POST',body:{},csrf:account.csrf});removeDeviceKey('jazzbook-last-account');location.reload();},retry:async()=>{if(!sync.current||sync.current.closed){location.reload();return;}await sync.current.flush();},replaceCloud:async()=>{const remote=await accountRequest('library');sync.current?.close();sync.current=new LibrarySync({revision:remote.revision,request:async(revision,library)=>{const result=await accountRequest('library',{method:'PUT',body:{revision,library},csrf:account.csrf});await markLibrarySynced(await libraryHash(library),result.revision);return result;},onStatus:(status,error)=>setAccount(s=>({...s,status,error}))});sync.current.schedule(serializeLibrary(latest.current));await sync.current.flush();},reloadCloud:async()=>{const cloud=await accountRequest('library');if(!cloud.library)return;download('jazzbook-before-cloud-reload.json',JSON.stringify(envelope('backup',{...serializeLibrary(latest.current),songs:latest.current.songs})));sync.current?.close();await writeLibrary(cloud.library);location.reload();},importGuest:async()=>{const guest=await readLibrary('guest');if(!guest)throw Error('No guest library exists on this device.');dispatch({type:'RESTORE_BACKUP',data:mergeGuestLibrary(latest.current.globalCatalog,serializeLibrary(latest.current),guest)});},refreshCatalog};
}
