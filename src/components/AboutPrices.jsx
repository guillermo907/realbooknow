'use client';
import React,{useEffect,useState} from 'react';
import {accountRequest} from '../lib/account-api.js';
import PlanComparison from './PlanComparison.jsx';

export default function AboutPrices({locale}){
 const [result,setResult]=useState(null),[attempt,retry]=useState(0);
 useEffect(()=>{
  const abort=new AbortController();
  accountRequest('plans',{signal:abort.signal}).then(setResult).catch(()=>{if(!abort.signal.aborted)setResult(false);});
  return()=>abort.abort();
 },[attempt]);
 return <PlanComparison about locale={locale} catalog={result} onRetry={()=>{setResult(null);retry(n=>n+1);}}/>;
}
