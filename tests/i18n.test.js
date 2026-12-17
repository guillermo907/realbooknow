import * as seo from '../src/lib/seo.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {translate,resolveLanguage,localizedSiteContent,LANGUAGE_OPTIONS,TRANSLATIONS} from '../src/lib/i18n.js';
import {defaultSettings,normalizeSettings} from '../src/store/themes.js';
import {controlHelp,CONTROL_HELP} from '../src/lib/control-help.js';
import {PIANO_SOUNDS} from '../src/lib/piano-sounds.js';
import {BASS_SOUNDS} from '../src/lib/bass-sounds.js';
import {DRUM_SOUNDS} from '../src/lib/drum-sounds.js';
import * as languageRoutes from '../src/lib/language-route.js';

const require=createRequire(import.meta.url),babel=require('next/dist/compiled/babel/bundle');
const spanish=JSON.parse(readFileSync(new URL('../src/lib/locales/es.json',import.meta.url)));
const php=code=>spawnSync('php',['-r',"require 'server/api/bootstrap.php';require 'server/api/site.php';"+code],{encoding:'utf8'});

test('English is the initial default and an explicit personal preference wins over the admin default',()=>{
 assert.equal(defaultSettings.language,'auto');assert.equal(resolveLanguage('site',undefined),'en');
 assert.equal(resolveLanguage('site','es'),'es');assert.equal(resolveLanguage('en','es'),'en');assert.equal(resolveLanguage('es','en'),'es');
 for(const language of ['en','es','fr','de','site','auto'])assert.equal(normalizeSettings(JSON.parse(JSON.stringify({language}))).language,language);
 for(const language of ['it','',null,{},22])assert.equal(normalizeSettings({language}).language,'auto');
});

test('translations interpolate counts and musical data without changing unknown authored text',()=>{
 assert.equal(translate('Mixer & practice','en'),'Mixer & practice');assert.equal(translate('Mixer & practice','es'),'Mezclador y práctica');
 assert.equal(translate('Chorus {0}/{1} · Bar {2} · {3} BPM','es',{0:2,1:3,2:12,3:132}),'Vuelta 2/3 · Compás 12 · 132 BPM');
 assert.equal(translate('Publishing charts 2/40…','es'),'Publicando partituras 2/40…');
 assert.equal(translate(' Loop bars ','es'),' Repetir compases ');assert.equal(translate('   ','es'),'   ');
 for(const text of ['Copper After Midnight','C^7 D-7 G7b9','Guillermo López','Mi lista personal'])assert.equal(translate(text,'es'),text);
 assert.equal(translate('Open account for {0}','es',{0:'<b>Willy</b>'}),'Abrir cuenta de <b>Willy</b>');
});

test('French and German cover every interface message and preserve interpolation arguments',()=>{
 for(const locale of ['fr','de']){
  assert.deepEqual(Object.keys(TRANSLATIONS[locale]).sort(),Object.keys(spanish).sort());
  for(const [key,value] of Object.entries(TRANSLATIONS[locale])){
   assert.ok(typeof value==='string'&&value.trim(),locale+': '+key);
   assert.deepEqual((value.match(/\{\d+\}/g)||[]).sort(),(key.match(/\{\d+\}/g)||[]).sort(),locale+': '+key);
  }
 }
 assert.equal(translate('Mixer & practice','fr'),'Mixeur et pratique');
 assert.equal(translate('Mixer & practice','de'),'Mixer und Üben');
 assert.equal(translate('Publishing charts 2/40…','fr'),'Publication des grilles 2/40…');
 assert.equal(translate('Publishing charts 2/40…','de'),'Akkordblätter werden veröffentlicht: 2/40…');
 assert.equal(translate('Chorus {0}/{1} · Bar {2} · {3} BPM','de',{0:2,1:3,2:12,3:132}),'Durchlauf 2/3 · Takt 12 · 132 BPM');
});

test('Spanish authored site content is selected explicitly and English copy is retained as fallback',()=>{
 const site={content:{siteTitle:'Jazzbook',tagline:'One take',taglineEs:'Una toma'}};
 assert.equal(localizedSiteContent(site,'tagline','en'),'One take');assert.equal(localizedSiteContent(site,'tagline','es'),'Una toma');
 assert.equal(localizedSiteContent(site,'siteTitle','es'),'Jazzbook');assert.equal(localizedSiteContent(site,'helpText','es'),'');
});

test('every practical control help entry and timing hint has an authored Spanish translation',()=>{
 for(const key of [...Object.keys(CONTROL_HELP),'swingCurve.0.1','human.compMs']){
  assert.ok(controlHelp(key,'es').length>40,key);assert.notEqual(controlHelp(key,'es'),controlHelp(key),key);
 }
 for(const sounds of [PIANO_SOUNDS,BASS_SOUNDS,DRUM_SOUNDS])for(const sound of Object.values(sounds))assert.ok(Object.hasOwn(spanish,sound.name),sound.name);
});

test('French and German translate all musical-control help and instrument names',()=>{
 for(const locale of ['fr','de']){
  for(const key of [...Object.keys(CONTROL_HELP),'swingCurve.0.1','human.compMs']){
   assert.ok(controlHelp(key,locale).length>40,locale+': '+key);
   assert.notEqual(controlHelp(key,locale),controlHelp(key),locale+': '+key);
  }
  for(const sounds of [PIANO_SOUNDS,BASS_SOUNDS,DRUM_SOUNDS])for(const sound of Object.values(sounds))assert.ok(Object.hasOwn(TRANSLATIONS[locale],sound.name));
 }
});

test('localized site content and flag visibility persist through server validation',()=>{
 for(const [locale,suffix] of [['fr','Fr'],['de','De']])for(const flags of [true,false]){
  const site={appearance:{defaultLanguage:locale,languageFlags:flags},content:{tagline:'Original',...Object.fromEntries(['tagline','announcement','helpText'].map(key=>[key+suffix,locale+' '+key]))}};
  const result=spawnSync('php',['-r',"require 'server/api/bootstrap.php';require 'server/api/site.php';echo json_encode(validate_site(json_decode($argv[1],true),[]));",JSON.stringify(site)],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);const saved=JSON.parse(result.stdout);
  assert.equal(saved.appearance.defaultLanguage,locale);assert.equal(saved.appearance.languageFlags,flags);
  assert.equal(localizedSiteContent(saved,'tagline',locale),locale+' tagline');
  assert.equal(localizedSiteContent(saved,'tagline','en'),'Original');
 }
 assert.equal(JSON.parse(php('echo json_encode(validate_site([],[]));').stdout).appearance.languageFlags,true);
 for(const invalid of ["'false'",'0','[]','null'])assert.match(JSON.parse(php(`validate_site(['appearance'=>['languageFlags'=>${invalid}]],[]);`).stdout).error,/Invalid language flags/);
});

test('admin language and optional Spanish site copy round-trip through the PHP validator',()=>{
 for(const language of ['en','es','fr','de']){
  const result=php(`echo json_encode(validate_site(['appearance'=>['defaultLanguage'=>'${language}'],'content'=>['tagline'=>'Hello','taglineEs'=>'Hola','announcementEs'=>'Aviso','helpTextEs'=>'Ayuda']],[]));`);
  assert.equal(result.status,0,result.stderr);const site=JSON.parse(result.stdout);
  assert.equal(site.appearance.defaultLanguage,language);assert.equal(site.content.tagline,'Hello');assert.equal(site.content.taglineEs,'Hola');
 }
 assert.equal(JSON.parse(php('echo json_encode(validate_site([],[]));').stdout).appearance.defaultLanguage,'en');
 assert.equal(JSON.parse(php('echo json_encode(site_document([]));').stdout).appearance.defaultLanguage,'en');
 for(const expression of ["'it'","null","[]","true","22"]){const result=php(`validate_site(['appearance'=>['defaultLanguage'=>${expression}]],[]);`);assert.match(JSON.parse(result.stdout).error,/Invalid default language/);}
 assert.match(JSON.parse(php("validate_site(['content'=>['helpTextEs'=>str_repeat('x',5001)]],[]);").stdout).error,/Invalid/);
});

// Render the real components in memory using Next's existing Babel dependency.
// Provider dependencies are controlled; React context propagation is real.
function loadComponent(file,dependencies,globals={}){
 const source=readFileSync(new URL('../'+file,import.meta.url),'utf8');
 const code=babel.core().transformSync(source,{babelrc:false,configFile:false,presets:[[babel.presetEnv(),{targets:{node:'current'},modules:'commonjs'}],[babel.presetReact(),{runtime:'classic'}]]}).code;
 const module={exports:{}};vm.runInNewContext(code,{...globals,module,exports:module.exports,require:name=>{
  if(name==='react')return dependencies.react||React;if(name==='../lib/seo.js')return seo;if(name==='../lib/language-route.js')return languageRoutes;if(Object.hasOwn(dependencies,name))return dependencies[name];throw Error('Unexpected test dependency '+name);
 }});return module.exports;
}
const pickerReact={...React,useRef:()=>({current:null}),useEffect:()=>{}};

test('the navbar language menu supports selection with native names and accessible radio options',()=>{
 for(const locale of ['en','es','fr','de']){
  let selected;const {default:Picker}=loadComponent('src/components/LanguageSwitch.jsx',{
   react:pickerReact,
   '../store/LanguageProvider.jsx':{useI18n:()=>({locale,tr:(s,p)=>translate(s,locale,p),setLanguage:value=>{selected=value;}})},
   '../lib/i18n.js':{LANGUAGE_OPTIONS}
  });
  const element=Picker(),html=renderToStaticMarkup(element),[summary,menu]=React.Children.toArray(element.props.children);
  assert.equal(element.type,'details');assert.equal(summary.props['aria-label'],translate('Choose language',locale));
  assert.equal(summary.props['aria-haspopup'],'menu');assert.equal(menu.props.role,'menu');
  for(const {code,name} of LANGUAGE_OPTIONS){assert.ok(html.includes(`lang="${code}"`));assert.ok(html.includes(name));}
  assert.match(html,/<circle/);assert.match(html,/role="menuitemradio"/);
  const button=React.Children.toArray(menu.props.children)[0];let focused=false;const details={open:true,querySelector:()=>({focus(){focused=true;}})};
  button.props.onClick({currentTarget:{closest:()=>details}});assert.equal(selected,'en');assert.equal(details.open,false);assert.equal(focused,true);
  let stopped=false;element.props.onKeyDown({key:' ',stopPropagation(){stopped=true;}});assert.ok(stopped);
 }
});

test('compact navigation uses a native language picker and commits the selected locale',()=>{
 let selected;
 const {NativeLanguageSwitch}=loadComponent('src/components/LanguageSwitch.jsx',{
  '../store/LanguageProvider.jsx':{useI18n:()=>({locale:'ja',tr:value=>translate(value,'ja'),region:'JP',setLanguage:value=>{selected=value;}})},
  '../lib/i18n.js':{LANGUAGE_OPTIONS}
 });
 const element=NativeLanguageSwitch(),select=React.Children.toArray(element.props.children).at(-1);
 assert.equal(select.type,'select');
 assert.equal(select.props.value,'ja');
 assert.equal(select.props['aria-label'],'言語を選択');
 assert.match(renderToStaticMarkup(element),/日本語/);
 select.props.onChange({currentTarget:{value:'es'}});
 assert.equal(selected,'es');
});

test('Japanese covers the interface catalog and preserves interpolation markers',()=>{
 for(const key of Object.keys(spanish)){
  const value=TRANSLATIONS.ja[key];
  assert.ok(typeof value==='string'&&value.trim(),key);
  assert.deepEqual((value.match(/\{\d+\}/g)||[]).sort(),(key.match(/\{\d+\}/g)||[]).sort(),key);
 }
 for(const key of Object.keys(CONTROL_HELP))assert.notEqual(controlHelp(key,'ja'),CONTROL_HELP[key],key);
 assert.equal(translate('Play {0} on {1}','ja',{0:'G♯',1:'E7♭9'}),'E7♭9でG♯を弾く');
 assert.equal(translate('Copper After Midnight','ja'),'Copper After Midnight');
});

test('language menu uses flat regional artwork only for the detected language in dynamic mode',()=>{
 const {default:Picker}=loadComponent('src/components/LanguageSwitch.jsx',{
  '../store/LanguageProvider.jsx':{useI18n:()=>({locale:'es',tr:(s,p)=>translate(s,'es',p),setLanguage:()=>{},region:'MX',regionForLanguage:code=>code==='es'?'MX':null})},
  '../lib/i18n.js':{LANGUAGE_OPTIONS}
 });
 const html=renderToStaticMarkup(React.createElement(Picker));assert.ok(html.includes('/flags/mx.svg'));assert.doesNotMatch(html,/🇲🇽/);
 assert.equal((html.match(/data-flag="true"/g)||[]).length,2,'selected trigger and detected menu option');
 assert.equal((html.match(/data-flag="false"/g)||[]).length,LANGUAGE_OPTIONS.length-1,'other menu options show globes');
});

test('always mode displays the requested fixed flag in every menu option',()=>{
 const {default:Picker}=loadComponent('src/components/LanguageSwitch.jsx',{
  '../store/LanguageProvider.jsx':{useI18n:()=>({locale:'fr',tr:s=>s,setLanguage:()=>{},regionForLanguage:code=>({en:'US',es:'MX',de:'DE',fr:'FR',ja:'JP'}[code])})},
  '../lib/i18n.js':{LANGUAGE_OPTIONS}
 });
 const html=renderToStaticMarkup(React.createElement(Picker));for(const code of ['us','mx','de','fr','jp'])assert.ok(html.includes(`/flags/${code}.svg`));assert.doesNotMatch(html,/<circle/);
});

test('the actual language provider propagates the admin default and keeps an explicit user override',()=>{
 for(const [preference,siteDefault,expected] of [['site','es','es'],['en','es','en'],['es','en','es'],['site',undefined,'en'],['site','fr','fr'],['site','de','de'],['fr','de','fr']]){
  const {LanguageProvider,useI18n}=loadComponent('src/store/LanguageProvider.jsx',{
   './Store.jsx':{useSettings:()=>({settings:{language:preference},patchSettings:()=>{}})},
   './SiteProvider.jsx':{useSite:()=>({site:{appearance:{defaultLanguage:siteDefault},content:{}}})},
   '../lib/i18n.js':{translate,resolveLanguage,localizedSiteContent},
   '../lib/browser-language.js':{readBrowserLanguages:()=>[],browserRegion:()=>null,countryFlag:()=>null}
  });
  function Child(){const {tr,locale}=useI18n();return React.createElement('p',{lang:locale},tr('Play'));}
  assert.equal(renderToStaticMarkup(React.createElement(LanguageProvider,null,React.createElement(Child))),`<p lang="${expected}">${translate('Play',expected)}</p>`);
 }
});

test('the global flag toggle makes the language provider return a globe fallback while retaining the language',()=>{
 for(const enabled of [true,false]){
  const {LanguageProvider,useI18n}=loadComponent('src/store/LanguageProvider.jsx',{
   './Store.jsx':{useSettings:()=>({settings:{language:'fr'},patchSettings:()=>{}})},
   './SiteProvider.jsx':{useSite:()=>({site:{appearance:{defaultLanguage:'en',languageFlags:enabled},content:{}}})},
   '../lib/i18n.js':{translate,resolveLanguage,localizedSiteContent},
   '../lib/browser-language.js':{readBrowserLanguages:()=>['fr-CA'],browserRegion:()=> 'CA',countryFlag:()=> '🇨🇦'}
  });
  function Child(){const {locale,flag}=useI18n();return React.createElement('span',{lang:locale},flag||'globe');}
  assert.equal(renderToStaticMarkup(React.createElement(LanguageProvider,null,React.createElement(Child))),`<span lang="fr">${enabled?'🇨🇦':'globe'}</span>`);
 }
});

test('translated dropdown labels retain canonical values and literal interface messages have catalog coverage',()=>{
 const files=['src/App.jsx',...readdirSync('src/components').filter(x=>x.endsWith('.jsx')).map(x=>'src/components/'+x)];
 for(const file of files){
  const ast=babel.parser().parse(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{sourceType:'module',plugins:['jsx','importAttributes']});
  babel.traverse().default(ast,{
   CallExpression(path){const n=path.node;if(n.callee.type==='Identifier'&&n.callee.name==='tr'&&n.arguments[0]?.type==='StringLiteral')assert.ok(Object.hasOwn(spanish,n.arguments[0].value.trim()),file+': '+n.arguments[0].value);},
   JSXElement(path){const n=path.node;if(n.openingElement.name.name!=='option')return;let localized=false;path.traverse({CallExpression(p){if(p.node.callee.name==='tr')localized=true;}});if(localized)assert.ok(n.openingElement.attributes.some(a=>a.name?.name==='value'),file+': translated option needs a canonical value');}
  });
 }
});

test('PHP validates all language icon modes and migrates previous flag preferences',()=>{
 for(const mode of ['always','dynamic','globe']){
  const result=php(`echo json_encode(validate_site(['appearance'=>['languageFlagMode'=>'${mode}']],[]));`);
  assert.equal(JSON.parse(result.stdout).appearance.languageFlagMode,mode);
 }
 assert.equal(JSON.parse(php("echo json_encode(validate_site(['appearance'=>['languageFlags'=>false]],[]));").stdout).appearance.languageFlagMode,'globe');
 assert.equal(JSON.parse(php("echo json_encode(validate_site(['appearance'=>['languageFlags'=>true]],[]));").stdout).appearance.languageFlagMode,'dynamic');
 assert.match(JSON.parse(php("validate_site(['appearance'=>['languageFlagMode'=>'wrong']],[]);").stdout).error,/Invalid language icon mode/);
});

test('provider icon modes keep fixed flags separate from the single browser-detected language',()=>{
 for(const mode of ['always','dynamic','globe']){
  const {LanguageProvider,useI18n}=loadComponent('src/store/LanguageProvider.jsx',{
   './Store.jsx':{useSettings:()=>({settings:{language:'de'},patchSettings:()=>{}})},
   './SiteProvider.jsx':{useSite:()=>({site:{appearance:{languageFlagMode:mode},content:{}}})},
   '../lib/i18n.js':{translate,resolveLanguage,localizedSiteContent},
   '../lib/browser-language.js':{readBrowserLanguages:()=>['es-MX','en-US'],browserRegion:(_values,code)=>({es:'MX',en:'US'}[code]||null),countryFlag:code=>code}
  });
  function Child(){const {regionForLanguage}=useI18n();return React.createElement('span',null,['en','es','fr','de'].map(code=>regionForLanguage(code)||'globe').join(','));}
  const expected={always:'US,MX,FR,DE',dynamic:'globe,MX,globe,globe',globe:'globe,globe,globe,globe'}[mode];
  assert.equal(renderToStaticMarkup(React.createElement(LanguageProvider,null,React.createElement(Child))),`<span>${expected}</span>`);
 }
});

test('language menu arrow keys, Escape and focus exit work without triggering playback shortcuts',()=>{
 const {default:Picker}=loadComponent('src/components/LanguageSwitch.jsx',{
  react:pickerReact,
  '../store/LanguageProvider.jsx':{useI18n:()=>({locale:'en',tr:s=>s,setLanguage:()=>{}})},'../lib/i18n.js':{LANGUAGE_OPTIONS}
 });
 const element=Picker(),doc={activeElement:null};let triggerFocused=false,stopped=0,prevented=0;
 const items=LANGUAGE_OPTIONS.map(()=>({focus(){doc.activeElement=this;}}));
 const details={open:false,ownerDocument:doc,querySelectorAll:()=>items,querySelector:()=>({focus(){triggerFocused=true;}})};
 const key=value=>element.props.onKeyDown({key:value,currentTarget:details,stopPropagation(){stopped++;},preventDefault(){prevented++;}});
 key('ArrowDown');assert.equal(details.open,true);assert.equal(doc.activeElement,items[0]);
 key('ArrowUp');assert.equal(doc.activeElement,items.at(-1));
 key('Home');assert.equal(doc.activeElement,items[0]);key('End');assert.equal(doc.activeElement,items.at(-1));
 key('Escape');assert.equal(details.open,false);assert.equal(triggerFocused,true);assert.equal(stopped,5);assert.equal(prevented,5);
 details.open=true;details.contains=value=>items.includes(value);element.props.onBlur({currentTarget:details,relatedTarget:items[0]});assert.equal(details.open,true);
 element.props.onBlur({currentTarget:details,relatedTarget:null});assert.equal(details.open,true,'null Safari focus destination must not cancel the pending tap');
 element.props.onBlur({currentTarget:details,relatedTarget:{}});assert.equal(details.open,false);
});

test('Safari blur before option click still commits the language and restores trigger focus',()=>{
 let selected,focused=false;
 const {default:Picker}=loadComponent('src/components/LanguageSwitch.jsx',{
  react:pickerReact,
  '../store/LanguageProvider.jsx':{useI18n:()=>({locale:'en',tr:s=>s,setLanguage:value=>{selected=value;}})},'../lib/i18n.js':{LANGUAGE_OPTIONS}
 });
 const element=Picker(),menu=React.Children.toArray(element.props.children)[1];
 const option=React.Children.toArray(menu.props.children).find(button=>button.props.lang==='es');
 const details={open:true,contains:()=>false,querySelector:()=>({focus(){focused=true;}})};
 element.props.onBlur({currentTarget:details,relatedTarget:null});
 assert.equal(details.open,true);
 option.props.onClick({currentTarget:{closest:()=>details}});
 assert.equal(selected,'es');assert.equal(details.open,false);assert.equal(focused,true);
});

test('language menus dismiss on outside taps without interfering with internal clicks and clean up listeners',()=>{
 const {bindLanguagePickerDismissal}=loadComponent('src/components/LanguageSwitch.jsx',{
  '../store/LanguageProvider.jsx':{},'../lib/i18n.js':{LANGUAGE_OPTIONS}
 });
 const listeners=[],removed=[],inside={};
 const doc={addEventListener(...args){listeners.push(args);},removeEventListener(...args){removed.push(args);}};
 const details={open:true,ownerDocument:doc,contains:target=>target===inside};
 const cleanup=bindLanguagePickerDismissal(details),[type,listener,capture]=listeners[0];
 assert.equal(type,'pointerdown');assert.equal(capture,true);
 listener({target:inside});assert.equal(details.open,true);
 listener({target:{}});assert.equal(details.open,false);
 details.open=true;const [clickType,clickListener,clickCapture]=listeners[1];
 assert.equal(clickType,'click');assert.equal(clickCapture,true);
 clickListener({target:inside});assert.equal(details.open,true);
 clickListener({target:{}});assert.equal(details.open,false,'fallback for browsers/input paths without pointer events');
 cleanup();assert.deepEqual(removed,listeners);
});

test('global settings wallpaper preference defaults on and validates real booleans',()=>{
 for(const enabled of [true,false]){
  const result=JSON.parse(php(`echo json_encode(validate_site(['appearance'=>['settingsWallpaper'=>${enabled?'true':'false'}]],[]));`).stdout);
  assert.equal(result.appearance.settingsWallpaper,enabled);
 }
 assert.equal(JSON.parse(php('echo json_encode(validate_site([],[]));').stdout).appearance.settingsWallpaper,true);
 for(const value of ["'false'",'0','null','[]'])assert.match(JSON.parse(php(`validate_site(['appearance'=>['settingsWallpaper'=>${value}]],[]);`).stdout).error,/Invalid settings wallpaper/);
});

test('wallpaper opacity defaults to 20 percent and persists only bounded integer percentages',()=>{
 assert.equal(JSON.parse(php('echo json_encode(validate_site([],[]));').stdout).appearance.settingsWallpaperOpacity,20);
 for(const opacity of [0,20,55,100])assert.equal(JSON.parse(php(`echo json_encode(validate_site(['appearance'=>['settingsWallpaperOpacity'=>${opacity}]],[]));`).stdout).appearance.settingsWallpaperOpacity,opacity);
 for(const value of ['-1','101',"'20'",'null','true','20.5'])assert.match(JSON.parse(php(`validate_site(['appearance'=>['settingsWallpaperOpacity'=>${value}]],[]);`).stdout).error,/Invalid wallpaper opacity/);
});


test('explicit language URLs override saved settings and the dropdown updates the path without reloading',()=>{
 for(const code of ['en','es','fr','de']){
  const location=new URL('https://example.test/'+code+'/?song=global%3A1#keep'),patches=[],replacements=[];let choose;
  const fakeWindow={location,history:{state:{existing:true},replaceState(state,_title,href){replacements.push({state,href});fakeWindow.location=new URL(href);}}};
  const {LanguageProvider,useI18n}=loadComponent('src/store/LanguageProvider.jsx',{
   './Store.jsx':{useSettings:()=>({settings:{language:code==='en'?'es':'en'},patchSettings:value=>patches.push(value)})},
   './SiteProvider.jsx':{useSite:()=>({site:{appearance:{defaultLanguage:'de'},content:{}}})},
   '../lib/i18n.js':{translate,resolveLanguage,localizedSiteContent},
   '../lib/browser-language.js':{readBrowserLanguages:()=>['fr-FR'],browserRegion:()=>null,countryFlag:()=>null}
  },{window:fakeWindow});
  function Child(){const value=useI18n();choose=value.setLanguage;return React.createElement('p',{lang:value.locale},value.tr('Play'));}
  const html=renderToStaticMarkup(React.createElement(LanguageProvider,null,React.createElement(Child)));assert.match(html,new RegExp('lang="'+code+'"'));
  choose('fr');assert.equal(fakeWindow.location.pathname,'/fr/');assert.equal(fakeWindow.location.search,'?song=global%3A1');assert.equal(fakeWindow.location.hash,'#keep');assert.equal(patches.at(-1).language,'fr');
  if(replacements.length)assert.equal(replacements[0].state,fakeWindow.history.state);
  choose('auto');assert.equal(fakeWindow.location.pathname,'/');assert.equal(patches.at(-1).language,'auto');
 }
});
