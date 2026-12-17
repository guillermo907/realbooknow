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
  {catalog?.ready&&<div className="subscription-tiers">{Object.entries(catalog.plans).map(([id,plan])=><div key={id}><strong>{plan.name}</strong><p>{insightAllowanceLabel(plan.daily,tr,id)}</p></div>)}</div>}
  <p className="small-copy">{tr('Free resets Monday at midnight UTC. Pro resets daily at midnight UTC. Reopening a chart during the same period uses no extra slot, and your allowance is shared across devices.')}</p>
  <a className="button secondary" href={membershipPath('plans',locale)}>{tr('Compare plans')}</a>
 </section>;
}
