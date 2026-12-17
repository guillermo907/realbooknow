import test from 'node:test';
import assert from 'node:assert/strict';
import {readBrowserLanguages,browserLanguageHints,browserRegion,countryFlag} from '../src/lib/browser-language.js';
import {resolveLanguage} from '../src/lib/i18n.js';

test('automatic language follows supported browser preferences in order, without guessing from a country',()=>{
 assert.equal(resolveLanguage('auto','en',['es-MX','en-US']),'es');
 assert.equal(resolveLanguage('auto','en',['fr-FR','es-AR','en-US']),'fr');
 assert.equal(resolveLanguage('auto','es',['en-US','es-MX']),'en');
 assert.equal(resolveLanguage('auto','en',['zh-Hans-CN','ja-JP']),'ja');
 assert.equal(resolveLanguage('auto','es',[]),'es','admin default remains the fallback');
 assert.equal(resolveLanguage('auto',undefined,[]),'en');
 assert.equal(resolveLanguage('en','es',['es-MX']),'en','explicit choices win');
 assert.equal(resolveLanguage('site','en',['es-MX']),'en','follow site default remains explicit');
});

test('regional hints only come from explicit browser tags for the displayed language',()=>{
 assert.equal(browserRegion(['es-MX','en-US'],'es'),'MX');
 assert.equal(browserRegion(['es-MX','en-US'],'en'),'US');
 assert.equal(browserRegion(['es'],'es'),null);
 assert.equal(browserRegion(['es-419'],'es'),null,'Latin America is not a single country');
 assert.equal(browserRegion(['en-US'],'es'),null,'do not assign Spain to every Spanish speaker');
 assert.equal(browserRegion(['zh-Hans-CN'],'en'),null);
 assert.equal(countryFlag('MX'),'🇲🇽');assert.equal(countryFlag('US'),'🇺🇸');
 for(const value of [null,'','419','mexico','mx'])assert.equal(countryFlag(value),null);
 assert.deepEqual(browserLanguageHints(['not_a_locale','',22,null]),[]);
});

test('browser detection reads only exposed language preferences and handles absent settings',()=>{
 const source=new Proxy({languages:['es-MX','en-US','es-MX']},{get(target,key){if(!['languages','language'].includes(key))throw Error('Unexpected browser access '+String(key));return target[key];}});
 assert.deepEqual(readBrowserLanguages(source),['es-MX','en-US']);
 assert.deepEqual(readBrowserLanguages({language:'en-GB'}),['en-GB']);
 assert.deepEqual(readBrowserLanguages({languages:[],language:'es-MX'}),['es-MX']);
 assert.deepEqual(readBrowserLanguages(null),[]);
});
