'use client';

import React from 'react';
import Icon from './Icon.jsx';

export default function AboutBackLink({href,label}){
 function returnToStudio(event){
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  if(!document.referrer||window.history.length<2)return;

  const previous=new URL(document.referrer);
  const studio=new URL(href,window.location.href);
  if(previous.origin!==studio.origin||previous.pathname!==studio.pathname)return;

  event.preventDefault();
  window.history.back();
 }

 return <a className="about-back" href={href} onClick={returnToStudio}>
  <Icon name="back" size={19}/><span>{label}</span>
 </a>;
}
