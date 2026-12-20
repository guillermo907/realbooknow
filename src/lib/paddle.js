import {accountRequest} from './account-api.js';

// Paddle.js overlay checkout. The browser only ever receives the public
// client-side token and price IDs from the server (action=paddle-config);
// the API key and webhook secret never leave the server. Checkout stays
// disabled until Guillermo creates the Paddle catalogue and enables it in
// the private server config — no price IDs are hard-coded here.
let configPromise=null;
let paddlePromise=null;

export function loadPaddleConfig(){
 if(!configPromise)configPromise=accountRequest('paddle-config').catch(()=>({enabled:false,user:null}));
 return configPromise;
}

export function paddleCheckoutOptions(config,{tier,interval,locale='en',successUrl}={}){
 if(tier==='lifetime_core'&&(interval!=='once'||!canBuyLifetime(config?.user)))return null;
 const priceId=config?.prices?.[tier]?.[interval];
 if(!config?.enabled||!priceId||!config.user?.id)return null;
 return {
  items:[{priceId,quantity:1}],
  customer:config.user.email?{email:config.user.email}:undefined,
  // Round-trips to the subscription/transaction so the verified webhook can
  // map the payment back to this JazzCoda account.
  customData:{jazzcoda_user_id:String(config.user.id)},
  settings:{displayMode:'overlay',locale,successUrl},
 };
}

export function canBuyLifetime(user){
 return !!user&&user.status==='active'&&!user.admin&&!user.masterAdmin&&!user.previewAs&&!user.lifetime
  &&!['premium','unlimited','lifetime_core'].includes(user.plan);
}

function loadPaddleJs(config){
 if(!paddlePromise){
  paddlePromise=new Promise((resolve,reject)=>{
   const finish=()=>{
    try{
     if(config.environment==='sandbox')window.Paddle.Environment.set('sandbox');
     window.Paddle.Initialize({token:config.clientToken,eventCallback:event=>{
      if(event?.name==='checkout.completed'){
       const base=process.env.NEXT_PUBLIC_BASE_PATH||'';
       window.location.assign(base+'/plans/?checkout=complete');
      }
     }});
     resolve(window.Paddle);
    }catch(error){reject(error);}
   };
   if(window.Paddle){finish();return;}
   const script=document.createElement('script');
   script.src='https://cdn.paddle.com/paddle/v2/paddle.js';
   script.async=true;
   script.onload=finish;
   script.onerror=()=>reject(Error('Paddle checkout could not load.'));
   document.head.appendChild(script);
  });
 }
 return paddlePromise;
}

export async function openPaddleCheckout(config,{tier,interval,locale='en'}={}){
 const base=process.env.NEXT_PUBLIC_BASE_PATH||'';
 const options=paddleCheckoutOptions(config,{
  tier,interval,locale,
  successUrl:window.location.origin+base+'/plans/?checkout=complete',
 });
 if(!options)throw Error('Checkout is not open yet.');
 const paddle=await loadPaddleJs(config);
 paddle.Checkout.open(options);
}
