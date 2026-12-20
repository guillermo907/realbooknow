import React,{useEffect,useState} from 'react';
import {useAccount} from '../store/AccountProvider.jsx';
import {useI18n} from '../store/LanguageProvider.jsx';
import {accountRequest} from '../lib/account-api.js';

const planTitles={free:'Free',pro:'Pro',premium:'Unlimited',lifetime_core:'Lifetime Core'};
const descriptionLocales=[['en','English'],['es','Español'],['fr','Français'],['de','Deutsch'],['ja','日本語']];
const launchPricing={
 free:{name:'Free',daily:1,currency:'USD'},
 pro:{name:'Pro',daily:10,currency:'USD',priceText:'6.99',annualText:'49.00',mxnText:'119.00',mxnAnnualText:'849.00'},
 premium:{name:'Unlimited',daily:-1,currency:'USD',priceText:'9.99',annualText:'79.00',mxnText:'179.00',mxnAnnualText:'1399.00'},
};

export default function AdminSubscriptions(){
 const account=useAccount(),{tr}=useI18n();
 const [draft,setDraft]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const master=account.user?.masterAdmin===true&&!account.offline;
 async function load(){
  setBusy(true);setMessage('');
  try{applyDraft(await accountRequest('admin-plans'));}catch(e){setMessage(e.message);}finally{setBusy(false);}
 }
 useEffect(()=>{if(master)load();},[master]);
 if(!master)return <p>{tr('Master administrator access required.')}</p>;

 function applyDraft(catalog){
  setDraft({...catalog,plans:Object.fromEntries(Object.entries(catalog.plans).map(([id,plan])=>[id,{
   ...plan,
   mxnText:plan.mxnPrice==null?'':(plan.mxnPrice/100).toFixed(2),
   mxnAnnualText:plan.mxnAnnualPrice==null?'':(plan.mxnAnnualPrice/100).toFixed(2),
   annualText:plan.annualPrice==null?'':(plan.annualPrice/100).toFixed(2),priceText:plan.price==null?'':(plan.price/100).toFixed(2),
  }]))});
 }

 function update(tier,key,value){
  setDraft(previous=>({...previous,plans:{...previous.plans,[tier]:{...previous.plans[tier],[key]:value}}}));
 }
 function updateDescription(tier,locale,value){
  setDraft(previous=>({...previous,descriptions:{...previous.descriptions,[tier]:{...previous.descriptions?.[tier],[locale]:value}}}));
 }

 async function save(event){
  event.preventDefault();
  setBusy(true);setMessage('');
  try{
   const plans=Object.fromEntries(Object.entries(draft.plans).map(([id,{priceText,annualText,mxnText,mxnAnnualText,...plan}])=>[id,{
    ...plan,price:id==='free'?0:priceText===''?null:Math.round(Number(priceText)*100),
    annualPrice:id==='free'||annualText===''?null:Math.round(Number(annualText)*100),
    mxnPrice:id!=='free'&&plan.currency==='USD'&&mxnText!==''?Math.round(Number(mxnText)*100):null,
    mxnAnnualPrice:id!=='free'&&plan.currency==='USD'&&mxnAnnualText!==''?Math.round(Number(mxnAnnualText)*100):null,
    features:typeof plan.features==='string'?plan.features.split('\n').map(line=>line.trim()).filter(Boolean):plan.features,
   }]));
   applyDraft(await accountRequest('admin-plans',{method:'PUT',csrf:account.csrf,body:{revision:draft.revision,plans,...(draft.descriptions?{descriptions:draft.descriptions}:{})}}));
   setMessage('Subscription plans published.');
  }catch(e){setMessage(e.message);}finally{setBusy(false);}
 }

 return <section className="admin-users">
  <h2 className="users-heading">{tr('Subscriptions')}</h2>
  <p>{tr('Set the public plan names, prices and benefits. New prices apply to new subscriptions.')}</p>
  {message&&<p role="status">{tr(message)}</p>}
  {draft&&!draft.ready&&<p role="alert">{tr('Import 005_billing.sql to enable billing.')}</p>}
  {draft?.ready&&<form onSubmit={save} className="subscription-editor">
   <h3>{tr('Pricing')}</h3>
   <button type="button" className="button secondary" disabled={busy} onClick={()=>setDraft(previous=>({...previous,plans:Object.fromEntries(Object.entries(previous.plans).map(([id,plan])=>[id,{...plan,...launchPricing[id]}]))}))}>{tr('Load launch prices')}</button>
   {Object.entries(draft.plans).map(([id,plan])=><fieldset key={id} disabled={busy} className="admin-user-fields">
    <legend>{tr(planTitles[id])}</legend>
    <label>{tr('Public plan name')}<input required maxLength={70} value={plan.name} onChange={e=>update(id,'name',e.target.value)}/></label>
    <label>{tr('Currency')}<select value={plan.currency??'MXN'} onChange={e=>update(id,'currency',e.target.value)}><option>MXN</option><option>USD</option></select></label>
    {id!=='free'&&[['priceText','Monthly price'],['annualText','Annual price']].map(([field,label])=>
     <label key={field}>{tr(label)}<input type="number" inputMode="decimal" min={plan.currency==='USD'?'.50':'10'} max="999999.99" step=".01" value={plan[field]} onChange={e=>update(id,field,e.target.value)}/></label>)}
    {id!=='free'&&plan.currency==='USD'&&[['mxnText','Monthly price in MXN'],['mxnAnnualText','Annual price in MXN']].map(([field,label])=>
     <label key={field}>{tr(label)}<input type="number" inputMode="decimal" min="10" max="999999.99" step=".01" value={plan[field]} onChange={e=>update(id,field,e.target.value)}/></label>)}
    {id==='premium'?<p>{tr('Unlimited songs with Insights')}</p>:<label>{tr(id==='free'?'Weekly Insights song limit':'Daily Insights song limit')}<input type="number" required min="0" max="10000" value={plan.daily} onChange={e=>update(id,'daily',e.target.value===''?'':Number(e.target.value))}/></label>}
    <label>{tr('Highest Insights level')}<select value={plan.level} onChange={e=>update(id,'level',e.target.value)}>
     {[['beginner','Basic'],['intermediate','Intermediate'],['advanced','Advanced']].map(([value,label])=><option key={value} value={value}>{tr(label)}</option>)}
    </select></label>
    <label className="check-row"><input type="checkbox" checked={plan.follow!==false} onChange={e=>update(id,'follow',e.target.checked)}/>{tr('Follow harmony during playback')}</label>
    <label>{tr('Additional benefits, one per line')}<textarea rows={4} value={Array.isArray(plan.features)?plan.features.join('\n'):plan.features} onChange={e=>update(id,'features',e.target.value)}/></label>
   </fieldset>)}
   <h3>{tr('Public plan descriptions')}</h3>
   <p className="small-copy">{tr('These descriptions appear on the public Pricing and Plans pages. They do not change prices or access.')}</p>
   {Object.entries(planTitles).map(([tier,title])=><fieldset key={tier} disabled={busy} className="admin-user-fields">
    <legend>{tr(title)}</legend>
    {descriptionLocales.map(([locale,label])=><label key={locale}>{label}<textarea rows={3} maxLength={1200} value={draft.descriptions?.[tier]?.[locale]??''} onChange={e=>updateDescription(tier,locale,e.target.value)}/></label>)}
   </fieldset>)}
   <fieldset disabled={busy} className="admin-user-fields">
    <legend>{tr('Discounts')}</legend>
    <p>{tr('Enable Stripe promotion codes for each plan. Set discount amounts, expiry and redemption limits in Stripe.')}</p>
    {['pro','premium'].map(id=><label key={id} className="check-row"><input type="checkbox" checked={draft.plans[id].promotionCodes===true} onChange={e=>update(id,'promotionCodes',e.target.checked)}/>{draft.plans[id].name}</label>)}
    <a href="https://dashboard.stripe.com/coupons" target="_blank" rel="noreferrer">{tr('Manage discounts in Stripe')}</a>
   </fieldset>
   <p className="small-copy">{tr('Free resets Monday at midnight UTC. Pro resets daily at midnight UTC. Reopening a chart during the same period uses no extra slot, and your allowance is shared across devices.')}</p>
   <p className="small-copy">{tr('Leave a paid price blank to close new sales. Insights limits and levels apply to existing members too.')}</p>
   <button className="button primary" disabled={busy}>{tr('Publish settings')}</button>
  </form>}
  <button type="button" className="button secondary" disabled={busy} onClick={load}>{tr('Reload')}</button>
 </section>;
}
