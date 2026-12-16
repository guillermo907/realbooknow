import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {UsageClock,UsageCollector,observeProPromotions} from '../src/lib/usage-telemetry.js';
import {apiURL,accountRequest,accountSession,LibrarySync} from '../src/lib/account-api.js';

test('usage excludes hidden, unfocused and idle periods and bounds sleep gaps',()=>{
 let now=0;const clock=new UsageClock({now:()=>now});clock.context({visible:true,focused:true});now=30000;assert.equal(clock.snapshot().activeSeconds,30);
 clock.context({visible:false});now=60000;assert.equal(clock.snapshot().activeSeconds,30);
 clock.context({visible:true,focused:false,playing:true});now=90000;assert.equal(clock.snapshot().playbackSeconds,0);
 clock.context({focused:true});clock.activity();now=120000;let snapshot=clock.snapshot();assert.equal(snapshot.activeSeconds,60);assert.equal(snapshot.playbackSeconds,30);
 for(let i=0;i<4;i++){now+=30000;clock.snapshot();}assert.equal(clock.snapshot().activeSeconds,150,'idle cutoff stops active time but visible playback can continue');
 clock.context({playing:false});const previous=clock.snapshot().activeSeconds;now+=3600000;assert.equal(clock.snapshot().activeSeconds,previous,'suspended devices do not accumulate a long session');clock.activity();now+=1000;assert.equal(clock.snapshot().activeSeconds,previous+1);
});
test('usage retries keep an identical batch, coalesce sends and deduplicate impressions',async()=>{
 let counter=0,calls=0,release;const seen=[],clock={snapshot:()=>({activeSeconds:1,playbackSeconds:0})};
 const usage=new UsageCollector({clock,uuid:()=>String(++counter),send:async batch=>{seen.push(JSON.stringify(batch));if(++calls===1)throw Error('network');if(calls===2)await new Promise(resolve=>{release=resolve;});}});
 assert.equal(usage.event('pro_impression','account-pro'),true);assert.equal(usage.event('pro_impression','account-pro'),false);assert.equal(usage.event('feature','private-song-name'),false);
 assert.equal(await usage.flush(),false);usage.event('feature','chart_open');const first=usage.flush(),second=usage.flush();release();await Promise.all([first,second]);assert.equal(calls,2);assert.equal(seen[0],seen[1]);await usage.flush();assert.equal(calls,3);assert.equal(JSON.parse(seen[2]).events[0].name,'chart_open');usage.stop();assert.equal(usage.event('feature','chart_open'),false);assert.equal(await usage.flush(),false);
});
test('a rejected usage request stops collecting rather than retrying after revocation',async()=>{
 const usage=new UsageCollector({uuid:()=> 'id',send:async()=>{throw Object.assign(Error('revoked'),{status:403});}});usage.event('feature','chart_open');assert.equal(await usage.flush(),false);assert.equal(usage.stopped,true);assert.equal(usage.queue.length,0);
});
test('Pro impressions require a continuous visible focused second; hidden/removal cancels and actions are separate',()=>{
 const docEvents=new Map(),winEvents=new Map(),timers=new Map();let timerId=0,callback,mutation,focus=true;
 const promotion={isConnected:true,getAttribute:()=> 'account-pro'},doc={visibilityState:'visible',hasFocus:()=>focus,body:{},querySelectorAll:()=>promotion.isConnected?[promotion]:[],addEventListener:(n,fn)=>docEvents.set(n,fn),removeEventListener:n=>docEvents.delete(n)},win={addEventListener:(n,fn)=>winEvents.set(n,fn),removeEventListener:n=>winEvents.delete(n)};
 const sent=[],collector=new UsageCollector({uuid:()=> 'id',send:async()=>{}});collector.event=(kind,name)=>sent.push([kind,name]);
 const stop=observeProPromotions({root:doc,document:doc,window:win,collector,IntersectionObserver:class{constructor(fn){callback=fn;}observe(){}unobserve(){}disconnect(){}},MutationObserver:class{constructor(fn){mutation=fn;}observe(){}disconnect(){}},setTimer:fn=>{timers.set(++timerId,fn);return timerId;},clearTimer:id=>timers.delete(id)});
 callback([{target:promotion,isIntersecting:true,intersectionRatio:.49}]);assert.equal(timers.size,0);callback([{target:promotion,isIntersecting:true,intersectionRatio:.6}]);assert.equal(timers.size,1);doc.visibilityState='hidden';docEvents.get('visibilitychange')();assert.equal(timers.size,0);assert.deepEqual(sent,[]);
 doc.visibilityState='visible';docEvents.get('visibilitychange')();const fire=()=>{const entries=[...timers.values()];timers.clear();for(const fn of entries)fn();};fire();assert.deepEqual(sent,[['pro_impression','account-pro']]);
 const action={getAttribute:()=> 'pro_click',closest:()=>promotion};docEvents.get('click')({target:{closest:()=>action}});assert.equal(sent.at(-1)[0],'pro_click');focus=false;winEvents.get('blur')();docEvents.get('click')({target:{closest:()=>action}});assert.equal(sent.length,2);
 focus=true;winEvents.get('focus')();promotion.isConnected=false;mutation();assert.equal(timers.size,0);stop();assert.equal(docEvents.size,0);assert.equal(winEvents.size,0);
});
test('PHP account management validates registration, role revocation, ownership, audit, consent, totals and retries transactionally',()=>{
 const result=spawnSync('php',['tests/php/users-integration.php'],{encoding:'utf8'});assert.equal(result.status,0,result.stderr||result.stdout);assert.ok(JSON.parse(result.stdout).checks>=32);
});
test('real user endpoints deny guests and the write guard rejects CSRF and foreign origins',()=>{
 const dir=mkdtempSync(join(tmpdir(),'jazzbook-users-auth-')),config=join(dir,'config.php');writeFileSync(config,"<?php return ['db_dsn'=>'mysql:host=invalid;dbname=test','base_url'=>'http://localhost','allow_local_http'=>true];");
 try{
  const run=code=>{const result=spawnSync('php',['-r',code],{encoding:'utf8',env:{...process.env,JAZZBOOK_CONFIG:config}});assert.equal(result.status,0,result.stderr);return JSON.parse(result.stdout);};
  for(const action of ['admin-users','privacy','usage'])assert.equal(run(`$_GET=['action'=>'${action}'];$_SERVER['REQUEST_METHOD']='GET';require 'server/api/index.php';`).error,'Sign in with Google first.');
  const base="require 'server/api/bootstrap.php';$_SESSION=['csrf'=>'correct'];$_SERVER['REQUEST_METHOD']='PUT';$_SERVER['CONTENT_TYPE']='application/json';";
  assert.match(run(base+"$_SERVER['HTTP_X_CSRF_TOKEN']='wrong';write_request('PUT');").error,/Session expired/);
  assert.match(run(base+"$_SERVER['HTTP_X_CSRF_TOKEN']='correct';$_SERVER['HTTP_ORIGIN']='https://evil.example';write_request('PUT');").error,/Origin rejected/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('account requests encode filters and offline cached accounts cannot retain administrative authority',async()=>{
 assert.equal(new URL(apiURL('admin-users',{q:'a+b@example.com',page:2}),'https://example.test').searchParams.get('q'),'a+b@example.com');
 const fetch=globalThis.fetch,storage=globalThis.localStorage;globalThis.localStorage={getItem:()=>JSON.stringify({id:1,admin:true,masterAdmin:true,managementAvailable:true}),setItem(){},removeItem(){}};
 try{globalThis.fetch=async()=>{throw Error('offline');};const session=await accountSession();assert.equal(session.offline,true);assert.equal(session.user.admin,false);assert.equal(session.user.masterAdmin,false);assert.equal(session.user.managementAvailable,false);
  let options;globalThis.fetch=async(_url,args)=>{options=args;return {ok:true,json:async()=>({ok:true})};};await accountRequest('usage',{method:'POST',body:{a:1},csrf:'token',keepalive:true});assert.equal(options.keepalive,true);assert.equal(options.headers['X-CSRF-Token'],'token');assert.equal(options.credentials,'same-origin');
 }finally{globalThis.fetch=fetch;globalThis.localStorage=storage;}
});

test('closed account sync cannot schedule cloud writes or announce pending work after suspension',async()=>{
 const statuses=[],writes=[];const sync=new LibrarySync({request:async(...args)=>{writes.push(args);return {revision:1};},onStatus:status=>statuses.push(status)});sync.close();sync.schedule({chart:'private'});assert.equal(await sync.flush(),false);assert.deepEqual(statuses,[]);assert.deepEqual(writes,[]);assert.equal(sync.pending,null);
});
