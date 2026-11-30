import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseChart} from '../src/lib/parser.js';
import {measureTiming} from '../src/lib/measure-timing.js';
import {buildPlan} from '../src/lib/plan.js';
const events=chart=>measureTiming(parseChart('T44['+chart+'Z').measures[0]);
test('Two chords occupy beats one and three despite extra trailing text padding',()=>{
 for(const text of ['D-7 G7','D-7 G7 ','D-7 G7  '])assert.deepEqual(events(text).map(e=>e.startFraction),[0,.5]);
});
test('Explicit beat two, three and four placements remain distinct',()=>{
 assert.deepEqual(events('C,G7  ').map(e=>e.startFraction),[0,.25]);
 assert.deepEqual(events('C  G7').map(e=>e.startFraction),[0,.75]);
 assert.deepEqual(events('C,D-7,E-7,F7').map(e=>e.startFraction),[0,.25,.5,.75]);
 assert.deepEqual(events('C G7 A-7').map(e=>e.startFraction),[0,.5,.75]);
});
test('Chart beat slots and the playback/export plan use identical timing',()=>{
 const song={chart:'T44[D-7 G7  |C  G7Z',meter:[4,4]};
 const plan=buildPlan(song,{choruses:1});assert.deepEqual(plan[0].events.map(e=>e.beat),[0,2]);assert.deepEqual(plan[1].events.map(e=>e.beat),[0,3]);
 for(const bar of plan){const drawn=measureTiming(bar.measure,bar.meter);bar.events.forEach((e,i)=>{assert.equal(e.beat,drawn[i].startFraction*bar.beats);assert.equal(e.duration,drawn[i].durationFraction*bar.beats);});}
});
test('Other meters and dense subdivisions retain their existing fractional timing',()=>{
 const measure=parseChart('T34[C D-7 G7 Z').measures[0];const timed=measureTiming(measure,[3,4]);assert.equal(timed[1].startFraction,measure.events[1].cell/measure.width);
 const dense=events('C,D-7,E-7,F7,G7');assert.equal(dense.length,5);assert.ok(dense.every(e=>e.durationFraction>0));
});
