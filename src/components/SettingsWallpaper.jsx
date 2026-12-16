import React from 'react';

// One cropped record and a staff in the current tab's ink.
export default function SettingsWallpaper({tab}){
 return <svg className="settings-wallpaper" data-settings-tab={tab} aria-hidden="true" focusable="false"
   viewBox="0 0 460 130" preserveAspectRatio="xMaxYMid slice">
  <path d="M125 130 290 0H460V130Z" fill="currentColor" opacity=".48"/>
  <path d="M398 130 460 54V130Z" fill="var(--highlight)"/>
  <g fill="none" stroke="var(--accent)" strokeWidth="2">
   {[0,1,2,3,4].map(i=><path key={i} transform={'translate(0 '+i*8+')'} d="M0 92C90 -20 164 152 293 27"/>)}
  </g>
  <g transform="translate(308 43) rotate(-24)">
   <circle r="114" fill="var(--bg)" stroke="currentColor" strokeWidth="3"/>
   {Array.from({length:15},(_,i)=><circle key={i} r={41+i*4.8} fill="none" stroke="var(--text)" opacity={i%4===2?.8:.42}/>)}
   <path d="M0 0 -34 -105A110 110 0 0 1 20 -108ZM0 0 34 105A110 110 0 0 1 -20 108Z" fill="var(--text)" opacity=".25"/>
   <circle r="36" fill="currentColor"/>
   <path d="M-36 0A36 36 0 0 0 36 0Z" fill="var(--highlight)"/>
   <path d="M-24 -11H24M-18 -17H18M-9 15H9" stroke="var(--bg)" strokeWidth="3"/>
   <circle r="5" fill="var(--bg)"/>
  </g>
 </svg>;
}
