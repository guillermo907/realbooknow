'use client';

import React,{useEffect,useState} from 'react';
import {apiURL} from '../lib/account-api.js';
import {loadPaddleConfig,openPaddleCheckout,canBuyLifetime} from '../lib/paddle.js';

// Pricing-page checkout buttons. Disabled ("coming soon") until the server
// reports a complete Paddle configuration; then signed-in users get the
// Paddle.js overlay and signed-out visitors are sent to Google sign-in
// first so the webhook can map the subscription to their account.
export default function PaddlePricingActions({planId,locale='en',labels}){
 const [config,setConfig]=useState(null),[busy,setBusy]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let live=true;loadPaddleConfig().then(value=>{if(live)setConfig(value);});return()=>{live=false;};},[]);
 const tier=planId==='unlimited'?'premium':planId;
 const lifetime=tier==='lifetime_core';
 if(lifetime&&config?.user&&!canBuyLifetime(config.user))return <span className="small-copy">{labels.included}</span>;
 if(lifetime&&config?.enabled&&!config.prices?.lifetime_core?.once)return <button type="button" className="button primary" disabled>{labels.comingSoon}</button>;
 if(!config?.enabled){
  return <button type="button" className="button primary" disabled aria-disabled="true">{labels.comingSoon}</button>;
 }
 if(!config.user){
  return <a className="button primary" href={apiURL('login',{return:'billing',lang:locale})}>{labels.signIn}</a>;
 }
 const open=async interval=>{
  setBusy(interval);setError('');
  try{await openPaddleCheckout(config,{tier,interval,locale});}
  catch(e){setError(e.message);}
  setBusy('');
 };
 return <div className="membership-checkout-options">
  {lifetime?<button type="button" className="button primary" disabled={!!busy} onClick={()=>open('once')}>{labels.once}</button>:<>
   <button type="button" className="button primary" disabled={!!busy} onClick={()=>open('year')}>{labels.yearly}</button>
   <button type="button" className="button secondary" disabled={!!busy} onClick={()=>open('month')}>{labels.monthly}</button>
  </>}
  {config.environment==='sandbox'&&<span className="small-copy">{labels.testMode}</span>}
  {error&&<span className="small-copy" role="alert">{error}</span>}
 </div>;
}
