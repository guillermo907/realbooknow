import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {publicTheme} from '../src/lib/public-theme.js';
import {baseStockThemes,contrast} from '../src/store/palette.js';

const site={appearance:{aboutUseThemeColors:true}};
test('Public pages opt in and follow the selected stock, published and custom palettes',()=>{
 assert.equal(publicTheme({}),null);
 for(const t of baseStockThemes()){
  const vars=publicTheme(site,{theme:t.id});
  assert.equal(vars['--paper'],t.surface);
  for(const token of ['--ink','--quiet','--note','--link'])assert.ok(contrast(vars[token],t.surface)>=4.5);
  for(const token of ['--light','--gold','--rose','--teal'])assert.ok(contrast(vars[token],vars['--cover'])>=4.5);
 }
 const changed={...baseStockThemes()[0],surface:'#101010'};
 assert.equal(publicTheme({...site,themes:[changed]},{theme:changed.id})['--paper'],changed.surface);
 const settings={theme:'custom',customThemes:[{...changed,id:'custom'}]};
 assert.equal(publicTheme(site,settings,true)['--paper'],changed.surface);
 assert.notEqual(publicTheme(site,settings,false)['--paper'],changed.surface);
});
test('PHP saves the public palette option only for master admins and preserves it on legacy updates',()=>{
 const run=code=>JSON.parse(execFileSync('php',['-r',"require 'server/api/bootstrap.php';require 'server/api/site.php';$v=['appearance'=>['aboutUseThemeColors'=>true]];echo json_encode("+code+");"]));
 assert.equal(run('site_document()').appearance.aboutUseThemeColors,false);
 assert.equal(run('validate_site(protect_about_theme($v,[],true),[])').appearance.aboutUseThemeColors,true);
 assert.equal(run('protect_about_theme([],$v,false)').appearance.aboutUseThemeColors,true);
 assert.match(run('protect_about_theme($v,[],false)').error,/master/);
 assert.match(run("validate_site(['appearance'=>['aboutUseThemeColors'=>'false']],[])").error,/Invalid/);
});
