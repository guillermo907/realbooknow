'use client';

import React,{useEffect,useState} from 'react';
import Icon from './Icon.jsx';
import PublicTheme from './PublicTheme.jsx';
import PaddlePricingActions from './PaddlePricingActions.jsx';
import {pricingCopy,pricingPlans,pricingPath} from '../lib/pricing.js';
import {legalContact,legalPath} from '../lib/legal.js';
import {basePath,publicPath} from '../lib/seo.js';
import {accountRequest} from '../lib/account-api.js';

// Static, signed-out pricing page for visitors and the Paddle domain review.
// Prices come from src/lib/pricing.js and must match the Paddle catalogue.
// Checkout buttons stay disabled until the server reports a complete
// Paddle configuration (real products/prices created by Guillermo).
export default function PricingPage({locale='en'}){
 const lang=locale==='es'?'es':'en',c=pricingCopy[lang];
 const [descriptions,setDescriptions]=useState(null);
 useEffect(()=>{
  const controller=new AbortController();
  accountRequest('plans',{signal:controller.signal}).then(catalog=>{
   if(!controller.signal.aborted)setDescriptions(catalog.descriptions||null);
  }).catch(()=>{});
  return()=>controller.abort();
 },[]);
 const money=value=>'$'+value.toFixed(2).replace(/\.00$/,'');
 return <main className="membership-page" lang={lang}>
  <PublicTheme/>
  <header className="membership-cover">
   <img alt="" src={basePath+'/about/studio-piano-1280.webp'}/>
   <nav className="membership-nav">
    <a href={publicPath(lang)}>← {c.back}</a>
    <a href={pricingPath(lang==='es'?'en':'es')} lang={lang==='es'?'en':'es'}>{lang==='es'?'English':'Español'}</a>
   </nav>
   <h1>{c.title}</h1>
  </header>
  <div className="membership-body">
   <p>{c.lead}</p>
   <div className="plan-comparison">
    <div className="plan-includes"><strong>{c.included}</strong></div>
    <div className="membership-grid" data-lifetime>{pricingPlans.map(plan=>{
     const id=plan.id==='unlimited'?'premium':plan.id;
     const description=descriptions?.[id]?.[lang]??(plan.id==='free'?c.freeDescription:plan.oneTime?c.lifetime:c.currentFeatures);
     return (
     <article key={plan.id} id={plan.id} className="membership-plan" data-tier={plan.id==='unlimited'?'premium':plan.id}>
      <header>
       <h2>{plan.name}</h2>
       {plan.oneTime?<div className="membership-price">{money(plan.oneTime)}<small> USD · {c.once}</small></div>:<>
        {plan.id!=='free'&&<span className="legal-pill">{c.bestValue}</span>}
        <div className="membership-price">{money(plan.yearly)}{plan.id!=='free'&&<small> USD / {c.year}</small>}</div>
        {plan.id!=='free'&&<div className="membership-price">{money(plan.monthly)}<small> USD / {c.month}</small></div>}
        {plan.id!=='free'&&<p className="small-copy">{c.save[plan.id]}</p>}
       </>}
      </header>
      <div className="plan-benefits">
       <strong><Icon name="harmonyInsights" size={22}/>{plan.insights[lang]}</strong>
       {description&&<p className="plan-description">{description}</p>}
       {plan.id==='free'
        ?<a className="button secondary" href={publicPath(lang)}>{c.freeCta}</a>
        :<PaddlePricingActions planId={plan.id} locale={lang} labels={{comingSoon:c.comingSoon,yearly:c.subscribeYearly,monthly:c.subscribeMonthly,signIn:plan.oneTime?c.signInLifetime:c.signIn,once:c.buyLifetime,included:c.alreadyIncluded,testMode:c.testMode}}/>}
      </div>
     </article>);
    })}
    </div>
    <div className="plan-notes">
     <div><Icon name="shield"/>{c.taxNote}</div>
     <div><Icon name="shield"/>{c.morNote}</div>
     <div><Icon name="clock"/>{c.renewNote}</div>
    </div>
   </div>
   <footer>
    <a href={legalPath(lang)+'#legal-public-terms'}>{c.legal}</a>{' · '}
    <a href={legalPath(lang)+'#legal-public-refunds'}>{c.refunds}</a>{' · '}
    <a href={legalPath(lang)+'#legal-public-privacy'}>{c.privacy}</a>
    <p className="small-copy">{c.contact} <a href={'mailto:'+legalContact}>{legalContact}</a></p>
   </footer>
  </div>
 </main>;
}
