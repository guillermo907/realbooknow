import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CHART_NOTATIONS,CHART_FONTS,splitChordRoot,fitChordWidth} from '../src/lib/chart-notation.js';
import {normalizeSettings} from '../src/store/themes.js';
import {chordDisplay} from '../src/lib/chords.js';
test('Chart settings have two notation choices and migrate removed modes/fonts',()=>{
 assert.equal(CHART_NOTATIONS.length,2);assert.equal(CHART_FONTS.length,2);
 for(const notation of ['nashville','solfege','bogus'])assert.equal(normalizeSettings({notation}).notation,'standard');
 for(const font of ['hand','serif','sans','bogus'])assert.equal(normalizeSettings({font}).font,'sans');
 assert.equal(normalizeSettings({font:'book',notation:'roman'}).font,'book');
 assert.equal(normalizeSettings({notation:'roman'}).notation,'roman');
});
test('Engraved accidentals remain attached to roots, including altered Roman degrees',()=>{
 assert.deepEqual(splitChordRoot('D♭'),{prefix:'',letter:'D',suffix:'♭'});
 assert.deepEqual(splitChordRoot('F♯♯'),{prefix:'',letter:'F',suffix:'♯♯'});
 assert.deepEqual(splitChordRoot('♭iii'),{prefix:'♭',letter:'iii',suffix:''});
 assert.deepEqual(splitChordRoot('N.C.'),{prefix:'',letter:'N.C.',suffix:''});
 for(const raw of ['F^7','Ab7','Db^7','E7','A^7','C7','C-7','F7','Bb^7','Db7','Gb^7','A7','D-7','G7']){
  const printed=chordDisplay(raw,{spelling:'original'});assert.ok(printed.root);assert.ok(!printed.quality.includes('undefined'));
 }
 assert.deepEqual(chordDisplay('Db^7/Ab',{spelling:'original'}),{root:'D♭',quality:'△7',bass:'/A♭'});
 assert.equal(chordDisplay('F#h7',{key:'C',spelling:'original',notation:'roman'}).root,'♯iv');
 assert.deepEqual(chordDisplay('D-7/G',{key:'C',notation:'roman'}),{root:'ii',quality:'7',bass:'/V'});
 assert.equal(chordDisplay('Ab-7',{key:'C',notation:'roman',transpose:2}).root,'♭vi');
});
test('Width fitting preserves space within each individual beat slot',()=>{
 assert.equal(fitChordWidth(100,60),1);assert.equal(fitChordWidth(84,100),.7);
 assert.equal(fitChordWidth(84,0),1);assert.equal(fitChordWidth(5,100),0);
});
