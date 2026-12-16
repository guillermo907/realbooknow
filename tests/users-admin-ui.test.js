import * as seo from '../src/lib/seo.js';
import * as accountIdentity from '../src/lib/account-identity.js';
import * as membership from '../src/lib/membership.js';
import * as legal from '../src/lib/legal.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {translate} from '../src/lib/i18n.js';
const require=createRequire(import.meta.url),babel=require('next/dist/compiled/babel/bundle');
const nodes=(node,predicate)=>!React.isValidElement(node)?[]:[...(predicate(node)?[node]:[]),...React.Children.toArray(node.props.children).flatMap(child=>nodes(child,predicate))];
const person={id:2,name:'Example musician',email:'example@example.test',status:'active',role:'member',plan:'free',masterAdmin:false,accessRevision:4,analyticsConsent:true,createdAt:'2026-12-01 12:00:00',lastLogin:'2026-12-07 10:00:00'};
const usage={sessions:3,measured_users:1,active_seconds:420,playback_seconds:180,events:[{kind:'pro_impression',name:'account-pro',count:2,users:1}]};
function setup({master=true,locale='en',ownerDetail=false,file='AdminUsers.jsx',accountOverride={}}={}){
 const account={user:{id:1,admin:true,masterAdmin:master,managementAvailable:true,status:'active',analyticsConsent:null},offline:false,csrf:'csrf',...accountOverride},requests=[],states=file==='AdminUsers.jsx'?[{users:[person],total:1,page:1,pageSize:25,counts:{registered:1,suspended:0,opted_in:1},usage},{user:{...person,masterAdmin:ownerDetail},usage,audit:[]},{status:'active',role:'member',plan:'free',reason:''},'',{q:'',status:'all',page:1},false,'','']:[];let cursor=0;
 const runtime={...React,useState:initial=>{const i=cursor++;if(!(i in states))states[i]=typeof initial==='function'?initial():initial;return [states[i],value=>{states[i]=typeof value==='function'?value(states[i]):value;}];},useRef:value=>({current:value}),useEffect(){}};
 const tr=(key,params)=>translate(key,locale,params),module={exports:{}},code=babel.core().transformSync(readFileSync('src/components/'+file,'utf8'),{babelrc:false,configFile:false,presets:[[babel.presetEnv(),{targets:{node:'current'},modules:'commonjs'}],[babel.presetReact(),{runtime:'classic'}]]}).code;
 vm.runInNewContext(code,{module,exports:module.exports,location:{assign:url=>requests.push({navigation:url})},require:name=>{
  if(name==='./AboutLink.jsx')return {__esModule:true,default:setup({file:'AboutLink.jsx'}).render};
  if(name==='../lib/legal.js')return legal;if(name==='../lib/seo.js')return seo;if(name==='../lib/account-identity.js')return accountIdentity;if(name==='../lib/membership.js')return membership;if(name==='react')return runtime;if(name==='./AccountNavButton.jsx')return {__esModule:true,default:({onClick,disabled})=>React.createElement('button',{onClick,disabled,className:'account-trigger'},'Sign in')};if(name==='./Dialog.jsx')return {default:({children})=>children,__esModule:true};if(name==='../store/Store.jsx')return {useData:()=>({})};if(name==='./Icon.jsx')return {default:()=>null,__esModule:true};if(name==='../store/AccountProvider.jsx')return {useAccount:()=>account};if(name==='../store/LanguageProvider.jsx')return {useI18n:()=>({tr,locale})};if(name==='../lib/account-api.js')return {apiURL:action=>'/api/index.php?action='+action,accountRequest:async(action,options={})=>{requests.push({action,...options});return options.query?.userId?{user:person,usage,audit:[]}:{users:[person],total:1,page:1,pageSize:25,counts:{registered:1},usage};}};throw Error(name);
 }});return {account,states,requests,render:(props={})=>{cursor=0;return module.exports.default(props);}};
}
test('user management is hidden from ordinary administrators and has no access edit for the protected owner',()=>{
 let fixture=setup({master:false});assert.match(renderToStaticMarkup(fixture.render()),/Master administrator access required/);assert.equal(fixture.requests.length,0);
 fixture=setup({ownerDetail:true});const tree=fixture.render();assert.ok(!nodes(tree,node=>node.type==='button'&&node.props.children==='Save access').length);assert.match(renderToStaticMarkup(tree),/master administrator account is protected/);
});
test('the owner edits explicit status, role and plan using the selected account revision and CSRF',async()=>{
 const fixture=setup();let tree=fixture.render();const detail=nodes(tree,node=>node.props.className==='admin-user-detail')[0],selects=nodes(detail,node=>node.type==='select');assert.equal(selects.length,1);selects[0].props.onChange({target:{value:'suspended'}});nodes(detail,node=>node.type==='input'&&node.props.type==='radio'&&node.props.value==='pro')[0].props.onChange();tree=fixture.render();await nodes(nodes(tree,node=>node.props.className==='admin-user-detail')[0],node=>node.type==='form')[0].props.onSubmit({preventDefault(){}});
 const write=fixture.requests.find(request=>request.method==='PUT');assert.equal(write.action,'admin-users');assert.equal(write.csrf,'csrf');assert.equal(write.body.userId,2);assert.equal(write.body.revision,4);assert.equal(write.body.status,'suspended');assert.equal(write.body.plan,'pro');assert.equal(write.body.role,'member');
});
test('search and pagination keep explicit filters and all four languages render the users interface',()=>{
 for(const locale of ['en','es','fr','de']){const fixture=setup({locale}),tree=fixture.render(),html=renderToStaticMarkup(tree);assert.ok(html.includes(translate('Users and access',locale)));assert.ok(html.includes(translate('Active time',locale)));assert.ok(html.includes(translate('Pro impression',locale)));assert.match(html,/admin-users-table-wrap/);}
 const fixture=setup(),tree=fixture.render(),form=nodes(tree,node=>node.props.className==='admin-user-search')[0];nodes(form,node=>node.type==='input')[0].props.onChange({target:{value:'person@example.test'}});nodes(fixture.render(),node=>node.props.className==='admin-user-search')[0].props.onSubmit({preventDefault(){}});assert.equal(fixture.states[4].q,'person@example.test');assert.equal(fixture.states[4].page,1);
});
test('usage consent is only offered online to signed-in eligible users and is explicit rather than preselected',async()=>{
 const saved=[],fixture=setup({file:'UsageConsent.jsx',accountOverride:{setUsageConsent:async value=>saved.push(value)}}),tree=fixture.render();assert.match(renderToStaticMarkup(tree),/No chart content or search text/);const buttons=nodes(tree,node=>node.type==='button');assert.equal(buttons.length,2);await buttons[1].props.onClick();assert.deepEqual(saved,[true]);
 fixture.account.user.analyticsConsent=false;assert.equal(fixture.render(),null);fixture.account.user.analyticsConsent=null;fixture.account.offline=true;assert.equal(fixture.render(),null);fixture.account.offline=false;fixture.account.user.status='suspended';assert.equal(fixture.render(),null);
});

test('membership and administrator role are independent explicit choices',async()=>{
 const fixture=setup();let tree=fixture.render(),detail=nodes(tree,node=>node.props.className==='admin-user-detail')[0];
 const choices=nodes(detail,node=>node.type==='input'&&node.props.type==='radio');assert.deepEqual(choices.map(node=>node.props.value),['free','pro','unlimited','member','admin']);
 choices.find(node=>node.props.value==='admin').props.onChange();tree=fixture.render();await nodes(nodes(tree,node=>node.props.className==='admin-user-detail')[0],node=>node.type==='form')[0].props.onSubmit({preventDefault(){}});
 const write=fixture.requests.find(request=>request.method==='PUT');assert.equal(write.body.role,'admin');assert.equal(write.body.plan,'free');
});

test('the Insights login prompt always offers the navbar sign-in ticket and flushes the library before Google navigation',async()=>{
 for(const available of [true,false]){const steps=[],f=setup({file:'Account.jsx',accountOverride:{user:null,available,flush:async()=>steps.push('flushed')}});const tree=f.render({insightsPrompt:true,onClose(){}});assert.equal(tree.props.title,'Sign in to use Insights');const html=renderToStaticMarkup(tree);assert.match(html,/analyze other songs and use your daily allowance/);assert.match(html,/Sign in<\/button>/);const login=nodes(tree,n=>n.props.user===null&&typeof n.props.onClick==='function')[0];assert.ok(login);assert.equal(login.props.disabled,false);await login.props.onClick();assert.deepEqual(steps,['flushed']);assert.equal(f.requests[0].navigation,'/api/index.php?action=login');}
});


test('the account keeps its profile photo while only the owner can switch preview roles',async()=>{
 const image='https://lh3.googleusercontent.com/account-photo';
 const changes=[],owner={...person,admin:true,masterAdmin:true,canPreviewAccount:true,picture:image};
 const f=setup({file:'Account.jsx',accountOverride:{user:owner,setAccountPreview:async value=>changes.push(value)}});
 let tree=f.render();
 assert.equal(nodes(tree,n=>n.type==='img')[0].props.src,image);
 let dropdown=nodes(tree,n=>n.type==='select')[0];
 assert.deepEqual(nodes(dropdown,n=>n.type==='option').map(n=>n.props.value),['none','free','pro','premium','admin']);
 await dropdown.props.onChange({target:{value:'free'}});
 f.account.user={...owner,masterAdmin:false,admin:false,previewAs:'free'};
 tree=f.render();
 assert.equal(nodes(tree,n=>n.type==='select')[0].props.value,'free');
 assert.match(renderToStaticMarkup(tree),/Account preview is active/);
 await nodes(tree,n=>n.type==='select')[0].props.onChange({target:{value:'none'}});
 assert.deepEqual(changes,['free','none']);
 f.account.user=person;
 assert.equal(nodes(f.render(),n=>n.type==='select').length,0);
});

test('the account features the illustrated About link in the active language',()=>{
 for(const locale of seo.SEO_LANGUAGES){
  const tree=setup({file:'Account.jsx',locale,accountOverride:{user:null,available:true}}).render({onClose(){}});
  const html=renderToStaticMarkup(tree);
  assert.ok(html.includes('class="about-invite"'));
  assert.ok(html.includes('href="'+seo.publicPath(locale,true)+'"'));
  assert.ok(html.includes('aria-label="'+seo.seoCopy[locale].about+'"'));
  assert.ok(html.includes('/about/tenor-720.webp'));
 }
});
