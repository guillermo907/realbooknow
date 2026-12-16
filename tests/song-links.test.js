import test from 'node:test';
import assert from 'node:assert/strict';
import {songURL,readSongURL,linkInsights} from '../src/lib/songLinks.js';
const song={id:'global:1',scope:'global',title:'Água & 雨 #1',composer:'Original',chart:'[C^7   |F7   Z',style:'Swing',key:'C',tempo:120};
test('global links keep stable ID and readable title without copying catalog content',()=>{const url=songURL(song,'https://test.example/practice/?other=1#old');assert.equal(new URL(url).searchParams.get('title'),song.title);assert.equal(new URL(url).hash,'');assert.deepEqual(readSongURL(url),{id:song.id,chart:null});});
test('portable personal links contain only chart metadata and round-trip Unicode',()=>{const url=songURL({...song,scope:'user',favorite:true,ownerId:'secret'},'https://test.example/');const shared=readSongURL(url).chart;assert.equal(shared.title,song.title);assert.equal(shared.chart,song.chart);assert.equal(shared.ownerId,undefined);assert.equal(shared.favorite,undefined);assert.equal(shared.scope,undefined);});
test('malformed and oversized chart links fail validation',()=>{assert.throws(()=>readSongURL('https://test.example/#chart=broken'));assert.throws(()=>readSongURL('https://test.example/#chart='+encodeURIComponent(JSON.stringify({title:'x',chart:''}))));assert.throws(()=>songURL({...song,scope:'user',title:'x'.repeat(65000)},'https://test.example/'),/too large/);});
test('shared links reject malformed renderer metadata',()=>{for(const patch of [{key:{}},{tempo:'fast'},{meter:[0,4]},{composer:{name:'x'}},{tags:[{}]}])assert.throws(()=>readSongURL('https://test.example/#chart='+encodeURIComponent(JSON.stringify({...song,...patch}))));});

test('Insights links explicitly override stale values for catalog and portable charts',()=>{
 for(const scope of ['global','user'])for(const harmonyInsights of [true,false]){
  const url=songURL({...song,scope},'https://test.example/es/?lang=es&harmonyInsights='+!harmonyInsights,{harmonyInsights});
  const parsed=new URL(url);
  assert.equal(linkInsights(url),harmonyInsights);
  assert.deepEqual(parsed.searchParams.getAll('harmonyInsights'),[String(harmonyInsights)]);
  assert.equal(parsed.searchParams.get('lang'),'es');
  assert.equal(parsed.pathname,'/es/');
  if(scope==='user')assert.equal(readSongURL(url).chart.chart,song.chart);
 }
});
test('only one explicit true value enables Insights',()=>{
 for(const query of ['','?harmonyInsights=','?harmonyInsights=false','?harmonyInsights=1','?harmonyInsights=true&harmonyInsights=false','#harmonyInsights=true']){
  assert.equal(linkInsights('https://test.example/'+query),false);
 }
 assert.equal(linkInsights('https://test.example/?harmonyInsights=true'),true);
});
test('public slugs round-trip alongside private and legacy share links',()=>{
 const global={...song,slug:'autumn-leaves'};
 const link=songURL(global,'https://test.example/?song=old&title=old');
 assert.equal(link,'https://test.example/songs/autumn-leaves');
 assert.equal(readSongURL(link,[global]).id,song.id);
 const portable=songURL({...global,scope:'user'},link);
 assert.equal(new URL(portable).pathname,'/');
 assert.equal(readSongURL(portable).chart.chart,song.chart);
});
test('trailing slash on a direct Insights link preserves the chart and opt-in',()=>{
 const link='http://localhost:5173/songs/copper-after-midnight/?harmonyInsights=true';
 const copper={...song,id:'copper',slug:'copper-after-midnight'};
 assert.equal(readSongURL(link,[copper]).id,'copper');
 assert.equal(linkInsights(link),true);
 assert.equal(new URL(songURL({...song,scope:'user'},link)).pathname,'/');
});
