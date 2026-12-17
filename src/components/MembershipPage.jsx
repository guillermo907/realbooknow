'use client';

import React,{useCallback,useEffect,useState} from 'react';
import {accountRequest,apiURL} from '../lib/account-api.js';
import {translate} from '../lib/i18n.js';
import {membershipPath,membershipReturnPath} from '../lib/membership.js';
import {legalPath} from '../lib/legal.js';

import Icon from './Icon.jsx';
import AboutBackLink from './AboutBackLink.jsx';
import PlanComparison from './PlanComparison.jsx';

const supported=['en','es','fr','de','ja'];

const billingStatuses={
 active:'Active',past_due:'Payment past due',unpaid:'Unpaid',incomplete:'Payment pending',
 trialing:'Trial',paused:'Paused',
};

export default function MembershipPage({page}){
 const [locale,setLocale]=useState('en'),[catalog,setCatalog]=useState(null),[session,setSession]=useState(null);
 const [billingCurrency,setBillingCurrency]=useState(null);
 const [portalReturned,setPortalReturned]=useState(false),[selectedPlan,setSelectedPlan]=useState(null);
 const [billing,setBilling]=useState(null),[busy,setBusy]=useState(''),[error,setError]=useState(''),[returned,setReturned]=useState(false);
 const tr=(key,params)=>translate(key,locale,params);
 const signedIn=!!session?.user;
 const suspended=session?.user?.status==='suspended';
 const load=useCallback(async()=>{
  setError('');setBilling(null);setSession(null);setCatalog(null);
  try{
   const [plans,auth]=await Promise.allSettled([accountRequest('plans'),accountRequest('session')]);
   setCatalog(plans.value||false);
   if(auth.status==='rejected'){
    if(plans.value?.ready||page==='billing')throw auth.reason;
    return;
   }
   setSession(auth.value);
   if(auth.value.user)setBilling(await accountRequest('billing-status'));
  }catch(e){setError(e.message);}
 },[]);

 useEffect(()=>{
  const query=new URLSearchParams(window.location.search);
  let saved;
  try{saved=JSON.parse(localStorage.getItem('jazzbook-settings')||'{}').language;}catch{}
  const selected=[query.get('lang'),saved,...(navigator.languages||[]).map(tag=>tag.split('-')[0])].find(lang=>supported.includes(lang));
  if(selected)setLocale(selected);
  const languages=navigator.languages?.length?navigator.languages:[navigator.language];
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
  const mexicanZone=/^(?:America\/(?:Mexico_City|Cancun|Merida|Monterrey|Matamoros|Chihuahua|Ciudad_Juarez|Ojinaga|Mazatlan|Bahia_Banderas|Hermosillo|Tijuana)|Mexico\/[^/]+)$/;
  const regionUsesMxn=languages.some(tag=>/^[a-z]+-MX(?:-|$)/i.test(tag||''))||mexicanZone.test(zone);
  const savedCurrency=(()=>{try{return localStorage.getItem('jazzbook-billing-currency');}catch{return null;}})();
  setBillingCurrency(['MXN','USD'].includes(savedCurrency)?savedCurrency:regionUsesMxn?'MXN':'USD');
  setReturned(query.get('checkout')==='complete');
  setPortalReturned(query.get('portal')==='return');
  setSelectedPlan(query.get('plan'));
  load();
 },[load]);

 useEffect(()=>{
  if(page!=='billing'||!billing?.hasCustomer||!session?.csrf||(!portalReturned&&billing.subscription?.status==='active'))return;
  const controller=new AbortController();
  const refresh=()=>accountRequest('billing-refresh',{method:'POST',body:{},csrf:session.csrf,signal:controller.signal})
   .then(next=>{if(!controller.signal.aborted)setBilling(next);}).catch(()=>{});
  refresh();
  const timer=returned?setInterval(refresh,10000):null;
  const stop=returned?setTimeout(()=>clearInterval(timer),60000):null;
  return ()=>{controller.abort();clearInterval(timer);clearTimeout(stop);};
 },[page,billing?.hasCustomer,billing?.subscription?.status,session?.csrf,returned,portalReturned]);

 async function open(action,input={}){
  setBusy(action);setError('');
  try{
   const result=await accountRequest(action,{method:'POST',csrf:session.csrf,body:input});
   window.location.assign(result.url);
  }catch(e){setError(e.message);setBusy('');if(e.status===409&&action==='billing-checkout'){load().then(()=>setError(e.message));}}
 }

 useEffect(()=>{
  if(catalog?.ready&&selectedPlan&&['pro','premium'].includes(selectedPlan)&&location.hash==='#'+selectedPlan){
   document.getElementById(selectedPlan)?.scrollIntoView({block:'nearest'});
  }
 },[catalog,selectedPlan]);

 const name=id=>catalog?.plans?.[id]?.name||tr(id==='premium'||id==='unlimited'?'Premium':id==='pro'?'Pro':'Free');
 const currencies=Object.entries(catalog?.plans||{}).flatMap(([id,plan])=>{
  if(id==='free')return [];
  const available=plan.price!=null||plan.annualPrice!=null?[plan.currency??'MXN']:[];
  if(plan.mxnPrice!=null||plan.mxnAnnualPrice!=null)available.push('MXN');
  return available;
 });
 const currencyOptions=[...new Set(currencies)];
 const currency=currencyOptions.includes(billingCurrency)?billingCurrency:currencyOptions[0];
 const regionalCatalog=catalog?.ready&&currency?{...catalog,plans:Object.fromEntries(Object.entries(catalog.plans).map(([id,plan])=>{
  if(id==='free')return [id,{...plan,currency}];
  if(currency===(plan.currency??'MXN'))return [id,plan];
  return [id,{...plan,currency,price:currency==='MXN'?plan.mxnPrice??null:null,annualPrice:currency==='MXN'?plan.mxnAnnualPrice??null:null}];
 }))}:catalog;

 const testCheckout=catalog?.ready&&catalog.testMode===true&&billing?.testCheckoutEnabled===true;
 const testingOwner=testCheckout&&session?.user?.masterAdmin;
 const checkoutEnabled=testCheckout||(catalog?.testMode===false&&catalog.checkoutEnabled);
 const current=billing?.plan||session?.user?.plan||'free';
 const login=apiURL('login',{return:'billing',lang:locale});

 return <main className="membership-page" lang={locale}>
  <header className="membership-cover">
   <img alt="" src={(process.env.NEXT_PUBLIC_BASE_PATH||'')+'/about/studio-piano-1280.webp'}/>
   <nav className="membership-nav">
    <AboutBackLink href={membershipReturnPath(locale)} label={tr('Back to JazzCoda')}/>
    <a href={membershipPath(page==='billing'?'plans':'billing',locale)}><Icon name={page==='billing'?'list':'shield'} size={18}/>{tr(page==='billing'?'Compare plans':'Billing')}</a>
   </nav>
   <h1>{tr(page==='billing'?'Billing':'JazzCoda plans')}</h1>
  </header>
  <div className="membership-body">
  {error&&<p className="warning" role="alert">{tr(error)} <button type="button" onClick={load}>{tr('Reload')}</button></p>}

  {page==='billing'&&session&&<>
   {!signedIn?<p><a className="account-trigger" href={login}>{tr('Sign in with Google')}</a></p>:<section id="billing-status" className="membership-status">
    <h2>{tr('Current plan')} · {name(current)}</h2>
    {suspended&&<p>{tr('Account access is suspended.')}</p>}
    {returned&&!billing?.subscription&&<p role="status">{tr('Waiting for Stripe to confirm your subscription. You can refresh this page.')}</p>}
    {billing?.subscription&&<p>{name(billing.subscription.tier)} · {tr(billingStatuses[billing.subscription.status]||'Payment pending')}
     {!!billing.subscription.periodEnd&&<> · {tr(billing.subscription.cancelAtEnd?'Ends {0}':'Current period ends {0}',{0:new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(new Date(billing.subscription.periodEnd*1000))})}</>}
    </p>}
    {billing?.hasCustomer&&<button className="button secondary" disabled={!!busy} onClick={()=>open('billing-portal')}>{tr('Manage billing in Stripe')}</button>}
    {billing?.subscription&&<p className="small-copy">{tr('To change paid plans, cancel in Stripe and choose your new plan after the current subscription ends.')}</p>}
   </section>}
  </>}
  {testCheckout&&<p className="warning">{tr('Test checkout is enabled. No real payments are collected.')}</p>}
  {currencyOptions.length>1&&<label className="membership-currency">{tr('Currency')}
   <select value={currency} onChange={e=>{
    setBillingCurrency(e.target.value);
    try{localStorage.setItem('jazzbook-billing-currency',e.target.value);}catch{}
   }}>
    {currencyOptions.map(code=><option key={code} value={code}>{code}</option>)}
   </select>
  </label>}
  <PlanComparison catalog={regionalCatalog} locale={locale} selected={selectedPlan} onRetry={load}
   subscription={page==='billing'?billing?.subscription:null} action={(id,plan)=>{
    const purchasable=id!=='free'&&checkoutEnabled&&(plan.price!=null||plan.annualPrice!=null);
    const active=signedIn&&!testingOwner&&(current===id||current==='unlimited'&&id==='premium');
    const blocked=!!billing?.subscription||!!session?.user?.previewAs||suspended||(!testingOwner&&(session?.user?.masterAdmin||current==='premium'||current==='unlimited'));
    return active?<div className="membership-current"><Icon name="check"/>{tr('Current plan')}</div>
      :id==='free'?<a className="button secondary" href={membershipReturnPath(locale)}>{tr('Open JazzCoda')}</a>
      :plan.price==null&&plan.annualPrice==null?null
      :purchasable&&session&&!blocked&&page==='plans'?<a className="button primary" href={membershipPath('billing',locale)+(locale==='en'?'?':'&')+'plan='+id+'#'+id}>{tr('Choose {0}',{0:name(id)})}</a>
      :purchasable&&session&&!signedIn?<a className="account-trigger" href={login}>{tr('Sign in with Google')}</a>
      :purchasable&&signedIn&&!blocked?<div className="membership-checkout-options">
       {[['month',plan.price,'Subscribe monthly'],['year',plan.annualPrice,'Subscribe annually']].map(([interval,price,label])=>price!=null&&
        <button key={interval} className="button primary" disabled={!!busy||!billing} onClick={()=>open('billing-checkout',{tier:id,interval,testMode:catalog.testMode,currency:plan.currency??'MXN',revision:catalog.revision})}>{tr(label)}</button>)}
      </div>
      :billing?.subscription?<a className="membership-manage" href={page==='billing'?'#billing-status':membershipPath('billing',locale)}>{tr('Manage your current subscription')}</a>
      :<span className="small-copy">{tr('Checkout unavailable')}</span>;
   }}/>
  <footer><a href={legalPath(locale)}>{tr('Privacy & licensing')}</a></footer>
  </div>
 </main>;
}
