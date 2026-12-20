'use client';

import React,{useCallback,useEffect,useState} from 'react';
import {accountRequest,apiURL} from '../lib/account-api.js';
import {translate} from '../lib/i18n.js';
import {membershipReturnPath} from '../lib/membership.js';
import {legalPath} from '../lib/legal.js';
import {openPaddleCheckout,canBuyLifetime} from '../lib/paddle.js';

import Icon from './Icon.jsx';
import AboutBackLink from './AboutBackLink.jsx';
import PublicTheme from './PublicTheme.jsx';
import PlanComparison from './PlanComparison.jsx';

const supported=['en','es','fr','de','ja'];

const billingStatuses={
 active:'Active',past_due:'Payment past due',unpaid:'Unpaid',incomplete:'Payment pending',
 trialing:'Trial',paused:'Paused',
};

export default function MembershipPage(){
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
    throw auth.reason;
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
  if(!session?.csrf||!billing||(!returned&&(!billing.hasCustomer||(!portalReturned&&billing.subscription?.status==='active'))))return;
  const controller=new AbortController();
  const refresh=()=>accountRequest(returned?'billing-status':'billing-refresh',returned?{signal:controller.signal}:{method:'POST',body:{},csrf:session.csrf,signal:controller.signal})
   .then(next=>{if(!controller.signal.aborted)setBilling(next);}).catch(()=>{});
  refresh();
  const timer=returned?setInterval(refresh,10000):null;
  const stop=returned?setTimeout(()=>clearInterval(timer),60000):null;
  return ()=>{controller.abort();clearInterval(timer);clearTimeout(stop);};
 },[billing?.hasCustomer,billing?.subscription?.status,!!billing,session?.csrf,returned,portalReturned]);

 async function open(action,input={}){
  setBusy(action);setError('');
  try{
   if(action==='billing-checkout'&&billing?.provider==='paddle'){
    await openPaddleCheckout({...billing.paddle,user:session.user},{tier:input.tier,interval:input.interval,locale});
    setBusy('');return;
   }
   const result=await accountRequest(action,{method:'POST',csrf:session.csrf,body:input});
   window.location.assign(result.url);
  }catch(e){setError(e.message);setBusy('');if(e.status===409&&action==='billing-checkout'){load().then(()=>setError(e.message));}}
 }

 useEffect(()=>{
  if(catalog?.ready&&selectedPlan&&['pro','premium','lifetime_core'].includes(selectedPlan)&&location.hash==='#'+selectedPlan){
   document.getElementById(selectedPlan)?.scrollIntoView({block:'nearest'});
  }
 },[catalog,selectedPlan]);

 const name=id=>catalog?.plans?.[id]?.name||tr(id==='premium'||id==='unlimited'?'Premium':id==='pro'?'Pro':id==='lifetime_core'?'Lifetime Core':'Free');
 const currencies=Object.entries(catalog?.plans||{}).flatMap(([id,plan])=>{
  if(id==='free'||id==='lifetime_core')return [];
  const available=plan.price!=null||plan.annualPrice!=null?[plan.currency??'MXN']:[];
  if(plan.mxnPrice!=null||plan.mxnAnnualPrice!=null)available.push('MXN');
  return available;
 });
 const currencyOptions=[...new Set(currencies)];
 const currency=currencyOptions.includes(billingCurrency)?billingCurrency:currencyOptions[0];
 const paddle=billing?.provider==='paddle'||catalog?.provider==='paddle';
 const paddleCatalog=catalog?.ready&&paddle?{...catalog,plans:{...catalog.plans,
  pro:{...catalog.plans.pro,name:'Pro',currency:'USD',price:699,annualPrice:4900,mxnPrice:null,mxnAnnualPrice:null},
  premium:{...catalog.plans.premium,name:'Unlimited',currency:'USD',price:999,annualPrice:7900,mxnPrice:null,mxnAnnualPrice:null}}}:null;
 const regionalCatalog=paddleCatalog||(catalog?.ready&&currency?{...catalog,plans:Object.fromEntries(Object.entries(catalog.plans).map(([id,plan])=>{
  if(id==='lifetime_core')return [id,plan];
  if(id==='free')return [id,{...plan,currency}];
  if(currency===(plan.currency??'MXN'))return [id,plan];
  return [id,{...plan,currency,price:currency==='MXN'?plan.mxnPrice??null:null,annualPrice:currency==='MXN'?plan.mxnAnnualPrice??null:null}];
 }))}:catalog);

 const testCheckout=catalog?.ready&&catalog.testMode===true&&billing?.testCheckoutEnabled===true;
 const testingOwner=testCheckout&&session?.user?.masterAdmin;
 const checkoutEnabled=testCheckout||(paddle?(billing?.paddle?.enabled===true||catalog?.checkoutEnabled===true):(catalog?.testMode===false&&catalog.checkoutEnabled));
 const current=billing?.plan||session?.user?.plan||'free';
 const login=apiURL('login',{return:'billing',lang:locale});

 return <main className="membership-page" lang={locale}>
  <PublicTheme/>
  <header className="membership-cover">
   <img alt="" src={(process.env.NEXT_PUBLIC_BASE_PATH||'')+'/about/studio-piano-1280.webp'}/>
   <nav className="membership-nav">
    <AboutBackLink href={membershipReturnPath(locale)} label={tr('Back to JazzCoda')}/>
    {signedIn&&billing?.hasCustomer&&<a href="#billing-status"><Icon name="shield" size={18}/>{tr('Billing')}</a>}
    {!signedIn&&session&&<a href={login}>{tr('Sign in with Google')}</a>}
   </nav>
   <h1>{tr('JazzCoda plans')}</h1>
  </header>
  <div className="membership-body">
  {error&&<p className="warning" role="alert">{tr(error)} <button type="button" onClick={load}>{tr('Reload')}</button></p>}

  {signedIn&&<section id="billing-status" className="membership-status">
    <h2>{tr('Current plan')} · {name(current)}</h2>
    {suspended&&<p>{tr('Account access is suspended.')}</p>}
    {returned&&!billing?.subscription&&!billing?.lifetime&&<p role="status">{tr('Waiting for Paddle to confirm your payment. You can refresh this page.')}</p>}
    {billing?.lifetime&&<p>{tr('Lifetime Core')} · {tr('Purchased {0}',{0:new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(new Date(billing.lifetime.purchasedAt*1000))})}</p>}
    {billing?.subscription&&<p>{name(billing.subscription.tier)} · {tr(billingStatuses[billing.subscription.status]||'Payment pending')}
     {!!billing.subscription.periodEnd&&<> · {tr(billing.subscription.cancelAtEnd?'Ends {0}':'Current period ends {0}',{0:new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(new Date(billing.subscription.periodEnd*1000))})}</>}
    </p>}
    {billing?.hasCustomer&&<button className="button secondary" disabled={!!busy} onClick={()=>open('billing-portal')}>{tr('Manage billing in Paddle')}</button>}
    {billing?.subscription&&<p className="small-copy">{tr('To change paid plans, cancel in Paddle and choose your new plan after the current subscription ends.')}</p>}
   </section>}
  {testCheckout&&<p className="warning">{tr('Test checkout is enabled. No real payments are collected.')}</p>}
  {!paddle&&currencyOptions.length>1&&<label className="membership-currency">{tr('Currency')}
   <select value={currency} onChange={e=>{
    setBillingCurrency(e.target.value);
    try{localStorage.setItem('jazzbook-billing-currency',e.target.value);}catch{}
   }}>
    {currencyOptions.map(code=><option key={code} value={code}>{code}</option>)}
   </select>
  </label>}
  <PlanComparison catalog={regionalCatalog} locale={locale} selected={selectedPlan} onRetry={load}
   subscription={billing?.subscription} action={(id,plan)=>{
    if(id==='lifetime_core'){
     if(current==='lifetime_core'||billing?.lifetime||session?.user?.lifetime)return <div className="membership-current"><Icon name="check"/>{tr(current==='lifetime_core'?'Current plan':'Lifetime Core owned')}</div>;
     if(signedIn&&!canBuyLifetime(session.user))return <span className="small-copy">{tr('Included with your account')}</span>;
     const available=signedIn?billing?.provider==='paddle'&&billing?.paddle?.enabled&&!!billing.paddle.prices?.lifetime_core?.once:catalog?.lifetimeCheckoutEnabled===true;
     if(session&&!signedIn&&available)return <a className="button primary" href={login}>{tr('Sign in with Google')}</a>;
     return <div className="membership-checkout-options"><button className="button primary" disabled={!available||!signedIn||!!busy} onClick={()=>open('billing-checkout',{tier:id,interval:'once'})}>{tr('Buy Lifetime Core')}</button>{!available&&<span className="small-copy">{tr('Checkout coming soon')}</span>}</div>;
    }
    const purchasable=id!=='free'&&checkoutEnabled&&(plan.price!=null||plan.annualPrice!=null);
    const active=signedIn&&!testingOwner&&(current===id||current==='unlimited'&&id==='premium');
    const blocked=!!billing?.subscription||!!session?.user?.previewAs||suspended||(!testingOwner&&(session?.user?.masterAdmin||current==='premium'||current==='unlimited'));
    return active?<div className="membership-current"><Icon name="check"/>{tr('Current plan')}</div>
      :id==='free'?<a className="button secondary" href={membershipReturnPath(locale)}>{tr('Open JazzCoda')}</a>
      :plan.price==null&&plan.annualPrice==null?null
      :purchasable&&session&&!signedIn?<a className="button primary" href={login}>{tr('Sign in with Google')}</a>
      :session&&!blocked&&(purchasable||!checkoutEnabled)?<div className="membership-checkout-options">
       {[['month',plan.price,'Subscribe monthly'],['year',plan.annualPrice,'Subscribe annually']].map(([interval,price,label])=>price!=null&&
        <button key={interval} className="button primary" disabled={!purchasable||!signedIn||!!busy||!billing} onClick={()=>open('billing-checkout',{tier:id,interval,testMode:catalog.testMode,currency:plan.currency??'MXN',revision:catalog.revision})}>{tr(label)}</button>)}
       {!checkoutEnabled&&<span className="small-copy">{tr('Checkout coming soon')}</span>}
      </div>
      :billing?.subscription?<a className="membership-manage" href="#billing-status">{tr('Manage your current subscription')}</a>
      :blocked?<span className="small-copy">{tr('Included with your account')}</span>
      :<span className="small-copy">{tr('Checkout coming soon')}</span>;
   }}/>
  <footer><a href={legalPath(locale)}>{tr('Privacy & licensing')}</a></footer>
  </div>
 </main>;
}
