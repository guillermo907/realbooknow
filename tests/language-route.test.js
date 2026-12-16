import test from 'node:test';
import assert from 'node:assert/strict';
import {languageFromPath,languageURL} from '../src/lib/language-route.js';
import {songURL,readSongURL} from '../src/lib/songLinks.js';

test('supported language entry paths work with and without a trailing slash or configured base',()=>{
 for(const code of ['en','es','fr','de'])for(const slash of ['','/']){
  assert.equal(languageFromPath('/'+code+slash,''),code);
  assert.equal(languageFromPath('/jazzbook/'+code+slash,'/jazzbook'),code);
 }
 for(const path of ['/','/it','/es/other','/api/es','/assets/fr.svg'])assert.equal(languageFromPath(path,''),null);
 assert.equal(languageFromPath('/es/','/jazzbook'),null);assert.equal(languageFromPath('/jazzbook2/es/','/jazzbook'),null);
});

test('language changes preserve song queries, portable chart data, and deployment scope',()=>{
 const chart={id:'private:1',title:'Mi canción',chart:'[C^7   |F7   Z',style:'Swing',key:'C',tempo:120};
 for(const base of ['','/jazzbook']){
  const original=songURL(chart,'https://example.test'+base+'/es/?other=1');
  const changed=languageURL(original,'fr',base);
  assert.equal(new URL(changed).pathname,base+'/fr/');assert.equal(new URL(changed).search,new URL(original).search);assert.equal(new URL(changed).hash,new URL(original).hash);
  assert.deepEqual(readSongURL(changed),readSongURL(original));
  assert.equal(new URL(languageURL(changed,'auto',base)).pathname,base+'/');
  assert.equal(new URL(languageURL(changed,'site',base)).pathname,base+'/');
 }
 assert.equal(languageURL('https://example.test/api/index.php?action=es','fr',''),'https://example.test/api/index.php?action=es');
 assert.throws(()=>languageURL('https://example.test/','it',''),/Unsupported language/);
});
