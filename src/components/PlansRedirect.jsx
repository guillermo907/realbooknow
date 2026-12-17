'use client';
import {useEffect} from 'react';
import {membershipPath} from '../lib/membership.js';

// Keep existing bookmarks and in-flight Stripe returns working.
export default function PlansRedirect(){
 const path=membershipPath();
 useEffect(()=>{window.location.replace(path+location.search+location.hash);},[path]);
 return <a href={path}>JazzCoda</a>;
}
