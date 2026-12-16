import React,{useId} from 'react';

// The rear wire disappears beneath the paper; the front enters a punched hole.
// A fixed-pitch pattern keeps wire thickness and spacing independent of height.
export default function NotebookBinding(){
 const id='notebook-'+useId().replace(/:/g,''),front='M4 18 C9 22 28 23 37 15',back='M37 9 C25 3 9 4 4 10 C1 12 1 16 4 18';
 return <span className="notebook-binding" aria-hidden="true"><svg width="44" height="100%" focusable="false">
  <defs>
   <linearGradient id={id+'-steel'} x1="0" y1="5" x2="0" y2="23" gradientUnits="userSpaceOnUse">
    <stop offset="0" stopColor="#657079"/><stop offset=".35" stopColor="#c2c9cc"/><stop offset=".56" stopColor="#8a959c"/><stop offset=".78" stopColor="#d8ddde"/><stop offset="1" stopColor="#56616a"/>
   </linearGradient>
   <radialGradient id={id+'-hole'} cx=".65" cy=".7" r=".8">
    <stop stopColor="#11161b"/><stop offset=".72" stopColor="#090d12"/><stop offset="1" stopColor="#38414a"/>
   </radialGradient>
   <clipPath id={id+'-behind'}><rect width="18" height="32"/></clipPath>
   <pattern id={id+'-wire'} width="44" height="32" patternUnits="userSpaceOnUse">
    <g clipPath={'url(#'+id+'-behind)'} fill="none" strokeLinecap="round">
     <path d={back} stroke="#10161c" strokeWidth="4"/>
     <path d={back} stroke={'url(#'+id+'-steel)'} strokeWidth="2.5"/>
    </g>
    <ellipse cx="37" cy="13" rx="4.1" ry="5.7" fill={'url(#'+id+'-hole)'} stroke="var(--notebook-hole-rim, #59636c)" strokeOpacity=".55" strokeWidth=".7"/>
    <path d="M34 9 C36 7 39 8 40 11" fill="none" stroke="#e0e4e5" strokeOpacity=".13" strokeWidth=".7"/>
    <path d={front} transform="translate(.8 2)" fill="none" stroke="#000" strokeOpacity=".2" strokeWidth="4.5" strokeLinecap="round"/>
    <path d={front} fill="none" stroke="#192127" strokeWidth="3.8" strokeLinecap="round"/>
    <path d={front} fill="none" stroke={'url(#'+id+'-steel)'} strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M7 18 C15 20 27 20 33 17" fill="none" stroke="#f1f3f2" strokeOpacity=".55" strokeWidth=".6" strokeLinecap="round"/>
   </pattern>
  </defs>
  <rect width="44" height="100%" fill={'url(#'+id+'-wire)'}/>
 </svg></span>;
}
