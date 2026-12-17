const base=process.env.NEXT_PUBLIC_BASE_PATH||'';
export const membershipPath=(page='plans',locale='en')=>base+'/'+page+'/'+(locale==='en'?'':'?lang='+encodeURIComponent(locale));
export const membershipReturnPath=locale=>base+'/'+(['es','fr','de','ja'].includes(locale)?locale+'/':'');
export const insightLevelLabels={beginner:'Basic',intermediate:'Intermediate',advanced:'Advanced'};
export function insightAllowanceLabel(limit,tr,tier){
 if(tier==='free'&&limit>=0)return limit===1?tr('1 song with Insights per week'):tr('{0} songs with Insights per week',{0:limit});
 if(limit===-1)return tr('Unlimited songs with Insights');
 if(limit===1)return tr('1 song with Insights per day');
 return tr('{0} songs with Insights per day',{0:limit});
}

export function formatPlanPrice(cents,locale,currency='MXN'){
 return new Intl.NumberFormat(locale==='es'?'es-MX':locale,{style:'currency',currency,currencyDisplay:'code'}).format(cents/100);
}
