// Teaching notation is deliberately independent of the audio voicing helpers.
import {parseChord,canonicalQuality,mod} from './chords.js';
const LETTERS='CDEFGAB',NAT=[0,2,4,5,7,9,11];
export function harmonyPitch(note=''){
 const match=/^([A-G])([b#]*)$/.exec(note);if(!match)return null;
 return mod(NAT[LETTERS.indexOf(match[1])]+[...match[2]].reduce((n,c)=>n+(c==='#'?1:-1),0));
}
const pitch=harmonyPitch;
export function degreeNote(root,degree){
 const match=/^(bb|##|b|#)?(\d+)$/.exec(String(degree));
 if(!match||pitch(root)===null)throw Error('Invalid teaching interval');
 const d=+match[2]-1,alter=[...(match[1]||'')].reduce((n,c)=>n+(c==='#'?1:-1),0);
 const index=mod(LETTERS.indexOf(root[0])+d,7),pc=mod(pitch(root)+NAT[d%7]+alter),acc=mod(pc-NAT[index]+6)-6;
 return LETTERS[index]+(acc<0?'b'.repeat(-acc):'#'.repeat(acc));
}
export const tones=(root,degrees)=>degrees.map(degree=>({note:degreeNote(root,degree),degree,pc:pitch(degreeNote(root,degree))}));
export function keyInfo(key='C'){return {root:/^[A-G][b#]{0,2}/.exec(key)?.[0]||'C',minor:/-|minor|m$/.test(key)};}
export function degreeOf(root,key){
 const k=keyInfo(key),d=mod(LETTERS.indexOf(root[0])-LETTERS.indexOf(k.root[0]),7),alter=mod(pitch(root)-pitch(k.root)-NAT[d]+6)-6;
 return {number:d+1,alter,text:(alter<0?'b'.repeat(-alter):'#'.repeat(alter))+['I','II','III','IV','V','VI','VII'][d]};
}
export function shiftedKey(key,steps=0,preference='auto'){
 const k=keyInfo(key);if(mod(steps)===0)return key;
 const flats=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'],sharps=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
 const names=preference==='sharps'?sharps:flats;
 return names[mod(pitch(k.root)+steps)]+(k.minor?'-':'');
}
export function shiftedRoot(root,key,steps=0,preference='auto'){
 if(mod(steps)===0)return root;
 const d=degreeOf(root,key),newKey=keyInfo(shiftedKey(key,steps,preference));
 return degreeNote(newKey.root,(d.alter<0?'b'.repeat(-d.alter):'#'.repeat(d.alter))+d.number);
}
export function teachingChord(raw,key='C',steps=0,preference='auto'){
 const c=parseChord(raw);if(c.kind!=='chord')return {...c,supported:false,reason:'Unsupported chord syntax.'};
 const root=shiftedRoot(c.root,key,steps,preference),bass=c.bass?shiftedRoot(c.bass,key,steps,preference):null;
 const rawQuality=canonicalQuality(c.quality).replaceAll('(','').replaceAll(')','');
 const q=rawQuality==='2'?'add2':rawQuality;
 const residue=q.replace(/sus[24]?|add(?:2|3|4|9|11|13)|b6|alt|b13|#11|b9|#9|b5|#5|69|13|11|9|7|6|5|\^|\-|h|o|\+/g,'');
 const minor=q.startsWith('-'),half=q.startsWith('h')||q.includes('-7b5'),dim=q.startsWith('o'),sus=q.includes('sus'),major=q.includes('^'),aug=q.startsWith('+');
 let degrees=['1',minor||half||dim?'b3':'3',half||dim?'b5':aug?'#5':'5'];
 if(sus)degrees[1]=q.includes('sus2')?'2':'4';if(q==='5')degrees=['1','5'];
 const seventh=/7|9|11|13|alt/.test(q)&&!q.startsWith('add')&&!q.includes('69');
 if(seventh||half)degrees.push(dim?'bb7':major?'7':'b7');
 if(q.includes('b6'))degrees.push('b6');
 else if(q.includes('6'))degrees.push('6');
 if(q.includes('add3'))degrees.push('3');
 if(/9|69|add2/.test(q)&&!q.includes('b9')&&!q.includes('#9')&&!q.includes('alt'))degrees.push('9');
 if(/11/.test(q)&&!q.includes('#11'))degrees.push('11');
 if(/13/.test(q)&&!q.includes('b13'))degrees.push('13');
 for(const [token,degree] of [['b5','b5'],['#5','#5']])if(q.includes(token))degrees=degrees.map(d=>d==='5'?degree:d);
 for(const token of ['b9','#9','#11','b13'])if(q.includes(token))degrees.push(token);
 // "alt" declares an altered dominant family, not one mandatory pair of tensions.
 if(q.includes('alt'))degrees=degrees.filter(d=>d!=='5');
 degrees=[...new Set(degrees)];
 const family=half?'half-diminished':dim?'diminished':sus?'suspended':minor?(major?'minor-major':'minor'):major?'major':seventh?'dominant':aug?'augmented':'major-triad';
 const explicit=degrees.filter(d=>/b9|#9|#11|b13|b5|#5/.test(d));
 return {...c,root,bass,pc:pitch(root),quality:q,symbol:root+c.quality+(bass?'/'+bass:''),supported:!residue,family,minor,major,sus,half,dim,dominant:family==='dominant',degrees,chordTones:tones(root,degrees),requiredTones:tones(root,degrees.filter(d=>d!=='5')),optionalTones:tones(root,degrees.filter(d=>d==='5')),guideTones:tones(root,degrees.filter(d=>['3','b3','7','b7','bb7','4','2'].includes(d))),explicit,alt:q.includes('alt')};
}
export const MATERIALS={
 lydianAugmented:['1','2','3','#4','#5','6','7'],
 mixolydianB6:['1','2','3','4','5','b6','b7'],
 susB9:['1','b2','4','5','b7'],susB13:['1','2','4','5','b6','b7'],
 ionian:['1','2','3','4','5','6','7'],lydian:['1','2','3','#4','5','6','7'],
 mixolydian:['1','2','3','4','5','6','b7'],lydianDominant:['1','2','3','#4','5','6','b7'],
 dorian:['1','2','b3','4','5','6','b7'],aeolian:['1','2','b3','4','5','b6','b7'],phrygian:['1','b2','b3','4','5','b6','b7'],
 melodicMinor:['1','2','b3','4','5','6','7'],harmonicMinor:['1','2','b3','4','5','b6','7'],
 locrian:['1','b2','b3','4','b5','b6','b7'],locrian2:['1','2','b3','4','b5','b6','b7'],
 phrygianDominant:['1','b2','3','4','5','b6','b7'],halfWhole:['1','b9','#9','3','#11','5','13','b7'],
 altered:['1','b9','#9','3','#11','b13','b7'],wholeHalf:['1','2','b3','4','b5','b6','bb7','7'],
 wholeTone:['1','2','3','#4','#5','b7'],majorPentatonic:['1','2','3','5','6'],minorPentatonic:['1','b3','4','5','b7'],
 susPentatonic:['1','2','4','5','b7'],blues:['1','b3','4','b5','5','b7']
};
export const MATERIAL_NAMES={lydianAugmented:'Lydian augmented',mixolydianB6:'Mixolydian ♭6',susB9:'Suspended pentatonic ♭9',susB13:'Suspended ♭13',ionian:'Ionian',lydian:'Lydian',mixolydian:'Mixolydian',lydianDominant:'Lydian dominant',dorian:'Dorian',aeolian:'Aeolian',phrygian:'Phrygian',melodicMinor:'Melodic minor',harmonicMinor:'Harmonic minor',locrian:'Locrian',locrian2:'Locrian natural 2',phrygianDominant:'Phrygian dominant',halfWhole:'Half–whole diminished',altered:'Altered',wholeHalf:'Whole–half diminished',wholeTone:'Whole tone',majorPentatonic:'Major pentatonic',minorPentatonic:'Minor pentatonic',susPentatonic:'Suspended pentatonic',blues:'Blues'};
