import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shapePianoAttack} from '../src/lib/piano-attack.js';
import {createPerformanceSession,planPerformance} from '../src/lib/performance.js';
import {normalizeSettings} from '../src/store/themes.js';
import {chooseRegion} from '../src/lib/studio.js';

const base={role:'comp',midi:60,at:1.5,position:1.5,length:.3,intent:'stab',velocity:64,pianoVoice:'top'};
test('the center is normal touch; firm accents are occasional and require an energetic passage',()=>{
 const calm=shapePianoAttack(base,{energy:.4},{pianoAttack:.5});
 assert.ok(calm.velocity>=base.velocity&&calm.velocity<=base.velocity+3);
 let firm=0;
 for(let i=0;i<200;i++){
  const bar={energy:.95,phraseSeed:137,absolute:i};
  const normal=shapePianoAttack(base,bar,{pianoAttack:.5});
  if(normal.velocity>calm.velocity+4)firm++;
  assert.equal(shapePianoAttack(base,{...bar,energy:.4},{pianoAttack:.5}).velocity,calm.velocity);
  assert.equal(shapePianoAttack({...base,midi:64},bar,{pianoAttack:.5}).velocity,normal.velocity,'chord voices share the accent');
 }
 assert.ok(firm>10&&firm<70,'harder accents should be occasional even at high energy');
 assert.ok(shapePianoAttack({...base,velocity:110},{energy:.4},{pianoAttack:.5}).velocity<=86);
});
test('the pianist accents short rhythmic figures while retaining soft support and ornaments',()=>{
 const strong=shapePianoAttack(base,{}, {pianoAttack:1});
 const support=shapePianoAttack({...base,intent:'hold',length:2},{},{pianoAttack:1});
 const ornament=shapePianoAttack({...base,intent:'melodic-neighbor'},{},{pianoAttack:1});
 assert.ok(strong.velocity>support.velocity+25);assert.ok(strong.velocity>ornament.velocity+25);
 assert.equal(strong.pianoAttackKind,'percussive');assert.equal(support.pianoAttackKind,'support');
 assert.ok(shapePianoAttack({...base,pianoVoice:'inner'},{},{pianoAttack:1}).velocity<strong.velocity);
 assert.ok(strong.velocity>shapePianoAttack(base,{},{pianoAttack:0}).velocity+25);
 const bass={...base,role:'bass'};assert.equal(shapePianoAttack(bass,{},{pianoAttack:1}),bass);
});

test('harder attacks select genuinely different recorded piano layers',()=>{
 const manifest=JSON.parse(readFileSync(new URL('../public/audio/studio-v2/manifest.json',import.meta.url)));
 const soft=shapePianoAttack(base,{},{pianoAttack:0}),firm=shapePianoAttack(base,{},{pianoAttack:1});
 for(const part of ['grandYamaha','grandSteinwayD']){
  const a=chooseRegion(manifest.instruments[part],60,soft.velocity),b=chooseRegion(manifest.instruments[part],60,firm.velocity);
  assert.notEqual(a.file,b.file);assert.ok(b.velocity>a.velocity);
 }
});

test('attack changes preserve every note, rhythm, duration and the other musicians',()=>{
 const song={key:'C',tempo:132,style:'Medium Swing',chart:'T44*AC^7   |A7   |D-7   |G7   |C^7   |A7   |D-7   |G7   Z'};
 const options={choruses:2,countIn:0,takeSeed:123,rhythmSectionOnly:false};
 const soft=createPerformanceSession(song,song.style,{...options,pianoAttack:0}).planAll();
 const hard=createPerformanceSession(song,song.style,{...options,pianoAttack:1}).planAll();
 assert.deepEqual(soft.events.filter(e=>e.role!=='comp'),hard.events.filter(e=>e.role!=='comp'));
 const notes=plan=>plan.events.filter(e=>e.role==='comp').map(({velocity,pianoAttackKind,...event})=>event);
 assert.deepEqual(notes(soft),notes(hard));
 assert.ok(hard.events.some((e,i)=>e.role==='comp'&&e.velocity!==soft.events[i].velocity));
 const cachedSoft=planPerformance(song,song.style,{...options,pianoAttack:0}),cachedHard=planPerformance(song,song.style,{...options,pianoAttack:1});
 assert.notDeepEqual(cachedSoft.events,cachedHard.events);
});

test('attack preferences persist and remain bounded',()=>{
 assert.equal(normalizeSettings(JSON.parse(JSON.stringify({pianoAttack:.85}))).pianoAttack,.85);
 assert.equal(normalizeSettings({pianoAttack:-1}).pianoAttack,0);
 assert.equal(normalizeSettings({pianoAttack:2}).pianoAttack,1);
 assert.equal(normalizeSettings({pianoAttack:NaN}).pianoAttack,.5);
});
