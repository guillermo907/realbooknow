import * as membership from '../src/lib/membership.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {settingsForPlan,settingsPatchForPlan,canRequestInsights,canUseInsights,insightSettings,insightSongKey,canPreviewInsights,INSIGHTS_DEMO} from '../src/lib/premium-access.js';
import {normalizeSettings} from '../src/store/themes.js';
const account={available:true,user:{id:8,plan:'free',status:'active'}},grant={allowed:true,userId:8,expiresAt:Date.now()+60000};
test('Keycenter can be hidden and restored in both guest demos and free Insights sessions',()=>{
 const defaults=normalizeSettings({});
 for(const visible of [false,true]){
  const patch=settingsPatchForPlan({harmonyShowKeycenter:visible},false);
  const saved=settingsForPlan({...defaults,...patch,harmonyInsights:true,guestInsightDemo:true},defaults,false);
  for(const session of [insightSettings(saved,{available:true,user:null},null,INSIGHTS_DEMO),insightSettings(saved,account,grant)]){
   assert.equal(session.harmonyInsights,true);
   assert.equal(session.harmonyShowKeycenter,visible);
  }
 }
});
test('guest preview permits only the canonical original music, without issuing account access',()=>{
 const guest={available:true,user:null},settings={harmonyInsights:false,harmonyFollow:true};
 assert.equal(canPreviewInsights(guest,INSIGHTS_DEMO),true);
 assert.equal(canRequestInsights(guest),false);assert.equal(canUseInsights(guest),false);
 assert.equal(insightSettings(settings,guest,null,INSIGHTS_DEMO).harmonyInsights,false);
 assert.equal(insightSettings(settings,guest,null,INSIGHTS_DEMO).harmonyFollow,false);
 const fresh=normalizeSettings({});
 assert.equal(fresh.harmonyInsights,false);assert.equal(fresh.guestInsightDemo,false);
 assert.equal(insightSettings(fresh,guest,null,INSIGHTS_DEMO).harmonyInsights,false);
 assert.equal(insightSettings({...settings,guestInsightDemo:true},guest,null,INSIGHTS_DEMO).harmonyInsights,true);
 assert.equal(insightSettings({...settings,guestInsightDemo:true},guest,null,INSIGHTS_DEMO).harmonyFollow,true);
 assert.equal(insightSettings({...settings,guestInsightDemo:false},guest,null,INSIGHTS_DEMO).harmonyInsights,false);
 for(const patch of [{chart:'C^7 | G7'}, {key:'C'}, {meter:[3,4]}, {trashed:true}])assert.equal(insightSettings({...settings,harmonyInsights:true},guest,null,{...INSIGHTS_DEMO,...patch}).harmonyInsights,false);
 assert.equal(canPreviewInsights(guest,{...INSIGHTS_DEMO,id:'duplicate-original'}),true,'a copy is the same one musical demo, not another allowance');
 for(const a of [account,{...account,user:{...account.user,status:'suspended'}},{...guest,loading:true},undefined])assert.equal(canPreviewInsights(a,INSIGHTS_DEMO),false);
 assert.equal(insightSettings(settings,account,null,INSIGHTS_DEMO).harmonyInsights,false,'sign-in still requires a real server grant');
});
test('Free uses a current per-account grant, with no bypass for Pro, guests, suspension or an expired day',()=>{
 assert.ok(canRequestInsights(account));assert.ok(canUseInsights(account,grant));assert.ok(!canUseInsights(account));
 for(const patch of [{offline:true},{available:false},{loading:true},{user:null},{user:{id:8,status:'suspended',plan:'pro'}}])assert.ok(!canUseInsights({...account,...patch},grant));
 for(const g of [{...grant,userId:9},{...grant,allowed:false},{...grant,expiresAt:Date.now()-1}])assert.equal(insightSettings({harmonyInsights:true},account,g).harmonyInsights,false);
 assert.equal(canUseInsights({...account,user:{id:8,status:'active',plan:'pro'}}),false);
});
test('the daily song identity survives display transposition and duplicate library IDs without recording a title',async()=>{
 const song={id:'a',title:'Private title',chart:'C^7 | D-7 G7',key:'C',meter:[4,4]};const first=await insightSongKey(song);
 assert.match(first,/^[a-f0-9]{64}$/);assert.equal(first,await insightSongKey({...song,id:'b',title:'Another',transpose:5}));
 assert.notEqual(first,await insightSongKey({...song,chart:'C^7 | F-7 Bb7'}));
});
const require=createRequire(import.meta.url),babel=require('next/dist/compiled/babel/bundle');
function fixture(file,{master=true,ready=true}={}){
 const requests=[],policy={ready,revision:3,plans:{free:{name:'Free',price:0,daily:1,level:'beginner',features:[],priceText:'0.00'},pro:{name:'Pro',price:12000,daily:10,level:'intermediate',features:[],priceText:'120.00'},premium:{name:'Premium',price:22000,daily:-1,level:'advanced',features:[],priceText:'220.00'}}},state=file==='AdminSubscriptions.jsx'?[policy,false,'']:[policy];let cursor=0;
 const runtime={...React,useEffect(){},useState:initial=>{const i=cursor++;if(!(i in state))state[i]=initial;return [state[i],next=>state[i]=typeof next==='function'?next(state[i]):next];}};
 const module={exports:{}},code=babel.core().transformSync(readFileSync('src/components/'+file,'utf8'),{babelrc:false,configFile:false,presets:[[babel.presetEnv(),{targets:{node:'current'},modules:'commonjs'}],[babel.presetReact(),{runtime:'classic'}]]}).code;
 vm.runInNewContext(code,{module,exports:module.exports,require:name=>{
 if(name==='react')return runtime;if(name==='../lib/membership.js')return membership;if(name==='../store/AccountProvider.jsx')return {useAccount:()=>({user:{masterAdmin:master},csrf:'token'})};if(name==='../store/LanguageProvider.jsx')return {useI18n:()=>({tr:(s,p={})=>s.replace(/\{(\d+)\}/g,(_,n)=>p[n]??'')})};if(name==='./Icon.jsx')return {__esModule:true,default:()=>null};if(name==='../lib/account-api.js')return {accountRequest:async(action,options)=>{requests.push({action,...options});return policy;}};throw Error(name);
 }});return {requests,state,render:()=>{cursor=0;return module.exports.default();}};
}
function nodes(n,p){return !React.isValidElement(n)?[]:[...(p(n)?[n]:[]),...React.Children.toArray(n.props.children).flatMap(c=>nodes(c,p))];}
test('subscription admin writes explicit allowance limits with CSRF/revision and hides edits from non-owners or pending migrations',async()=>{
 const f=fixture('AdminSubscriptions.jsx');let tree=f.render();const inputs=nodes(tree,n=>n.type==='input'&&n.props.type!=='checkbox');assert.equal(inputs.length,9);inputs[1].props.onChange({target:{value:'2'}});tree=f.render();await nodes(tree,n=>n.type==='form')[0].props.onSubmit({preventDefault(){}});
 assert.deepEqual(JSON.parse(JSON.stringify(f.requests[0])),{action:'admin-plans',method:'PUT',csrf:'token',body:{revision:3,plans:Object.fromEntries(Object.entries(f.state[0].plans).map(([id,{priceText,annualText,mxnText,mxnAnnualText,...plan}])=>[id,{...plan,annualPrice:null,mxnPrice:null,mxnAnnualPrice:null,daily:id==='free'?2:plan.daily}]))}});
 assert.equal(nodes(fixture('AdminSubscriptions.jsx',{master:false}).render(),n=>n.type==='form').length,0);
 assert.match(renderToStaticMarkup(fixture('AdminSubscriptions.jsx',{ready:false}).render()),/005_billing/);
});
test('subscription admin publishes an editable Lifetime Core description with the existing revision',async()=>{
 const f=fixture('AdminSubscriptions.jsx');let tree=f.render();
 const lifetime=nodes(tree,n=>n.type==='fieldset'&&nodes(n,child=>child.type==='legend'&&child.props.children==='Lifetime Core').length)[0];
 const spanish=nodes(lifetime,n=>n.type==='textarea')[1];
 spanish.props.onChange({target:{value:'Pago único para las funciones incluidas'}});
 tree=f.render();await nodes(tree,n=>n.type==='form')[0].props.onSubmit({preventDefault(){}});
 assert.equal(f.requests[0].body.descriptions.lifetime_core.es,'Pago único para las funciones incluidas');
 assert.equal(f.requests[0].body.revision,3);
 assert.equal(f.requests[0].body.plans.pro.price,12000);
});
test('the public Info section shows the configured plan limits and their reset periods',()=>{
 const html=renderToStaticMarkup(fixture('SubscriptionInfo.jsx').render());assert.match(html,/1 song with Insights per week/);assert.match(html,/10 songs with Insights per day/);assert.match(html,/Unlimited songs with Insights/);assert.match(html,/midnight UTC/);assert.match(html,/Compare plans/);
});
