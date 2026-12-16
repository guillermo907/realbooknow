import React,{useEffect,useState} from 'react';
import {accountRequest} from '../lib/account-api.js';
import {useI18n} from '../store/LanguageProvider.jsx';
import {membershipPath,insightAllowanceLabel} from '../lib/membership.js';
import Icon from './Icon.jsx';

export default function SubscriptionInfo(){
 const {tr,locale}=useI18n(),[catalog,setCatalog]=useState(null);
 useEffect(()=>{
  const abort=new AbortController();
  accountRequest('plans',{signal:abort.signal}).then(setCatalog).catch(()=>{});
  return()=>abort.abort();
 },[]);
 return <section className="subscription-info">
  <h3><Icon name="spark" size={20}/>{tr('Subscriptions and Harmony insights')}</h3>
  {catalog?.ready&&<div className="subscription-tiers">{Object.entries(catalog.plans).map(([id,plan])=><div key={id}><strong>{plan.name}</strong><p>{insightAllowanceLabel(plan.daily,tr)}</p></div>)}</div>}
  <p className="small-copy">{tr('Sign in with Google to use your daily allowance. Each distinct chart counts once per day; reopening it does not use another song. Allowances reset at midnight UTC and are shared across your devices. Playback stays available after the Insights limit is reached.')}</p>
  <a className="button secondary" href={membershipPath('plans',locale)}>{tr('Compare plans')}</a>
 </section>;
}
