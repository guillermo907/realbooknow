import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {NAVBAR_DEFAULTS,navbarAppearance,navbarVariables,navbarContrast,mixerHeaderAppearance} from '../src/lib/navbar-appearance.js';
const php=value=>spawnSync('php',['-r',"require 'server/api/bootstrap.php';require 'server/api/site.php';$v=json_decode($argv[1],true);echo json_encode(validate_site(['appearance'=>['accountTagStyle'=>'vinyl','navbar'=>$v]],[]));",JSON.stringify(value)],{encoding:'utf8'});
test('legacy defaults match server and each navbar setting survives the site save/read document shape',()=>{
 assert.deepEqual(JSON.parse(php({}).stdout).appearance.navbar,NAVBAR_DEFAULTS);
 for(const pattern of ['none','waves','dots','arcs'])for(const height of [44,48,76]){const v={...NAVBAR_DEFAULTS,floating:true,height,pattern,patternOpacity:16,customColors:true,background:'#102030',foreground:'#ffffff',accent:'#66ddaa'};const result=php(v);assert.equal(result.status,0,result.stderr);const saved=JSON.parse(result.stdout);assert.deepEqual(saved.appearance.navbar,v);assert.equal(saved.appearance.accountTagStyle,'vinyl');assert.deepEqual(navbarAppearance(saved.appearance.navbar),v);assert.equal(navbarVariables(v)['--navbar-space'],`${height+20}px`);}
});
test('server rejects unsafe colors, unsupported patterns, ranges, unknown fields and non-boolean switches',()=>{
 for(const patch of [{background:'url(javascript:alert(1))'},{accent:'red'},{foreground:'#fff'},{height:43},{height:77},{height:'48'},{patternOpacity:17},{patternOpacity:1},{pattern:'script'},{floating:1},{customColors:'true'},{applyToMixerHeaders:1},{applyToMixerHeaders:'false'},{css:'position:fixed'}]){const r=php({...NAVBAR_DEFAULTS,...patch});assert.match(JSON.parse(r.stdout).error,/Invalid|Unknown/);}
});
test('client normalizes malformed public data and only emits bounded CSS values',()=>{assert.deepEqual(navbarAppearance(null),NAVBAR_DEFAULTS);assert.deepEqual(navbarAppearance({height:999,pattern:'bad',accent:'url(x)'}),NAVBAR_DEFAULTS);assert.equal(navbarVariables({height:76})['--navbar-space'],'76px');assert.equal(navbarContrast({...NAVBAR_DEFAULTS,background:'#000000',foreground:'#ffffff'}),21);});

test('mixer-header opt-out persists without changing the navbar figure or legacy behavior',()=>{const legacy={...NAVBAR_DEFAULTS,pattern:'arcs'};delete legacy.applyToMixerHeaders;assert.equal(navbarAppearance(legacy).applyToMixerHeaders,true);assert.equal(mixerHeaderAppearance(legacy).pattern,'arcs');for(const enabled of [false,true]){const value={...NAVBAR_DEFAULTS,pattern:'waves',patternOpacity:12,applyToMixerHeaders:enabled};const result=php(value);assert.equal(result.status,0,result.stderr);const saved=JSON.parse(result.stdout).appearance.navbar;assert.equal(saved.applyToMixerHeaders,enabled);assert.equal(saved.pattern,'waves');assert.equal(saved.patternOpacity,12);assert.equal(navbarAppearance(saved).pattern,'waves');if(enabled)assert.equal(mixerHeaderAppearance(saved).pattern,'waves');else assert.equal(mixerHeaderAppearance(saved),undefined);}});

test('theme modes persist and keep navbar text and icons readable across presets',async()=>{
 const {presets,contrast}=await import('../src/store/themes.js');
 assert.equal(navbarVariables({},presets[0])['--navbar-background'],'var(--surface)');
 assert.equal(navbarAppearance({themeIntensity:'unknown'}).themeIntensity,'regular');
 assert.match(JSON.parse(php({themeIntensity:'unknown'}).stdout).error,/Invalid/);
 for(const themeIntensity of ['balanced','vivid']){
  const saved=JSON.parse(php({themeIntensity}).stdout).appearance.navbar;
  assert.equal(saved.themeIntensity,themeIntensity);
  for(const theme of presets){
   const vars=navbarVariables(saved,theme);
   for(const role of ['foreground','accent','tools','player']){
    assert.ok(contrast(vars['--navbar-'+role],vars['--navbar-background'])>=4.5,theme.id+' '+role);
   }
   assert.equal(navbarVariables({...saved,customColors:true},theme)['--navbar-background'],saved.background);
  }
 }
});
test('only the master can change intensity, older clients preserve it',()=>{
 const save=(navbar,master=false)=>JSON.parse(spawnSync('php',['-r',`require 'server/api/bootstrap.php';require 'server/api/site.php';
 $current=['appearance'=>['navbar'=>['themeIntensity'=>'vivid']]];
 echo json_encode(protect_navbar_intensity(['appearance'=>['navbar'=>json_decode($argv[1],true)]],$current,${master?'true':'false'}));`,JSON.stringify(navbar)],{encoding:'utf8'}).stdout);
 assert.equal(save({height:52}).appearance.navbar.themeIntensity,'vivid');
 assert.match(save({themeIntensity:'regular'}).error,/master/);
 assert.match(save({customColors:true}).error,/master/);
 assert.equal(save({themeIntensity:'balanced'},true).appearance.navbar.themeIntensity,'balanced');
});
