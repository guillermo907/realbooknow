import React,{useState} from 'react';
import {useAccount} from '../store/AccountProvider.jsx';
import {useI18n} from '../store/LanguageProvider.jsx';
export default function UsageConsent(){
 const account=useAccount(),{tr}=useI18n(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 if(!account.user||account.offline||!account.user.managementAvailable||account.user.status!=='active'||account.user.analyticsConsent!==null)return null;
 const choose=async value=>{setBusy(true);setError('');try{await account.setUsageConsent(value);}catch{setError('Could not save usage preference.');}finally{setBusy(false);}};
 return <aside className="usage-consent" aria-label={tr('Usage statistics')}><div><strong>{tr('Help improve JazzCoda')}</strong><p>{tr('Share active time, feature usage and Pro promotion views with JazzCoda. No chart content or search text is collected. Optional; change this in Your account.')}</p>{error&&<p role="alert">{tr(error)}</p>}</div><div className="inline-actions"><button className="button secondary" disabled={busy} onClick={()=>choose(false)}>{tr('Not now')}</button><button className="button primary" disabled={busy} onClick={()=>choose(true)}>{tr('Allow usage statistics')}</button></div></aside>;
}
