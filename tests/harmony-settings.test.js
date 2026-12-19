import {normalizeSettings} from '../src/store/themes.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {harmonyRecommendationSettings,harmonyDisplaySettings,harmonyAnnotationLayout} from '../src/lib/harmony-settings.js';

function php(code){const r=spawnSync('php',['-r',`require 'server/api/bootstrap.php';require 'server/api/site.php';${code}`],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);}
const arg=value=>JSON.stringify(JSON.stringify(value));

test('legacy sites retain 3/5 defaults and client counts stay finite and ordered',()=>{
 assert.deepEqual(harmonyRecommendationSettings(),{fewerOptions:3,moreOptions:5,panelGradient:false});
 assert.deepEqual(php('echo json_encode(site_document());').harmonyInsights,harmonyRecommendationSettings());
 assert.deepEqual(harmonyRecommendationSettings({fewerOptions:8,moreOptions:2}),{fewerOptions:8,moreOptions:8,panelGradient:false});
 assert.deepEqual(harmonyRecommendationSettings({fewerOptions:0,moreOptions:99}),{fewerOptions:1,moreOptions:20,panelGradient:false});
 assert.deepEqual(harmonyRecommendationSettings({fewerOptions:'2',moreOptions:NaN}),{fewerOptions:3,moreOptions:5,panelGradient:false});
});

test('published totals round-trip and the server rejects malformed or decreasing counts',()=>{
 for(const limits of [{fewerOptions:1,moreOptions:1},{fewerOptions:2,moreOptions:7},{fewerOptions:20,moreOptions:20}]){
  const saved=php(`echo json_encode(validate_site(json_decode(${arg({harmonyInsights:limits})},true),[]));`);
  assert.deepEqual(saved.harmonyInsights,{...limits,panelGradient:false});assert.deepEqual(harmonyRecommendationSettings(saved.harmonyInsights),{...limits,panelGradient:false});
 }
 for(const value of [null,false,[],{fewerOptions:0},{moreOptions:21},{fewerOptions:'3'},{moreOptions:null},{fewerOptions:2.5},{fewerOptions:6,moreOptions:5},{unknown:2},{panelGradient:'true'},{panelGradient:1},{panelGradient:null}]){
  // [] decodes as a valid empty settings array in PHP, so use an indexed value instead.
  if(Array.isArray(value))value.push(3);
  assert.match(php(`validate_site(json_decode(${arg({harmonyInsights:value})},true),[]);`).error,/Invalid|Insights|More options/);
 }
});

test('master-only protection preserves saved counts when older clients omit them',()=>{
 const current={harmonyInsights:{fewerOptions:4,moreOptions:8,panelGradient:true}},input={harmonyInsights:{fewerOptions:2,moreOptions:6,panelGradient:true}};
 const protect=(value,master)=>php(`echo json_encode(protect_harmony_recommendation_settings(json_decode(${arg(value)},true),json_decode(${arg(current)},true),${master?'true':'false'}));`);
 assert.match(protect(input,false).error,/Only the master administrator/);
 assert.deepEqual(protect(input,true).harmonyInsights,input.harmonyInsights);
 assert.deepEqual(protect({content:{tagline:'new'}},false).harmonyInsights,current.harmonyInsights);
 assert.deepEqual(protect(current,false).harmonyInsights,current.harmonyInsights);
 assert.deepEqual(protect({harmonyInsights:{fewerOptions:4,moreOptions:8}},false).harmonyInsights,current.harmonyInsights,'older clients preserve the saved gradient');
 assert.match(protect({harmonyInsights:{...current.harmonyInsights,panelGradient:false}},false).error,/Only the master administrator/);
 const next={fewerOptions:4,moreOptions:8,panelGradient:false};assert.deepEqual(protect({harmonyInsights:next},true).harmonyInsights,next);
 for(const panelGradient of [false,true])assert.deepEqual(php(`echo json_encode(validate_site(json_decode(${arg({harmonyInsights:{...next,panelGradient}})},true),[]));`).harmonyInsights,{...next,panelGradient});
});

test('display preferences survive normalization with safe font limits and independent defaults',()=>{
 assert.deepEqual(harmonyDisplaySettings(),{harmonyShowScales:true,harmonyShowProgressions:true,harmonyShowChordDots:true,harmonyShowKeycenter:true,harmonySuggestionSize:100});
 const s=normalizeSettings({harmonyShowScales:false,harmonyShowProgressions:false,harmonyShowChordDots:true,harmonyShowKeycenter:false,harmonySuggestionSize:175});
 assert.deepEqual(harmonyDisplaySettings(s),{harmonyShowScales:false,harmonyShowProgressions:false,harmonyShowChordDots:true,harmonyShowKeycenter:false,harmonySuggestionSize:175});
 assert.equal(normalizeSettings({harmonySuggestionSize:999}).harmonySuggestionSize,200);assert.equal(normalizeSettings({harmonySuggestionSize:0}).harmonySuggestionSize,75);
 assert.equal(normalizeSettings({harmonySuggestionSize:Infinity}).harmonySuggestionSize,100);assert.equal(harmonyDisplaySettings({harmonyShowScales:'false'}).harmonyShowScales,true);
 for(const harmonySuggestionSize of [75,100,150,200]){const a=harmonyAnnotationLayout({harmonySuggestionSize});assert.ok(a.lineStep>=a.tagHeight+5);assert.ok(a.progressionOffset-a.tagHeight>=16);assert.ok(a.rowPadding>=a.dotOffset+4);}
 assert.ok(harmonyAnnotationLayout({harmonySuggestionSize:200}).font>harmonyAnnotationLayout({harmonySuggestionSize:100}).font);
});

test('only master admins can publish three gradient colors, and older saves preserve them',()=>{
 const gradient={useTheme:false,colors:['#ffbf58','#68d7b2','#2544b6']};
 const settings={...harmonyRecommendationSettings(),gradient};
 const saved={harmonyInsights:settings};
 const protect=(input,master)=>php(`echo json_encode(protect_harmony_recommendation_settings(json_decode(${arg(input)},true),json_decode(${arg(saved)},true),${master?'true':'false'}));`);
 assert.deepEqual(protect({harmonyInsights:harmonyRecommendationSettings()},false),saved);
 const changed={harmonyInsights:{...settings,gradient:{...gradient,useTheme:true}}};
 assert.match(protect(changed,false).error,/Only the master/);
 assert.deepEqual(protect(changed,true),changed);
 assert.deepEqual(php(`echo json_encode(validate_site(json_decode(${arg(saved)},true),[]));`).harmonyInsights,settings);
 for(const invalid of [null,{...gradient,useTheme:1},{...gradient,colors:['#123456']},{...gradient,colors:['red','#123456','#000000']}]){
  assert.match(php(`echo json_encode(validate_harmony_recommendation_settings(json_decode(${arg({gradient:invalid})},true)));`).error,/Invalid Harmonizer/);
 }
});
