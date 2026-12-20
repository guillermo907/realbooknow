import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import * as membership from '../src/lib/membership.js';
import * as i18n from '../src/lib/i18n.js';
import * as paddle from '../src/lib/paddle.js';

const babel=createRequire(import.meta.url)('next/dist/compiled/babel/bundle');
const component={exports:{}};
const code=babel.core().transformSync(readFileSync('src/components/PlanComparison.jsx','utf8'),{
 babelrc:false,configFile:false,presets:[[babel.presetEnv(),{targets:{node:'current'},modules:'commonjs'}],[babel.presetReact(),{runtime:'classic'}]]
}).code;
vm.runInNewContext(code,{module:component,exports:component.exports,require:name=>({
 'react':React,'../lib/membership.js':membership,'../lib/i18n.js':i18n,'./Icon.jsx':{__esModule:true,default:()=>null},
})[name]});
const catalog={ready:true,plans:{
 free:{name:'Starter',price:0,daily:0,level:'beginner',features:[]},
 pro:{name:'Practice',price:12000,daily:8,level:'intermediate',features:['Studio <One>'],follow:false},
 premium:{name:'Unlimited',price:null,daily:-1,level:'advanced',features:[],follow:true}
}};
const render=props=>renderToStaticMarkup(React.createElement(component.exports.default,{catalog,locale:'en',...props}));

test('Plans uses the published names, limits, playback settings and features',()=>{
 const html=render({});
 assert.equal(html.match(/<h2>/g).length,3);
 assert.match(html,/<h2>Practice<\/h2>/);
 assert.match(html,/8 songs with Insights per day/);
 assert.match(html,/Insights not included/);
 assert.match(html,/Unlimited songs with Insights/);
 assert.match(html,/Coming soon/);
 assert.match(html,/Studio &lt;One&gt;/);
 assert.equal(html.match(/Follow harmony during playback/g).length,1);
 assert.doesNotMatch(html,/Insights up to Basic/);
});

test('an existing subscription shows the contracted amount only on its own tier',()=>{
 const html=render({selected:'pro',subscription:{tier:'pro',monthlyPrice:9100}});
 assert.match(html,/data-tier="pro" data-chosen="true"/);
 assert.match(html,/91\.00/);
 assert.doesNotMatch(html,/120\.00/);
 assert.match(render({}),/120\.00/);
});

test('unpublished and offline catalogs show a preview without prices or checkout actions',()=>{
 for(const data of [false,{...catalog,ready:false}, {ready:true,plans:{}}]){
  const html=render({catalog:data,action:()=>assert.fail('Unexpected checkout')});
  assert.match(html,/Plan preview/);
  assert.doesNotMatch(html,/MXN|120\.00|8 songs|Studio &lt;One&gt;/);
 }
 assert.match(render({catalog:null}),/Loading plans/);
});

test('all supported locales render the plan benefits and the comparison actions',()=>{
 for(const locale of i18n.LANGUAGES){
  const html=render({locale,action:id=>React.createElement('button',{},id)});
  assert.ok(html.includes(i18n.translate('Included in every plan',locale)));
  assert.equal(html.match(/<button>/g).length,3);
  assert.equal(html.match(/class="plan-sleeve"/g).length,3);
 }
});

test('Plans distinguishes included sound controls from paid arrangements and recording',()=>{
  const html=render({locale:'es'});
  const cards=html.split('<article').slice(1);
  assert.match(cards[0],/Todos los niveles de volumen/);
  assert.match(cards[0],/Sonidos, tono y efectos/);
  assert.doesNotMatch(cards[0],/Grabación de tomas/);
  for(const card of cards.slice(1)){
   for(const feature of ['Arreglos de piano','Práctica con aumentos','Grabación de tomas','afinación y latencia'])assert.ok(card.includes(feature));
  }

});

test('published descriptions render as text in the comparison',()=>{
 const html=render({locale:'es',catalog:{...catalog,descriptions:{pro:{es:'Mi descripción <segura>'}}}});
 assert.match(html,/Mi descripción &lt;segura&gt;/);
});

function plansView({user={plan:'free'},billing={},enabled=true,lifetime=false}={}){
 const published={...catalog.plans,pro:{...catalog.plans.pro,annualPrice:84900}};
 if(lifetime)published.lifetime_core={name:'Lifetime Core',price:null,annualPrice:null,oneTimePrice:14900,currency:'USD',daily:10,level:'intermediate',features:[]};
 const state=['en',{...catalog,checkoutEnabled:enabled,testMode:false,...(lifetime?{provider:'paddle',lifetimeCheckoutEnabled:enabled}:{}),plans:published},{user,csrf:'fixture'},'MXN',false,null,billing,'','',false];
 const hooks={...React,useState:()=>[state.shift(),()=>{}],useCallback:f=>f,useEffect:()=>{}};
 const target={exports:{}};
 const script=babel.core().transformSync(readFileSync('src/components/MembershipPage.jsx','utf8'),{
  babelrc:false,configFile:false,presets:[[babel.presetEnv(),{targets:{node:'current'},modules:'commonjs'}],[babel.presetReact(),{runtime:'classic'}]]
 }).code;
 vm.runInNewContext(script,{process:{env:{}},module:target,exports:target.exports,require:name=>({
  react:hooks,'../lib/membership.js':membership,'../lib/i18n.js':i18n,'../lib/legal.js':{legalPath:()=>'/legal/'},
  '../lib/account-api.js':{apiURL:()=>'/login'},'./PlanComparison.jsx':component.exports,'../lib/paddle.js':paddle,
 })[name]||{__esModule:true,default:()=>null}});
 return renderToStaticMarkup(React.createElement(target.exports.default));
}
test('Plans offers direct monthly and annual checkout and keeps subscription management on the same page',()=>{
 const html=plansView();
 assert.match(html,/>Subscribe monthly</);
 assert.match(html,/>Subscribe annually</);
 assert.doesNotMatch(html,/href="\/billing|disabled=""/);
 assert.equal(plansView({enabled:false}).match(/disabled=""/g).length,2);
 assert.match(plansView({user:null}),/href="\/login"/);
 const member=plansView({user:{plan:'pro'},billing:{hasCustomer:true,subscription:{tier:'pro',status:'active'}}});
 assert.match(member,/Manage billing in Paddle/);
 assert.doesNotMatch(member,/Subscribe monthly/);
});

test('Lifetime Core is a separate USD one-time card, with sign-in, ownership and admin states',()=>{
 const billing={provider:'paddle',paddle:{enabled:true,prices:{lifetime_core:{once:'fixture'}}}};
 const card=html=>html.split('id="lifetime_core"')[1];
 assert.match(card(plansView({lifetime:true,user:null})),/149\.00.*One-time payment.*Sign in with Google/s);
 assert.match(card(plansView({lifetime:true,billing,user:{status:'active',plan:'free'}})),/Buy Lifetime Core/);
 assert.match(card(plansView({lifetime:true,billing,user:{status:'active',plan:'premium',admin:true}})),/Included with your account/);
 const owned=plansView({lifetime:true,user:{status:'active',plan:'lifetime_core'},billing:{...billing,plan:'lifetime_core',lifetime:{purchasedAt:1700000000}}});
 assert.match(owned,/Current plan · Lifetime Core/);
 assert.match(card(owned),/Current plan/);
 assert.doesNotMatch(card(owned),/Buy Lifetime Core/);
});
