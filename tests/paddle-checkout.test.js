import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {paddleCheckoutOptions} from '../src/lib/paddle.js';

// Mocked Paddle payloads only: no real keys, no network, no invented live IDs.
const prices={
 pro:{month:'pri_01proaaaaaaaaaaaaaaaaaaaaa',year:'pri_01probbbbbbbbbbbbbbbbbbbbb'},
 premium:{month:'pri_01unlaaaaaaaaaaaaaaaaaaaaa',year:'pri_01unlb bbbbbbbbbbbbbbbbbbbb'.replace(' ','')},
};
for(const tier of Object.values(prices))for(const id of Object.values(tier))assert.match(id,/^pri_[a-z0-9]{26}$/);

function php(program){
 const run=spawnSync('php',['-r',`
  function config(){return $GLOBALS['settings']??[];}
  function fail($code,$message){throw new RuntimeException($message,$code);}
  require 'server/api/plan-catalog.php';
  require 'server/api/paddle.php';
  $settings=['environment'=>'sandbox','checkout_enabled'=>true,
   'client_token'=>'test_fixture','api_key'=>'pdl_sdbx_fixture','webhook_secret'=>'pdl_ntfset_fixture',
   'prices'=>json_decode('${JSON.stringify(prices)}',true),'test_user_ids'=>[23]];
  ${program}`],{encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 return JSON.parse(run.stdout);
}

test('checkout stays closed until config is complete and sandbox is tester-only',()=>{
 const result=php(`
  $owner=['id'=>1,'status'=>'active','masterAdmin'=>true];
  $member=['id'=>23,'status'=>'active','masterAdmin'=>false];
  $other=['id'=>24,'status'=>'active','masterAdmin'=>false];
  $incomplete=$settings;$incomplete['prices']['pro']['year']='';
  $live=array_replace($settings,['environment'=>'live','client_token'=>'live_fixture','api_key'=>'pdl_live_fixture']);
  echo json_encode([
   paddle_config_complete($settings),paddle_config_complete($incomplete),
   paddle_checkout_open($owner,$settings),paddle_checkout_open($member,$settings),
   paddle_checkout_open($other,$settings),paddle_checkout_open(null,$settings),
   paddle_checkout_open(null,$live),
   paddle_public_config($other,$settings),
   array_keys(paddle_public_config($owner,$settings)),
  ]);`);
 assert.deepEqual(result.slice(0,7),[true,false,true,true,false,false,true]);
 assert.equal(result[7].enabled,false);
 assert.equal(result[7].clientToken,null);
 assert.ok(!result[8].includes('apiKey')&&!result[8].includes('webhookSecret'));
});

test('Paddle signatures bind timestamp and raw body, with rotation support',()=>{
 const result=php(`
  $now=1700000000;$secret='<redacted>';$raw='{"event_type":"subscription.created"}';
  $good=hash_hmac('sha256',$now.':'.$raw,$secret);
  echo json_encode([
   paddle_webhook_signature($raw,'ts='.$now.';h1='.$good,$secret,$now),
   paddle_webhook_signature($raw.' ','ts='.$now.';h1='.$good,$secret,$now),
   paddle_webhook_signature($raw,'ts='.($now-301).';h1='.hash_hmac('sha256',($now-301).':'.$raw,$secret),$secret,$now),
   paddle_webhook_signature($raw,'ts='.$now.';h1=deadbeef;h1='.$good,$secret,$now),
   paddle_webhook_signature($raw,'ts='.$now.';h1='.$good,'wrong',$now),
  ]);`);
 assert.deepEqual(result,[true,false,false,true,false]);
});

test('verified webhooks activate, update, cancel and deduplicate entitlements',()=>{
 const result=php(`
  $db=new PDO('sqlite::memory:');
  $db->exec("CREATE TABLE jazzbook_meta(name TEXT,value TEXT);INSERT INTO jazzbook_meta VALUES('schema','6');
   CREATE TABLE jazzbook_users(id INT PRIMARY KEY);INSERT INTO jazzbook_users VALUES(7);
   CREATE TABLE jazzbook_paddle_billing(user_id INT,environment TEXT,paddle_customer TEXT,paddle_subscription TEXT,tier TEXT,status TEXT,period_end INT,cancel_at_end INT,last_event_at INT,PRIMARY KEY(user_id,environment));
   CREATE TABLE jazzbook_paddle_events(event_id TEXT PRIMARY KEY,environment TEXT,event_type TEXT,occurred_at INT);");
  $future=gmdate('c',time()+86400*30);
  $sub=['id'=>'sub_fixture','customer_id'=>'ctm_fixture','status'=>'active',
   'custom_data'=>['jazzcoda_user_id'=>'7'],
   'items'=>[['price'=>['id'=>$settings['prices']['pro']['year']]]],
   'current_billing_period'=>['ends_at'=>$future]];
  $created=['event_id'=>'evt_1','event_type'=>'subscription.created','occurred_at'=>gmdate('c'),'data'=>$sub];
  $outcomes=[paddle_apply_event($db,$created,$settings),paddle_apply_event($db,$created,$settings)];
  $row=paddle_billing_record($db,7,'sandbox');
  $access=['masterAdmin'=>false,'plan'=>'free'];
  $plans=[account_plan_for_billing($access,$row)];
  $updated=$sub;$updated['items']=[['price'=>['id'=>$settings['prices']['premium']['year']]]];
  $updated['scheduled_change']=['action'=>'cancel','effective_at'=>$future];
  $outcomes[]=paddle_apply_event($db,['event_id'=>'evt_2','event_type'=>'subscription.updated','occurred_at'=>gmdate('c',time()+60),'data'=>$updated],$settings);
  $row=paddle_billing_record($db,7,'sandbox');$plans[]=account_plan_for_billing($access,$row);
  $cancelAtEnd=(int)$row['cancel_at_end'];
  $canceled=$updated;unset($canceled['scheduled_change']);$canceled['status']='canceled';$canceled['canceled_at']=gmdate('c',time()+120);
  $outcomes[]=paddle_apply_event($db,['event_id'=>'evt_3','event_type'=>'subscription.canceled','occurred_at'=>gmdate('c',time()+120),'data'=>$canceled],$settings);
  $plans[]=account_plan_for_billing($access,paddle_billing_record($db,7,'sandbox'));
  // transaction.completed reconciles through the (mocked) API fetch.
  $txn=['event_id'=>'evt_4','event_type'=>'transaction.completed','occurred_at'=>gmdate('c',time()+180),
   'data'=>['id'=>'txn_fixture','subscription_id'=>'sub_fixture','customer_id'=>'ctm_fixture',
    'custom_data'=>['jazzcoda_user_id'=>'7'],'items'=>[['price'=>['id'=>$settings['prices']['pro']['month']]]]]];
  $fetch=fn($id)=>array_replace($sub,['status'=>'active']);
  $outcomes[]=paddle_apply_event($db,$txn,$settings,$fetch);
  $plans[]=account_plan_for_billing($access,paddle_billing_record($db,7,'sandbox'));
  $outcomes[]=paddle_apply_event($db,['event_id'=>'evt_5','event_type'=>'customer.created','data'=>[]],$settings);
  echo json_encode([$outcomes,$plans,$cancelAtEnd]);`);
 assert.deepEqual(result[0],['applied','duplicate','applied','applied','applied','ignored']);
 assert.deepEqual(result[1],['pro','premium','free','pro']);
 assert.equal(result[2],1);
});

test('overlay options carry price, email and account mapping only when open',()=>{
 const config={enabled:true,environment:'sandbox',clientToken:'test_fixture',prices,user:{id:7,email:'member@example.com'}};
 const options=paddleCheckoutOptions(config,{tier:'premium',interval:'year',locale:'es',successUrl:'https://jazzcoda.com/plans/?checkout=complete'});
 assert.equal(options.items[0].priceId,prices.premium.year);
 assert.equal(options.customData.jazzcoda_user_id,'7');
 assert.equal(options.customer.email,'member@example.com');
 assert.equal(options.settings.displayMode,'overlay');
 assert.equal(paddleCheckoutOptions({...config,enabled:false},{tier:'pro',interval:'year'}),null);
 assert.equal(paddleCheckoutOptions({...config,user:null},{tier:'pro',interval:'year'}),null);
});

test('no real Paddle credentials or price IDs are committed',()=>{
 for(const file of ['src/lib/paddle.js','src/components/PaddlePricingActions.jsx','server/api/paddle.php','server/private/config.example.php']){
  const source=readFileSync(file,'utf8');
  assert.doesNotMatch(source,/pri_[a-z0-9]{26}/,file);
  assert.doesNotMatch(source,/(test|live)_[a-z0-9]{16,}|pdl_(sdbx|live|ntfset)_[a-z0-9]{16,}/i,file);
 }
 const page=readFileSync('src/components/PricingPage.jsx','utf8');
 assert.match(page,/PaddlePricingActions/);
 const index=readFileSync('server/api/index.php','utf8');
 assert.match(index,/paddle-webhook/);
});
