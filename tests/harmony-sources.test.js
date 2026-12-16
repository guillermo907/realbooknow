import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recommendationSources} from '../src/lib/harmony-sources.js';
import {analyzeHarmony} from '../src/lib/harmony-insights.js';
const registry=JSON.parse(readFileSync('public/harmony-insights-sources.json'));
test('each resource source resolves to reviewed instruction and a specific locator, never a fabricated quotation',()=>{
 for(const [id,entries] of Object.entries(registry.materialCitations)){
  const sources=recommendationSources(id);assert.equal(sources.length,entries.length);
  for(const source of sources){assert.ok(source.authors.length);assert.ok(source.locator);assert.ok(source.summary);assert.match(source.status,/instructional/);assert.ok(source.url.startsWith('https://'));assert.equal(source.quote,undefined);}
 }
 const dominant=recommendationSources('mixolydian')[0];assert.equal(dominant.id,'AEB-HANDBOOK');assert.match(dominant.locator,/p.16/);assert.ok(dominant.url.endsWith('#page=17'));
 assert.ok(recommendationSources('lydianDominant').some(s=>s.id==='BERKLEE-BOOK'&&s.locator.includes('p.66')));
 assert.ok(!recommendationSources('altered').some(s=>s.id==='LEVINE-BOOK'));
 assert.deepEqual(recommendationSources('unassigned',['H14']),[]);
});
test('generated scale, arpeggio, subset and melodic resources have traceable recommendation support',()=>{
 for(const [chart,key] of [['Bb^7 |G7b9 |C-7 |F7 |','Bb'],['C7#11 |F^7 |','C'],['C-^7 |F#o7 |G7#5 |C^7 |','C']]){
  const r=analyzeHarmony({chart,key,meter:[4,4],style:'Swing'});
  for(const e of r.events)for(const option of e.options)assert.ok(recommendationSources(option.id,option.rules).length,option.id);
 }
});
