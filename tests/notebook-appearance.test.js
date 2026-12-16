import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {NOTEBOOK_MENUS,notebookAppearance,notebookMenu,notebookEnabled} from '../src/lib/notebook-appearance.js';

function php(code){const result=spawnSync('php',['-r',`require 'server/api/bootstrap.php';require 'server/api/site.php';${code}`],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);return JSON.parse(result.stdout);}

test('only the search-scope menu receives the notebook by default',()=>{
 for(const [menu] of NOTEBOOK_MENUS)assert.equal(notebookEnabled({},menu),menu==='search');
 assert.equal(notebookMenu('search-scope-dialog'),'search');assert.equal(notebookMenu('band-room'),'mixer');assert.equal(notebookMenu('','account'),'account');assert.equal(notebookMenu('mobile-menu-dialog'),undefined);
 assert.equal(notebookEnabled({notebook:{enabled:false,menus:['search']}},'search'),false);
 assert.deepEqual(notebookAppearance({enabled:true,menus:['search','settings','search','invalid']}),{enabled:true,menus:['search','settings']});
});

test('server notebook defaults and every supported menu round-trip',()=>{
 assert.deepEqual(php('echo json_encode(site_document([]));').appearance.notebook,{enabled:true,menus:['search']});
 for(const enabled of [true,false]){
  const value={appearance:{notebook:{enabled,menus:NOTEBOOK_MENUS.map(([key])=>key)}}};
  assert.deepEqual(php(`echo json_encode(validate_site(json_decode(${JSON.stringify(JSON.stringify(value))},true),[]));`).appearance.notebook,value.appearance.notebook);
 }
 for(const invalid of ["['enabled'=>'false']","['enabled'=>null]","['menus'=>null]","['menus'=>['bogus']]","['menus'=>'search']","['other'=>true]"]){
  assert.match(php(`validate_site(['appearance'=>['notebook'=>${invalid}]],[]);`).error,/Invalid notebook/);
 }
});

test('master administrator identity is explicit or the sole unambiguous configured administrator',()=>{
 const owner={email:'owner@example.test',google_sub:'owner-id'},other={email:'other@example.test',google_sub:'other-id'};
 const check=(identity,config)=>php(`echo json_encode(is_master_admin(json_decode(${JSON.stringify(JSON.stringify(identity))},true),json_decode(${JSON.stringify(JSON.stringify(config))},true)));`);
 assert.equal(check(owner,{admin_emails:['OWNER@example.test']}),true);assert.equal(check(other,{admin_emails:['owner@example.test']}),false);
 const several={admin_emails:['owner@example.test','other@example.test']};assert.equal(check(owner,several),false);assert.equal(check(other,several),false);
 const explicit={...several,master_admin_subject:'owner-id'};assert.equal(check(owner,explicit),true);assert.equal(check(other,explicit),false);
 assert.equal(check(owner,{}),false);assert.equal(check(owner,{admin_emails:['owner@example.test'],admin_subjects:['other-id']}),false);
});

test('ordinary admins cannot alter notebook settings and omitted protected preferences are preserved',()=>{
 const current={appearance:{notebook:{enabled:true,menus:['search','settings']}}};
 const saved=JSON.stringify(JSON.stringify(current));
 const modify=master=>php(`echo json_encode(protect_notebook_settings(['appearance'=>['notebook'=>['enabled'=>false,'menus'=>['search']]]],json_decode(${saved},true),${master}));`);
 assert.match(modify('false').error,/Only the master administrator/);
 assert.equal(modify('true').appearance.notebook.enabled,false);
 const preserved=php(`echo json_encode(protect_notebook_settings(['content'=>['tagline'=>'New']],json_decode(${saved},true),false));`);
 assert.deepEqual(preserved.appearance.notebook,current.appearance.notebook);
 const same=php(`echo json_encode(protect_notebook_settings(['appearance'=>['notebook'=>['enabled'=>true,'menus'=>['settings','search']]]],json_decode(${saved},true),false));`);
 assert.equal(same.appearance.notebook.enabled,true);
});
