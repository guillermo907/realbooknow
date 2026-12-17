import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {insightSettings} from '../src/lib/premium-access.js';

function php(program) {
 const run=spawnSync('php',['-r',`require 'server/api/bootstrap.php';require 'server/api/billing.php';${program}`],{encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 return JSON.parse(run.stdout);
}

test('paid access lasts through scheduled cancellation and falls back after expiration or nonpayment',()=>{
 const states=php(`
 $access=['masterAdmin'=>false,'plan'=>'free'];
 $paid=['tier'=>'premium','status'=>'active','period_end'=>time()+3600,'cancel_at_end'=>1];
 echo json_encode([
  account_plan_for_billing($access,$paid),
  account_plan_for_billing($access,array_replace($paid,['period_end'=>time()-1])),
  account_plan_for_billing($access,array_replace($paid,['status'=>'past_due'])),
  account_plan_for_billing(['masterAdmin'=>false,'plan'=>'pro'],null),
  account_plan_for_billing(['masterAdmin'=>false,'plan'=>'unlimited'],null),
 ]);`);
 assert.deepEqual(states,['premium','free','free','pro','premium']);
});

test('Stripe signatures bind the raw body and expire, including when secrets rotate',()=>{
 const results=php(`
 $now=1000000;$secret='whsec_test';$raw='{"type":"invoice.paid"}';
 $make=fn($t)=>'t='.$t.',v1=older,v1='.hash_hmac('sha256',$t.'.'.$raw,$secret);
 echo json_encode([
  stripe_webhook_signature($raw,$make($now),$secret,$now),
  stripe_webhook_signature($raw.' ',$make($now),$secret,$now),
  stripe_webhook_signature($raw,$make($now-301),$secret,$now),
  stripe_webhook_signature($raw,$make($now),'wrong',$now),
 ]);`);
 assert.deepEqual(results,[true,false,false,false]);
});

test('authoritative Stripe snapshots read the current item period and exclude completed cancellations',()=>{
 const result=php(`
 $sub=['id'=>'sub_123','status'=>'active','metadata'=>['jazzbook_user'=>'2','jazzbook_tier'=>'pro'],
 'items'=>['data'=>[['current_period_end'=>1900000000,'price'=>['unit_amount'=>14900]]]],'cancel_at_period_end'=>true];
 echo json_encode([stripe_subscription_snapshot([$sub],2),
 stripe_subscription_snapshot([array_replace($sub,['status'=>'canceled'])],2)]);`);
 assert.deepEqual(result[0],{stripe_subscription:'sub_123',tier:'pro',status:'active',period_end:1900000000,monthly_price:14900,cancel_at_end:1});
 assert.equal(result[1].stripe_subscription,null);
});

test('published catalog edits preserve the three tiers, validated cent amounts and unlimited Premium',()=>{
 const valid=php(`
 $plans=default_plan_catalog();$plans['premium']['name']='Studio Plus';$plans['premium']['price']=14900;
 $plans['premium']['features']=['Practice library'];echo json_encode(validate_plan_catalog($plans));`);
 assert.equal(valid.premium.name,'Studio Plus');
 assert.equal(valid.premium.price,14900);
 assert.deepEqual(valid.premium.features,['Practice library']);
 assert.equal(valid.premium.daily,-1);
 const weekly=php(`$plans=default_plan_catalog(7,1);echo json_encode(validate_plan_catalog($plans));`);
 assert.equal(weekly.free.daily,7);
 assert.ok(php(`$plans=default_plan_catalog(8,1);validate_plan_catalog($plans);`).error);
 for(const invalid of [
  "$plans['premium']['daily']=20;",
  "$plans['pro']['price']='10000';",
  "$plans['pro']['daily']=0;",
  "$plans['free']['price']=1000;",
 ])assert.ok(php(`$plans=default_plan_catalog();${invalid}validate_plan_catalog($plans);`).error);
});

test('the granted tier limits the visible Insights level without rewriting personal settings',()=>{
 const account={available:true,user:{id:2,status:'active'}};
 const grant={allowed:true,userId:2,expiresAt:Date.now()+5000,level:'intermediate',follow:false};
 const settings={harmonyInsights:true,harmonyFollow:true,harmonyLearningLevel:'advanced'};
 const result=insightSettings(settings,account,grant);
 assert.equal(result.harmonyLearningLevel,'intermediate');
 assert.equal(result.harmonyMaxLevel,'intermediate');
 assert.equal(result.harmonyFollow,false);
 assert.equal(settings.harmonyLearningLevel,'advanced');
});


test('role preview retains the owner identity while restricting effective privileges',()=>{
 const results=php(`
 $owner=['id'=>42,'masterAdmin'=>true,'admin'=>true,'role'=>'admin','plan'=>'premium'];
 $member=['id'=>43,'masterAdmin'=>false,'admin'=>false,'role'=>'member','plan'=>'free'];
 echo json_encode([
  account_preview($owner,'free'),account_preview($owner,'pro'),account_preview($owner,'premium'),
  account_preview($owner,'admin'),account_preview($owner,'none'),account_preview($member,'premium')
 ]);`);
 assert.deepEqual(results.slice(0,4).map(user=>[user.id,user.role,user.plan,user.masterAdmin,user.canPreviewAccount]),[
  [42,'member','free',false,true],[42,'member','pro',false,true],[42,'member','premium',false,true],[42,'admin','free',false,true],
 ]);
 assert.equal(results[4].masterAdmin,true);
 assert.equal(results[5].plan,'free');
 assert.equal(results[5].previewAs,undefined);
});

test('USD monthly and annual prices are validated together with promotion policy',()=>{
 const valid=php(`
 $plans=default_plan_catalog();$plans['pro']=array_replace($plans['pro'],
 ['currency'=>'USD','price'=>699,'annualPrice'=>4900,'mxnPrice'=>11900,'mxnAnnualPrice'=>84900,'promotionCodes'=>true]);
 echo json_encode(validate_plan_catalog($plans));`);
 assert.equal(valid.pro.price,699);
 assert.equal(valid.pro.annualPrice,4900);
 assert.equal(valid.pro.currency,'USD');
 assert.equal(valid.pro.mxnPrice,11900);
 assert.equal(valid.pro.mxnAnnualPrice,84900);
 assert.equal(valid.pro.promotionCodes,true);
 for(const invalid of [
  "$plans['pro']['annualPrice']='4900';",
  "$plans['pro']['currency']='JPY';",
  "$plans['pro']['promotionCodes']='false';",
  "$plans['free']['annualPrice']=4900;",
  "$plans['pro']['mxnPrice']=11900;",
 ])assert.ok(php(`$plans=default_plan_catalog();${invalid}validate_plan_catalog($plans);`).error);
});

test('test checkout is restricted to the active owner and explicitly named members',()=>{
 const results=php(`
 $settings=['stripe_secret_key'=>'rk_test_fixture','stripe_test_user_ids'=>[23]];
 $member=['id'=>23,'status'=>'active','masterAdmin'=>false];
 $owner=['id'=>1,'status'=>'active','masterAdmin'=>true];
 echo json_encode([
  stripe_test_access($owner,$settings),stripe_test_access($member,$settings),
  stripe_test_access($owner+['previewAs'=>'free'],$settings),
  stripe_test_access(array_replace($member,['status'=>'suspended']),$settings),
  stripe_test_access(array_replace($member,['id'=>24,'admin'=>true]),$settings),
  stripe_test_access($owner,['stripe_secret_key'=>'sk_live_fixture']),
  stripe_test_access($owner,[]),
 ]);`);
 assert.deepEqual(results,[true,true,false,false,false,false,false]);
});

test('sandbox records and checkout cannot leak into live access or unauthorized accounts',()=>{
 const run=spawnSync('php',['-r',`
 require 'server/api/plan-catalog.php';
 require 'server/api/billing.php';
 function config(){return $GLOBALS['settings'];}
 function fail($code,$message){throw new RuntimeException($message,$code);}
 $settings=['stripe_secret_key'=>'sk_test_fixture','stripe_checkout_enabled'=>true,'stripe_webhook_secret'=>'whsec_fixture'];
 $db=new PDO('sqlite::memory:');
 $db->exec("CREATE TABLE jazzbook_billing(user_id INT,live_mode INT,tier TEXT);
 INSERT INTO jazzbook_billing VALUES (2,0,'premium'),(2,1,'pro')");
 $member=['id'=>2,'status'=>'active','masterAdmin'=>false,'plan'=>'free'];
 $owner=array_replace($member,['masterAdmin'=>true,'manualPlan'=>'pro']);
 $attempt=function($user,$mode)use($db){
  try{create_billing_checkout($db,$user,['testMode'=>$mode,'tier'=>'pro','revision'=>1]);}
  catch(RuntimeException $e){return $e->getCode();}
 };
 $results=[account_billing_record($db,$member),$attempt($member,true),$attempt($owner,false),
  billing_status_response($member,null)['testCheckoutEnabled'],billing_status_response($owner,null)['testCheckoutEnabled']];
 $settings['stripe_test_user_ids']=[2];
 $results[]=account_billing_record($db,$member)['tier'];
 $settings['stripe_secret_key']='sk_live_fixture';
 $results[]=account_billing_record($db,$member)['tier'];
 $results[]=$attempt($member,true);
 $results[]=$attempt($owner,false);
 $results[]=billing_status_response($owner,null)['testCheckoutEnabled'];
 echo json_encode($results);`],{encoding:'utf8'});
 assert.equal(run.status,0,run.stderr);
 assert.deepEqual(JSON.parse(run.stdout),[null,403,409,false,true,'premium','pro',409,409,false]);
});
