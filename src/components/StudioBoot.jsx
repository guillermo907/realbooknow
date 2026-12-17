"use client";
import React,{useEffect,useState} from 'react';

const messages={
 en:['Loading JazzCoda…','JazzCoda couldn’t load.','Try again'],
 es:['Cargando JazzCoda…','No se pudo cargar JazzCoda.','Reintentar'],
 fr:['Chargement de JazzCoda…','Impossible de charger JazzCoda.','Réessayer'],
 ja:['JazzCodaを読み込み中…','JazzCodaを読み込めませんでした。','もう一度試す'],
 de:['JazzCoda wird geladen…','JazzCoda konnte nicht geladen werden.','Erneut versuchen']
};

// Keep the server-rendered overview or chord chart available without JavaScript.
export default function StudioBoot({children,locale='en'}){
 const [Studio,setStudio]=useState(null),[failed,setFailed]=useState(false);
 const [loading,error,retry]=messages[locale]||messages.en;
 useEffect(()=>{
  let live=true;
  import('../Studio.jsx').then(module=>{if(live)setStudio(()=>module.default);}).catch(()=>{if(live)setFailed(true);});
  return()=>{live=false;};
 },[]);
 if(Studio)return <Studio/>;
 return <>
  {failed?<div className="seo-retry" role="alert">{error} <button className="button secondary" onClick={()=>location.reload()}>{retry}</button></div>:
   <div className="studio-intro" role="status">
    <div className="studio-disc" aria-hidden="true"><i/></div>
    <strong aria-hidden="true">JazzCoda</strong>
    <span>{loading}</span>
   </div>}
  {children}
 </>;
}
