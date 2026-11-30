import React from 'react';
import {SEARCH_DOTS} from '../lib/search-styles.js';
export default function SearchDots({className=''}){return <span className={'search-design-dots '+className} aria-hidden="true">{SEARCH_DOTS.map(([x,y,size,tone],i)=><i key={i} data-tone={tone} style={{'--dot-x':x+'%','--dot-y':y+'%','--dot-size':size+'px'}}/>)}</span>;}
