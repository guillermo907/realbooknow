import React from 'react';
import {basePath,publicPath,seoCopy} from '../lib/seo.js';

export default function AboutLink({locale='en'}){
 const label=seoCopy[locale].about;
 return <a className="about-invite" href={publicPath(locale,true)} aria-label={label}>
  <img alt="" src={basePath+'/about/tenor-720.webp'} width="720" height="480" loading="lazy" decoding="async"/>
  <span className="about-invite-title">
   <span>{label.replace('Jazzbook','').trim()}</span>
   Jazzbook
  </span>
  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none">
   <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
 </a>;
}
