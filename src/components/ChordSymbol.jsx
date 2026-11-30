import React,{memo} from 'react';
import {chordDisplay} from '../lib/chords.js';
import {splitChordRoot} from '../lib/chart-notation.js';
// Small, independently drawn engraving marks avoid platform-dependent glyph bearings.
function ChordMark({mark}){
 const shapes={
  '△':<path d="M1.5 19L8 4L14.5 19Z"/>,
  '♭':<path d="M5 1V18C15 13 13 7 5 11"/>,
  '♯':<path d="M5 2V18M11 1V17M2 8L14 5M2 14L14 11"/>,
  '°':<circle cx="8" cy="9" r="4.5"/>,
  'ø':<><circle cx="8" cy="10" r="6"/><path d="M2 18L14 2"/></>
 };
 return <svg className={'chord-mark mark-'+({'△':'major','♭':'flat','♯':'sharp','°':'dim','ø':'half-dim'}[mark])} viewBox="0 0 16 20" preserveAspectRatio="none" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{shapes[mark]}</svg>;
}
function Marks({text}){return text.split(/([△♭♯°ø])/).filter(Boolean).map((part,i)=>/^[△♭♯°ø]$/.test(part)?<ChordMark mark={part} key={i}/>:<span key={i}>{part}</span>);}
export default memo(function ChordSymbol({symbol,alternate=false,settings={},keyName,offset=0}){
 const c=chordDisplay(symbol,{transpose:offset,key:keyName,notation:settings.notation,spelling:settings.spelling,minorSymbol:settings.minorSymbol});
 const root=splitChordRoot(c.root);
 return <span className={'chord '+(alternate?'alternate':'')} aria-label={c.root+c.quality+c.bass}>
  <span className="chord-main"><span className="chord-root">{root.prefix&&<span className="degree-accidental"><Marks text={root.prefix}/></span>}{root.letter}{root.suffix&&<span className="root-accidental"><Marks text={root.suffix}/></span>}</span>{c.quality&&<span className="chord-quality"><Marks text={c.quality}/></span>}{!c.root&&<span className="bass-only"><Marks text={c.bass}/></span>}</span>
  {c.root&&c.bass&&<span className="slash-bass"><Marks text={c.bass}/></span>}
 </span>;
});
