import {useEffect,useState} from 'react';
import {accountRequest} from '../lib/account-api.js';
import {canRequestInsights,insightSongKey} from '../lib/premium-access.js';
export function useInsightAccess(account,song,enabled){
 const [grant,setGrant]=useState(null),[songKey,setSongKey]=useState(null),[error,setError]=useState('');
 const eligible=canRequestInsights(account);
 const identity=eligible&&enabled&&JSON.stringify([song?.chart||'',song?.key||'',song?.meter||[4,4]]);
 useEffect(()=>{let live=true;setSongKey(null);if(!identity)return;insightSongKey(song).then(key=>{if(live)setSongKey({identity,key});}).catch(()=>{});return()=>{live=false;};},[identity]);
 const key=songKey?.identity===identity?songKey.key:null;
 useEffect(()=>{
  setGrant(null);setError('');if(!eligible||!enabled||!key)return;
  let live=true,running=false,opened=false;const abort=new AbortController();
  const check=async()=>{if(opened||running||document.visibilityState==='hidden')return;running=true;try{const next=await accountRequest('insight-access',{method:'POST',body:{songKey:key},csrf:account.csrf,signal:abort.signal});if(live){opened=next.allowed===true&&next.expiresAt>Date.now();setGrant({...next,opened,userId:account.user.id,accountPlan:account.user.plan,previewAs:account.user.previewAs,accessRevision:account.user.accessRevision});setError('');}}catch(e){if(live&&e.name!=='AbortError'){setGrant(null);setError(e.message);}}finally{running=false;}};
  check();window.addEventListener('focus',check);document.addEventListener('visibilitychange',check);
  return()=>{live=false;abort.abort();window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',check);};
 },[eligible,enabled,key,account.user?.id,account.user?.plan,account.user?.previewAs,account.user?.accessRevision,account.csrf]);
 const current=grant?.songKey===key&&grant?.userId===account.user?.id&&grant?.accountPlan===account.user?.plan&&grant?.previewAs===account.user?.previewAs&&grant?.accessRevision===account.user?.accessRevision&&(grant.opened||grant.expiresAt>Date.now())?grant:null;
 return {grant:current,error,pending:eligible&&enabled&&!current&&!error};
}
