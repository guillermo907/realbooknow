import React from 'react';

// The parent button's aria-expanded state drives both the live icon and its preview.
export default function NavigationMenuIcon(){
 return <svg className="navigation-menu-icon" width="28" height="28" viewBox="0 0 28 28"
  aria-hidden="true" focusable="false" fill="none" stroke="currentColor"
  strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
  <path className="menu-lines" d="M6 8h16M6 14h16M6 20h16"/>
  <path className="menu-collapse" d="m9 10-4 4 4 4"/>
 </svg>;
}
