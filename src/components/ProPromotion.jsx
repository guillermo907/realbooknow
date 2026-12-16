import React from 'react';
// Wrap real, approved promotion content; creating the wrapper records no view.
// CTA/dismiss buttons opt in via data-pro-promotion-action="pro_click"/"pro_dismiss".
export default function ProPromotion({campaign,children,...props}){
 if(!/^[a-z0-9_-]{1,64}$/.test(campaign||''))throw Error('Invalid promotion campaign.');
 return <section {...props} data-pro-promotion={campaign}>{children}</section>;
}
