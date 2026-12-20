import React from 'react';
import Icon from './Icon.jsx';
import {formatPlanPrice,insightAllowanceLabel,insightLevelLabels} from '../lib/membership.js';
import {translate} from '../lib/i18n.js';

const tiers=['free','pro','premium'];
const preview=[
 ['Free','Play charts with the band at your own tempo.'],
 ['Pro','Compare daily Insights limits and learning levels.'],
 ['Premium','Explore as many songs as you like with Insights.'],
];

// Small, resolution-independent record sleeve illustrations. Text stays outside the artwork.
function Sleeve({tier}){
 return <svg className="plan-sleeve" viewBox="0 0 136 124" aria-hidden="true" focusable="false">
  {tier==='free'?<>
   <path fill="var(--wash, #145f60)" d="M0 124 136 3v121Z"/>
   <circle cx="88" cy="67" r="60" fill="var(--cover, #131929)"/>
   {[32,35,42,44,51,54].map(r=><circle key={r} cx="88" cy="67" r={r} fill="none" stroke="var(--teal, #a7ebca)" opacity=".36"/>)}
   <circle cx="88" cy="67" r="23" fill="var(--rose, #ff6041)"/>
   <path fill="var(--gold, #ffbe51)" d="M65 67a23 23 0 0 0 46 0Z"/>
   <circle cx="88" cy="67" r="4" fill="var(--cover, #10141f)"/>
   <path fill="var(--light, #fff5db)" d="m25 17 3 11 12 3-12 3-3 11-3-11-11-3 11-3Z"/>
  </>:tier==='pro'?<>
   <circle cx="82" cy="65" r="60" fill="var(--rose, #ee492a)"/>
   <path fill="var(--wash, #3045ae)" d="M0 124 136 34v90Z"/>
   <g transform="translate(15 93) rotate(-36)">
    <path fill="var(--cover, #111627)" d="M0-12h158v80H0Z"/>
    {Array.from({length:9},(_,i)=><path key={i} fill="var(--light, #fff4d8)" d={`M${i*17+1} 0h15v61h-15Z`}/>)}
    {[1,2,4,5,6,8].map(i=><path key={i} fill="var(--cover, #111627)" d={`M${i*17-5} 0h10v37h-10Z`}/>)}
   </g>
  </>:<>
   <circle cx="83" cy="49" r="47" fill="var(--rose, #ff5c36)"/>
   <path fill="var(--wash, #344ac2)" d="M0 124 136 23v101Z"/>
   <g transform="rotate(17 80 60)">
    <path fill="var(--gold, #ffc25a)" d="M66 27Q33 32 37 55C53 62 55 74 31 79Q3 122 51 147L119 148Q145 110 123 80C98 75 101 64 116 54Q117 30 85 27Z"/>
    <path fill="var(--cover, #131827)" d="M71-16h11l6 91H65ZM28 94q13 3 12-10c0-20 18-9 8-5-8-3-1 25-20 15m96 0q-13 3-12-10c0-20-18-9-8-5 8-3 1 25 20 15M61 112h31l-7 32H68Z"/>
    <path stroke="var(--light, #fdf1d8)" strokeWidth="1.4" d="m72-10-5 135M75-10l-2 135M78-10l2 135M81-10l5 135"/>
    <path stroke="var(--cover, #131827)" strokeWidth="4" d="M58 94h37"/>
   </g>
   <path stroke="var(--teal, #90dfc2)" strokeWidth="3" d="m25 20 9 13m-22-1 16 8m-19 6 16 1"/>
  </>}
 </svg>;
}

function PlanControls({tier,tr}){
 const labels=tier==='free'?[
  'Reading instrument, chord notation and size',
  'Playback tracking and marker',
  'Full volume controls and mute buttons',
  'Piano, bass and drum sounds, tone and effects',
 ]:[
  'Custom color palettes',
  'Chart styling and layout controls',
  'Arrangements for piano, bass and drums',
  'Practice with tempo increases, key cycles and custom count-ins',
  'Record takes and export WAV backing tracks',
  'Advanced band tuning, pitch and latency',
 ];
 return <>
  {tier!=='free'&&<li className="plan-extra">{tr('All Free controls, plus')}</li>}
  {labels.map(label=><li key={label}><Icon name="check"/>{tr(label)}</li>)}
 </>;
}

export default function PlanComparison({catalog,locale,selected,subscription,action,onRetry}){
 const tr=(key,params)=>translate(key,locale,params);
 const ready=catalog?.ready&&tiers.every(id=>catalog.plans?.[id]);
 return <div className="plan-comparison">
  <div className="plan-includes">
   <strong>{tr('Included in every plan')}</strong>
   <span><Icon name="score"/>{tr('Chord charts and backing tracks')}</span>
   <span><Icon name="repeat"/>{tr('Library sync with Google sign-in')}</span>
  </div>
  {catalog===null?<p role="status">{tr('Loading plans…')}</p>:!ready?
   <div className="plan-offline" role="status">
    <strong>{tr('Plan preview')} · {tr('We couldn’t load current prices and limits.')}</strong>
    <button type="button" onClick={onRetry}><Icon name="repeat" size={16}/>{tr('Reload')}</button>
   </div>:null}
  {catalog!==null&&<div className="membership-grid" data-lifetime={!!catalog?.plans?.lifetime_core||undefined}>{(catalog?.plans?.lifetime_core?[...tiers,'lifetime_core']:tiers).map((id,index)=>{
    if(!ready)return <article key={id} className="membership-plan" data-tier={id}>
     <header><Sleeve tier={id}/><h2>{preview[index]?.[0]||'Lifetime Core'}</h2></header>
     <div className="plan-benefits">{tr(preview[index]?.[1]||'Yours forever, as it is today.')}<ul><PlanControls tier={id} tr={tr}/></ul></div>
    </article>;
    const plan=catalog.plans[id];
    const legacyContract=subscription?.tier===id&&plan.currency==null;
    const price=legacyContract?subscription.monthlyPrice??plan.price:plan.price;
    const annual=plan.annualPrice;
    const included=plan.daily!==0;
    const fallback=id==='lifetime_core'?tr('Yours forever, as it is today. Includes core features and features available when you buy. Future new features require a Pro or Unlimited subscription.'):
     id==='free'?tr('Play charts with the band at your own tempo.'):tr('Always current — every new feature as it ships.');
    const description=catalog.descriptions?.[id]?.[locale]??(catalog.plans.lifetime_core?fallback:'');
    return <article id={id} className="membership-plan" key={id} data-tier={id} data-chosen={selected===id}>
     <header>
      <Sleeve tier={id}/>
      <h2>{plan.name}</h2>
      {id==='lifetime_core'?<div className="membership-price">{formatPlanPrice(plan.oneTimePrice,locale,'USD')}<small> · {tr('One-time payment')}</small></div>:<div className="membership-price">{price===null?(annual==null?tr('Coming soon'):null):formatPlanPrice(price,locale,plan.currency)}
       {id!=='free'&&price!==null&&<small> / {tr('month')}</small>}
      </div>}
      {id!=='free'&&annual!=null&&<div className="membership-price">{formatPlanPrice(annual,locale,plan.currency)}<small> / {tr('year')}</small></div>}
     </header>
     <div className="plan-benefits">
      <strong><Icon name="harmonyInsights" size={22}/>{included?insightAllowanceLabel(plan.daily,tr,id):tr('Insights not included')}</strong>
      {description&&<p className="plan-description">{description}</p>}
      <ul>
       {included&&<li><Icon name="check"/>{tr('Insights up to {0}',{0:tr(insightLevelLabels[plan.level])})}</li>}
       {included&&plan.follow!==false&&<li><Icon name="check"/>{tr('Follow harmony during playback')}</li>}
       <PlanControls tier={id} tr={tr}/>
       {plan.features.map((feature,index)=><li key={index}><Icon name="check"/>{feature}</li>)}
      </ul>
      {action?.(id,plan)}
     </div>
    </article>;
   })}</div>}
  {ready&&<div className="plan-notes">
   <div><Icon name="clock"/>{tr('Insights limits reset at midnight UTC. Reopening the same chart that day does not count again.')}</div>
   <div><Icon name="shield"/>{tr(catalog.plans.lifetime_core?'Pro and Unlimited renew at the selected billing interval. Lifetime Core is a one-time payment. Review the total in Paddle before paying. Taxes may apply.':'Paid plans renew at the selected billing interval. Review the total in Paddle before paying. Taxes may apply. You can cancel from Billing.')}</div>
  </div>}
 </div>;
}
