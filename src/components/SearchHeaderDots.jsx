import {themeSearchColors} from '../lib/search-colors.js';
import React from 'react';
import {SEARCH_DOTS} from '../lib/search-styles.js';

// SVG scales the entire motif uniformly; no dots can escape its reserved column.
export default function SearchHeaderDots({theme}){
 return <svg className="search-header-dots" style={themeSearchColors(theme)} viewBox="0 -3.6 112 48" aria-hidden="true" focusable="false">{SEARCH_DOTS.map(([x,y,size,tone],i)=><circle key={i} cx={x*1.08} cy={y*.4} r={size/2} fill={`var(--dot-${tone})`}/>)}</svg>;
}
