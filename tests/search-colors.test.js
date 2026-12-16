import {themeMixerColors} from '../src/lib/mixer-colors.js';
import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {themeSearchColors} from '../src/lib/search-colors.js';import {baseStockThemes,contrast} from '../src/store/themes.js';
const server=value=>spawnSync('php',['-r',"require 'server/api/bootstrap.php';require 'server/api/site.php';echo json_encode(validate_site(['appearance'=>json_decode($argv[1],true)],[]));",JSON.stringify(value)],{encoding:'utf8'});
test('search palette checkbox round-trips through global site validation and defaults to stock',()=>{assert.equal(JSON.parse(server({}).stdout).appearance.searchUseThemeColors,false);for(const enabled of [false,true]){const r=server({searchUseThemeColors:enabled,searchStyle:'dots',accountTagStyle:'outline',navbar:{height:64}});assert.equal(r.status,0,r.stderr);const v=JSON.parse(r.stdout).appearance;assert.equal(v.searchUseThemeColors,enabled);assert.equal(v.searchStyle,'dots');assert.equal(v.accountTagStyle,'outline');assert.equal(v.navbar.height,64);}for(const enabled of ['true',1,[]])assert.match(JSON.parse(server({searchUseThemeColors:enabled}).stdout).error,/Invalid search theme-color setting/);});
test('all stock themes produce lively theme-specific palettes with readable magnifier ink',()=>{const palettes=baseStockThemes().map(theme=>{const p=themeSearchColors(theme);for(const key of ['--dot-warm','--dot-orange','--dot-coral','--dot-pink'])assert.match(p[key],/^#[0-9a-f]{6}$/);assert.ok(contrast(p['--search-lens-ink'],p['--dot-pink'])>=4.5);assert.ok(p['--search-spectrum'].includes(p['--dot-pink']));return JSON.stringify(p);});assert.equal(new Set(palettes).size,palettes.length);});
test('invalid themes safely fall back and a changed theme recomputes derived colors',()=>{assert.deepEqual(themeSearchColors(null),{});assert.deepEqual(themeSearchColors({}),{});const t=baseStockThemes()[0],before=themeSearchColors(t),after=themeSearchColors({...t,section:'#f060a0'});assert.notEqual(before['--dot-pink'],after['--dot-pink']);});

test('paper and custom light themes use About colors with separate readable inks',()=>{
 const paper=baseStockThemes().find(t=>t.id==='paper');
 for(const theme of [paper,{...paper,id:'custom',bg:'#f7f1e4',surface:'#fffbf1',text:'#10141f'}]){
  const palette=themeSearchColors(theme),mixer=themeMixerColors(theme);
  for(const [tone,role,color] of [['one','drums','#ffbf58'],['two','bass','#68d7b2'],['three','piano','#2544b6'],['four','record','#ee4829']]){
   assert.equal(palette['--search-band-'+tone],color);
   assert.equal(mixer['--mixer-'+role],color);
   assert.ok(contrast(mixer['--mixer-'+role+'-ink'],theme.surface)>=4.5);
  }
 }
});

test('dark, mixed and monochrome palettes keep the existing theme-based treatment',()=>{
 const [stage,paper]=baseStockThemes();
 assert.equal(themeSearchColors(stage)['--dot-warm'],'#e8a36e');
 for(const theme of [{...paper,text:'#ffffff'},{...paper,bg:stage.bg},{...paper,surface:stage.surface},
  {...paper,bg:'#ffffff',section:'#222222',highlight:'#555555',accent:'#333333'}]){
  assert.equal(themeSearchColors(theme)['--band-ink-one'],undefined);
 }
});
