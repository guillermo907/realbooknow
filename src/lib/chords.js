import {chartNotation} from './chart-notation.js';
export const FLATS=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
export const SHARPS=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const NAT={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
export const mod=(n,m=12)=>(n%m+m)%m;
export function pitch(note='C'){const m=/^([A-G])([#b♯♭]{0,2})/i.exec(note);if(!m)return null;return mod(NAT[m[1].toUpperCase()]+[...m[2]].reduce((a,c)=>a+('#♯'.includes(c)?1:-1),0));}
export function parseChord(symbol){if(!symbol||symbol==='n'||symbol==='N.C.')return {raw:symbol,kind:'nc',root:null,quality:''};const m=/^([A-GW])([#b]{0,2})(.*?)(?:\/([A-G][#b]{0,2}))?$/.exec(symbol.replace(/♭/g,'b').replace(/♯/g,'#'));if(!m)return {raw:symbol,kind:'unknown',root:null,quality:''};return {raw:symbol,kind:m[1]==='W'?'bass':'chord',root:m[1]+m[2],pc:m[1]==='W'?null:pitch(m[1]+m[2]),quality:m[3],bass:m[4]||null};}
export function canonicalQuality(q=''){return q.replace(/^min(?=\d|$)/,'-').replace(/^m(?!aj)/,'-').replace(/^maj/,'^').replace(/dim/,'o').replace(/aug/,'+').replace(/ø/,'h').replace(/^sus4$/,'sus').replace(/^add9$/,'add2').replace(/^6\/9$/,'69');}
export function intervals(quality=''){
 const q=canonicalQuality(quality);let notes=[0,4,7];if(q.startsWith('-'))notes=[0,3,7];if(q.startsWith('h')||q.includes('-7b5'))notes=[0,3,6];else if(q.startsWith('o'))notes=[0,3,6];else if(q.startsWith('+'))notes=[0,4,8];
 if(q.includes('sus'))notes=[0,q.includes('sus2')?2:5,7];if(q==='5')notes=[0,7];
 if(/7|9|11|13|alt/.test(q)&&!q.startsWith('add'))notes.push(q.startsWith('o7')?9:(q.includes('^')?11:10));
 if(/(^|-)6|69/.test(q))notes.push(9);if(/9|add2|69/.test(q)&&!q.includes('b9')&&!q.includes('#9'))notes.push(2);if(/11/.test(q)&&!q.includes('#11'))notes.push(5);if(/13/.test(q)&&!q.includes('b13'))notes.push(9);
 if(q.includes('b5'))notes=notes.map(n=>n===7?6:n);if(q.includes('#5'))notes=notes.map(n=>n===7?8:n);
 for(const [token,n]of [['b9',1],['#9',3],['#11',6],['b13',8]])if(q.includes(token))notes.push(n);if(q.includes('alt'))notes=[0,4,10,1,8];return [...new Set(notes)].sort((a,b)=>a-b);
}
export function transposeNote(note,steps,key='C',preference='auto'){if(!note)return note;const pc=pitch(note);if(pc===null)return note;if(!steps&&preference==='original')return note;const useFlat=preference==='flats'||(preference!=='sharps'&&(/b/.test(key)||['F','C','D-','G-','C-','F-'].includes(key)));return (useFlat?FLATS:SHARPS)[mod(pc+steps)];}
export function transposeChord(raw,steps,key='C',preference='auto'){const c=parseChord(raw);if(c.kind==='unknown'||c.kind==='nc')return raw;return (c.kind==='bass'?'W':transposeNote(c.root,steps,key,preference))+c.quality+(c.bass?'/'+transposeNote(c.bass,steps,key,preference):'');}
function romanDegree(note,tonicName,minor=false){
 const letters='CDEFGAB',tonic=pitch(tonicName)||0,index=mod(letters.indexOf(note[0])-letters.indexOf(tonicName[0]),7);
 const alteration=mod((pitch(note)||0)-tonic-[0,2,4,5,7,9,11][index]+6)-6;
 const accidental=alteration<0?'♭'.repeat(-alteration):'♯'.repeat(alteration);
 const degree=['I','II','III','IV','V','VI','VII'][index];return accidental+(minor?degree.toLowerCase():degree);
}
export function chordDisplay(raw,{transpose=0,key='C',spelling='auto',notation='standard',minorSymbol='m'}={}){
 const c=parseChord(transposeChord(raw,transpose,key,spelling));
 if(c.kind==='nc')return {root:'N.C.',quality:'',bass:''};
 if(c.kind==='unknown')return {root:raw,quality:'',bass:''};
 const roman=chartNotation(notation)==='roman',tonic=transposeNote(key,transpose,key,spelling),quality=canonicalQuality(c.quality);
 let root=c.kind==='bass'?'':c.root,bass=c.bass||'';
 if(roman){if(root)root=romanDegree(root,tonic,/^[-ho]/.test(quality));if(bass)bass=romanDegree(bass,tonic);}
 const glyph=s=>s.replace(/b/g,'♭').replace(/#/g,'♯');
 const q=quality.replace(/\^/g,'△').replace(/^h7?/,'ø7').replace(/^o/,'°').replace(/^-/ ,roman?'':minorSymbol).replace(/69/,'6/9');
 return {root:glyph(root),quality:glyph(q),bass:bass?'/'+glyph(bass):''};
}
export function voiceChord(symbol,previous=[],embellish=false){const c=parseChord(symbol);if(c.kind!=='chord')return previous;let tones=intervals(c.quality);if(embellish&&tones.length===4&&!/alt|b9|#9|sus|o|h/.test(c.quality))tones=[...tones,2];const pcs=tones.map(n=>mod(n+c.pc));let candidates=[];for(let shift=0;shift<pcs.length;shift++){let v=pcs.map((_,i)=>{let n=48+pcs[(i+shift)%pcs.length];while(i&&n<=0)n+=12;return n;});for(let i=1;i<v.length;i++)while(v[i]<=v[i-1])v[i]+=12;for(let octave=-1;octave<=1;octave++){let a=v.map(n=>n+12*octave);if(a[0]>=45&&a.at(-1)<=84)candidates.push(a);}}
 const score=v=>previous.length?v.reduce((s,n,i)=>s+Math.abs(n-previous[Math.min(i,previous.length-1)]),0):Math.abs(v.reduce((a,b)=>a+b,0)/v.length-62);candidates.sort((a,b)=>score(a)-score(b));return candidates[0]||pcs.map(p=>p+48);}
export function estimateKey(measures){const weights=Array(12).fill(0);for(const m of measures)for(const e of m.events){if(e.type!=='chord')continue;const c=parseChord(e.symbol);for(const n of intervals(c.quality))weights[mod(c.pc+n)]+=n===0?3:1;}const major=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],minor=[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17];let scores=[];for(let k=0;k<12;k++)for(const [mode,profile]of [['',major],['-',minor]])scores.push({key:FLATS[k]+mode,score:weights.reduce((s,w,i)=>s+w*profile[mod(i-k)],0)});scores.sort((a,b)=>b.score-a.score);return {key:scores[0].key,confidence:scores[0].score?Math.round(100*(scores[0].score-scores[1].score)/scores[0].score):0};}
export function diagramVoicings(symbol,tuning=[40,45,50,55,59,64]){const c=parseChord(symbol);if(c.kind!=='chord')return [];const pcs=intervals(c.quality).map(n=>mod(n+c.pc));let results=[];for(let base=0;base<9;base++){const frets=tuning.map(note=>{for(let f=base;f<=base+4;f++)if(pcs.includes(mod(note+f)))return f;return -1;});const found=new Set(frets.map((f,i)=>f>=0?mod(tuning[i]+f):null).filter(n=>n!==null));if(found.size>=Math.min(3,pcs.length))results.push(frets);}return results.slice(0,5);}
